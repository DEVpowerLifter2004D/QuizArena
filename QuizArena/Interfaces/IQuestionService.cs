using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    public interface IQuestionService
    {
        Task<QuestionDto> CreateQuestionAsync(QuestionDto questionDto);
        Task<PagedResult<QuestionDto>> GetQuestionsAsync(QuestionQuery query);
        Task<List<QuestionDto>> GetQuestionsByCategoryAsync(int categoryId);
        Task<QuestionDto> UpdateQuestionAsync(int questionId, QuestionDto questionDto, int userId);
        Task DeleteQuestionAsync(int questionId, int userId);
        Task<List<QuestionDto>> GetRandomQuestionsAsync(int? categoryId, int? difficulty, int count);
    }
}