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
    [Authorize] // Mặc định cần login, trừ public
    public class QuizSetsController : ApiBaseController
    {
        private readonly IQuizSetService _quizSetService;
        private readonly IQuestionService _questionService;
        public QuizSetsController(IQuizSetService quizSetService, IQuestionService questionService)
        {
            _quizSetService = quizSetService;
            _questionService = questionService;
        }

        // 1. Lấy bộ công khai
        [AllowAnonymous]
        [HttpGet("public")]
        public async Task<ActionResult<List<QuizSetDto>>> GetPublicQuizSets()
        {
            var quizSets = await _quizSetService.GetPublicQuizSetsAsync();
            return Ok(quizSets);
        }

        // 2. Lấy bộ của mình
        [HttpGet("my")]
        public async Task<ActionResult<List<QuizSetDto>>> GetMyQuizSets()
        {
            var userId = GetCurrentUserId();
            var quizSets = await _quizSetService.GetQuizSetsByUserAsync(userId);
            return Ok(quizSets);
        }

        // 3. Xem chi tiết (có câu hỏi)
        [AllowAnonymous]
        [HttpGet("{id}")]
        public async Task<ActionResult<QuizSetDetailDto>> GetQuizSet(int id)
        {
            var quizSet = await _quizSetService.GetQuizSetDetailAsync(id);
            return Ok(quizSet);
        }

        // 4. Tạo mới
        [HttpPost]
        public async Task<ActionResult<QuizSetDto>> CreateQuizSet([FromBody] CreateQuizSetDto dto)
        {
            var userId = GetCurrentUserId();
            var quizSet = await _quizSetService.CreateQuizSetAsync(dto, userId);
            return CreatedAtAction(nameof(GetQuizSet), new { id = quizSet.Id }, quizSet);
        }

        // 5. Sửa
        [HttpPatch("{id}")]
        public async Task<ActionResult<QuizSetDto>> UpdateQuizSet(int id, [FromBody] UpdateQuizSetDto dto)
        {
            var userId = GetCurrentUserId();
            var quizSet = await _quizSetService.UpdateQuizSetAsync(id, dto, userId);
            return Ok(quizSet);
        }

        // 6. Xóa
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

            // Kiểm tra quyền sở hữu QuizSet
            var quizSet = await _quizSetService.GetQuizSetByIdAsync(id);
            if (quizSet.CreatorId != userId)
                throw new UnauthorizedException("Bạn không phải chủ sở hữu bộ quiz này.");

            questionDto.QuizSetId = id;
            questionDto.CategoryId ??= quizSet.CategoryId;
            questionDto.UserId = userId;

            var createdQuestion = await _questionService.CreateQuestionAsync(questionDto);

            // Optional: reload quizset detail để thấy câu hỏi mới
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
