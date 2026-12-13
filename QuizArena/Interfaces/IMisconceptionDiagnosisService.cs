using QuizArena.Models;

namespace QuizArena.Interfaces;

/// <summary>Owns every lifecycle write. No client-supplied correctness is accepted.</summary>
public interface IMisconceptionDiagnosisService
{
    /// <summary>Stages diagnosis in the caller's DbContext; caller commits atomically and retries the whole unit on conflict.</summary>
    Task StageAsync(LearningEvent learningEvent);
    Task StageAsync(LearningEvent learningEvent, CancellationToken cancellationToken);
    Task StageBatchAsync(IReadOnlyList<LearningEvent> learningEvents, DateTime? processingStartedAt, CancellationToken cancellationToken);
    Task ProcessAsync(int learningEventId, CancellationToken cancellationToken);
    /// <summary>Stages a server-canonical session batch and loads authoritative mappings once.</summary>
    Task StageBatchAsync(IReadOnlyList<LearningEvent> learningEvents, DateTime? processingStartedAt = null);
    /// <summary>Processes an existing event in an otherwise clean unit of work, with at most three commit attempts.</summary>
    Task ProcessAsync(int learningEventId);
}
