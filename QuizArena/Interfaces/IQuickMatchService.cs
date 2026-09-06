using QuizArena.DTOs;

namespace QuizArena.Services
{
    public interface IQuickMatchService
    {
        Task JoinQueueAsync(int userId, int topicId);
        Task LeaveQueueAsync(int userId);
        Task HandleDisconnectAsync(int userId);

        Task<QuickMatchAnswerResultPayload?> SubmitAnswerAsync(
            int userId, Guid matchId, int questionIndex,
            string? chosenOptionKey, int secondsLeft, int timeSpent);

        Task RequestRematchAsync(int userId, Guid matchId);
        Task CancelRematchAsync(int userId, Guid matchId);
        Task SendQuickChatAsync(int userId, Guid matchId, string message);
        Task LeaveMatchAsync(int userId, Guid matchId);

        Task<QuickMatchProfileDto> GetProfileAsync(int userId);
        Task<List<QuickMatchTopicDto>> GetTopicsAsync();
        Task<QuickMatchRecoveryPayload?> RecoverMatchAsync(int userId);
    }
}