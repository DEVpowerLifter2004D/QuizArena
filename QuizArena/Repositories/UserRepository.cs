// Repositories/UserRepository.cs
using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Repositories
{
    public class UserRepository : IUserRepository
    {
        private readonly AppDbContext _context;
        public UserRepository(AppDbContext context) => _context = context;

        public async Task<User?> GetByIdAsync(int id)
            => await _context.Users.FindAsync(id);

        public async Task<User?> GetByEmailAsync(string email)
            => await _context.Users.FirstOrDefaultAsync(u => u.Email == email);

        public async Task<User?> GetByUsernameAsync(string username)
            => await _context.Users.FirstOrDefaultAsync(u => u.Username == username);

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
            => await _context.Users.AnyAsync(u => u.Email == email);

        public async Task<bool> ExistsByUsernameAsync(string username)
            => await _context.Users.AnyAsync(u => u.Username == username);

        // ── Password Reset ──────────────────────────────────────────
        public async Task AddResetTokenAsync(PasswordResetToken token)
        {
            await _context.PasswordResetTokens.AddAsync(token);
            await _context.SaveChangesAsync();
        }

        public async Task<PasswordResetToken?> GetResetTokenAsync(string token)
            => await _context.PasswordResetTokens
                .FirstOrDefaultAsync(t => t.Token == token && !t.IsUsed && t.ExpiryDate > DateTime.UtcNow);

        public async Task UpdateResetTokenAsync(PasswordResetToken token)
        {
            _context.PasswordResetTokens.Update(token);
            await _context.SaveChangesAsync();
        }

        // ── Email Verification ───────────────────────────────────────
        public async Task AddVerificationCodeAsync(EmailVerification verification)
        {
            await _context.EmailVerifications.AddAsync(verification);
            await _context.SaveChangesAsync();
        }

        public async Task<EmailVerification?> GetVerificationCodeAsync(string email, string code)
            => await _context.EmailVerifications
                .FirstOrDefaultAsync(v =>
                    v.Email == email &&
                    v.Code == code &&
                    !v.IsUsed &&
                    v.ExpiryDate > DateTime.UtcNow);

        public async Task InvalidateVerificationCodesAsync(string email)
        {
            var codes = await _context.EmailVerifications
                .Where(v => v.Email == email && !v.IsUsed)
                .ToListAsync();

            codes.ForEach(c => c.IsUsed = true);
            await _context.SaveChangesAsync();
        }

        // ── Misc ─────────────────────────────────────────────────────
        public async Task<string> GetUsernameByIdAsync(int userId)
            => await _context.Users
                .Where(u => u.Id == userId)
                .Select(u => u.Username)
                .FirstOrDefaultAsync() ?? "Unknown";

        public async Task<int> GetTotalScoreAsync(int userId)
            => await _context.Results
                .Where(r => r.UserId == userId)
                .SumAsync(r => (int?)r.TotalScore) ?? 0;

        public Task<IQueryable<Result>> GetGameHistoryQueryAsync(int userId)
        {
            return Task.FromResult(
                _context.Results
                    .Where(r => r.UserId == userId)
                    .Include(r => r.Room).ThenInclude(room => room.QuizSet)
                    .Include(r => r.Room).ThenInclude(room => room.Players)
                    .Include(r => r.Room).ThenInclude(room => room.Results)
                    .OrderByDescending(r => r.FinishedAt)
                    .AsQueryable()
            );
        }


        public async Task<List<User>> GetAllUsersAsync()
        {
            return await _context.Users
                .Include(u => u.Results)
                .ThenInclude(r => r.Room)
                .ThenInclude(room => room.QuizSet)
                .ToListAsync();
        }


    }
}