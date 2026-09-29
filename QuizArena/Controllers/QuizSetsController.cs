using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Services;
using System.Security.Claims;

namespace QuizArena.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class QuizSetsController : ApiBaseController
    {
        private readonly IQuizSetService _quizSetService;
        private readonly IQuestionService _questionService;
        public QuizSetsController(IQuizSetService quizSetService, IQuestionService questionService)
        {
            _quizSetService = quizSetService;
            _questionService = questionService;
        }

        [AllowAnonymous]
        [HttpGet("public")]
        public async Task<ActionResult<List<QuizSetDto>>> GetPublicQuizSets()
        {
            var quizSets = await _quizSetService.GetPublicQuizSetsAsync();
            return Ok(quizSets);
        }

        [AllowAnonymous]
        [HttpGet("public/cursor")]
        public async Task<ActionResult<CursorResult<QuizSetDto>>> GetPublicQuizSetsCursor(
            [FromQuery] int? cursor, [FromQuery] int limit = 20)
        {
            var result = await _quizSetService.GetPublicQuizSetsCursorAsync(cursor, limit);
            return Ok(result);
        }

        [HttpGet("my")]
        public async Task<ActionResult<List<QuizSetDto>>> GetMyQuizSets()
        {
            var userId = GetCurrentUserId();
            var quizSets = await _quizSetService.GetQuizSetsByUserAsync(userId);
            return Ok(quizSets);
        }

        [HttpGet("my/cursor")]
        public async Task<ActionResult<CursorResult<QuizSetDto>>> GetMyQuizSetsCursor(
            [FromQuery] int? cursor, [FromQuery] int limit = 20)
        {
            var userId = GetCurrentUserId();
            var result = await _quizSetService.GetQuizSetsByUserCursorAsync(userId, cursor, limit);
            return Ok(result);
        }

        [AllowAnonymous]
        [HttpGet("{id}")]
        public async Task<ActionResult<QuizSetDetailDto>> GetQuizSet(int id)
        {
            // Phase 1 governance: owners/admins see drafts for management;
            // everyone else (including anonymous) sees approved questions only.
            var quizSet = await _quizSetService.GetQuizSetDetailAsync(id, approvedOnly: !await CanViewDraftsAsync(id));
            return Ok(quizSet);
        }

        [AllowAnonymous]
        [HttpGet("{id}/questions/cursor")]
        public async Task<ActionResult<CursorResult<QuestionDto>>> GetQuizSetQuestionsCursor(
            int id, [FromQuery] int? cursor, [FromQuery] int limit = 20)
        {
            var result = await _quizSetService.GetQuestionsByQuizSetCursorAsync(
                id, cursor, limit, approvedOnly: !await CanViewDraftsAsync(id));
            return Ok(result);
        }

        [AllowAnonymous]
        [HttpGet("{id}/practice")]
        public async Task<ActionResult<List<QuestionDto>>> GetPracticeQuestions(int id)
        {
            // Phase 1 governance: practice is a learning endpoint — approved only,
            // no draft fallback. Empty approved pool returns an empty list.
            var quizSet = await _quizSetService.GetQuizSetDetailAsync(id, approvedOnly: true);
            var questions = quizSet.Questions;
            if (questions.Count == 0)
                return Ok(new List<QuestionDto>());

            var rng = new Random();
            var shuffled = questions.OrderBy(_ => rng.Next()).ToList();
            return Ok(shuffled);
        }

        [HttpPost]
        public async Task<ActionResult<QuizSetDto>> CreateQuizSet([FromBody] CreateQuizSetDto dto)
        {
            var userId = GetCurrentUserId();
            var quizSet = await _quizSetService.CreateQuizSetAsync(dto, userId);
            return CreatedAtAction(nameof(GetQuizSet), new { id = quizSet.Id }, quizSet);
        }

        [HttpPatch("{id}")]
        public async Task<ActionResult<QuizSetDto>> UpdateQuizSet(int id, [FromBody] UpdateQuizSetDto dto)
        {
            var userId = GetCurrentUserId();
            var quizSet = await _quizSetService.UpdateQuizSetAsync(id, dto, userId);
            return Ok(quizSet);
        }

        [HttpDelete("{id}")]
        public async Task<ActionResult> DeleteQuizSet(int id)
        {
            var userId = GetCurrentUserId();
            await _quizSetService.DeleteQuizSetAsync(id, userId);
            return NoContent();
        }

        [HttpPost("{id}/questions")]
        public async Task<ActionResult<QuestionDto>> AddQuestionToQuizSet(int id, [FromBody] QuestionDto questionDto)
        {
            var userId = GetCurrentUserId();

            var quizSet = await _quizSetService.GetQuizSetByIdAsync(id);
            if (quizSet.CreatorId != userId)
                throw new UnauthorizedException("Bạn không phải chủ sở hữu bộ quiz này.");

            questionDto.QuizSetId = id;
            questionDto.CategoryId ??= quizSet.CategoryId;
            questionDto.UserId = userId;

            var createdQuestion = await _questionService.CreateQuestionAsync(questionDto);

            return CreatedAtAction(nameof(GetQuizSet), new { id = id }, createdQuestion);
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

        private int? TryGetCurrentUserId()
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim) || !int.TryParse(userIdClaim, out var userId))
                return null;
            return userId;
        }

        /// <summary>
        /// Phase 1 governance: only the quiz-set owner or an admin may see
        /// draft (unapproved) questions. Uses a lightweight lookup so public
        /// callers never pay for — or receive — draft content they can't see.
        /// </summary>
        private async Task<bool> CanViewDraftsAsync(int quizSetId)
        {
            if (User.IsInRole("Admin")) return true;
            var userId = TryGetCurrentUserId();
            if (!userId.HasValue) return false;
            // Any failure defaults to the safe side (no draft access).
            // A missing quiz set surfaces as 404 from the detail call itself.
            try
            {
                var quizSet = await _quizSetService.GetQuizSetByIdAsync(quizSetId);
                return quizSet.CreatorId == userId.Value;
            }
            catch
            {
                return false;
            }
        }

    }
}
