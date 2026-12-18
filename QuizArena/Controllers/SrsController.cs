using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using System.Security.Claims;

namespace QuizArena.Controllers
{
    /// <summary>
    /// SRS (Spaced Repetition System) backend APIs.
    ///
    /// Endpoints:
    ///   POST  /api/srs/review              — record one SRS review (SM-2 update).
    ///   GET   /api/srs/due                 — paged due reviews for the user.
    ///   GET   /api/srs/state/{questionId}  — review state for one question.
    ///   GET   /api/srs/history             — paged review history (LearningEvent stream).
    ///   GET   /api/srs/statistics          — SRS statistics for the user.
    ///
    /// Security / trust rules:
    ///   - UserId comes from authentication (ClaimTypes.NameIdentifier) only — never from the client.
    ///   - Rating is validated server-side (AGAIN / HARD / GOOD / EASY) via FluentValidation.
    ///   - Question must exist and be approved.
    ///   - Idempotency-Key header: same key + same payload => no duplicate; same key, different payload => 409.
    ///   - Concurrency: unique index (UserId, QuestionId) + RowVersion optimistic concurrency.
    ///   - Transaction: UserReviewState + LearningEvent are atomic via one SaveChangesAsync.
    ///   - All timestamps are UTC.
    /// </summary>
    [Route("api/srs")]
    [ApiController]
    [Authorize]
    public class SrsController : ApiBaseController
    {
        private readonly ISrsService _srsService;
        private readonly QuizArena.Services.LearningNotificationPublisher _notifications;

        public SrsController(ISrsService srsService, QuizArena.Services.LearningNotificationPublisher? notifications = null)
        {
            _srsService = srsService;
            _notifications = notifications;
        }

        /// <summary>
        /// Records one SRS review for a question: validates the rating, runs the SM-2
        /// scheduler, updates UserReviewState, writes a LearningEvent, and integrates
        /// UserConceptMastery — all atomically.
        /// </summary>
        [HttpPost("review")]
        public async Task<ActionResult<SubmitSrsReviewResponse>> Review([FromBody] SubmitSrsReviewRequest request, CancellationToken cancellationToken = default)
        {
            return await HandleActionWithErrorLoggingAsync<SubmitSrsReviewResponse>(async () =>
            {
                var userId = GetCurrentUserId();
                if (Request.Headers["Idempotency-Key"].Count > 1) throw new ValidException("Only one Idempotency-Key is allowed.");
                var idempotencyKey = Request.Headers["Idempotency-Key"].FirstOrDefault();
                var result = await _srsService.ProcessReviewAsync(request, userId, idempotencyKey, cancellationToken);
                // Publish only after the scheduling transaction succeeded and only when
                // the count really changed; the publisher reads the authoritative value.
                if (result.Success && _notifications != null)
                    await _notifications.PublishCurrentCountAsync(userId, cancellationToken);
                return Ok(result);
            });
        }

        /// <summary>
        /// Gets paged due reviews for the authenticated user (questions due now or earlier).
        /// Query params: page (default 1), pageSize (default 20, max 100).
        /// </summary>
        [HttpGet("due")]
        public async Task<ActionResult<GetDueReviewsResponse>> GetDueReviews(
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20, CancellationToken cancellationToken = default)
        {
            return await HandleActionWithErrorLoggingAsync<GetDueReviewsResponse>(async () =>
            {

                var userId = GetCurrentUserId();
                var (items, totalCount) = await _srsService.GetDueReviewsAsync(userId, page, pageSize, cancellationToken);

                return Ok(new GetDueReviewsResponse
                {
                    Items = items,
                    Page = page,
                    PageSize = pageSize,
                    TotalCount = totalCount,
                    TotalPages = (int)Math.Ceiling((double)totalCount / pageSize),
                });
            });
        }

        /// <summary>
        /// Gets the approved content of one question in the caller's own review queue:
        /// question text, type, image, answer options with correct-answer flags and the
        /// explanation. No writes and no scheduling side effects.
        /// 404 when the question is missing, unapproved or not tracked by this user.
        /// </summary>
        [HttpGet("due/{questionId:int}/question")]
        public async Task<ActionResult<QuestionDto>> GetDueQuestionContent(int questionId, CancellationToken cancellationToken = default)
        {
            return await HandleActionWithErrorLoggingAsync<QuestionDto>(async () =>
            {
                var userId = GetCurrentUserId();
                var question = await _srsService.GetDueQuestionContentAsync(userId, questionId, cancellationToken);
                if (question == null)
                    throw new NotFoundException($"Question {questionId} is not available in your review queue.", "Question");

                return Ok(question);
            });
        }

        /// <summary>
        /// Gets the review state for a single question.
        /// </summary>
        [HttpGet("state/{questionId}")]
        public async Task<ActionResult<GetReviewStateResponse>> GetReviewState(int questionId, CancellationToken cancellationToken = default)
        {
            return await HandleActionWithErrorLoggingAsync<GetReviewStateResponse>(async () =>
            {
                if (questionId <= 0)
                    throw new ValidException("questionId must be greater than 0.");

                var userId = GetCurrentUserId();
                var state = await _srsService.GetReviewStateAsync(userId, questionId, cancellationToken);

                if (state == null)
                    return NotFound(new { error = $"No review state found for question {questionId}." });

                return Ok(state);
            });
        }

        /// <summary>
        /// Gets paged review history from the LearningEvent stream.
        /// Query params: page, pageSize, questionId, fromDate, toDate, rating.
        /// </summary>
        [HttpGet("history")]
        public async Task<ActionResult<GetReviewHistoryResponse>> GetReviewHistory(
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20,
            [FromQuery] int? questionId = null,
            [FromQuery] DateTime? fromDate = null,
            [FromQuery] DateTime? toDate = null,
            [FromQuery] string? rating = null, CancellationToken cancellationToken = default)
        {
            return await HandleActionWithErrorLoggingAsync<GetReviewHistoryResponse>(async () =>
            {

                var userId = GetCurrentUserId();
                var (items, totalCount) = await _srsService.GetReviewHistoryAsync(
                    userId, questionId, fromDate, toDate, rating, page, pageSize, cancellationToken);

                return Ok(new GetReviewHistoryResponse
                {
                    Items = items,
                    Page = page,
                    PageSize = pageSize,
                    TotalCount = totalCount,
                    TotalPages = (int)Math.Ceiling((double)totalCount / pageSize),
                });
            });
        }

        /// <summary>
        /// Gets SRS statistics for the authenticated user.
        /// </summary>
        [HttpGet("statistics")]
        public async Task<ActionResult<GetReviewStatisticsResponse>> GetStatistics(CancellationToken cancellationToken = default)
        {
            return await HandleActionWithErrorLoggingAsync<GetReviewStatisticsResponse>(async () =>
            {
                var userId = GetCurrentUserId();
                var stats = await _srsService.GetStatisticsAsync(userId, cancellationToken);
                return Ok(stats);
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
