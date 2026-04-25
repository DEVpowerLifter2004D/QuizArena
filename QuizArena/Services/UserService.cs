using AutoMapper;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using QuizArena.Dtos;
using QuizArena.DTOs;
using QuizArena.Interfaces;
using QuizArena.Models;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

namespace QuizArena.Services
{
    public class UserService : IUserService
    {
        private readonly IUserRepository _userRepository;
        private readonly IMapper _mapper;
        private readonly IConfiguration _configuration;
        private readonly IEmailService _emailService;

        public UserService(IUserRepository userRepository, IMapper mapper,
            IConfiguration configuration, IEmailService emailService)
        {
            _userRepository = userRepository;
            _mapper = mapper;
            _configuration = configuration;
            _emailService = emailService;
        }

        public async Task<UserDto> RegisterAsync(RegisterDto dto)
        {
            if (await _userRepository.ExistsByEmailAsync(dto.Email))
                throw new Exception("Email already in use");

            var user = _mapper.Map<User>(dto);
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password);
            // Role mac dinh la "User", khong can set rieng
            await _userRepository.AddAsync(user);
            return _mapper.Map<UserDto>(user);
        }

        public async Task<UserDto> GetByEmailAsync(string email)
            => _mapper.Map<UserDto>(await _userRepository.GetByEmailAsync(email));

        public async Task<(UserDto User, string Token)> LoginAsync(LoginDto dto)
        {
            var user = await _userRepository.GetByUsernameAsync(dto.Username);
            if (user == null || !BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash))
                throw new Exception("Invalid username or password");

            if (user.IsBanned)
                throw new Exception("Tai khoan bi khoa. Lien he admin de biet them chi tiet.");

            return (_mapper.Map<UserDto>(user), GenerateJwtToken(user));
        }

        public async Task ForgotPasswordAsync(ForgotPasswordDto dto)
        {
            var user = await _userRepository.GetByEmailAsync(dto.Email)
                ?? throw new Exception("User not found");

            var token = Guid.NewGuid().ToString();
            await _userRepository.AddResetTokenAsync(new PasswordResetToken
            {
                UserId = user.Id,
                Token = token,
                ExpiryDate = DateTime.UtcNow.AddHours(1),
                IsUsed = false
            });

            var frontendUrl = _configuration["FrontendUrl"] ?? "http://localhost:3000";
            var resetLink = $"{frontendUrl}/reset-password?token={token}";
            await _emailService.SendEmailAsync(user.Email, "Quiz Arena Password Reset",
                $"<h2>Reset Your Password</h2><p>Click <a href=\"{resetLink}\">here</a> to reset. Link expires in 1 hour.</p>");
        }

        public async Task ResetPasswordAsync(ResetPasswordDto dto)
        {
            var resetToken = await _userRepository.GetResetTokenAsync(dto.Token);
            if (resetToken == null || resetToken.IsUsed || resetToken.ExpiryDate < DateTime.UtcNow)
                throw new Exception("Invalid or expired reset token");

            var user = await _userRepository.GetByIdAsync(resetToken.UserId)
                ?? throw new Exception("User not found");

            if (dto.NewPassword != dto.ConfirmNewPassword)
                throw new Exception("Passwords do not match");

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
            resetToken.IsUsed = true;

            await _userRepository.UpdateAsync(user);
            await _userRepository.UpdateResetTokenAsync(resetToken);
        }

        public async Task<bool> ValidateResetTokenAsync(string token)
        {
            var resetToken = await _userRepository.GetResetTokenAsync(token);
            return resetToken != null && !resetToken.IsUsed && resetToken.ExpiryDate >= DateTime.UtcNow;
        }

        public async Task<UserProfileDto> GetUserProfileAsync(int userId)
        {
            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new Exception("User not found");

            // Bo ScoreTotal - model moi khong co
            // Rank tinh theo MatchesPlayed/Wins neu can, hoac bo han neu khong co leaderboard
            return new UserProfileDto
            {
                Id = user.Id,
                Username = user.Username,
                Email = user.Email,
                MatchesPlayed = user.MatchesPlayed,
                Wins = user.Wins,
                AvatarUrl = user.AvatarUrl,
                CreatedAt = user.CreatedAt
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

        private string GenerateJwtToken(User user)
        {
            var claims = new[]
            {
                new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new Claim(ClaimTypes.Name, user.Username),
                new Claim(ClaimTypes.Email, user.Email),
                new Claim(ClaimTypes.Role, user.Role)  // them Role vao JWT
            };

            var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_configuration["Jwt:Key"]!));
            var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
            var token = new JwtSecurityToken(
                issuer: _configuration["Jwt:Issuer"],
                audience: _configuration["Jwt:Audience"],
                claims: claims,
                expires: DateTime.UtcNow.AddMinutes(double.Parse(_configuration["Jwt:ExpiryMinutes"]!)),
                signingCredentials: creds);

            return new JwtSecurityTokenHandler().WriteToken(token);
        }
    }
}