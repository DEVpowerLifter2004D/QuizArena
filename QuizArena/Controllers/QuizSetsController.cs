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
            var quizSet = await _quizSetService.GetQuizSetDetailAsync(id);
            return Ok(quizSet);
        }

        [AllowAnonymous]
        [HttpGet("{id}/questions/cursor")]
        public async Task<ActionResult<CursorResult<QuestionDto>>> GetQuizSetQuestionsCursor(
            int id, [FromQuery] int? cursor, [FromQuery] int limit = 20)
        {
            var result = await _quizSetService.GetQuestionsByQuizSetCursorAsync(id, cursor, limit);
            return Ok(result);
        }

        [AllowAnonymous]
        [HttpGet("{id}/practice")]
        public async Task<ActionResult<List<QuestionDto>>> GetPracticeQuestions(int id)
        {
            var quizSet = await _quizSetService.GetQuizSetDetailAsync(id);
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

    }
}
