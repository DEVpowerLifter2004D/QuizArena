using QuizArena.DTOs;

public interface IRoomService
{
    Task<ActiveRoomDto> GetMyActiveRoomAsync(int userId);
    Task<List<PlayerAnswerReviewDto>> GetMyAnswersAsync(int roomId, int userId, Guid? matchId = null);
    Task<List<GameResultDto>> GetResultsAsync(int roomId, int userId, Guid? matchId = null);
    Task FinishGameAsync(int roomId, int hostId);
    Task<RoomDto> CreateRoomAsync(CreateRoomRequestDto dto, int hostId);
    Task<RoomDto> JoinRoomAsync(string roomCode, int playerId);
    Task<RoomDto> LeaveRoomAsync(int roomId, int playerId);
    Task<RoomDto> StartGameAsync(int roomId, int hostId);
    Task<RoomDto> GetRoomAsync(int roomId);
    Task<RoomDto> GetRoomByCodeAsync(string roomCode);  // <-- THÊM DÒNG NÀY
    Task<List<QuestionForGameDto>> GetQuestionsForRoomAsync(int roomId, int userId);
    Task<List<RoomDto>> GetOpenRoomsAsync();
    Task SubmitAnswerAsync(int roomId, int userId, PlayerAnswerDto answerDto);

    Task HandlePlayerLeaveAsync(int roomId, int userId);
    Task<RoomDto> UpdateRoomSettingsAsync(int roomId, int userId, UpdateRoomSettingsDto dto);

    Task KickPlayerAsync(int roomId, int hostId, int playerId);
    Task<RoomDto> TransferHostAsync(int roomId, int currentHostId, int newHostId);
    Task<RoomDto> PromoteNextHostAsync(int roomId, int expectedHostId);
    Task<RoomDto> ToggleReadyAsync(int roomId, int userId, bool isReady);


    Task<RoomDto> ResetRoomAsync(int roomId, int userId);

}