using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;
using QuizArena.Repositories;
using System.Text.Json;

namespace QuizArena.Services;

/// <summary>Stages all learning projections in one scoped context; owns the sole atomic commit/retry.</summary>
public class StudySessionService : IStudySessionService
{
    public static readonly IReadOnlySet<string> AllowedModes = new HashSet<string>(StringComparer.Ordinal)
        { "LEARN", "TEST", "EXAM", "SMART_PRACTICE", "FLASHCARD" };
    public const int MaxDurationSeconds = 12 * 3600;
    public const int MaxAnswersPerSession = 1000;
    // InMemory lacks SQL constraints; a bounded gate preserves its local sequencing behavior.
    // Relational correctness and its tests use actual version/unique conflicts, with no local serialization.
    private static readonly SemaphoreSlim[] NonRelationalGates = Enumerable.Range(0, 128).Select(_ => new SemaphoreSlim(1, 1)).ToArray();
    private readonly AppDbContext _context;
    private readonly IQuizReviewService _quizReview;
    private readonly IUserConceptMasteryService _masteryService;
    private readonly IMisconceptionDiagnosisService? _diagnosisService;
    private readonly ILogger<StudySessionService> _logger;

    public StudySessionService(AppDbContext context, IUserConceptMasteryService? masteryService = null,
        ILogger<StudySessionService>? logger = null, IMisconceptionDiagnosisService? diagnosisService = null,
        IQuizReviewService? quizReview = null)
    {
        _context = context;
        _masteryService = masteryService ?? new UserConceptMasteryService(new MasteryRepository(context));
        _quizReview = quizReview ?? new QuizReviewService(new SrsRepository(context));
        _diagnosisService = diagnosisService;
        _logger = logger ?? Microsoft.Extensions.Logging.Abstractions.NullLogger<StudySessionService>.Instance;
    }

    public async Task<StudySessionResultDto> FinishSessionAsync(int userId, FinishStudySessionRequestDto request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var now = DateTime.UtcNow; // Stable across all retries of this operation.
        var normalized = StudySessionInput.Normalize(request, now);
        if (!_context.Database.IsRelational())
        {
            var gate = NonRelationalGates[(userId & int.MaxValue) % NonRelationalGates.Length];
            await gate.WaitAsync(cancellationToken);
            try { return await FinishCoreAsync(userId, normalized, now, cancellationToken); }
            finally { gate.Release(); }
        }
        // No process-local gate/key cache: durable constraints and version fences protect every instance.
        return await FinishCoreAsync(userId, normalized, now, cancellationToken);
    }

    private async Task<StudySessionResultDto> FinishCoreAsync(int userId, FinishStudySessionRequestDto request,
        DateTime now, CancellationToken ct)
    {
        var payloadHash = StudySessionInput.Hash(request);
        for (var attempt = 1; ; attempt++)
        {
            ct.ThrowIfCancellationRequested();
            var existing = await FindSessionAsync(request.ClientKey, ct);
            if (existing != null) return Replay(existing, userId, payloadHash);
            var flashcard = request.Mode == "FLASHCARD";
            QuizSet? quizSet = null;
            if (request.QuizSetId.HasValue)
                quizSet = await _context.QuizSets.FindAsync(new object[] { request.QuizSetId.Value }, ct)
                    ?? throw new NotFoundException(request.QuizSetId.Value.ToString(), "QuizSet");
            var ids = request.Answers.Select(a => a.QuestionId).Distinct().ToArray();
            var questions = await _context.Questions.Include(q => q.Options).Where(q => ids.Contains(q.Id))
                .ToDictionaryAsync(q => q.Id, ct);
            if (ids.Any(id => !questions.ContainsKey(id))) throw new NotFoundException("requested", "Question");
            if (questions.Values.Any(q => !q.IsApproved)) throw new ValidException("Questions must be approved for learning.");
            if (quizSet != null && questions.Values.Any(q => q.QuizSetId != quizSet.Id))
                throw new ValidException("Questions must belong to the specified QuizSet.");
            var graded = request.Answers.Select(a => Grade(a, questions[a.QuestionId], flashcard)).ToList();
            var canonical = graded.Where(g => g.Input.AttemptNo == 1).ToList();
            var session = new StudySession
            {
                ClientKey = request.ClientKey, PayloadHash = payloadHash, PayloadHashVersion = 1,
                UserId = userId, Mode = request.Mode, QuizSetId = quizSet?.Id, CategoryId = quizSet?.CategoryId,
                StartedAt = request.StartedAt, FinishedAt = now,
                DurationSeconds = (int)Math.Clamp((now - request.StartedAt).TotalSeconds, 0, MaxDurationSeconds),
                TotalQuestions = canonical.Count, CorrectCount = canonical.Count(g => g.IsCorrect == true),
            };
            var maxima = await _context.LearningEvents.AsNoTracking().Where(e => e.UserId == userId &&
                e.Mode == request.Mode && ids.Contains(e.QuestionId)).GroupBy(e => e.QuestionId)
                .Select(g => new { Id = g.Key, Maximum = g.Max(e => e.AttemptNo) }).ToDictionaryAsync(x => x.Id, x => x.Maximum, ct);
            var events = new List<LearningEvent>();
            foreach (var g in graded)
            {
                var previous = maxima.GetValueOrDefault(g.Input.QuestionId);
                if (previous == int.MaxValue) throw new ConflictException("Learning attempt capacity has been reached.");
                maxima[g.Input.QuestionId] = previous + 1;
                session.Answers.Add(new StudyAnswer
                {
                    QuestionId = g.Input.QuestionId, AttemptNo = g.Input.AttemptNo, SessionSequence = g.Input.Sequence,
                    ChosenOptionKey = g.Input.ChosenOptionKey,
                    ChosenOptionKeysJson = flashcard ? null : JsonSerializer.Serialize(g.Input.ChosenOptionKeys),
                    IsCorrect = g.IsCorrect, Outcome = g.Outcome, TimeSpentSeconds = g.Input.TimeSpentSeconds, AnsweredAt = now,
                });
                var q = questions[g.Input.QuestionId];
                events.Add(new LearningEvent
                {
                    UserId = userId, QuestionId = q.Id, Mode = request.Mode, AttemptNo = previous + 1,
                    Session = session, SessionSequence = g.Input.Sequence, Outcome = g.Outcome, IsCorrect = g.IsCorrect,
                    TimeSpentSeconds = g.Input.TimeSpentSeconds, AnsweredAt = now, CreatedAt = now,
                    DifficultySnapshot = q.Difficulty, CategoryIdSnapshot = q.CategoryId ?? quizSet?.CategoryId, QuizSetId = quizSet?.Id,
                });
            }
            _context.StudySessions.Add(session);
            _context.LearningEvents.AddRange(events);
            try
            {
                await _quizReview.StageAsync(events, ct);
                await _masteryService.StageRebuildAsync(userId, ct);
                await new MasteryRepository(_context).RecalibrateAsync(events, ct);
                if (_diagnosisService != null) await _diagnosisService.StageBatchAsync(events, now, ct);
                await _context.SaveChangesAsync(ct);
                return ToResult(session, false);
            }
            catch (DbUpdateException ex) when (Retryable(ex))
            {
                _context.ChangeTracker.Clear();
                if (SqlServerWriteConflicts.IsUniqueViolation(ex, "IX_StudySessions_ClientKey"))
                {
                    var winner = await FindSessionAsync(request.ClientKey, ct);
                    if (winner != null) return Replay(winner, userId, payloadHash);
                }
                if (attempt >= SqlServerWriteConflicts.MaxCommitAttempts)
                {
                    _logger.LogWarning(ex, "Learning commit retries exhausted for user {UserId}", userId);
                    throw new ConflictException("Concurrent learning update could not be committed. Please retry.");
                }
            }
            catch { _context.ChangeTracker.Clear(); throw; }
        }
    }

    public async Task<StudySessionSummaryDto> GetSummaryAsync(int userId, CancellationToken cancellationToken = default)
    {
        var sessions = _context.StudySessions.AsNoTracking().Where(s => s.UserId == userId);
        var totalSeconds = await sessions.SumAsync(s => (int?)s.DurationSeconds, cancellationToken) ?? 0;
        return new StudySessionSummaryDto
        {
            TotalSessions = await sessions.CountAsync(cancellationToken),
            TotalMinutes = totalSeconds / 60,
            LastSessionAt = await sessions.OrderByDescending(s => s.FinishedAt)
                .Select(s => (DateTime?)s.FinishedAt).FirstOrDefaultAsync(cancellationToken),
        };
    }

    private Task<StudySession?> FindSessionAsync(Guid key, CancellationToken ct) => _context.StudySessions
        .Include(s => s.Answers).SingleOrDefaultAsync(s => s.ClientKey == key, ct);

    private static StudySessionResultDto Replay(StudySession s, int userId, string hash)
    {
        if (s.UserId != userId) throw new NotFoundException("requested", "StudySession");
        // Legacy null metadata cannot verify the original payload: retain owner-only replay compatibility.
        if (s.PayloadHash != null && (s.PayloadHashVersion != 1 || s.PayloadHash != hash))
            throw new ConflictException("This ClientKey was already used with a different payload.");
        return ToResult(s, true);
    }

    private static bool Retryable(DbUpdateException ex) => ex is DbUpdateConcurrencyException ||
        UserConceptMasteryService.IsProjectionConflict(ex) || MisconceptionDiagnosisService.IsRetryableConflict(ex) ||
        SqlServerWriteConflicts.IsUniqueViolation(ex, "IX_StudySessions_ClientKey", "IX_UserReviewStates_UserId_QuestionId",
            "IX_LearningEvents_UserId_QuestionId_Mode_AttemptNo");

    private static GradedAnswer Grade(StudyAnswerInputDto a, Question q, bool flashcard)
    {
        if (flashcard) return new(a, null, a.Outcome!);
        var valid = q.Options.Select(o => o.Key.Trim().ToUpperInvariant()).Where(k => k.Length > 0).ToHashSet(StringComparer.Ordinal);
        var correct = q.Options.Where(o => o.IsCorrect).Select(o => o.Key.Trim().ToUpperInvariant()).Where(k => k.Length > 0).ToHashSet(StringComparer.Ordinal);
        var chosen = StudySessionInput.Keys(a);
        if (correct.Count == 0 || q.QuestionType != "MultipleCorrect" && correct.Count != 1)
            throw new ValidException("Question has no valid correct-answer configuration.");
        if (chosen.Any(k => !valid.Contains(k))) throw new ValidException("Selected option is not valid for this question.");
        if (q.QuestionType != "MultipleCorrect" && chosen.Length > 1)
            throw new ValidException("Single-answer questions accept at most one selected option.");
        var ok = correct.SetEquals(chosen);
        return new(a, ok, ok ? LearningOutcomes.Correct : LearningOutcomes.Incorrect);
    }

    private static StudySessionResultDto ToResult(StudySession s, bool replay)
    {
        var objective = s.Mode != "FLASHCARD" && s.Mode != "REVIEW" && s.TotalQuestions > 0;
        var canonical = s.Answers.Where(a => a.AttemptNo == 1).ToList();
        return new()
        {
            SessionId = s.Id, ClientKey = s.ClientKey, Mode = s.Mode, TotalQuestions = s.TotalQuestions,
            CorrectCount = s.CorrectCount, Accuracy = objective ? (float)s.CorrectCount / s.TotalQuestions : 0,
            HasObjectiveAccuracy = objective, ObjectiveAccuracy = objective ? (float)s.CorrectCount / s.TotalQuestions : null,
            SelfMasteredCount = s.Mode == "FLASHCARD" ? canonical.Count(a => a.Outcome == LearningOutcomes.SelfMastered) : null,
            SelfNotMasteredCount = s.Mode == "FLASHCARD" ? canonical.Count(a => a.Outcome == LearningOutcomes.SelfNotMastered) : null,
            DurationSeconds = s.DurationSeconds, WasAlreadyRecorded = replay,
        };
    }
    private sealed record GradedAnswer(StudyAnswerInputDto Input, bool? IsCorrect, string Outcome);
}
