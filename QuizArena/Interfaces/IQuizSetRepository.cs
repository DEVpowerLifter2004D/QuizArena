using QuizArena.DTOs;
using QuizArena.Models;

namespace QuizArena.Interfaces
{
    public interface IQuizSetRepository
    {
        Task<List<QuizSet>> GetPublicQuizSetsAsync();
        Task<List<QuizSet>> GetQuizSetsByUserAsync(int userId);
        Task<CursorResult<QuizSet>> GetPublicQuizSetsCursorAsync(int? cursor, int limit);
        Task<CursorResult<QuizSet>> GetQuizSetsByUserCursorAsync(int userId, int? cursor, int limit);
        Task<QuizSet?> GetQuizSetByIdAsync(int id);
        // Phase 2F: lightweight existence check (no Includes) for QuizSet-scoped reads.
        Task<bool> QuizSetExistsAsync(int id);        Task<QuizSet?> GetQuizSetDetailAsync(int id);
        Task<QuizSet> CreateQuizSetAsync(QuizSet quizSet);
        Task UpdateQuizSetAsync(QuizSet quizSet);
        Task DeleteQuizSetAsync(int id);
    }
}
