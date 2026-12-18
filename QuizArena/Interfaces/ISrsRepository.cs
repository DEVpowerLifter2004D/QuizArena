using QuizArena.DTOs;
using QuizArena.Models;

namespace QuizArena.Interfaces
{
    public interface ISrsRepository : IMasteryRepository
    {
        // --- UserReviewState ---

        /// <summary>
        /// Gets UserReviewState by UserId + QuestionId. Returns null if none exists yet.
        /// </summary>
        Task<UserReviewState?> GetByUserAndQuestionAsync(int userId, int questionId, CancellationToken cancellationToken = default);

        /// <summary>
        /// Adds a new UserReviewState (when no record exists yet).
        /// </summary>
        Task AddAsync(UserReviewState state, CancellationToken cancellationToken = default);

        /// <summary>
        /// Updates an existing UserReviewState (uses RowVersion as optimistic concurrency token).
        /// </summary>
        Task UpdateAsync(UserReviewState state, CancellationToken cancellationToken = default);

        /// <summary>
        /// Gets all review states for a user, joined with Question, ordered by NextReviewAt.
        /// Used by GET /api/srs/due.
        /// </summary>
        Task<List<(UserReviewState State, Question Question)>> GetUserReviewStatesAsync(int userId, CancellationToken cancellationToken = default);

        /// <summary>
        /// Saves all changes to the DB (within the same transaction as the caller).
        /// </summary>

        Task<int> GetNextReviewAttemptAsync(int userId, int questionId, CancellationToken cancellationToken = default);

        // --- Question (eligibility) ---

        /// <summary>
        /// Gets a question by id (no tracking) for eligibility checks.
        /// </summary>
        Task<Question?> GetQuestionByIdAsync(int questionId, CancellationToken cancellationToken = default);

        /// <summary>
        /// Loads an approved question with its answer options only when the given user
        /// tracks it in their own review queue. Read-only (no tracking, no writes).
        /// Used by GET /api/srs/due/{questionId}/question.
        /// </summary>
        Task<Question?> GetReviewQuestionContentAsync(int userId, int questionId, CancellationToken cancellationToken = default);

        // --- StudySession (SessionId FK for LearningEvent) ---

        /// <summary>
        /// Adds a short-lived StudySession to satisfy LearningEvent.SessionId (required FK).
        /// </summary>
        Task AddStudySessionAsync(StudySession session, CancellationToken cancellationToken = default);

        // --- LearningEvent (history + write) ---

        /// <summary>
        /// Adds a LearningEvent to the change tracker.
        /// </summary>
        Task AddLearningEventAsync(LearningEvent learningEvent, CancellationToken cancellationToken = default);

        /// <summary>
        /// Gets paged review history for a user from the LearningEvent stream.
        /// </summary>
        Task<(List<LearningEvent> Items, int TotalCount)> GetReviewHistoryAsync(
            int userId, int? questionId, DateTime? fromDate, DateTime? toDate,
            string? rating, int page, int pageSize, CancellationToken cancellationToken = default);

        // --- UserConceptMastery (derived, lightweight integration) ---

        /// <summary>
        /// Gets existing mastery rows for the given user + concept ids.
        /// </summary>
        Task<List<UserConceptMastery>> GetUserConceptMasteriesAsync(int userId, List<int> conceptIds, CancellationToken cancellationToken = default);

        // --- QuestionConcept (authoritative concept mapping for mastery) ---

        /// <summary>
        /// Gets authoritative (MANUAL/RULE) concept ids for a question.
        /// </summary>
        Task<List<int>> GetAuthoritativeConceptIdsForQuestionAsync(int questionId, CancellationToken cancellationToken = default);

        // --- Idempotency ---

        /// <summary>
        /// Looks up a previously processed idempotency record by UserId + Endpoint + Key.
        /// </summary>
        Task<SrsIdempotencyRecord?> GetIdempotencyRecordAsync(int userId, string endpoint, string key, CancellationToken cancellationToken = default);

        /// <summary>
        /// Adds a new idempotency record.
        /// </summary>
        Task AddIdempotencyRecordAsync(SrsIdempotencyRecord record, CancellationToken cancellationToken = default);

        Task<(List<SrsDueReviewDto> Items, int TotalCount)> GetDuePageAsync(int userId, DateTime now, int offset, int size, CancellationToken cancellationToken = default);
        Task<List<UserReviewState>> GetReviewStatesAsync(int userId, int[] questionIds, CancellationToken cancellationToken = default);
        Task<HashSet<int>> GetEligibleQuestionIdsAsync(int[] questionIds, CancellationToken cancellationToken = default);

        // --- Statistics ---

        /// <summary>
        /// Aggregates SRS statistics for a user from LearningEvent + UserReviewState.
        /// </summary>
        Task<SrsStatisticsAggregate> GetStatisticsAsync(int userId, CancellationToken cancellationToken = default);

        /// <summary>
        /// Counts the user's approved review questions that are due now. Used by the
        /// realtime notification publisher; one indexed aggregate, no tracking.
        /// </summary>
        Task<int> GetDueCountAsync(int userId, CancellationToken cancellationToken = default);
    }
}
