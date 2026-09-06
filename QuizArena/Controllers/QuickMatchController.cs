using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Services;
using System.Security.Claims;

namespace QuizArena.Controllers
{
    [Route("[controller]")]
    [ApiController]
    [Authorize]
    public class QuickMatchController : ApiBaseController
    {
        private readonly IQuickMatchService _quickMatchService;

        public QuickMatchController(IQuickMatchService quickMatchService)
        {
            _quickMatchService = quickMatchService;
        }

        // Hồ sơ Quick Match cho người chơi hiện tại: Rating, Xp, League, rank (#7 — không phải global #42,391)
        [HttpGet("profile")]
        public async Task<ActionResult<QuickMatchProfileDto>> GetProfile()
        {
            var userId = GetCurrentUserId();
            var profile = await _quickMatchService.GetProfileAsync(userId);
            return Ok(profile);
        }

        // Danh sách topic (Category) đang hoạt động cho Quick Match
        [HttpGet("topics")]
        public async Task<ActionResult<List<QuickMatchTopicDto>>> GetTopics()
        {
            var topics = await _quickMatchService.GetTopicsAsync();
            return Ok(topics);
        }

        private int GetCurrentUserId()
        {
            var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(claim) || !int.TryParse(claim, out var userId))
                throw new UnauthorizedException("Invalid user token.");
            return userId;
        }
    }
}