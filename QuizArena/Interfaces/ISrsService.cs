using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    public interface ISrsService
    {
        /// <summary>
        /// Processes one SRS review for a question: validates the rating, runs the SM-2
        /// scheduler, updates UserReviewState, writes a LearningEvent, and integrates
        /// UserConceptMastery — all atomically. UserId comes from authentication only.
        /// </summary>
        /// <param name="request">Client-submitted questionId + rating.</param>
        /// <param name="userId">Authenticated user id (from Claims).</param>
        /// <param name="idempotencyKey">Optional Idempotency-Key header value.</param>
        Task<SubmitSrsReviewResponse> ProcessReviewAsync(SubmitSrsReviewRequest request, int userId, string? idempotencyKey, CancellationToken cancellationToken = default);

        // --- Read-side ---

        /// <summary>Gets paged due reviews for a user.</summary>
        Task<(List<DTOs.SrsDueReviewDto> Items, int TotalCount)> GetDueReviewsAsync(int userId, int page, int pageSize, CancellationToken cancellationToken = default);

        /// <summary>
        /// Gets the approved content (options, correct answers, explanation, image) of one
        /// question that belongs to the caller's own SRS review queue. Returns null when the
        /// question is missing, unapproved or not tracked by this user. Performs no writes.
        /// </summary>
        Task<DTOs.QuestionDto?> GetDueQuestionContentAsync(int userId, int questionId, CancellationToken cancellationToken = default);

        /// <summary>Gets review state for a single question. Returns null if none exists.</summary>
        Task<DTOs.GetReviewStateResponse?> GetReviewStateAsync(int userId, int questionId, CancellationToken cancellationToken = default);

        /// <summary>Gets paged review history from the LearningEvent stream.</summary>
        Task<(List<DTOs.SrsReviewHistoryDto> Items, int TotalCount)> GetReviewHistoryAsync(
            int userId, int? questionId, DateTime? fromDate, DateTime? toDate,
            string? rating, int page, int pageSize, CancellationToken cancellationToken = default);

        /// <summary>Gets SRS statistics for a user.</summary>
        Task<DTOs.GetReviewStatisticsResponse> GetStatisticsAsync(int userId, CancellationToken cancellationToken = default);
    }
}
