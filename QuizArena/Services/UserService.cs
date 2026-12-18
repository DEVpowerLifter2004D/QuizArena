// Services/UserService.cs
using AutoMapper;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using QuizArena.Dtos;
using QuizArena.DTOs;
using QuizArena.Exceptions;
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

        // ── BƯỚC 1: Gửi mã xác thực email trước khi đăng ký ─────────
        public async Task SendVerificationCodeAsync(SendVerificationDto dto)
        {
            // Không tiết lộ email đã tồn tại hay chưa (bảo mật)
            // Vẫn gửi mail bình thường, nhưng nếu đã tồn tại thì báo lỗi rõ
            if (await _userRepository.ExistsByEmailAsync(dto.Email))
                throw new Exception("Email is already registered. Please use a different email or login.");

            // Hủy tất cả mã cũ chưa dùng của email này
            await _userRepository.InvalidateVerificationCodesAsync(dto.Email);

            var code = GenerateSixDigitCode();

            await _userRepository.AddVerificationCodeAsync(new EmailVerification
            {
                Email = dto.Email,
                Code = code,
                ExpiryDate = DateTime.UtcNow.AddMinutes(10),
                IsUsed = false
            });

            await _emailService.SendEmailAsync(
                dto.Email,
                "QuizArena - Email Verification Code",
                $@"<h2>Verify Your Email</h2>
                   <p>Your verification code is:</p>
                   <h1 style='letter-spacing:8px;color:#4F46E5;'>{code}</h1>
                   <p>This code expires in <strong>10 minutes</strong>.</p>
                   <p>If you did not request this, please ignore this email.</p>"
            );
        }

        // ── BƯỚC 2: Đăng ký (kèm mã xác thực) ───────────────────────
        public async Task<UserDto> RegisterAsync(RegisterDto dto)
        {
            // Validation email
            if (await _userRepository.ExistsByEmailAsync(dto.Email))
                throw new Exception("Email is already registered.");

            // Validation username
            if (await _userRepository.ExistsByUsernameAsync(dto.Username))
                throw new Exception("Username is already taken. Please choose another.");

            // Xác thực mã OTP
            var verification = await _userRepository.GetVerificationCodeAsync(dto.Email, dto.VerificationCode);
            if (verification == null)
                throw new Exception("Invalid or expired verification code. Please request a new one.");

            // Đánh dấu mã đã dùng
            verification.IsUsed = true;
            await _userRepository.InvalidateVerificationCodesAsync(dto.Email);

            var user = _mapper.Map<User>(dto);
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password);
            user.Role = "User";

            await _userRepository.AddAsync(user);
            return _mapper.Map<UserDto>(user);
        }

        // ── LOGIN ─────────────────────────────────────────────────────
        public async Task<(UserDto User, string Token)> LoginAsync(LoginDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Username) || string.IsNullOrWhiteSpace(dto.Password))
                throw new Exception("Username and password are required.");

            var user = await _userRepository.GetByUsernameAsync(dto.Username);

            // Dùng thông báo chung để tránh lộ thông tin
            if (user == null || !BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash))
                throw new Exception("Invalid username or password.");

            if (user.IsBanned)
                throw new Exception("Your account has been suspended. Please contact support.");

            return (_mapper.Map<UserDto>(user), GenerateJwtToken(user));
        }

        // ── FORGOT PASSWORD: gửi link reset qua email ─────────────────
        public async Task ForgotPasswordAsync(ForgotPasswordDto dto)
        {
            var user = await _userRepository.GetByEmailAsync(dto.Email);

            // Không tiết lộ email có tồn tại hay không (security best practice)
            // Vẫn trả về success dù email không tồn tại
            if (user == null) return;

            var token = Guid.NewGuid().ToString("N"); // 32 ký tự, không có dấu gạch
            await _userRepository.AddResetTokenAsync(new PasswordResetToken
            {
                UserId = user.Id,
                Token = token,
                ExpiryDate = DateTime.UtcNow.AddHours(1),
                IsUsed = false
            });

            var frontendUrl = _configuration["FrontendUrl"] ?? "http://localhost:5173";
            var resetLink = $"{frontendUrl}/reset-password?token={token}";
            await _emailService.SendEmailAsync(
                user.Email,
                "QuizArena - Reset Your Password",
                $@"<h2>Password Reset Request</h2>
                   <p>Hello <strong>{user.Username}</strong>,</p>
                   <p>We received a request to reset your password.</p>
                   <p><a href='{resetLink}' style='background:#4F46E5;color:white;padding:12px 24px;
                      text-decoration:none;border-radius:6px;display:inline-block;'>
                      Reset Password</a></p>
                   <p>This link expires in <strong>1 hour</strong>.</p>
                   <p>If you did not request this, please ignore this email.</p>"
            );
        }

        // ── RESET PASSWORD qua token từ email (forgot flow) ───────────
        public async Task ResetPasswordWithTokenAsync(ForgotPasswordResetDto dto)
        {
            var resetToken = await _userRepository.GetResetTokenAsync(dto.Token);
            if (resetToken == null)
                throw new Exception("Invalid or expired reset link. Please request a new one.");

            var user = await _userRepository.GetByIdAsync(resetToken.UserId);
            if (user == null)
                throw new Exception("User not found.");

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
            resetToken.IsUsed = true;

            await _userRepository.UpdateAsync(user);
            await _userRepository.UpdateResetTokenAsync(resetToken);
        }

        // ── RESET PASSWORD khi biết pass cũ (change password flow) ───
        public async Task ResetPasswordAsync(ResetPasswordDto dto)
        {
            var user = await _userRepository.GetByEmailAsync(dto.Email);
            if (user == null)
                throw new Exception("No account found with this email.");

            // Bắt buộc xác thực password cũ
            if (!BCrypt.Net.BCrypt.Verify(dto.CurrentPassword, user.PasswordHash))
                throw new Exception("Current password is incorrect.");

            // Không cho đặt lại pass giống pass cũ
            if (BCrypt.Net.BCrypt.Verify(dto.NewPassword, user.PasswordHash))
                throw new Exception("New password must be different from your current password.");

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
            await _userRepository.UpdateAsync(user);
        }

        // ── VALIDATE TOKEN ─────────────────────────────────────────────
        public async Task<bool> ValidateResetTokenAsync(string token)
        {
            var resetToken = await _userRepository.GetResetTokenAsync(token);
            return resetToken != null && !resetToken.IsUsed && resetToken.ExpiryDate >= DateTime.UtcNow;
        }

        // ── PROFILE & HISTORY ──────────────────────────────────────────
        public async Task<UserDto> GetByEmailAsync(string email)
            => _mapper.Map<UserDto>(await _userRepository.GetByEmailAsync(email));

        public async Task<UserProfileDto> GetUserProfileAsync(int userId)
        {
            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new Exception("User not found.");

            // Real persisted battle evidence only. Rank stays 0 until the product
            // defines a ranking rule: the UI treats 0 as "unranked", never as #0.
            var scoreTotal = await _userRepository.GetTotalScoreAsync(userId);

            return new UserProfileDto
            {
                Id = user.Id,
                Username = user.Username,
                Email = user.Email,
                MatchesPlayed = user.MatchesPlayed,
                Wins = user.Wins,
                AvatarUrl = user.AvatarUrl,
                CreatedAt = user.CreatedAt,
                ScoreTotal = scoreTotal,
                HasLocalPassword = !user.PasswordHash.StartsWith("external_", StringComparison.Ordinal)
            };
        }

        public async Task<UserProfileDto> UpdateProfileAsync(int userId, UpdateProfileDto dto)
        {
            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new NotFoundException(userId.ToString(), "User");

            var username = dto.Username.Trim();
            if (username.Length < 3 || username.Length > 50)
                throw new ValidException("Username must be 3 to 50 characters.");

            var existing = await _userRepository.GetByUsernameAsync(username);
            if (existing != null && existing.Id != userId)
                throw new ValidException("That username is already taken. Choose another one.");

            if (!string.Equals(user.Username, username, StringComparison.Ordinal))
            {
                user.Username = username;
                await _userRepository.UpdateAsync(user);
            }

            return await GetUserProfileAsync(userId);
        }

        public async Task ChangePasswordAsync(int userId, ChangePasswordDto dto)
        {
            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new NotFoundException(userId.ToString(), "User");

            if (user.PasswordHash.StartsWith("external_", StringComparison.Ordinal))
                throw new ValidException("You sign in with Google, so this account has no QuizArena password to change.");

            if (!BCrypt.Net.BCrypt.Verify(dto.CurrentPassword, user.PasswordHash))
                throw new ValidException("Current password is incorrect.");

            if (BCrypt.Net.BCrypt.Verify(dto.NewPassword, user.PasswordHash))
                throw new ValidException("New password must be different from your current password.");

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
            await _userRepository.UpdateAsync(user);
        }

        public async Task<UserProfileDto> UpdateAvatarAsync(int userId, string? avatarUrl)
        {
            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new NotFoundException(userId.ToString(), "User");

            user.AvatarUrl = string.IsNullOrWhiteSpace(avatarUrl) ? null : avatarUrl.Trim();
            await _userRepository.UpdateAsync(user);
            return await GetUserProfileAsync(userId);
        }

        public async Task<List<GameHistoryDto>> GetGameHistoryAsync(int userId, int page, int size)
        {
            if (page < 1) page = 1;
            if (size < 1 || size > 100) size = 10;

            var query = await _userRepository.GetGameHistoryQueryAsync(userId);
            var results = await query
                .Skip((page - 1) * size)
                .Take(size)
                .ToListAsync();

            return _mapper.Map<List<GameHistoryDto>>(results);
        }

        // ── HELPERS ────────────────────────────────────────────────────
        private static string GenerateSixDigitCode()
            => Random.Shared.Next(100000, 999999).ToString();

        private string GenerateJwtToken(User user)
        {
            var claims = new[]
            {
                new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new Claim(ClaimTypes.Name, user.Username),
                new Claim(ClaimTypes.Email, user.Email),
                new Claim(ClaimTypes.Role, user.Role)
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