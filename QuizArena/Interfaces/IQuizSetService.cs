using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    public interface IQuizSetService
    {
        Task<List<QuizSetDto>> GetPublicQuizSetsAsync();
        Task<List<QuizSetDto>> GetQuizSetsByUserAsync(int userId);
        Task<CursorResult<QuizSetDto>> GetPublicQuizSetsCursorAsync(int? cursor, int limit);
        Task<CursorResult<QuizSetDto>> GetQuizSetsByUserCursorAsync(int userId, int? cursor, int limit);
        Task<CursorResult<QuestionDto>> GetQuestionsByQuizSetCursorAsync(int quizSetId, int? cursor, int limit);
        // Phase 1 governance overload: approvedOnly filters drafts for learning/public reads.
        // (Overloads — not optional parameters — so Moq expression trees in existing tests keep compiling.)
        Task<CursorResult<QuestionDto>> GetQuestionsByQuizSetCursorAsync(int quizSetId, int? cursor, int limit, bool approvedOnly);
        Task<QuizSetDetailDto> GetQuizSetDetailAsync(int id);
        Task<QuizSetDetailDto> GetQuizSetDetailAsync(int id, bool approvedOnly);
        Task<QuizSetDto> CreateQuizSetAsync(CreateQuizSetDto dto, int userId);
        Task<QuizSetDto> UpdateQuizSetAsync(int id, UpdateQuizSetDto dto, int userId);
        Task DeleteQuizSetAsync(int id, int userId);
        Task<QuizSetDto> GetQuizSetByIdAsync(int id);
        // Phase 2F: lightweight existence check (no Includes) for QuizSet-scoped reads.
        Task<bool> QuizSetExistsAsync(int id);

        /// <summary>
        /// Adds a question to a quiz set. Ownership check is enforced here
        /// (business logic), not in the controller.
        /// </summary>
        Task<QuestionDto> AddQuestionToQuizSetAsync(int quizSetId, QuestionDto questionDto, int userId);
    }
}
