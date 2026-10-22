using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Services;
using System.Security.Claims;

namespace QuizArena.Controllers
{
    /// <summary>
    /// Phase 2C: stateless deterministic recommendation. All endpoints read the
    /// caller's own mastery/history only — UserId comes from JWT, never input.
    /// No writes, no persistence, no ML.
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class RecommendationsController : ApiBaseController
    {
        private readonly IRecommendationService _recommendations;

        public RecommendationsController(IRecommendationService recommendations)
        {
            _recommendations = recommendations;
        }

        [HttpGet("weak-concepts")]
        public async Task<ActionResult<List<WeakConceptDto>>> GetWeakConcepts()
        {
            return await HandleActionWithErrorLoggingAsync<List<WeakConceptDto>>(async () =>
                Ok(await _recommendations.GetWeakConceptsAsync(GetCurrentUserId())));
        }

        [HttpGet("questions")]
        public async Task<ActionResult<List<RecommendedQuestionDto>>> GetRecommendedQuestions(
            [FromQuery] int count = RecommendationService.DefaultCount,
            [FromQuery] int? quizSetId = null)
        {
            return await HandleActionWithErrorLoggingAsync<List<RecommendedQuestionDto>>(async () =>
                Ok(await _recommendations.GetRecommendedQuestionsAsync(GetCurrentUserId(), count, quizSetId)));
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
