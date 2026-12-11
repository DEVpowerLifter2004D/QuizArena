using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    /// <summary>
    /// Server-authoritative Room gameplay engine. Registered as a singleton;
    /// database access goes through scoped repositories created from
    /// IServiceScopeFactory.
    /// </summary>
    public interface IRoomGameService
    {
        Task<MatchStartResultDto> StartMatchAsync(int roomId, int hostId);
        Task<SubmitAnswerResultDto> SubmitAnswerAsync(int roomId, int userId, SubmitAnswerCommand command);
        Task<RoomGameSnapshotDto> GetSnapshotAsync(int roomId, int userId);
        Task<RoomGameSnapshotDto> ReconnectAsync(string roomCode, int userId, string connectionId);
        Task<PowerUpResultDto> UseFiftyFiftyAsync(int roomId, int userId, int questionId);
        Task<PowerUpResultDto> UseDoublePointsAsync(int roomId, int userId, int questionId);

        Task HandleConnectedAsync(int roomId, int userId, string connectionId);
        Task HandleDisconnectedAsync(int roomId, int userId, string connectionId);
        Task HandleDisconnectedAsync(string connectionId);
        bool TryGetRoomForConnection(string connectionId, out int roomId, out int userId);

        Task ForceFinishAsync(int roomId);
        Task CleanupRoomAsync(int roomId);
    }
}
