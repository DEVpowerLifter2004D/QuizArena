using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    public interface IQuestionService
    {
        Task<QuestionDto> CreateQuestionAsync(QuestionDto questionDto);
        Task<PagedResult<QuestionDto>> GetQuestionsAsync(QuestionQuery query);
        Task<List<QuestionDto>> GetQuestionsByCategoryAsync(int categoryId);
        Task<CursorResult<QuestionDto>> GetQuestionsByQuizSetCursorAsync(int quizSetId, int? cursor, int limit, bool approvedOnly);
        Task<QuestionDto> UpdateQuestionAsync(int questionId, QuestionDto questionDto, int userId);
        Task DeleteQuestionAsync(int questionId, int userId);
        Task<List<QuestionDto>> GetRandomQuestionsAsync(int? categoryId, int? difficulty, int count);
        // Phase 1 governance: admin-only approval workflow.
        Task<QuestionDto> ApproveQuestionAsync(int questionId, int adminUserId, bool isAdmin);
        Task<QuestionDto> RejectQuestionAsync(int questionId, int adminUserId, bool isAdmin);
    }
}