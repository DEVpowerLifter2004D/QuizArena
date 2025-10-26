using QuizArena.Models;

namespace QuizArena.Interfaces
{
    public interface IRoomRepository
    {
        Task<Room> CreateRoomAsync(Room room);
        Task<Room> GetRoomByIdAsync(int roomId);
        Task<Room> GetRoomByCodeAsync(string roomCode);
        Task UpdateRoomAsync(Room room);
        Task<List<Room>> GetRoomsAsync(string? status);


        Task ValidateCategoryAsync(int categoryId); // Thêm phương thức
    }
}
