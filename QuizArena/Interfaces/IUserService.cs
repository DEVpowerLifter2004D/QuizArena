// Interfaces/IUserService.cs
using QuizArena.Dtos;
using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    public interface IUserService
    {
        Task SendVerificationCodeAsync(SendVerificationDto dto);
        Task<UserDto> RegisterAsync(RegisterDto dto);
        Task<(UserDto User, string Token)> LoginAsync(LoginDto dto);
        Task ForgotPasswordAsync(ForgotPasswordDto dto);
        Task ResetPasswordWithTokenAsync(ForgotPasswordResetDto dto);   // forgot flow
        Task ResetPasswordAsync(ResetPasswordDto dto);                   // change password flow
        Task<bool> ValidateResetTokenAsync(string token);
        Task<UserProfileDto> GetUserProfileAsync(int userId);
        Task<List<GameHistoryDto>> GetGameHistoryAsync(int userId, int page, int size);
        Task<UserProfileDto> UpdateProfileAsync(int userId, UpdateProfileDto dto);
        Task ChangePasswordAsync(int userId, ChangePasswordDto dto);
        Task<UserProfileDto> UpdateAvatarAsync(int userId, string? avatarUrl);
        Task<UserDto> GetByEmailAsync(string email);
    }
}