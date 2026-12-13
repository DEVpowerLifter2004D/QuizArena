using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using System.Security.Claims;

namespace QuizArena.Controllers
{
    /// <summary>
    /// Phase 2B: own-concept mastery reads and self rebuild. Mastery is
    /// server-derived — no endpoint accepts a score or another user's id.
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class MasteryController : ApiBaseController
    {
        private readonly IUserConceptMasteryService _mastery;

        public MasteryController(IUserConceptMasteryService mastery)
        {
            _mastery = mastery;
        }

        [HttpGet]
        public async Task<ActionResult<List<MasteryDto>>> GetMyMastery(CancellationToken cancellationToken = default)
        {
            return await HandleActionWithErrorLoggingAsync<List<MasteryDto>>(async () =>
                Ok(await _mastery.GetUserMasteryAsync(GetCurrentUserId(), cancellationToken)));
        }

        [HttpGet("{conceptId}")]
        public async Task<ActionResult<MasteryDto>> GetMyMasteryForConcept(int conceptId, CancellationToken cancellationToken = default)
        {
            return await HandleActionWithErrorLoggingAsync<MasteryDto>(async () =>
            {
                var dto = await _mastery.GetUserMasteryForConceptAsync(GetCurrentUserId(), conceptId, cancellationToken);
                if (dto == null)
                    throw new NotFoundException(conceptId.ToString(), "Mastery");
                return Ok(dto);
            });
        }

        /// <summary>
        /// Deterministically rebuilds the caller's mastery from their
        /// LearningEvent history. Idempotent: same history always yields the
        /// same rows. Only the caller's rows are touched.
        /// </summary>
        [HttpPost("rebuild")]
        public async Task<ActionResult<List<MasteryDto>>> RebuildMyMastery(CancellationToken cancellationToken = default)
        {
            return await HandleActionWithErrorLoggingAsync<List<MasteryDto>>(async () =>
                Ok(await _mastery.RebuildUserAsync(GetCurrentUserId(), cancellationToken)));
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
