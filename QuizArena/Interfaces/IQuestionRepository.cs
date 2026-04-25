using QuizArena.Models;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace QuizArena.Interfaces
{
    public interface IQuestionRepository
    {
        Task<List<Question>> GetRandomQuestionsAsync(int categoryId, int count);
        Task<Question> CreateQuestionAsync(Question question);
        Task<List<Question>> GetAllQuestionsAsync();
        Task<List<Question>> GetQuestionsByCategoryAsync(int categoryId);
        Task<Question> GetQuestionByIdAsync(int questionId);
        Task UpdateQuestionAsync(Question question);
        Task DeleteQuestionAsync(int questionId);
        Task<bool> CategoryExistsAsync(int categoryId);

        //Task<List<Question>> GetRandomQuestionsByUserAsync(int userId, int categoryId, int count); // Thêm để lấy câu hỏi của user
        //Task<int> CountQuestionsByUserAsync(int userId, int categoryId); // Thêm để kiểm tra số câu hỏi

        Task<List<Question>> GetRandomQuestionsByCreatorAsync(int creatorId, int? categoryId, int count);
        Task<List<Question>> GetRandomQuestionsAsync(int? categoryId, int? difficulty, int count);
    }
}