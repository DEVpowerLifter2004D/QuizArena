using QuizArena.Models;

namespace QuizArena.Interfaces
{
    public interface IQuizSetRepository
    {
        Task<List<QuizSet>> GetPublicQuizSetsAsync();
        Task<List<QuizSet>> GetQuizSetsByUserAsync(int userId);
        Task<QuizSet?> GetQuizSetByIdAsync(int id);
        Task<QuizSet?> GetQuizSetDetailAsync(int id); // Include Questions
        Task<QuizSet> CreateQuizSetAsync(QuizSet quizSet);
        Task UpdateQuizSetAsync(QuizSet quizSet);
        Task DeleteQuizSetAsync(int id);
    }
}
