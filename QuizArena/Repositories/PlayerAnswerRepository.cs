using Microsoft.EntityFrameworkCore;
using QuizArena.Interfaces;
using QuizArena.Models;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace QuizArena.Data
{
    public class PlayerAnswerRepository : IPlayerAnswerRepository
    {
        private readonly AppDbContext _context;

        public PlayerAnswerRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task CreateAnswerAsync(PlayerAnswer answer)
        {
            _context.PlayerAnswers.Add(answer);
            await _context.SaveChangesAsync();
        }

        public async Task<List<PlayerAnswer>> GetAnswersByRoomAndUserAsync(int roomId, int userId)
        {
            return await _context.PlayerAnswers
                .Where(pa => pa.RoomId == roomId && pa.UserId == userId)
                .ToListAsync();
        }

        public async Task<List<PlayerAnswer>> GetAnswersByRoomAndUserWithQuestionAsync(int roomId, int userId)
        {
            return await _context.PlayerAnswers
                .Where(pa => pa.RoomId == roomId && pa.UserId == userId)
                .Include(pa => pa.Question).ThenInclude(q => q.Options)
                .OrderBy(pa => pa.AnsweredAt)
                .ToListAsync();
        }
    }
}