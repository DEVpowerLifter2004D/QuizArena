using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using System.Security.Claims;

namespace QuizArena.Controllers
{
    [Route("api/analytics")]
    [ApiController]
    [Authorize]
    public class AnalyticsController : ApiBaseController
    {
        private readonly IAnalyticsService _analyticsService;

        public AnalyticsController(IAnalyticsService analyticsService)
        {
            _analyticsService = analyticsService;
        }

        /// <summary>
        /// Learning analytics dashboard payload built from persisted canonical answers.
        /// UserId is taken from authentication — never from the client.
        /// </summary>
        /// <param name="range">"7d" (default) | "30d" | "3m".</param>
        /// <param name="mode">"ALL" (default) | "LEARN" | "TEST" | "EXAM" | "AI_BATTLE".</param>
        [HttpGet]
        public async Task<ActionResult<AnalyticsResponseDto>> Get(
            [FromQuery] string? range,
            [FromQuery] string? mode)
        {
            return await HandleActionWithErrorLoggingAsync<AnalyticsResponseDto>(async () =>
            {
                var userId = GetCurrentUserId();
                return Ok(await _analyticsService.GetAnalyticsAsync(userId, range, mode));
            });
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
