using QuizArena.Models;

namespace QuizArena.Interfaces
{
    public interface IRoomRepository
    {
        Task<Room> CreateRoomAsync(Room room);
        Task<Room> GetRoomByIdAsync(int roomId);
        Task<Room> GetRoomByCodeAsync(string roomCode);
        Task UpdateRoomAsync(Room room);
        Task<List<Room>> GetOpenRoomsAsync(); // THAY GetRoomsAsync để chỉ lấy Open/Public
        Task AddPlayerToRoomAsync(RoomPlayer roomPlayer); // THÊM
        Task<List<RoomPlayer>> GetPlayersInRoomAsync(int roomId); // THÊM
        Task<RoomPlayer?> GetRoomPlayerAsync(int roomId, int userId); // THÊM
        Task<bool> IsPlayerInRoomAsync(int roomId, int userId);
        Task TogglePlayerReadyAsync(int roomId, int userId, bool isReady);
        Task RemovePlayerFromRoomAsync(int roomId, int userId); // THÊM nếu cần leave
        Task ValidateCategoryAsync(int categoryId); // Thêm phương thức


        Task UpdateUserAsync(User user);

        Task<User> GetUserByIdAsync(int userId);
        Task CreateResultAsync(Result result);

        Task KickUserFromRoomAsync(int roomId, int userId);

        /// <summary>Fresh read (never a stale tracked entity) used under locks.</summary>
        Task<string?> GetRoomStatusAsync(int roomId);

        /// <summary>Fresh membership count used under locks.</summary>
        Task<int> CountPlayersInRoomAsync(int roomId);

    }
}
