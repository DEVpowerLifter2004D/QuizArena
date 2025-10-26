using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    public interface IRoomService
    {
        Task<RoomDto> CreateRoomAsync(RoomDto roomDto, int hostId);
        Task<RoomDto> JoinRoomAsync(string roomCode, int playerId);
        Task<RoomDto> StartRoomAsync(int roomId, int userId);
        Task<RoomDto> EndRoomAsync(int roomId, int userId);
        Task<RoomDto> GetRoomAsync(int roomId);
        Task<List<RoomDto>> GetRoomsAsync(string? status);
    }
}
