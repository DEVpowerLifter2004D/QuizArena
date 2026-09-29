using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using System.Security.Claims; // Thêm dòng này
using System.Threading.Tasks;

namespace QuizArena.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class QuestionsController : ApiBaseController
    {
        private readonly IQuestionService _questionService;
        private readonly ICategoryService _categoryService;

        public QuestionsController(IQuestionService questionService, ICategoryService categoryService)
        {
            _questionService = questionService;
            _categoryService = categoryService;
        }

        [HttpPost]
        public async Task<ActionResult<QuestionDto>> CreateQuestion([FromBody] QuestionDto questionDto)
        {
            return await HandleActionWithErrorLoggingAsync<QuestionDto>(async () =>
            {
                questionDto.UserId = GetCurrentUserId();
                var createdQuestion = await _questionService.CreateQuestionAsync(questionDto);
                return CreatedAtAction(nameof(GetAllQuestions), new { id = createdQuestion.Id }, createdQuestion);
            });
        }

        [HttpGet]
        public async Task<ActionResult<PagedResult<QuestionDto>>> GetAllQuestions([FromQuery] QuestionQuery query)
        {
            return await HandleActionWithErrorLoggingAsync<PagedResult<QuestionDto>>(async () =>
            {
                var result = await _questionService.GetQuestionsAsync(query);
                return Ok(result);
            });
        }

        [HttpGet("category/{categoryId}")]
        public async Task<ActionResult<List<QuestionDto>>> GetQuestionsByCategory(int categoryId)
        {
            return await HandleActionWithErrorLoggingAsync<List<QuestionDto>>(async () =>
            {
                var questions = await _questionService.GetQuestionsByCategoryAsync(categoryId);
                return Ok(questions);
            });
        }

        [AllowAnonymous]
        [HttpGet("categories")]
        public async Task<ActionResult<List<CategoryDto>>> GetAllCategories()
        {
            return await HandleActionWithErrorLoggingAsync<List<CategoryDto>>(async () =>
            {
                var categories = await _categoryService.GetAllCategoriesAsync();
                return Ok(categories);
            });
        }

        [HttpPut("{questionId}")]
        public async Task<ActionResult<QuestionDto>> UpdateQuestion(int questionId, [FromBody] QuestionDto questionDto)
        {
            return await HandleActionWithErrorLoggingAsync<QuestionDto>(async () =>
            {
                var userId = GetCurrentUserId();
                questionDto.UserId = userId;
                var updatedQuestion = await _questionService.UpdateQuestionAsync(questionId, questionDto, userId);
                return Ok(updatedQuestion);
            });
        }

        [HttpDelete("{questionId}")]
        public async Task<ActionResult> DeleteQuestion(int questionId)
        {
            return await HandleActionWithErrorLoggingAsync(async () =>
            {
                var userId = GetCurrentUserId();
                await _questionService.DeleteQuestionAsync(questionId, userId);
                return NoContent();
            });
        }

        // Phase 1 governance: dedicated approval workflow.
        // Anonymous -> 401 (class [Authorize]); authenticated non-admin -> 403
        // via [Authorize(Roles = "Admin")]; the service re-checks the role as backstop.
        [Authorize(Roles = "Admin")]
        [HttpPost("{questionId}/approve")]
        public async Task<ActionResult<QuestionDto>> ApproveQuestion(int questionId)
        {
            return await HandleActionWithErrorLoggingAsync<QuestionDto>(async () =>
            {
                var adminUserId = GetCurrentUserId();
                var approved = await _questionService.ApproveQuestionAsync(
                    questionId, adminUserId, User.IsInRole("Admin"));
                return Ok(approved);
            });
        }

        // Phase 1 governance: reject/unapprove never deletes the question.
        [Authorize(Roles = "Admin")]
        [HttpPost("{questionId}/reject")]
        public async Task<ActionResult<QuestionDto>> RejectQuestion(int questionId)
        {
            return await HandleActionWithErrorLoggingAsync<QuestionDto>(async () =>
            {
                var adminUserId = GetCurrentUserId();
                var rejected = await _questionService.RejectQuestionAsync(
                    questionId, adminUserId, User.IsInRole("Admin"));
                return Ok(rejected);
            });
        }

        [HttpGet("random")]
        public async Task<ActionResult<List<QuestionDto>>> GetRandomQuestions(
     [FromQuery] int? categoryId,
     [FromQuery] int? difficulty,
     [FromQuery] int count = 5)
        {
            return await HandleActionWithErrorLoggingAsync<List<QuestionDto>>(async () =>
            {
                var questions = await _questionService.GetRandomQuestionsAsync(categoryId, difficulty, count);
                return Ok(questions);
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