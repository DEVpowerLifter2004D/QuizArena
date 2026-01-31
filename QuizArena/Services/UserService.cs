using QuizArena.Interfaces;
using QuizArena.Dtos;
using AutoMapper;
  
using
    QuizArena.Models;
using Microsoft.IdentityModel.Tokens;
using QuizArena.DTOs;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.EntityFrameworkCore;

namespace QuizArena.Services
{
    public class UserService : IUserService
    {
        private readonly IUserRepository _userRepository;
        private readonly IMapper _mapper;
        private readonly IConfiguration _configuration;
        private readonly IEmailService _emailService;

        public UserService(IUserRepository userRepository, IMapper mapper, IConfiguration configuration, IEmailService emailService)
        {
            _userRepository = userRepository;
            _mapper = mapper;
            _configuration = configuration;
            _emailService = emailService;
        }

        public async Task<UserDto> RegisterAsync(RegisterDto registerDto)
        {
            if (await _userRepository.ExistsByEmailAsync(registerDto.Email))
            {
                throw new Exception("Email already in use");
            }

            var user = _mapper.Map<User>(registerDto);
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(registerDto.Password);
            await _userRepository.AddAsync(user);
            return _mapper.Map<UserDto>(user);
        }

        public async Task<UserDto> GetByEmailAsync(string email)
        {
            var user = await _userRepository.GetByEmailAsync(email);
            return _mapper.Map<UserDto>(user);
        }

        public async Task<(UserDto User, string Token)> LoginAsync(LoginDto loginDto)
        {
            var user = await _userRepository.GetByUsernameAsync(loginDto.Username);
            if (user == null || !BCrypt.Net.BCrypt.Verify(loginDto.Password, user.PasswordHash))
            {
                throw new Exception("Invalid username or password");
            }

            var token = GenerateJwtToken(user);
            return (_mapper.Map<UserDto>(user), token);
        }

        public async Task ForgotPasswordAsync(ForgotPasswordDto forgotPasswordDto)
        {
            var user = await _userRepository.GetByEmailAsync(forgotPasswordDto.Email);
            if (user == null)
            {
                throw new Exception("User not found");
            }

            var token = Guid.NewGuid().ToString();
            var resetToken = new PasswordResetToken
            {
                UserId = user.Id,
                Token = token,
                ExpiryDate = DateTime.UtcNow.AddHours(1),
                IsUsed = false
            };

            await _userRepository.AddResetTokenAsync(resetToken);

            var frontendUrl = _configuration["FrontendUrl"] ?? "http://localhost:3000";
            var resetLink = $"{frontendUrl}/reset-password?token={token}";
            var emailBody = $"<h2>Reset Your Password</h2><p>Click <a href=\"{resetLink}\">here</a> to reset your password. This link expires in 1 hour.</p>";
            await _emailService.SendEmailAsync(user.Email, "Quiz Arena Password Reset", emailBody);
        }

        public async Task ResetPasswordAsync(ResetPasswordDto resetPasswordDto)
        {
            var resetToken = await _userRepository.GetResetTokenAsync(resetPasswordDto.Token);
            if (resetToken == null || resetToken.IsUsed || resetToken.ExpiryDate < DateTime.UtcNow)
            {
                throw new Exception("Invalid or expired reset token");
            }

            var user = await _userRepository.GetByIdAsync(resetToken.UserId);
            if (user == null)
            {
                throw new Exception("User not found");
            }

            if (resetPasswordDto.NewPassword != resetPasswordDto.ConfirmNewPassword)
            {
                throw new Exception("New password and confirm password do not match");
            }

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(resetPasswordDto.NewPassword);
            resetToken.IsUsed = true;

            await _userRepository.UpdateAsync(user);
            await _userRepository.UpdateResetTokenAsync(resetToken);
        }

        private string GenerateJwtToken(User user)
        {
            var claims = new[]
            {
                new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new Claim(ClaimTypes.Name, user.Username),
                new Claim(ClaimTypes.Email, user.Email)
            };

            var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_configuration["Jwt:Key"]));
            var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

            var token = new JwtSecurityToken(
                issuer: _configuration["Jwt:Issuer"],
                audience: _configuration["Jwt:Audience"],
                claims: claims,
                expires: DateTime.UtcNow.AddMinutes(double.Parse(_configuration["Jwt:ExpiryMinutes"])),
                signingCredentials: creds);

            return new JwtSecurityTokenHandler().WriteToken(token);
        }


        public async Task<bool> ValidateResetTokenAsync(string token)
        {
            var resetToken = await _userRepository.GetResetTokenAsync(token);
            if (resetToken == null || resetToken.IsUsed || resetToken.ExpiryDate < DateTime.UtcNow)
            {
                return false;
            }
            return true;
        }

        public async Task<UserProfileDto> GetUserProfileAsync(int userId)
        {
            var user = await _userRepository.GetByIdAsync(userId);
            if (user == null)
                throw new Exception("User not found"); // hoặc custom exception

            // Tính rank realtime
            var higherScoreCount = await _userRepository.GetHigherScoreCountAsync(user.ScoreTotal);
            var sameScoreHigherRankCount = await _userRepository.GetSameScoreHigherRankCountAsync(user.ScoreTotal, user.Id);
            var rank = higherScoreCount + sameScoreHigherRankCount + 1;

            return new UserProfileDto
            {
                Id = user.Id,                  // ← THÊM DÒNG NÀY (quan trọng nhất!)
                Username = user.Username,
                Email = user.Email,            // ← Sửa thành Email (chữ E hoa) để khớp property
                ScoreTotal = user.ScoreTotal,
                MatchesPlayed = user.MatchesPlayed,
                Wins = user.Wins,
                Rank = rank
            };
        }

        public async Task<List<GameHistoryDto>> GetGameHistoryAsync(int userId, int page, int size)
        {
            var query = await _userRepository.GetGameHistoryQueryAsync(userId);

            var results = await query
                .Skip((page - 1) * size)
                .Take(size)
                .ToListAsync();

            return _mapper.Map<List<GameHistoryDto>>(results);
        }
    }
}
