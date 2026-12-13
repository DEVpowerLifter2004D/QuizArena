using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using QuizArena.Data;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Services;

/// <summary>Cycle-isolated state machine. Stage and its learning write commit together.</summary>
public class MisconceptionDiagnosisService : IMisconceptionDiagnosisService
{
    private const int DistinctQuestionThreshold = 2;
    public const int MaxCommitAttempts = SqlServerWriteConflicts.MaxCommitAttempts;
    private readonly IMisconceptionRepository _repository;
    private readonly ILogger<MisconceptionDiagnosisService> _logger;

    public MisconceptionDiagnosisService(IMisconceptionRepository repository,
        ILogger<MisconceptionDiagnosisService>? logger = null)
    {
        _repository = repository;
        _logger = logger ?? NullLogger<MisconceptionDiagnosisService>.Instance;
    }

    public Task ProcessAsync(int learningEventId) => ProcessAsync(learningEventId, CancellationToken.None);

    public async Task ProcessAsync(int learningEventId, CancellationToken cancellationToken)
    {
        var processingStartedAt = DateTime.UtcNow;
        for (var attempt = 1; ; attempt++)
        {
            try
            {
                var learningEvent = await _repository.GetLearningEventAsync(learningEventId, cancellationToken)
                    ?? throw new NotFoundException(learningEventId.ToString(), "LearningEvent");
                await StageBatchCoreAsync(new[] { learningEvent }, processingStartedAt, cancellationToken);
                await _repository.SaveChangesAsync(cancellationToken);
                return;
            }
            catch (DbUpdateException ex) when (IsRetryableConflict(ex))
            {
                _repository.ClearTracking();
                if (attempt >= MaxCommitAttempts)
                {
                    _logger.LogWarning(ex, "Diagnosis conflict exhausted {Attempts} attempts for event {EventId}", attempt, learningEventId);
                    throw new ConflictException("Concurrent diagnosis could not be committed. Please retry.");
                }
                _logger.LogDebug(ex, "Reloading diagnosis for event {EventId}, attempt {Attempt}", learningEventId, attempt + 1);
            }
        }
    }

    /// <summary>Only objective server-graded outcomes qualify. SRS SM2 ratings and flashcards do not.</summary>
    public Task StageAsync(LearningEvent learningEvent) => StageAsync(learningEvent, CancellationToken.None);
    public Task StageAsync(LearningEvent learningEvent, CancellationToken cancellationToken) => StageBatchAsync(new[] { learningEvent }, null, cancellationToken);

    public Task StageBatchAsync(IReadOnlyList<LearningEvent> learningEvents, DateTime? processingStartedAt = null) =>
        StageBatchAsync(learningEvents, processingStartedAt, CancellationToken.None);

    public Task StageBatchAsync(IReadOnlyList<LearningEvent> learningEvents, DateTime? processingStartedAt, CancellationToken cancellationToken) =>
        StageBatchCoreAsync(learningEvents, processingStartedAt ?? DateTime.UtcNow, cancellationToken);

    private async Task StageBatchCoreAsync(IReadOnlyList<LearningEvent> learningEvents, DateTime processingStartedAt, CancellationToken cancellationToken)
    {
        // Existing events use their durable identity for equal server timestamps.
        // Unsaved session events retain the caller's canonical (round, QuestionId) order.
        var ordered = learningEvents.Select((e, position) => new { Event = e, Position = position })
            .Where(x => !x.Event.DiagnosisProcessedAt.HasValue)
            .OrderBy(x => Utc(x.Event.AnsweredAt)).ThenBy(x => x.Event.Id > 0 ? 0 : 1)
            .ThenBy(x => x.Event.SessionSequence.HasValue ? 1 : 0)
            .ThenBy(x => x.Event.SessionSequence ?? (x.Event.Id > 0 ? x.Event.Id : x.Position)).ToList();
        var candidates = new List<LearningEvent>();
        foreach (var item in ordered)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var e = item.Event;
            if (e.DiagnosisProcessedAt.HasValue) continue;
            var now = DateTime.UtcNow;
            e.DiagnosisProcessedAt = now;
            e.DiagnosisResult = DiagnosisReceiptResults.IgnoredResult;
            if (e.Mode is not ("LEARN" or "TEST" or "EXAM" or "SMART_PRACTICE") ||
                (e.ReviewMethod != null && e.ReviewMethod != "QUIZ") || e.ReviewRating != null ||
                !(e.IsCorrect == false && e.Outcome == LearningOutcomes.Incorrect ||
                  e.IsCorrect == true && e.Outcome == LearningOutcomes.Correct)) continue;
            if (e.AnsweredAt == default || Utc(e.AnsweredAt) > Utc(e.CreatedAt) || Utc(e.AnsweredAt) > now)
            {
                e.DiagnosisResult = DiagnosisReceiptResults.IgnoredTimestamp;
                continue;
            }
            candidates.Add(e);
        }
        if (candidates.Count == 0) return;
        var mappings = (await _repository.GetAuthoritativeMappingsAsync(candidates.Select(e => e.QuestionId).Distinct().ToArray(), cancellationToken))
            .ToLookup(m => m.QuestionId);
        foreach (var learningEvent in candidates)
            await StageEvidenceAsync(learningEvent, mappings[learningEvent.QuestionId].ToList(), processingStartedAt, cancellationToken);
    }

    private async Task StageEvidenceAsync(LearningEvent learningEvent, List<QuestionConcept> mappings, DateTime processingStartedAt, CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;
        var answeredAt = Utc(learningEvent.AnsweredAt);
        var supporting = learningEvent.IsCorrect == false;
        var recovery = !supporting;
        learningEvent.DiagnosisResult = mappings.Count == 0
            ? DiagnosisReceiptResults.IgnoredMapping : DiagnosisReceiptResults.IgnoredState;
        foreach (var mapping in mappings)
        {
            // Recheck authority in the business layer as well as the query.
            if (!mapping.Question.IsApproved || !mapping.Concept.IsActive ||
                !ConceptMappingSources.Authoritative.Contains(mapping.Source)) continue;
            var parent = await _repository.GetForDiagnosisAsync(learningEvent.UserId, mapping.ConceptId, cancellationToken);
            if (parent == null)
            {
                if (!supporting) continue;
                parent = new UserMisconception
                {
                    UserId = learningEvent.UserId, ConceptId = mapping.ConceptId,
                    FirstDetectedAt = now, CreatedAt = now, UpdatedAt = now,
                };
                _repository.Add(parent);
            }
            var cycle = parent.Cycles.SingleOrDefault(x => x.EndedAt == null);
            if (IsLate(parent, cycle, learningEvent, supporting, processingStartedAt))
            {
                if (learningEvent.DiagnosisResult != DiagnosisReceiptResults.Applied)
                    learningEvent.DiagnosisResult = DiagnosisReceiptResults.IgnoredLate;
                continue;
            }
            if (recovery && parent.Status != MisconceptionStatuses.Active && parent.Status != MisconceptionStatuses.Verifying)
                continue;

            if (supporting && parent.Status == MisconceptionStatuses.Verifying)
            {
                if (cycle == null) throw new InvalidOperationException("Verifying diagnosis has no open cycle.");
                AdvanceWatermark(parent, learningEvent);
                var cutoff = parent.LastEvidenceAnsweredAt!.Value;
                Close(cycle, MisconceptionCycleStatuses.Failed, "VERIFY_FAILED", cutoff);
                cycle = await OpenCycleAsync(parent, MisconceptionStatuses.Active, cutoff, cancellationToken);
                SetBoundary(cycle, parent);
                Transition(parent, cycle, MisconceptionStatuses.Active, "Supporting evidence failed verification.", learningEvent, now);
            }
            if (cycle == null)
            {
                cycle = await OpenCycleAsync(parent,
                    parent.Status == MisconceptionStatuses.Resolved ? MisconceptionCycleStatuses.ReopenPending : parent.Status, answeredAt, cancellationToken);
                if (parent.Status == MisconceptionStatuses.Resolved) SetBoundary(cycle, parent);
            }

            if (recovery && parent.Status == MisconceptionStatuses.Active)
                Transition(parent, cycle, MisconceptionStatuses.Verifying, "First recovery evidence starts verification.", learningEvent, now);

            cycle.Evidences.Add(new MisconceptionEvidence
            {
                UserMisconception = parent, UserId = learningEvent.UserId, Cycle = cycle,
                QuestionId = learningEvent.QuestionId, LearningEvent = learningEvent,
                Type = supporting ? MisconceptionEvidenceTypes.Supporting : MisconceptionEvidenceTypes.Recovery,
                DetectedAt = now,
                Reason = supporting ? "Incorrect answer with authoritative concept mapping." : "Correct answer during verification with authoritative concept mapping.",
                MappingIdSnapshot = mapping.Id, MappingSourceSnapshot = mapping.Source,
                MappingConfidenceSnapshot = mapping.Confidence, MappingCreatedAtSnapshot = mapping.CreatedAt,
                ConceptNameSnapshot = mapping.Concept.Name, QuestionTextSnapshot = mapping.Question.QuestionText,
                QuestionApprovedSnapshot = mapping.Question.IsApproved, OutcomeSnapshot = learningEvent.Outcome,
            });
            AdvanceWatermark(parent, learningEvent);
            learningEvent.DiagnosisResult = DiagnosisReceiptResults.Applied;
            _repository.Touch(parent, now);

            if (supporting)
            {
                parent.LastDetectedAt = now;
                if ((parent.Status == MisconceptionStatuses.Pending || parent.Status == MisconceptionStatuses.Resolved) &&
                    await _repository.CountDistinctQuestionsUpToAsync(cycle, MisconceptionEvidenceTypes.Supporting, DistinctQuestionThreshold, cancellationToken) >= DistinctQuestionThreshold)
                {
                    Transition(parent, cycle, MisconceptionStatuses.Active, "Supporting evidence from two distinct questions in this cycle.", learningEvent, now);
                    parent.ResolvedAt = null;
                }
            }
            else if (await _repository.CountDistinctQuestionsUpToAsync(cycle, MisconceptionEvidenceTypes.Recovery, DistinctQuestionThreshold, cancellationToken) >= DistinctQuestionThreshold)
            {
                Transition(parent, cycle, MisconceptionStatuses.Resolved, "Recovery evidence from two distinct questions in this cycle.", learningEvent, now);
                parent.ResolvedAt = parent.LastEvidenceAnsweredAt;
                Close(cycle, MisconceptionStatuses.Resolved, "RECOVERY_CONFIRMED", parent.LastEvidenceAnsweredAt!.Value);
            }
        }
    }

    private static bool IsLate(UserMisconception parent, MisconceptionCycle? cycle, LearningEvent e, bool supporting, DateTime processingStartedAt)
    {
        var time = Utc(e.AnsweredAt);
        if (cycle == null)
            return parent.Status == MisconceptionStatuses.Resolved &&
                AtOrBeforeBoundary(e, parent.LastEvidenceAnsweredAt ?? parent.ResolvedAt, parent.LastEvidenceLearningEventId, parent.LastEvidenceLearningEvent);
        if (AtOrBeforeBoundary(e, cycle.EvidenceNotBefore, cycle.EvidenceBoundaryEventId, cycle.EvidenceBoundaryEvent)) return true;
        var start = Utc(cycle.StartedAt);
        if (time > start) return false;
        if (time == start)
        {
            var first = cycle.Evidences.Where(x => x.Id > 0).OrderBy(x => x.Id).FirstOrDefault()
                ?? cycle.Evidences.FirstOrDefault();
            if (CompareSessionSequence(e, first?.LearningEvent) is > 0) return false;
            if (e.Id <= 0 || first == null || first.LearningEventId <= 0 || e.Id > first.LearningEventId) return false;
        }
        if (!supporting) return true; // Recovery before the current cycle is never admitted.
        if (cycle.StatusAtStart == MisconceptionCycleStatuses.ReopenPending)
            return false; // Supporting after the previous resolution belongs to this reopen window.
        // A first-detection request already in flight when a competing writer created
        // cycle 1 must not lose its valid support on retry. A later replay gets no exemption.
        return !(cycle.CycleNumber == 1 && Utc(parent.CreatedAt) >= processingStartedAt);
    }

    private static bool AtOrBeforeBoundary(LearningEvent e, DateTime? boundary, int? boundaryId, LearningEvent? boundaryEvent)
    {
        if (!boundary.HasValue) return false;
        var comparison = Utc(e.AnsweredAt).CompareTo(Utc(boundary.Value));
        if (comparison == 0 && CompareSessionSequence(e, boundaryEvent) is int sequenceComparison)
            return sequenceComparison <= 0;
        return comparison < 0 || comparison == 0 && e.Id > 0 && boundaryId > 0 && e.Id <= boundaryId;
    }

    private static void AdvanceWatermark(UserMisconception parent, LearningEvent e)
    {
        var time = Utc(e.AnsweredAt);
        var sequence = CompareSessionSequence(e, parent.LastEvidenceLearningEvent);
        if (!parent.LastEvidenceAnsweredAt.HasValue || time > Utc(parent.LastEvidenceAnsweredAt.Value) ||
            time == Utc(parent.LastEvidenceAnsweredAt.Value) &&
                (sequence.HasValue ? sequence > 0 : e.Id == 0 || !parent.LastEvidenceLearningEventId.HasValue || e.Id > parent.LastEvidenceLearningEventId))
        {
            parent.LastEvidenceAnsweredAt = time;
            parent.LastEvidenceLearningEvent = e;
            if (e.Id > 0) parent.LastEvidenceLearningEventId = e.Id;
        }
    }

    private static int? CompareSessionSequence(LearningEvent e, LearningEvent? other) =>
        other?.SessionSequence is int previous && e.SessionSequence is int next &&
        (e.SessionId > 0 && e.SessionId == other.SessionId || e.Session != null && ReferenceEquals(e.Session, other.Session))
            ? next.CompareTo(previous) : null;

    private static void SetBoundary(MisconceptionCycle cycle, UserMisconception parent)
    {
        cycle.EvidenceNotBefore = parent.LastEvidenceAnsweredAt;
        cycle.EvidenceBoundaryEventId = parent.LastEvidenceLearningEventId;
        cycle.EvidenceBoundaryEvent = parent.LastEvidenceLearningEvent;
    }

    private static DateTime Utc(DateTime time) => time.Kind == DateTimeKind.Local
        ? time.ToUniversalTime() : DateTime.SpecifyKind(time, DateTimeKind.Utc);

    private async Task<MisconceptionCycle> OpenCycleAsync(UserMisconception parent, string status, DateTime now, CancellationToken cancellationToken)
    {
        var cycle = new MisconceptionCycle
        {
            UserMisconception = parent, CycleNumber = await _repository.GetNextCycleNumberAsync(parent, cancellationToken),
            Status = status, StatusAtStart = status, StartedAt = now,
        };
        parent.Cycles.Add(cycle);
        return cycle;
    }

    private static void Close(MisconceptionCycle cycle, string status, string reason, DateTime now)
    {
        cycle.Status = status;
        cycle.EndedAt = now;
        cycle.EndReason = reason;
    }

    private static void Transition(UserMisconception parent, MisconceptionCycle cycle, string to,
        string reason, LearningEvent trigger, DateTime now)
    {
        if (parent.Status == to) return;
        parent.Transitions.Add(new MisconceptionStateTransition
        {
            UserMisconception = parent, UserId = trigger.UserId, Cycle = cycle, FromState = parent.Status, ToState = to,
            Reason = reason, CreatedAt = now, LearningEvent = trigger,
        });
        parent.Status = to;
        cycle.Status = to;
    }

    /// <summary>Retry only optimistic conflicts or diagnosis uniqueness races, never arbitrary persistence errors.</summary>
    public static bool IsRetryableConflict(DbUpdateException exception) =>
        exception is DbUpdateConcurrencyException ||
        SqlServerWriteConflicts.IsUniqueViolation(exception,
            "IX_UserMisconceptions_UserId_ConceptId",
            "IX_MisconceptionCycles_UserMisconceptionId",
            "IX_MisconceptionCycles_UserMisconceptionId_CycleNumber",
            "IX_MisconceptionEvidence_LearningEventId_UserMisconceptionId",
            "IX_MisconceptionStateTransitions_UserMisconceptionId_LearningEventId_ToState");
}
