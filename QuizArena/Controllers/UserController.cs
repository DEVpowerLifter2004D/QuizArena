using Microsoft.AspNetCore.Mvc;
using QuizArena.Dtos;
using QuizArena.Interfaces;
using QuizArena.Services;
using QuizArena.Controllers;
using System.Threading.Tasks;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using System.Security.Claims;

namespace QuizArena.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class UserController : ApiBaseController
    {
        private readonly IUserService _userService;
        private readonly IConfiguration _configuration;

        public UserController(IUserService userService, IConfiguration configuration)
        {
            _userService = userService;
            _configuration = configuration;
        }

        [HttpPost("register")]
        public async Task<ActionResult<UserDto>> Register(RegisterDto registerDto)
        {
            return await HandleActionWithErrorLoggingAsync<UserDto>(async () =>
            {
                var userDto = await _userService.RegisterAsync(registerDto);
                return Ok(userDto);
            });
        }

        [HttpPost("login")]
        public async Task<ActionResult<LoginResponseDto>> Login(LoginDto loginDto)
        {
            return await HandleActionWithErrorLoggingAsync<LoginResponseDto>(async () =>
            {
                var (userDto, token) = await _userService.LoginAsync(loginDto);


                //var result = await _userService.LoginAsync(loginDto);
                //var userDto = result.User;                                 =>>>   gi?i thích cho cú pháp tuple var()
                //var token = result.Token;

                return Ok(new LoginResponseDto { User = userDto, Token = token });
            });
        }



        [HttpPost("forgot-password")]
        public async Task<ActionResult<ResponseDto>> ForgotPassword(ForgotPasswordDto forgotPasswordDto)
        {
            return await HandleActionWithErrorLoggingAsync<ResponseDto>(async () =>
            {
                await _userService.ForgotPasswordAsync(forgotPasswordDto);
                return Ok(new ResponseDto { Message = "Password reset link sent to your email" });
            });
        }

        [HttpPost("reset-password")]
        public async Task<ActionResult<ResponseDto>> ResetPassword(ResetPasswordDto resetPasswordDto)
        {
            return await HandleActionWithErrorLoggingAsync<ResponseDto>(async () =>
            {
                await _userService.ResetPasswordAsync(resetPasswordDto);
                return Ok(new ResponseDto { Message = "Password reset successfully" });
            });
        }


        [HttpGet("reset-password")]
        public async Task<IActionResult> GetResetPassword([FromQuery] string token)
        {
            try
            {
                if (string.IsNullOrEmpty(token))
                {
                    return BadRequest(new { error = "Token is required" });
                }

                var isValid = await _userService.ValidateResetTokenAsync(token);
                if (!isValid)
                {
                    return BadRequest(new { error = "Invalid or expired token" });
                }

                var frontendUrl = _configuration["FrontendUrl"] ?? "http://localhost:5173";
                return Redirect($"{frontendUrl}/reset-password?token={token}");
            }
            catch (Exception ex)
            {
                Serilog.Log.Error(ex, "Error in GetResetPassword: {Token}", token);
                return StatusCode(500, new { error = "Internal server error" });
            }
        }


        [HttpGet("me/profile")]
        public async Task<ActionResult<UserProfileDto>> GetProfile()
        {
            var userId = GetCurrentUserId(); // Đảm bảo hàm này return int 9
            var profile = await _userService.GetUserProfileAsync(userId);

            // Debug log backend
            Console.WriteLine($"GetProfile called for userId: {userId}");

            if (profile == null)
            {
                return NotFound("User profile not found");
            }

            return Ok(profile);
        }

        [HttpGet("me/history")]
        public async Task<ActionResult<List<GameHistoryDto>>> GetHistory([FromQuery] int page = 1, [FromQuery] int size = 10)
        {
            var userId = GetCurrentUserId();
            var history = await _userService.GetGameHistoryAsync(userId, page, size);
            return Ok(history);
        }
        private int GetCurrentUserId()
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim) || !int.TryParse(userIdClaim, out var userId))
            {
                throw new UnauthorizedException("Invalid user token.");
            }
            return userId;
        }

    }
}
