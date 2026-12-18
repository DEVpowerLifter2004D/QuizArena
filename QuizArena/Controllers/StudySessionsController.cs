using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using System.Security.Claims;

namespace QuizArena.Controllers
{
    [Route("api/study-sessions")]
    [ApiController]
    [Authorize]
    public class StudySessionsController : ApiBaseController
    {
        private readonly IStudySessionService _studySessionService;

        public StudySessionsController(IStudySessionService studySessionService)
        {
            _studySessionService = studySessionService;
        }

        /// <summary>
        /// Persists one finished solo session (LEARN / TEST / EXAM / SMART_PRACTICE / FLASHCARD).
        /// UserId is taken from authentication — never from the client.
        /// Fire-and-forget safe: idempotent on clientKey. Each accepted answer also
        /// appends one LearningEvent (unified stream) in the same transaction.
        /// </summary>
        [HttpPost("finish")]
        public async Task<ActionResult<StudySessionResultDto>> Finish([FromBody] FinishStudySessionRequestDto dto, CancellationToken cancellationToken = default)
        {
            return await HandleActionWithErrorLoggingAsync<StudySessionResultDto>(async () =>
            {
                var userId = GetCurrentUserId();
                var result = await _studySessionService.FinishSessionAsync(userId, dto, cancellationToken);
                return Ok(result);
            });
        }

        /// <summary>Read-only persisted study-session totals for the dashboard.
        /// Counts logical sessions (ClientKey is unique), not answers or events.</summary>
        [HttpGet("summary")]
        public async Task<ActionResult<StudySessionSummaryDto>> Summary(CancellationToken cancellationToken = default)
        {
            return await HandleActionWithErrorLoggingAsync<StudySessionSummaryDto>(async () =>
            {
                var userId = GetCurrentUserId();
                return Ok(await _studySessionService.GetSummaryAsync(userId, cancellationToken));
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
