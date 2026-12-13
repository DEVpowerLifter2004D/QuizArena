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
    /// Persists finished solo learning sessions (LEARN / TEST / EXAM) for analytics.
    ///
    /// Security / trust rules:
    ///   - UserId comes from authentication only, never from the client.
    ///   - CategoryId is resolved server-side from QuizSet, never from the client.
    ///   - IsCorrect is NEVER trusted from the client — every answer is graded here from QuestionOptions.
    ///   - Mode is whitelisted; StartedAt must not be in the future; duration is server-clamped.
    ///
    /// Attempt semantics: all valid attempts are stored, but AttemptNo = 1 is the canonical
    /// attempt — retries never inflate TotalQuestions / CorrectCount / Accuracy.
    ///
    /// Analytics-only: no XP, no streaks, no UserQuestionHistory writes.
    /// </summary>
    public class StudySessionService : IStudySessionService
    {
        public static readonly IReadOnlySet<string> AllowedModes =
            new HashSet<string>(StringComparer.Ordinal) { "LEARN", "TEST", "EXAM", "SMART_PRACTICE", "FLASHCARD" };

        /// <summary>Maximum billable session length — studyMinutes means elapsed session time.</summary>
        public const int MaxDurationSeconds = 12 * 3600;

        public const int MaxAnswersPerSession = 1000;

        /// <summary>
        /// Final audit: bounded commit retries for AttemptNo races. Happy path
        /// always commits on iteration 1 (identical query count to before).
        /// </summary>
        private const int MaxCommitAttempts = SqlServerWriteConflicts.MaxCommitAttempts;

        /// <summary>
        /// Final audit: process-local serialization per (UserId, Mode).
        /// The deployment topology is single-instance (QuickMatchService already
        /// holds all match state in memory), so this gate deterministically closes
        /// the read-compute-write race for LearningEvent.AttemptNo on this node.
        /// The unique index on (UserId, QuestionId, Mode, AttemptNo) remains as
        /// the database-backed backstop for future scale-out, with the bounded
        /// retry loop above recomputing from fresh state on conflict.
        /// Keys are tiny and bounded (users × 5 modes); intentionally never
        /// removed to avoid SemaphoreSlim disposal races.
        /// </summary>
        private static readonly System.Collections.Concurrent.ConcurrentDictionary<string, SemaphoreSlim> _finishGates = new();

        /// <summary>Clock-skew tolerance for client-reported StartedAt.</summary>
        private static readonly TimeSpan FutureSkew = TimeSpan.FromMinutes(5);

        private readonly AppDbContext _context;
        private readonly IQuizReviewService _quizReview;
        private readonly IUserConceptMasteryService? _masteryService;
        private readonly ILogger<StudySessionService> _logger;
        private readonly IMisconceptionDiagnosisService? _diagnosisService;

        public StudySessionService(
            AppDbContext context,
            IUserConceptMasteryService? masteryService = null,
            ILogger<StudySessionService>? logger = null,
            IMisconceptionDiagnosisService? diagnosisService = null, IQuizReviewService? quizReview = null)
        {
            _context = context;
            _quizReview = quizReview ?? new QuizReviewService(new QuizArena.Repositories.SrsRepository(context));
            _masteryService = masteryService ?? new UserConceptMasteryService(new QuizArena.Repositories.MasteryRepository(context));
            _logger = logger ?? Microsoft.Extensions.Logging.Abstractions.NullLogger<StudySessionService>.Instance;
            _diagnosisService = diagnosisService;
        }

        public async Task<StudySessionResultDto> FinishSessionAsync(int userId, FinishStudySessionRequestDto request, CancellationToken cancellationToken = default)
        {
            ArgumentNullException.ThrowIfNull(request);

            var gate = _finishGates.GetOrAdd($"{userId}:{((request.Mode ?? string.Empty).Trim().ToUpperInvariant())}",
                _ => new SemaphoreSlim(1, 1));
            await gate.WaitAsync(cancellationToken);
            try
            {
                return await FinishSessionCoreAsync(userId, request, cancellationToken);
            }
            finally
            {
                gate.Release();
            }
        }

        private async Task<StudySessionResultDto> FinishSessionCoreAsync(int userId, FinishStudySessionRequestDto request, CancellationToken cancellationToken = default)
        {
            var now = DateTime.UtcNow;

            if (request.ClientKey == Guid.Empty)
                throw new ValidException("clientKey is required.");

            var mode = (request.Mode ?? string.Empty).Trim().ToUpperInvariant();
            if (!AllowedModes.Contains(mode))
                throw new ValidException($"Invalid mode '{request.Mode}'. Allowed: LEARN, TEST, EXAM, SMART_PRACTICE, FLASHCARD.");

            var isFlashcard = mode == "FLASHCARD";

            var answers = request.Answers ?? new List<StudyAnswerInputDto>();
            if (answers.Count == 0)
                throw new ValidException("At least one answer is required.");
            if (answers.Count > MaxAnswersPerSession)
                throw new ValidException($"Too many answers (max {MaxAnswersPerSession}).");

            if (request.StartedAt > now + FutureSkew)
                throw new ValidException("startedAt cannot be in the future.");

            foreach (var a in answers)
            {
                if (a.QuestionId <= 0)
                    throw new ValidException($"Invalid questionId '{a.QuestionId}'.");
                if (a.AttemptNo < 1)
                    throw new ValidException($"Invalid attemptNo '{a.AttemptNo}' for question {a.QuestionId}.");
                if (a.TimeSpentSeconds.HasValue && a.TimeSpentSeconds.Value < 0)
                    throw new ValidException($"Invalid timeSpentSeconds for question {a.QuestionId}.");

                // Phase 2A: outcome trust boundary. Objective modes derive correctness
                // server-side, so a client-supplied Outcome is rejected outright.
                // FLASHCARD carries only self-assessment (no chosen options to grade).
                if (isFlashcard)
                {
                    if (!LearningOutcomes.FlashcardOutcomes.Contains(a.Outcome ?? string.Empty))
                        throw new ValidException(
                            $"Invalid outcome for question {a.QuestionId}. Allowed: SELF_MASTERED, SELF_NOT_MASTERED.");
                    if (!string.IsNullOrWhiteSpace(a.ChosenOptionKey)
                        || (a.ChosenOptionKeys != null && a.ChosenOptionKeys.Any(k => !string.IsNullOrWhiteSpace(k))))
                        throw new ValidException(
                            $"FLASHCARD answers must not include chosen options (question {a.QuestionId}).");
                }
                else if (!string.IsNullOrWhiteSpace(a.Outcome))
                {
                    throw new ValidException(
                        $"Outcome is only accepted in FLASHCARD mode (question {a.QuestionId}).");
                }
            }

            var duplicates = answers
                .GroupBy(a => new { a.QuestionId, a.AttemptNo })
                .Where(g => g.Count() > 1)
                .Select(g => $"{g.Key.QuestionId}#{g.Key.AttemptNo}")
                .ToList();
            if (duplicates.Count > 0)
                throw new ValidException($"Duplicate answer entries: {string.Join(", ", duplicates)}.");

            // Idempotency pre-check (unique index is the backstop for races — see catch below).
            // Wrapped in a bounded commit loop (final audit): the server-sequenced
            // LearningEvent.AttemptNo is read-then-write, so two concurrent finishes
            // for the same (User, Question, Mode) can compute the same number. The
            // unique index on (UserId, QuestionId, Mode, AttemptNo) turns that race
            // into a detectable conflict, and the loop recomputes from fresh state.
            for (var commitAttempt = 1; ; commitAttempt++)
            {
            var existing = await _context.StudySessions
                .FirstOrDefaultAsync(s => s.ClientKey == request.ClientKey, cancellationToken);
            if (existing != null)
                return ToResult(existing, userId, wasAlreadyRecorded: true);

            QuizSet? quizSet = null;
            if (request.QuizSetId.HasValue)
            {
                quizSet = await _context.QuizSets.FindAsync(new object[] { request.QuizSetId.Value }, cancellationToken);
                if (quizSet == null)
                    throw new NotFoundException(request.QuizSetId.Value.ToString(), "QuizSet");
            }

            var questionIds = answers.Select(a => a.QuestionId).Distinct().ToList();
            var questions = await _context.Questions
                .Include(q => q.Options)
                .Where(q => questionIds.Contains(q.Id))
                .ToDictionaryAsync(q => q.Id, q => q, cancellationToken);

            var missing = questionIds.Where(id => !questions.ContainsKey(id)).ToList();
            if (missing.Count > 0)
                throw new NotFoundException(string.Join(",", missing), "Question");

            // Phase 1 governance: unapproved questions must never enter a
            // persisted learning session.
            var unapproved = questions.Values
                .Where(q => !q.IsApproved)
                .Select(q => q.Id)
                .ToList();
            if (unapproved.Count > 0)
                throw new ValidException(
                    $"Question(s) are not approved for learning: {string.Join(",", unapproved)}.");

            if (quizSet != null)
            {
                var foreign = questionIds.Where(id => questions[id].QuizSetId != quizSet.Id).ToList();
                if (foreign.Count > 0)
                    throw new ValidException($"Question(s) do not belong to QuizSet {quizSet.Id}: {string.Join(",", foreign)}.");
            }

            // Server-side grading. Exact-set rule, uniform for MultipleChoice / TrueFalse /
            // MultipleCorrect — the same rule the Test/Learn clients use locally.
            // FLASHCARD is never graded: it records self-assessment only (IsCorrect
            // stays null so accuracy denominators are unaffected).
            var graded = answers.Select(a =>
            {
                if (isFlashcard)
                    return new GradedAnswer(a, IsCorrect: null, Outcome: NormalizeOutcome(a.Outcome));
                var question = questions[a.QuestionId];
                var correct = new HashSet<string>(
                    question.Options.Where(o => o.IsCorrect).Select(o => NormalizeKey(o.Key)),
                    StringComparer.Ordinal);
                var chosen = ResolveChosenKeys(a);
                var ok = chosen.SetEquals(correct);
                return new GradedAnswer(a, ok, ok ? LearningOutcomes.Correct : LearningOutcomes.Incorrect);
            }).ToList();

            // Canonical summary: AttemptNo = 1 rows only (one per question — duplicates rejected above).
            var canonical = graded
                .Where(g => g.Input.AttemptNo == 1)
                .GroupBy(g => g.Input.QuestionId)
                .Select(g => g.First())
                .ToList();
            var total = canonical.Count;
            // Flashcard rows carry IsCorrect = null and never inflate CorrectCount.
            var correct = canonical.Count(g => g.IsCorrect == true);

            var finishedAt = now;
            var durationSeconds = (int)Math.Clamp((finishedAt - request.StartedAt).TotalSeconds, 0, MaxDurationSeconds);

            var session = new StudySession
            {
                ClientKey = request.ClientKey,
                UserId = userId,
                Mode = mode,
                QuizSetId = quizSet?.Id,
                // Server-resolved. Never trusted from the client; null for custom sets.
                CategoryId = quizSet?.CategoryId,
                StartedAt = request.StartedAt,
                FinishedAt = finishedAt,
                DurationSeconds = durationSeconds,
                TotalQuestions = total,
                CorrectCount = correct,
            };
            _context.StudySessions.Add(session);

            foreach (var g in graded)
            {
                _context.StudyAnswers.Add(new StudyAnswer
                {
                    Session = session,
                    QuestionId = g.Input.QuestionId,
                    AttemptNo = g.Input.AttemptNo,
                    ChosenOptionKey = NormalizeChosenForStorage(g.Input),
                    IsCorrect = g.IsCorrect,
                    Outcome = g.Outcome,
                    TimeSpentSeconds = g.Input.TimeSpentSeconds,
                    AnsweredAt = finishedAt,
                });
            }

            // Phase 2A: unified event stream. One LearningEvent per accepted answer,
            // same transaction as the session — either everything commits or nothing
            // does, so events can never diverge from StudyAnswers. AttemptNo here is
            // server-sequenced per (User, Question, Mode) across sessions/passes,
            // unlike StudyAnswer.AttemptNo which restarts at 1 per session.
            var eventAttemptBase = await _context.LearningEvents
                .Where(e => e.UserId == userId && e.Mode == mode
                    && questionIds.Contains(e.QuestionId))
                .GroupBy(e => e.QuestionId)
                .Select(g => new { QuestionId = g.Key, MaxAttempt = g.Max(e => e.AttemptNo) })
                .ToDictionaryAsync(x => x.QuestionId, x => x.MaxAttempt, cancellationToken);

            // Capture the AttemptNo values actually assigned below: if the commit
            // fails, they are the evidence used to tell a genuine AttemptNo race
            // (rival rows now present â†’ safe to recompute) from a real error.
            var computedEventKeys = new List<(int QuestionId, int AttemptNo)>();
            var learningEvents = new List<LearningEvent>();

            // AttemptNo is session-scoped. Canonical rounds then QuestionId give a
            // stable order independent of the client array; cross-question chronology is unknown.
            foreach (var g in graded.OrderBy(g => g.Input.AttemptNo).ThenBy(g => g.Input.QuestionId))
            {
                var question = questions[g.Input.QuestionId];
                if (eventAttemptBase.GetValueOrDefault(g.Input.QuestionId) == int.MaxValue)
                    throw new ConflictException("Learning attempt capacity has been reached.");
                var next = eventAttemptBase.TryGetValue(g.Input.QuestionId, out var current)
                    ? current + 1
                    : 1;
                eventAttemptBase[g.Input.QuestionId] = next;
                computedEventKeys.Add((g.Input.QuestionId, next));
                var learningEvent = new LearningEvent
                {
                    UserId = userId,
                    QuestionId = g.Input.QuestionId,
                    Mode = mode,
                    AttemptNo = next,
                    Outcome = g.Outcome,
                    IsCorrect = g.IsCorrect,
                    TimeSpentSeconds = g.Input.TimeSpentSeconds,
                    AnsweredAt = finishedAt,
                    DifficultySnapshot = question.Difficulty,
                    CategoryIdSnapshot = question.CategoryId ?? quizSet?.CategoryId,
                    QuizSetId = quizSet?.Id,
                    Session = session,
                    CreatedAt = finishedAt,
                };
                _context.LearningEvents.Add(learningEvent);
                learningEvents.Add(learningEvent);
            }

            try
            {
                await _quizReview.StageAsync(learningEvents, cancellationToken);
                if (_masteryService != null) await _masteryService.StageRebuildAsync(userId, cancellationToken);
                if (_diagnosisService != null)
                    await _diagnosisService.StageBatchAsync(learningEvents, now, cancellationToken);
                await _context.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException ex) when (MisconceptionDiagnosisService.IsRetryableConflict(ex) || UserConceptMasteryService.IsProjectionConflict(ex))
            {
                // Retry the entire learning unit, not diagnosis alone: the failed save
                // rolled back session, answers, events, evidence and transitions.
                _context.ChangeTracker.Clear();
                if (commitAttempt >= MaxCommitAttempts)
                {
                    _logger.LogWarning(ex, "StudySession diagnosis conflict exhausted commit attempts for user {UserId}", userId);
                    throw new ConflictException("Concurrent learning diagnosis could not be committed. Please retry.");
                }
                continue;
            }
            catch (Exception ex) when (ex is DbUpdateException || ex is InvalidOperationException)
            {
                // DbUpdateException: SQL Server constraint violation (ClientKey or
                // AttemptNo race). InvalidOperationException: the same conflicts as
                // surfaced by the EF InMemory provider in tests. Anything else
                // propagates untouched.
                _context.ChangeTracker.Clear();
                var winner = await _context.StudySessions
                    .FirstOrDefaultAsync(s => s.ClientKey == request.ClientKey, cancellationToken);
                if (winner != null)
                    // Unique-ClientKey race: a concurrent request won — return it.
                    return ToResult(winner, userId, wasAlreadyRecorded: true);
                var attemptConflict = ex is InvalidOperationException ||
                    ex is DbUpdateException update && SqlServerWriteConflicts.IsUniqueViolation(update,
                        "IX_LearningEvents_UserId_QuestionId_Mode_AttemptNo");
                if (!attemptConflict || commitAttempt >= MaxCommitAttempts || !await EventsCollideAsync(
                        userId, mode, computedEventKeys, cancellationToken))
                    throw;
                // AttemptNo race confirmed: loop around and recompute from the
                // now-committed rival rows.
                continue;
            }

            return ToResult(session, userId, wasAlreadyRecorded: false);
            } // end commit-retry loop
        }

        /// <summary>
        /// Final audit: checks whether rival LearningEvent rows now occupy any of
        /// the (QuestionId, AttemptNo) slots this attempt computed. Our own failed
        /// commit rolled back, so any match is somebody else's committed row.
        /// </summary>
        private async Task<bool> EventsCollideAsync(
            int userId, string mode, List<(int QuestionId, int AttemptNo)> computedKeys, CancellationToken cancellationToken = default)
        {
            if (computedKeys.Count == 0) return false;
            var questionIds = computedKeys.Select(k => k.QuestionId).Distinct().ToList();
            var occupied = await _context.LearningEvents
                .Where(e => e.UserId == userId && e.Mode == mode && questionIds.Contains(e.QuestionId))
                .Select(e => new { e.QuestionId, e.AttemptNo })
                .ToListAsync(cancellationToken);
            var occupiedSet = occupied.Select(x => (x.QuestionId, x.AttemptNo)).ToHashSet();
            return computedKeys.Any(occupiedSet.Contains);
        }

        private static string NormalizeKey(string? key) => (key ?? string.Empty).Trim().ToUpperInvariant();

        private static HashSet<string> ResolveChosenKeys(StudyAnswerInputDto input)
        {
            if (input.ChosenOptionKeys != null && input.ChosenOptionKeys.Count > 0)
                return new HashSet<string>(input.ChosenOptionKeys.Select(NormalizeKey).Where(k => k.Length > 0), StringComparer.Ordinal);
            var single = NormalizeKey(input.ChosenOptionKey);
            return string.IsNullOrEmpty(single)
                ? new HashSet<string>(StringComparer.Ordinal)
                : new HashSet<string>(StringComparer.Ordinal) { single };
        }

        private static string? NormalizeChosenForStorage(StudyAnswerInputDto input)
        {
            if (input.ChosenOptionKeys != null && input.ChosenOptionKeys.Count > 0)
                return NormalizeKey(input.ChosenOptionKeys[0]);
            var single = NormalizeKey(input.ChosenOptionKey);
            return string.IsNullOrEmpty(single) ? null : single;
        }

        private static StudySessionResultDto ToResult(StudySession session, int userId, bool wasAlreadyRecorded)
        {
            // All replay paths converge here, including the unique-key conflict winner.
            if (session.UserId != userId)
                throw new NotFoundException("requested", "StudySession");
            return new()
            {
            SessionId = session.Id,
            ClientKey = session.ClientKey,
            Mode = session.Mode,
            TotalQuestions = session.TotalQuestions,
            CorrectCount = session.CorrectCount,
            Accuracy = session.TotalQuestions > 0 ? (float)session.CorrectCount / session.TotalQuestions : 0f,
            DurationSeconds = session.DurationSeconds,
            WasAlreadyRecorded = wasAlreadyRecorded,
            };
        }

        private sealed record GradedAnswer(StudyAnswerInputDto Input, bool? IsCorrect, string Outcome);

        private static string NormalizeOutcome(string? outcome) =>
            (outcome ?? string.Empty).Trim().ToUpperInvariant();
    }
}
