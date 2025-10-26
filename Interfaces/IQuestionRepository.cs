using System.Collections.Generic;
using System.Threading.Tasks;
using QuizArena.Models;

namespace QuizArena.Interfaces
{
    public interface IQuestionRepository
    {
        Task<Question> CreateQuestionAsync(Question question);
        Task<List<Question>> GetAllQuestionsAsync();
        Task<List<Question>> GetQuestionsByCategoryAsync(int categoryId);
        Task<bool> CategoryExistsAsync(int categoryId);
        Task<Question> GetQuestionByIdAsync(int questionId); // Thêm
        Task UpdateQuestionAsync(Question question); // Thêm
        Task DeleteQuestionAsync(int questionId); // Thêm
        Task<List<Question>> GetRandomQuestionsAsync(int? categoryId, int? difficulty, int count); // Thêm

    }
}