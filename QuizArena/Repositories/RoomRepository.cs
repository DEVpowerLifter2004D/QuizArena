using Microsoft.EntityFrameworkCore;
using QuizArena.Models;
using System.Collections.Generic;
using System.Threading.Tasks;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Data;
namespace QuizArena.Interfaces
{
    public class RoomRepository : IRoomRepository
    {
        private readonly AppDbContext _context;

        public RoomRepository(AppDbContext context)
        {
            _context = context;
        }


        public async Task<Room> CreateRoomAsync(Room room)
        {
            _context.Rooms.Add(room);
            await _context.SaveChangesAsync();
            return room;
        }

        public async Task<Room> GetRoomByIdAsync(int roomId)
        {
            var room = await _context.Rooms
                .Include(r => r.Host)
                .Include(r => r.QuizSet)
                .Include(r => r.Players).ThenInclude(p => p.User)
                .Include(r => r.PlayerAnswers)  // ← THÊM DÒNG NÀY
                .FirstOrDefaultAsync(r => r.Id == roomId);

            if (room == null) throw new NotFoundException(roomId.ToString(), "Room");
            return room;
        }

        // Tương tự cho GetRoomByCodeAsync
        public async Task<Room> GetRoomByCodeAsync(string roomCode)
        {
            var room = await _context.Rooms
                .Include(r => r.Host)
                .Include(r => r.QuizSet)
                .Include(r => r.Players).ThenInclude(p => p.User)
                .Include(r => r.PlayerAnswers)  // ← THÊM DÒNG NÀY
                .FirstOrDefaultAsync(r => r.RoomCode == roomCode);

            if (room == null) throw new NotFoundException(roomCode, "Room");
            return room;
        }

        public async Task UpdateRoomAsync(Room room)
        {
            _context.Rooms.Update(room);
            await _context.SaveChangesAsync();
        }



        public async Task<List<Room>> GetOpenRoomsAsync()
        {
            return await _context.Rooms
                .Include(r => r.Host)
                .Include(r => r.QuizSet)
                .Include(r => r.Players).ThenInclude(p => p.User)
                .Where(r => r.Status == "Waiting" && r.IsPublic)
                .ToListAsync();
        }

        public async Task AddPlayerToRoomAsync(RoomPlayer roomPlayer)
        {
            _context.RoomPlayers.Add(roomPlayer);
            await _context.SaveChangesAsync();
        }

        public async Task<List<RoomPlayer>> GetPlayersInRoomAsync(int roomId)
        {
            return await _context.RoomPlayers
                .Include(p => p.User)
                .Where(p => p.RoomId == roomId)
                .ToListAsync();
        }

        public async Task<RoomPlayer?> GetRoomPlayerAsync(int roomId, int userId)
        {
            return await _context.RoomPlayers.FirstOrDefaultAsync(p => p.RoomId == roomId && p.UserId == userId);
        }

        public async Task<bool> IsPlayerInRoomAsync(int roomId, int userId)
        {
            return await _context.RoomPlayers
                .AnyAsync(p => p.RoomId == roomId && p.UserId == userId);
        }

        public async Task TogglePlayerReadyAsync(int roomId, int userId, bool isReady)
        {
            var player = await _context.RoomPlayers
                .FirstOrDefaultAsync(p => p.RoomId == roomId && p.UserId == userId)
                ?? throw new UnauthorizedException("Bạn không trong phòng này.");

            player.IsReady = isReady;
            await _context.SaveChangesAsync();
        }
        public async Task ValidateCategoryAsync(int categoryId)
        {
            var exists = await _context.Categories.AnyAsync(c => c.Id == categoryId);
            if (!exists)
            {
                throw new NotFoundException(categoryId.ToString(), "Category");
            }
        }


        public async Task UpdateUserAsync(User user)
        {
            _context.Users.Update(user);
            await _context.SaveChangesAsync();
        }


        public async Task<User> GetUserByIdAsync(int userId)
        {
            var user = await _context.Users.FindAsync(userId);
            if (user == null) throw new NotFoundException(userId.ToString(), "User");
            return user;
        }

        public async Task CreateResultAsync(Result result)
        {
            _context.Results.Add(result);
            await _context.SaveChangesAsync();
        }


        public async Task RemovePlayerFromRoomAsync(int roomId, int userId)
        {
            var player = await _context.RoomPlayers
                .FirstOrDefaultAsync(p => p.RoomId == roomId && p.UserId == userId);

            if (player != null)
            {
                _context.RoomPlayers.Remove(player);
                await _context.SaveChangesAsync();
            }
        }

        public async Task KickUserFromRoomAsync(int roomId, int userId)
        {
            var player = await _context.RoomPlayers
                .FirstAsync(p => p.RoomId == roomId && p.UserId == userId);
            if (player != null)
            {
                _context.RoomPlayers.Remove(player);
                await _context.SaveChangesAsync();
            }
        }

        public async Task<string?> GetRoomStatusAsync(int roomId)
        {
            return await _context.Rooms
                .AsNoTracking()
                .Where(r => r.Id == roomId)
                .Select(r => r.Status)
                .FirstOrDefaultAsync();
        }

        public async Task<int> CountPlayersInRoomAsync(int roomId)
        {
            return await _context.RoomPlayers
                .AsNoTracking()
                .CountAsync(p => p.RoomId == roomId);
        }
    }
}