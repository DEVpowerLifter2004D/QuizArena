using QuizArena.DTOs;

public interface IRoomService
{
    Task<RoomDto> CreateRoomAsync(CreateRoomRequestDto dto, int hostId);
    Task<RoomDto> JoinRoomAsync(string roomCode, int playerId);
    Task<RoomDto> LeaveRoomAsync(int roomId, int playerId); // THÊM
    Task<RoomDto> StartGameAsync(int roomId, int hostId);
    Task<RoomDto> GetRoomAsync(int roomId);
    Task<List<RoomDto>> GetOpenRoomsAsync();
    Task SubmitAnswerAsync(int roomId, int userId, PlayerAnswerDto answerDto);
}