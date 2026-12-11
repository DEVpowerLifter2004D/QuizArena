using QuizArena.Models;

namespace QuizArena.Interfaces
{
    public interface IPlayerAnswerRepository
    {
        Task CreateAnswerAsync(PlayerAnswer answer);
        Task<List<PlayerAnswer>> GetAnswersByRoomAndUserAsync(int roomId, int userId);
        Task<List<PlayerAnswer>> GetAnswersByRoomAndUserWithQuestionAsync(int roomId, int userId);
    }
}
