using QuizArena.Dtos;
using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    public interface IUserService
    {
        Task<UserDto> RegisterAsync (RegisterDto registerDto);

        Task<UserDto> GetByEmailAsync(string email);

        Task<(UserDto User, string Token)> LoginAsync(LoginDto loginDto);
        Task ForgotPasswordAsync(ForgotPasswordDto forgotPasswordDto);
        Task ResetPasswordAsync(ResetPasswordDto resetPasswordDto);


        Task<bool> ValidateResetTokenAsync(string token);


        Task<UserProfileDto> GetUserProfileAsync(int userId);
        Task<List<GameHistoryDto>> GetGameHistoryAsync(int userId, int page, int size);



    }
}
