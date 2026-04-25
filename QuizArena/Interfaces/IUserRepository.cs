
using QuizArena.Models;
namespace QuizArena.Interfaces
{
    public interface IUserRepository
    {
        Task<User> GetByIdAsync(int id);
        Task<User> GetByEmailAsync(string email);
        Task<User> GetByUsernameAsync(string username);
        Task AddAsync(User user);
        Task UpdateAsync(User user);
        Task<bool> ExistsByEmailAsync(string email);
        Task AddResetTokenAsync(PasswordResetToken token);
        Task<PasswordResetToken> GetResetTokenAsync(string token);
        Task UpdateResetTokenAsync(PasswordResetToken token);
        Task<IQueryable<Result>> GetGameHistoryQueryAsync(int userId);


        //Task<int> GetHigherScoreCountAsync(int userScoreTotal);
        //Task<int> GetSameScoreHigherRankCountAsync(int userScoreTotal, int userId);
    }
}
