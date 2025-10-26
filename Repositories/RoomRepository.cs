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
                .Include(r => r.Player2)
                .FirstOrDefaultAsync(r => r.Id == roomId);
            if (room == null)
            {
                throw new NotFoundException(roomId.ToString(), "Room");
            }
            return room;
        }

        public async Task<Room> GetRoomByCodeAsync(string roomCode)
        {
            var room = await _context.Rooms
                .Include(r => r.Host)
                .Include(r => r.Player2)
                .FirstOrDefaultAsync(r => r.RoomCode == roomCode);
            if (room == null)
            {
                throw new NotFoundException(roomCode, "Room");
            }
            return room;
        }

        public async Task UpdateRoomAsync(Room room)
        {
            _context.Rooms.Update(room);
            await _context.SaveChangesAsync();
        }

        public async Task<List<Room>> GetRoomsAsync(string? status)
        {
            var query = _context.Rooms
                .Include(r => r.Host)
                .Include(r => r.Player2)
                .AsQueryable();

            if (!string.IsNullOrEmpty(status))
            {
                query = query.Where(r => r.Status == status);
            }

            return await query.ToListAsync();
        }



        public async Task ValidateCategoryAsync(int categoryId)
        {
            var exists = await _context.Categories.AnyAsync(c => c.Id == categoryId);
            if (!exists)
            {
                throw new NotFoundException(categoryId.ToString(), "Category");
            }
        }
    }
}