using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Services
{
    /// <summary>
    /// Phase 2B: deterministic rule-based mastery (V1). Deliberately NOT ML/BKT/IRT.
    ///
    /// Algorithm (weighted EMA, fully reproducible):
    ///   order events by (AnsweredAt, Id);
    ///   for each event, for each AUTHORITATIVE (MANUAL/RULE) concept of its question:
    ///     x = 1 for CORRECT / SELF_MASTERED, 0 for INCORRECT / SELF_NOT_MASTERED;
    ///     w = 1.0 for objective outcomes, 0.5 for flashcard self-assessment;
    ///     mastery = (mastery ?? 0.5) + 0.3 * w * (x - mastery).
    ///
    /// Rationale: objective evidence moves mastery twice as fast as subjective
    /// self-assessment, but both share the same 0..1 scale so the update stays a
    /// convex combination (bounded, no clamping needed). Unknown outcomes are
    /// skipped defensively. Concepts with no applied evidence get no row
    /// (honest "unknown", never fabricated).
    ///
    /// Worked example (alpha=0.3, prior 0.5): correct → 0.65; then wrong →
    /// 0.65 + 0.3*(0-0.65) = 0.455; SELF_MASTERED → 0.455 + 0.15*(1-0.455).
    ///
    /// Difficulty calibration (same pass, per touched question, global evidence):
    /// correct-rate over objective events (IsCorrect != null), minimum 5 events,
    /// bands rate≥0.75→1 (Easy), ≥0.40→2 (Medium), else 3 (Hard); below the
    /// sample threshold CalibratedDifficulty stays null. Declared Difficulty and
    /// historical snapshots are never touched.
    /// </summary>
    public class UserConceptMasteryService : IUserConceptMasteryService
    {
        public const double Alpha = 0.3;
        public const double SelfAssessmentWeight = 0.5;
        public const double NeutralPrior = 0.5;
        public const int MinCalibrationSample = 5;

        private readonly AppDbContext _context;
        private readonly ITaxonomyRepository _taxonomy;
        private readonly ILogger<UserConceptMasteryService> _logger;

        public UserConceptMasteryService(
            AppDbContext context,
            ITaxonomyRepository taxonomy,
            ILogger<UserConceptMasteryService>? logger = null)
        {
            _context = context;
            _taxonomy = taxonomy;
            _logger = logger ?? Microsoft.Extensions.Logging.Abstractions.NullLogger<UserConceptMasteryService>.Instance;
        }

        public async Task<List<MasteryDto>> RebuildUserAsync(int userId)
        {
            var events = await _context.LearningEvents
                .Where(e => e.UserId == userId)
                .OrderBy(e => e.AnsweredAt)
                .ThenBy(e => e.Id)
                .Select(e => new { e.QuestionId, e.Outcome, e.AnsweredAt })
                .ToListAsync();

            var mappings = await _taxonomy.GetAuthoritativeConceptIdsAsync(
                events.Select(e => e.QuestionId).Distinct().ToList());

            var states = new Dictionary<int, ConceptAccumulator>();
            foreach (var e in events)
            {
                if (!mappings.TryGetValue(e.QuestionId, out var conceptIds)) continue;
                if (!TryEvidence(e.Outcome, out var x, out var w, out var isCorrectSide)) continue;
                foreach (var conceptId in conceptIds)
                {
                    if (!states.TryGetValue(conceptId, out var acc))
                        states[conceptId] = acc = new ConceptAccumulator();
                    acc.Mastery = (acc.Mastery ?? NeutralPrior) + Alpha * w * (x - (acc.Mastery ?? NeutralPrior));
                    acc.Seen++;
                    if (isCorrectSide) { acc.Correct++; acc.LastCorrect = e.AnsweredAt; }
                    else { acc.Wrong++; acc.LastWrong = e.AnsweredAt; }
                    acc.LastSeen = e.AnsweredAt;
                }
            }

            var previous = await _context.UserConceptMasteries
                .Where(m => m.UserId == userId)
                .ToListAsync();
            _context.UserConceptMasteries.RemoveRange(previous);

            var now = DateTime.UtcNow;
            var rows = states.Select(kv => new UserConceptMastery
            {
                UserId = userId,
                ConceptId = kv.Key,
                MasteryScore = kv.Value.Mastery,
                SeenCount = kv.Value.Seen,
                CorrectCount = kv.Value.Correct,
                WrongCount = kv.Value.Wrong,
                LastSeenAt = kv.Value.LastSeen,
                LastCorrectAt = kv.Value.LastCorrect,
                LastWrongAt = kv.Value.LastWrong,
                UpdatedAt = now,
            }).ToList();
            _context.UserConceptMasteries.AddRange(rows);

            await RecalibrateTouchedQuestionsAsync(events.Select(e => e.QuestionId).Distinct().ToList());

            await _context.SaveChangesAsync();
            _logger.LogInformation("Mastery::Rebuild user {UserId} concepts {ConceptCount} events {EventCount}.",
                userId, rows.Count, events.Count);
            return await GetUserMasteryAsync(userId);
        }

        public async Task<List<MasteryDto>> GetUserMasteryAsync(int userId)
        {
            return await _context.UserConceptMasteries
                .Where(m => m.UserId == userId)
                .Join(_context.Concepts,
                    m => m.ConceptId, c => c.Id,
                    (m, c) => new MasteryDto
                    {
                        ConceptId = m.ConceptId,
                        ConceptName = c.Name,
                        SubTopicId = c.SubTopicId,
                        MasteryScore = m.MasteryScore,
                        SeenCount = m.SeenCount,
                        CorrectCount = m.CorrectCount,
                        WrongCount = m.WrongCount,
                        LastSeenAt = m.LastSeenAt,
                        LastCorrectAt = m.LastCorrectAt,
                        LastWrongAt = m.LastWrongAt,
                        UpdatedAt = m.UpdatedAt,
                    })
                .OrderBy(d => d.ConceptName)
                .ToListAsync();
        }

        public async Task<MasteryDto?> GetUserMasteryForConceptAsync(int userId, int conceptId)
        {
            return await _context.UserConceptMasteries
                .Where(m => m.UserId == userId && m.ConceptId == conceptId)
                .Join(_context.Concepts,
                    m => m.ConceptId, c => c.Id,
                    (m, c) => new MasteryDto
                    {
                        ConceptId = m.ConceptId,
                        ConceptName = c.Name,
                        SubTopicId = c.SubTopicId,
                        MasteryScore = m.MasteryScore,
                        SeenCount = m.SeenCount,
                        CorrectCount = m.CorrectCount,
                        WrongCount = m.WrongCount,
                        LastSeenAt = m.LastSeenAt,
                        LastCorrectAt = m.LastCorrectAt,
                        LastWrongAt = m.LastWrongAt,
                        UpdatedAt = m.UpdatedAt,
                    })
                .FirstOrDefaultAsync();
        }

        private static bool TryEvidence(string outcome, out double x, out double weight, out bool correctSide)
        {
            switch (outcome)
            {
                case LearningOutcomes.Correct:
                    x = 1.0; weight = 1.0; correctSide = true; return true;
                case LearningOutcomes.Incorrect:
                    x = 0.0; weight = 1.0; correctSide = false; return true;
                case LearningOutcomes.SelfMastered:
                    x = 1.0; weight = SelfAssessmentWeight; correctSide = true; return true;
                case LearningOutcomes.SelfNotMastered:
                    x = 0.0; weight = SelfAssessmentWeight; correctSide = false; return true;
                default:
                    x = 0.0; weight = 0.0; correctSide = false; return false;
            }
        }

        private async Task RecalibrateTouchedQuestionsAsync(List<int> questionIds)
        {
            if (questionIds.Count == 0) return;
            var stats = await _context.LearningEvents
                .Where(e => questionIds.Contains(e.QuestionId) && e.IsCorrect != null)
                .GroupBy(e => e.QuestionId)
                .Select(g => new
                {
                    QuestionId = g.Key,
                    Total = g.Count(),
                    Correct = g.Count(e => e.IsCorrect == true),
                })
                .ToListAsync();
            var statMap = stats.ToDictionary(s => s.QuestionId);
            var questions = await _context.Questions
                .Where(q => questionIds.Contains(q.Id))
                .ToListAsync();
            foreach (var q in questions)
            {
                if (!statMap.TryGetValue(q.Id, out var s) || s.Total < MinCalibrationSample)
                {
                    q.CalibratedDifficulty = null;
                    continue;
                }
                var rate = (double)s.Correct / s.Total;
                q.CalibratedDifficulty = rate >= 0.75 ? 1 : rate >= 0.40 ? 2 : 3;
            }
        }

        private sealed class ConceptAccumulator
        {
            public double? Mastery { get; set; }
            public int Seen { get; set; }
            public int Correct { get; set; }
            public int Wrong { get; set; }
            public DateTime? LastSeen { get; set; }
            public DateTime? LastCorrect { get; set; }
            public DateTime? LastWrong { get; set; }
        }
    }
}
