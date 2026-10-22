using AutoMapper;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Services
{
    /// <summary>
    /// Phase 2C: deterministic weak-concept → question recommendation (C# only).
    ///
    /// Pipeline (all reads, fully stateless):
    ///   UserConceptMastery → weak concepts → QuestionConcept (MANUAL/RULE) →
    ///   approved Questions → recency filter (LearningEvent) → difficulty fit →
    ///   deterministic ranking → items with data-backed reasons.
    ///
    /// Hard rules: approved only; MANUAL/RULE only; exclude seen within
    /// <see cref="RecencyExclusionDays"/> days; never-seen is always valid;
    /// empty states return []; no random fallback; multi-concept questions appear
    /// once under their lowest-mastery concept; max <see cref="MaxPerConcept"/>
    /// candidates per concept before the global top-N cut.
    /// </summary>
    public class RecommendationService : IRecommendationService
    {
        public const double WeakMasteryThreshold = 0.5;
        public const int MinSeenCount = 3;
        public const double TargetEasyBelow = 0.30;
        public const int RecencyExclusionDays = 3;
        public const int MaxPerConcept = 3;
        public const double WeightWeakness = 0.5;
        public const double WeightDifficultyFit = 0.3;
        public const double WeightNovelty = 0.2;
        public const int DefaultCount = 10;
        public const int MaxCount = 50;
        public const int NoveltyFullDays = 30;

        /// <summary>
        /// Phase 2D: single algorithm-version constant for impressions.
        /// Compare v1-deterministic vs future versions here — never duplicate the literal.
        /// </summary>
        public const string AlgorithmVersion = "v1-deterministic";

        private readonly AppDbContext _context;
        private readonly IUserConceptMasteryService _mastery;
        private readonly IQuestionRepository _questions;
        private readonly IQuizSetService _quizSets;
        private readonly IMapper _mapper;
        private readonly ILogger<RecommendationService> _logger;

        public RecommendationService(
            AppDbContext context,
            IUserConceptMasteryService mastery,
            IQuestionRepository questions,
            IQuizSetService quizSets,
            IMapper mapper,
            ILogger<RecommendationService>? logger = null)
        {
            _context = context;
            _mastery = mastery;
            _questions = questions;
            _quizSets = quizSets;
            _mapper = mapper;
            _logger = logger ?? Microsoft.Extensions.Logging.Abstractions.NullLogger<RecommendationService>.Instance;
        }

        public async Task<List<WeakConceptDto>> GetWeakConceptsAsync(int userId)
        {
            var mastery = await _mastery.GetUserMasteryAsync(userId);
            return mastery
                .Where(m => m.MasteryScore.HasValue
                    && m.SeenCount >= MinSeenCount
                    && m.MasteryScore.Value < WeakMasteryThreshold)
                .OrderBy(m => m.MasteryScore!.Value)
                .ThenBy(m => m.ConceptId)
                .Select(m => new WeakConceptDto
                {
                    ConceptId = m.ConceptId,
                    ConceptName = m.ConceptName,
                    SubTopicId = m.SubTopicId,
                    MasteryScore = m.MasteryScore!.Value,
                    SeenCount = m.SeenCount,
                })
                .ToList();
        }

        public async Task<List<RecommendedQuestionDto>> GetRecommendedQuestionsAsync(
            int userId, int count = DefaultCount, int? quizSetId = null)
        {
            var computed = await ComputeRecommendedQuestionsAsync(userId, count, quizSetId);
            // Phase 2D: impression built from this exact result — the algorithm
            // is never re-run or reconstructed for telemetry.
            await TryRecordImpressionAsync(userId, computed);
            return computed.Select(r => r.Item).ToList();
        }

        private async Task<List<(RecommendedQuestionDto Item, double Score)>> ComputeRecommendedQuestionsAsync(
            int userId, int count, int? quizSetId)
        {
            if (count < 1 || count > MaxCount)
                throw new ValidException($"Count must be between 1 and {MaxCount}.");
            if (quizSetId.HasValue)
            {
                // Phase 2F: existence-only check (no Includes). Throws
                // NotFoundException (404) when the set does not exist.
                if (!await _quizSets.QuizSetExistsAsync(quizSetId.Value))
                    throw new NotFoundException(quizSetId.Value.ToString(), "QuizSet");
            }

            var weak = await GetWeakConceptsAsync(userId);
            if (weak.Count == 0) return new List<(RecommendedQuestionDto Item, double Score)>();
            var weakByConcept = weak.ToDictionary(w => w.ConceptId);

            var mappings = await _questions.GetMappingsForConceptsAsync(
                weak.Select(w => w.ConceptId).ToList(), quizSetId);
            if (mappings.Count == 0) return new List<(RecommendedQuestionDto Item, double Score)>();

            var now = DateTime.UtcNow;
            var questionIds = mappings.Select(m => m.QuestionId).Distinct().ToList();
            var lastSeen = await _context.LearningEvents
                .Where(e => e.UserId == userId && questionIds.Contains(e.QuestionId))
                .GroupBy(e => e.QuestionId)
                .Select(g => new { QuestionId = g.Key, LastSeen = g.Max(e => e.AnsweredAt) })
                .ToDictionaryAsync(x => x.QuestionId, x => x.LastSeen);

            var ranked = new List<(RecommendedQuestionDto Item, double Score)>();
            // Phase 2F: pre-group concept ids per question once (O(M)) instead of
            // re-scanning all mappings per question (O(M^2)). Identical semantics:
            // each question still appears once, under its lowest-mastery concept.
            var conceptIdsByQuestion = new Dictionary<int, HashSet<int>>();
            var questionsById = new Dictionary<int, Question>();
            foreach (var mapping in mappings)
            {
                if (mapping.Question == null) continue;
                questionsById.TryAdd(mapping.Question.Id, mapping.Question);
                if (!conceptIdsByQuestion.TryGetValue(mapping.QuestionId, out var set))
                {
                    set = new HashSet<int>();
                    conceptIdsByQuestion[mapping.QuestionId] = set;
                }
                set.Add(mapping.ConceptId);
            }
            foreach (var (questionId, question) in questionsById)
            {
                // Multi-concept questions appear once, under their lowest-mastery concept.
                var contexts = conceptIdsByQuestion[questionId]
                    .Where(weakByConcept.ContainsKey)
                    .Select(cid => weakByConcept[cid])
                    .OrderBy(w => w.MasteryScore)
                    .ThenBy(w => w.ConceptId)
                    .ToList();
                if (contexts.Count == 0) continue;
                var context = contexts[0];

                double? daysSince = null;
                if (lastSeen.TryGetValue(question.Id, out var last))
                {
                    daysSince = (now - last).TotalDays;
                    // Seen within the last RecencyExclusionDays days → excluded.
                    // Exactly RecencyExclusionDays days ago stays a candidate (>= boundary).
                    if (daysSince < RecencyExclusionDays) continue;
                }

                var effectiveDifficulty = question.CalibratedDifficulty ?? question.Difficulty;
                var targetDifficulty = context.MasteryScore < TargetEasyBelow ? 1 : 2;
                var weakness = WeightWeakness * (WeakMasteryThreshold - context.MasteryScore);
                var difficultyFit = WeightDifficultyFit
                    * (1 - Math.Abs(effectiveDifficulty - targetDifficulty) / 2.0);
                var novelty = daysSince.HasValue
                    ? WeightNovelty * Math.Min(daysSince.Value / NoveltyFullDays, 1.0)
                    : WeightNovelty; // never seen → full novelty weight

                ranked.Add((new RecommendedQuestionDto
                {
                    Question = _mapper.Map<QuestionDto>(question),
                    Reason = BuildReason(context.ConceptName, context.MasteryScore, daysSince),
                    ConceptId = context.ConceptId,
                    ConceptName = context.ConceptName,
                    MasteryScore = context.MasteryScore,
                    DifficultyUsed = effectiveDifficulty,
                    DaysSinceLastAttempt = daysSince.HasValue ? (int)Math.Floor(daysSince.Value) : null,
                }, weakness + difficultyFit + novelty));
            }

            // Cap per concept, then global top-N. Fully deterministic ordering.
            var result = ranked
                .GroupBy(r => r.Item.ConceptId)
                .SelectMany(g => g
                    .OrderByDescending(r => r.Score)
                    .ThenBy(r => r.Item.Question.Id)
                    .Take(MaxPerConcept))
                .OrderByDescending(r => r.Score)
                .ThenBy(r => r.Item.ConceptId)
                .ThenBy(r => r.Item.Question.Id)
                .Take(count)
                .ToList();

            _logger.LogInformation(
                "Recommendation::Questions user {UserId} weak {WeakCount} candidates {CandidateCount} returned {ReturnedCount}.",
                userId, weak.Count, ranked.Count, result.Count);
            return result;
        }

        /// <summary>
        /// Phase 2D: append-only exposure log. Runs for every successful call —
        /// including empty results (empty arrays stay observable). A persistence
        /// failure is logged and swallowed: telemetry must never turn a valid
        /// recommendation response into a 500.
        /// </summary>
        private async Task TryRecordImpressionAsync(
            int userId, List<(RecommendedQuestionDto Item, double Score)> computed)
        {
            try
            {
                _context.RecommendationImpressions.Add(new RecommendationImpression
                {
                    UserId = userId,
                    CreatedAt = DateTime.UtcNow,
                    AlgorithmVersion = AlgorithmVersion,
                    QuestionIdsJson = System.Text.Json.JsonSerializer.Serialize(
                        computed.Select(r => r.Item.Question.Id).ToList()),
                    ConceptIdsJson = System.Text.Json.JsonSerializer.Serialize(
                        computed.Select(r => r.Item.ConceptId).ToList()),
                    ScoresJson = System.Text.Json.JsonSerializer.Serialize(
                        computed.Select(r => r.Score).ToList()),
                });
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Recommendation::Impression persist failed for user {UserId}; response unaffected.",
                    userId);
            }
        }

        private static string BuildReason(string conceptName, double mastery, double? daysSince)
        {
            var percent = (int)Math.Round(mastery * 100);
            if (daysSince.HasValue)
                return $"Bạn đang yếu ở {conceptName} ({percent}%) và đã {(int)Math.Floor(daysSince.Value)} ngày chưa luyện câu tương tự.";
            return $"Bạn đang yếu ở {conceptName} ({percent}%) và câu này phù hợp với mức độ hiện tại.";
        }
    }
}
