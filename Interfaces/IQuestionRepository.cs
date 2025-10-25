using System.Collections.Generic;
using System.Threading.Tasks;
using QuizArena.Models;

namespace QuizArena.Data
{
    public interface IQuestionRepository
    {
        Task<Question> CreateQuestionAsync(Question question);
        Task<List<Question>> GetAllQuestionsAsync();
        Task<List<Question>> GetQuestionsByCategoryAsync(int categoryId);
        Task<bool> CategoryExistsAsync(int categoryId);
    }
}