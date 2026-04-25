using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    public interface IQuestionService
    {
        Task<QuestionDto> CreateQuestionAsync(QuestionDto questionDto);
        Task<List<QuestionDto>> GetAllQuestionsAsync();
        Task<List<QuestionDto>> GetQuestionsByCategoryAsync(int categoryId);
        Task<QuestionDto> UpdateQuestionAsync(int questionId, QuestionDto questionDto, int userId); // Đã đúng
        Task DeleteQuestionAsync(int questionId, int userId);

            
        //Task<List<QuestionDto>> GetRandomQuestionsByUserAsync(int userId, int categoryId, int count);


        Task<List<QuestionDto>> GetRandomQuestionsAsync(int? categoryId, int? difficulty, int count);
    }
}