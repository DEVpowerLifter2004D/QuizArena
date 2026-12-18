// Controllers/UserController.cs
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.Dtos;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Services;
using System.Security.Claims;

namespace QuizArena.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class UserController : ApiBaseController
    {
        private readonly IUserService _userService;
        private readonly IConfiguration _configuration;
        private readonly IMediaStorageService _mediaStorage;

        public UserController(
            IUserService userService,
            IConfiguration configuration,
            IMediaStorageService mediaStorage)
        {
            _userService = userService;
            _configuration = configuration;
            _mediaStorage = mediaStorage;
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

                // Nạp Token vào HttpOnly Cookie
                var cookieOptions = new CookieOptions
                {
                    HttpOnly = true,        // Chặn JavaScript đọc token (chống XSS)
                    Secure = true,          // Chỉ gửi qua HTTPS
                    SameSite = SameSiteMode.None, // Quan trọng để gọi API từ localhost:5173
                    Expires = DateTime.UtcNow.AddDays(7)
                };

                Response.Cookies.Append("QuizArena.AuthToken", token, cookieOptions);

                // Chỉ trả về thông tin User, KHÔNG trả về token trong Body nữa
                return Ok(new LoginResponseDto { User = userDto, Token = token });
            });
        }

        // Thêm Endpoint Logout để xóa Cookie
        [HttpPost("logout")]
        public IActionResult Logout()
        {
            Response.Cookies.Delete("QuizArena.AuthToken");
            return Ok(new { message = "Logged out successfully" });
        }

        // ── FORGOT PASSWORD ────────────────────────────────────────────
        [HttpPost("forgot-password")]
        [AllowAnonymous]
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
        [AllowAnonymous]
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
        [AllowAnonymous]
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
        [Authorize]
        public async Task<ActionResult<UserProfileDto>> GetProfile()
        {
            return await HandleActionWithErrorLoggingAsync<UserProfileDto>(async () =>
            {
                var userId = GetCurrentUserId();
                var profile = await _userService.GetUserProfileAsync(userId);
                return Ok(profile);
            });
        }

        // ── UPDATE OWN PROFILE (safe fields only) ─────────────────────
        [HttpPatch("me/profile")]
        [Authorize]
        public async Task<ActionResult<UserProfileDto>> UpdateProfile([FromBody] UpdateProfileDto dto)
        {
            return await HandleActionWithErrorLoggingAsync<UserProfileDto>(async () =>
            {
                var userId = GetCurrentUserId();
                return Ok(await _userService.UpdateProfileAsync(userId, dto));
            });
        }

        // ── CHANGE OWN PASSWORD ───────────────────────────────────────
        [HttpPost("me/change-password")]
        [Authorize]
        public async Task<ActionResult<ResponseDto>> ChangePassword([FromBody] ChangePasswordDto dto)
        {
            return await HandleActionWithErrorLoggingAsync<ResponseDto>(async () =>
            {
                var userId = GetCurrentUserId();
                await _userService.ChangePasswordAsync(userId, dto);
                return Ok(new ResponseDto { Message = "Password changed successfully." });
            });
        }

        // ── AVATAR (own account only) ─────────────────────────────────
        [HttpPost("me/avatar")]
        [Authorize]
        [RequestSizeLimit(2 * 1024 * 1024)]
        public async Task<ActionResult<UserProfileDto>> UploadAvatar(
            IFormFile? file,
            CancellationToken cancellationToken)
        {
            return await HandleActionWithErrorLoggingAsync<UserProfileDto>(async () =>
            {
                if (file is null || file.Length == 0)
                    throw new ValidException("Choose an image file to upload.");
                if (file.Length > 2 * 1024 * 1024)
                    throw new ValidException("The profile picture must be 2 MB or smaller.");

                var extension = await ImageUploadReader.DetectExtensionAsync(file, cancellationToken);
                if (extension is null)
                    throw new ValidException("Use a PNG, JPEG, WebP or GIF image.");

                // 1) Upload first. The previous avatar stays untouched in the database
                //    until the new Cloudinary URL is returned and verified.
                await using var content = file.OpenReadStream();
                var upload = await _mediaStorage.UploadAsync(
                    content, extension, MediaKind.Avatar, cancellationToken);

                if (!upload.Succeeded || string.IsNullOrWhiteSpace(upload.Url))
                    throw new MediaStorageException(
                        upload.Error ?? "The profile picture could not be uploaded.");

                var userId = GetCurrentUserId();
                var previous = await _userService.GetUserProfileAsync(userId);

                UserProfileDto profile;
                try
                {
                    // 2) Commit the new reference (the old one is only released after this).
                    profile = await _userService.UpdateAvatarAsync(userId, upload.Url);
                }
                catch
                {
                    // 3) The database never referenced the new asset, so it is orphaned
                    //    and safe to remove. Best effort only; the original error wins.
                    await _mediaStorage.DeleteIfApplicationOwnedAsync(upload.Url, CancellationToken.None);
                    throw;
                }

                // 4) The new reference is committed: remove the previous avatar only if
                //    it is a verifiably application-owned Cloudinary asset.
                if (!string.IsNullOrWhiteSpace(previous.AvatarUrl) &&
                    !string.Equals(previous.AvatarUrl, upload.Url, StringComparison.Ordinal))
                {
                    await _mediaStorage.DeleteIfApplicationOwnedAsync(previous.AvatarUrl);
                }

                return Ok(profile);
            });
        }

        [HttpDelete("me/avatar")]
        [Authorize]
        public async Task<ActionResult<UserProfileDto>> RemoveAvatar()
        {
            return await HandleActionWithErrorLoggingAsync<UserProfileDto>(async () =>
            {
                var userId = GetCurrentUserId();
                var previous = await _userService.GetUserProfileAsync(userId);
                var profile = await _userService.UpdateAvatarAsync(userId, null);
                // Physical deletion happens only after the database no longer references it.
                await _mediaStorage.DeleteIfApplicationOwnedAsync(previous.AvatarUrl);
                return Ok(profile);
            });
        }

        // ── HISTORY (yêu cầu đăng nhập) ───────────────────────────────
        [HttpGet("me/history")]
        [Authorize]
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