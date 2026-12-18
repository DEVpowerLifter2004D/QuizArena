using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    public interface IStudySessionService
    {
        /// <summary>
        /// Persists one finished solo session (LEARN / TEST / EXAM) with server-side grading.
        /// Idempotent on <see cref="FinishStudySessionRequestDto.ClientKey"/>.
        /// </summary>
        Task<StudySessionResultDto> FinishSessionAsync(int userId, FinishStudySessionRequestDto request, CancellationToken cancellationToken = default);

        /// <summary>Read-only persisted session totals for one learner.</summary>
        Task<StudySessionSummaryDto> GetSummaryAsync(int userId, CancellationToken cancellationToken = default);
    }
}
