using QuizArena;
using QuizArena.Interfaces;
using QuizArena.Data;
using QuizArena.Models;
using Microsoft.EntityFrameworkCore;
namespace QuizArena.Repositories
{
    public class UserRepository : IUserRepository
    {
        private readonly AppDbContext _context;

        public UserRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<User> GetByIdAsync(int id)
        {
            return await _context.Users.FindAsync(id);
        }

        public async Task<User> GetByEmailAsync(string email)
        {
            return await _context.Users.FirstOrDefaultAsync(u => u.Email == email);
        }

        public async Task<User> GetByUsernameAsync(string username)
        {
            return await _context.Users.FirstOrDefaultAsync(u => u.Username == username);
        }

        public async Task AddAsync(User user)
        {
            await _context.Users.AddAsync(user);
            await _context.SaveChangesAsync();
        }

        public async Task UpdateAsync(User user)
        {
            _context.Users.Update(user);
            await _context.SaveChangesAsync();
        }

        public async Task<bool> ExistsByEmailAsync(string email)
        {
            return await _context.Users.AnyAsync(u => u.Email == email);
        }

        public async Task AddResetTokenAsync(PasswordResetToken token)
        {
            await _context.PasswordResetTokens.AddAsync(token);
            await _context.SaveChangesAsync();
        }

        public async Task<PasswordResetToken> GetResetTokenAsync(string token)
        {
            return await _context.PasswordResetTokens.FirstOrDefaultAsync(t => t.Token == token && !t.IsUsed && t.ExpiryDate > DateTime.UtcNow)
                ?? throw new Exception("Invalid or expired reset token");
        }

        public async Task UpdateResetTokenAsync(PasswordResetToken token)
        {
            _context.PasswordResetTokens.Update(token);
            await _context.SaveChangesAsync();
        }


        public async Task<string> GetUsernameByIdAsync(int userId)
        {
            var user = await _context.Users
                .Where(u => u.Id == userId)
                .Select(u => u.Username)
                .FirstOrDefaultAsync();

            return user ?? "Unknown";
        }

        public Task<IQueryable<Result>> GetGameHistoryQueryAsync(int userId)
        {
            return Task.FromResult(
                _context.Results
                    .Where(r => r.UserId == userId)
                    .Include(r => r.Room)
                        .ThenInclude(room => room.QuizSet)  // ← THÊM DÒNG NÀY
                    .Include(r => r.Room)
                        .ThenInclude(room => room.Players)  // ← THÊM ĐỂ FIX totalPlayers
                        .Include(r => r.Room)
                        .ThenInclude(r => r.Results)
                    .OrderByDescending(r => r.FinishTime)
                    .AsQueryable()
            );
        }


        public async Task<int> GetHigherScoreCountAsync(int userScoreTotal)
        {
            return await _context.Users
                .CountAsync(u => u.ScoreTotal > userScoreTotal);
        }

        public async Task<int> GetSameScoreHigherRankCountAsync(int userScoreTotal, int userId)
        {
            return await _context.Users
                .CountAsync(u => u.ScoreTotal == userScoreTotal && u.Id < userId);
        }
    }
}
