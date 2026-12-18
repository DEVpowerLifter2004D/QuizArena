// Interfaces/IUserRepository.cs
using QuizArena.Models;

namespace QuizArena.Interfaces
{
    public interface IUserRepository
    {
        Task<User?> GetByIdAsync(int id);
        Task<User?> GetByEmailAsync(string email);
        Task<User?> GetByUsernameAsync(string username);
        Task AddAsync(User user);
        Task UpdateAsync(User user);
        Task<bool> ExistsByEmailAsync(string email);
        Task<bool> ExistsByUsernameAsync(string username);

        // Password reset
        Task AddResetTokenAsync(PasswordResetToken token);
        Task<PasswordResetToken?> GetResetTokenAsync(string token);
        Task UpdateResetTokenAsync(PasswordResetToken token);

        // Email verification
        Task AddVerificationCodeAsync(EmailVerification verification);
        Task<EmailVerification?> GetVerificationCodeAsync(string email, string code);
        Task InvalidateVerificationCodesAsync(string email);

        Task<string> GetUsernameByIdAsync(int userId);
        Task<IQueryable<Result>> GetGameHistoryQueryAsync(int userId);
        Task<int> GetTotalScoreAsync(int userId);


        Task<List<User>> GetAllUsersAsync();
    }
}