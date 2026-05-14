// Controllers/UserController.cs
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.Dtos;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using System.Security.Claims;

namespace QuizArena.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class UserControllerTest : ApiBaseController
    {
        private readonly IUserService _userService;
        private readonly IConfiguration _configuration;
        private readonly IUserRepository _userRepository;

        public UserControllerTest(IUserService userService, IConfiguration configuration, IUserRepository userRepository)
        {
            _userService = userService;
            _configuration = configuration;
            _userRepository = userRepository;
        }

        // ── BƯỚC 1: Gửi mã xác thực email ────────────────────────────
        [HttpPost("send-verification")]
        public async Task<ActionResult<ResponseDto>> SendVerification([FromBody] SendVerificationDto dto)
        {
            return await HandleActionWithErrorLoggingAsync<ResponseDto>(async () =>
            {
                await _userService.SendVerificationCodeAsync(dto);
                return Ok(new ResponseDto
                {
                    Message = "Verification code sent. Please check your email (valid for 10 minutes)."
                });
            });
        }

        // ── BƯỚC 2: Đăng ký (kèm mã OTP) ─────────────────────────────
        [HttpPost("register")]
        public async Task<ActionResult<UserDto>> Register([FromBody] RegisterDto registerDto)
        {
            return await HandleActionWithErrorLoggingAsync<UserDto>(async () =>
            {
                var userDto = await _userService.RegisterAsync(registerDto);
                return Ok(userDto);
            });
        }

        // ── LOGIN ──────────────────────────────────────────────────────
        [HttpPost("login")]
        public async Task<ActionResult<LoginResponseDto>> Login([FromBody] LoginDto loginDto)
        {
            return await HandleActionWithErrorLoggingAsync<LoginResponseDto>(async () =>
            {
                var (userDto, token) = await _userService.LoginAsync(loginDto);
                return Ok(new LoginResponseDto { User = userDto, Token = token });
            });
        }

        // ── FORGOT PASSWORD ────────────────────────────────────────────
        [HttpPost("forgot-password")]
        public async Task<ActionResult<ResponseDto>> ForgotPassword([FromBody] ForgotPasswordDto forgotPasswordDto)
        {
            return await HandleActionWithErrorLoggingAsync<ResponseDto>(async () =>
            {
                await _userService.ForgotPasswordAsync(forgotPasswordDto);
                return Ok(new ResponseDto
                {
                    Message = "If this email is registered, a password reset link has been sent."
                });
            });
        }

        // ── REDIRECT: click link trong email → redirect về frontend ───
        [HttpGet("reset-password")]
        public async Task<IActionResult> GetResetPassword([FromQuery] string token)
        {
            try
            {
                if (string.IsNullOrEmpty(token))
                    return BadRequest(new { error = "Token is required." });

                var isValid = await _userService.ValidateResetTokenAsync(token);
                if (!isValid)
                    return BadRequest(new { error = "This reset link is invalid or has expired." });

                var frontendUrl = _configuration["FrontendUrl"] ?? "http://localhost:5173";
                return Redirect($"{frontendUrl}/reset-password?token={token}");
            }
            catch (Exception ex)
            {
                Serilog.Log.Error(ex, "Error in GetResetPassword: {Token}", token);
                return StatusCode(500, new { error = "Internal server error." });
            }
        }

        // ── RESET PASSWORD qua token từ email (forgot flow) ───────────
        [HttpPost("reset-password-token")]
        public async Task<ActionResult<ResponseDto>> ResetPasswordWithToken([FromBody] ForgotPasswordResetDto dto)
        {
            return await HandleActionWithErrorLoggingAsync<ResponseDto>(async () =>
            {
                await _userService.ResetPasswordWithTokenAsync(dto);
                return Ok(new ResponseDto { Message = "Password has been reset successfully. You can now login." });
            });
        }

        // ── RESET PASSWORD khi biết pass cũ ──────────────────────────
        [HttpPost("reset-password")]
        public async Task<ActionResult<ResponseDto>> ResetPassword([FromBody] ResetPasswordDto resetPasswordDto)
        {
            return await HandleActionWithErrorLoggingAsync<ResponseDto>(async () =>
            {
                await _userService.ResetPasswordAsync(resetPasswordDto);
                return Ok(new ResponseDto { Message = "Password changed successfully." });
            });
        }

        // ── PROFILE (yêu cầu đăng nhập) ───────────────────────────────
        [HttpGet("me/profile")]
        [AllowAnonymous]
        public async Task<ActionResult<UserProfileDto>> GetProfile()
        {
            return await HandleActionWithErrorLoggingAsync<UserProfileDto>(async () =>
            {
                var userId = GetCurrentUserId();
                var profile = await _userService.GetUserProfileAsync(userId);
                return Ok(profile);
            });
        }

        // ── HISTORY (yêu cầu đăng nhập) ───────────────────────────────
        [HttpGet("me/history")]
        [AllowAnonymous]
        public async Task<ActionResult<List<GameHistoryDto>>> GetHistory(
            [FromQuery] int page = 1,
            [FromQuery] int size = 10)
        {
            return await HandleActionWithErrorLoggingAsync<List<GameHistoryDto>>(async () =>
            {
                var userId = GetCurrentUserId();
                var history = await _userService.GetGameHistoryAsync(userId, page, size);
                return Ok(history);
            });
        }

        [HttpGet("all")]
        [AllowAnonymous] // 👈 quan trọng để khỏi cần login

        public async Task<ActionResult<List<UserDtoTestResponse>>> GetAllUsers()
        {
            return await HandleActionWithErrorLoggingAsync<List<UserDtoTestResponse>>(async () =>
            {
                var users = await _userRepository.GetAllUsersAsync();

                var userDtos = users.Select(u => new UserDtoTestResponse
                {
                    Id = u.Id,
                    Username = u.Username,
                    Password = u.PasswordHash,
                    Email = u.Email,
                    MatchesPlayed = u.MatchesPlayed,
                    Wins = u.Wins,
                }).ToList();
                return Ok(userDtos);
            });
        }

        // ── HELPER ────────────────────────────────────────────────────
        private int GetCurrentUserId()
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim) || !int.TryParse(userIdClaim, out var userId))
                throw new UnauthorizedException("Invalid user token.");
            return userId;
        }
    }
}