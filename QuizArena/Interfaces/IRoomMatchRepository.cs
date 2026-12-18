using QuizArena.Models;

namespace QuizArena.Interfaces
{
    public sealed record FinalPlayerResult(int UserId, int TotalScore, int FinalRank, float AccuracyRate);

    public sealed record PowerUpPersistResult(bool Applied, bool AlreadyUsed, string? EliminatedKeys, int? TargetQuestionId);

    /// <summary>
    /// Repository boundary for Room match lifecycle and transactional gameplay writes.
    /// Game service must never hold a scoped DbContext directly.
    /// </summary>
    public interface IRoomMatchRepository
    {
        Task<Room?> GetRoomWithPlayersAsync(int roomId);
        Task<Room?> GetRoomByCodeWithPlayersAsync(string roomCode);
        Task<List<Question>> GetApprovedQuestionsAsync(int quizSetId);
        Task<RoomMatch> StartMatchAsync(Room room, IReadOnlyList<Question> questions, int timePerQuestion, DateTime startedAt);
        Task<List<RoomQuestion>> GetFrozenQuestionsForMatchAsync(Guid matchId);
        Task<RoomMatch?> GetActiveMatchAsync(int roomId);
        Task<RoomMatch?> GetLatestMatchAsync(int roomId);
        Task<RoomMatch?> GetMatchByIdAsync(Guid matchId);

        /// <summary>Fresh participant ids, read under the room lock at start.</summary>
        Task<List<int>> GetPlayerUserIdsAsync(int roomId);
        Task<List<PlayerAnswer>> GetAnswersAsync(Guid matchId, int? userId = null);
        Task<PlayerAnswer?> GetAnswerAsync(Guid matchId, int userId, int questionId);
        Task AddAnswerAsync(int roomId, int userId, PlayerAnswer answer, int pointsToAdd);
        Task AddTimeoutAnswersAsync(int roomId, Guid matchId, int questionId, int questionIndex, IReadOnlyCollection<int> userIds, DateTime answeredAt);
        Task UpdateRoomQuestionIndexAsync(int roomId, int index);
        Task<PowerUpPersistResult> TryApplyFiftyFiftyAsync(int roomId, int userId, int questionId, string eliminatedKeys);
        Task<PowerUpPersistResult> TryApplyDoublePointsAsync(int roomId, int userId, int? targetQuestionId, DateTime activatedAt);
        Task<RoomPlayer?> GetRoomPlayerAsync(int roomId, int userId);
        Task FinishMatchAsync(Guid matchId, int roomId, IReadOnlyList<FinalPlayerResult> results, DateTime finishedAt);
        Task<List<Result>> GetResultsForMatchAsync(Guid matchId);
        Task<List<Result>> GetLatestResultsAsync(int roomId);
        Task<int> AbortActiveMatchesAsync(string reason, DateTime abortedAt);
        Task<int> AbortOrphanPlayingRoomsAsync(DateTime abortedAt);
        Task AbortMatchAsync(Guid matchId, string reason, DateTime abortedAt);
        Task UpdateConnectionStatusAsync(int roomId, int userId, string status, DateTime? disconnectedAt);
        Task ResetRoomForLobbyAsync(int roomId);
    }
}
