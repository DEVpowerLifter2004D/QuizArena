using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.Controllers;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using System.Threading.Tasks;

namespace QuizArena.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize] // Yêu cầu xác thực cho toàn bộ controller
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
                var createdQuestion = await _questionService.CreateQuestionAsync(questionDto);
                return CreatedAtAction(nameof(GetAllQuestions), new { id = createdQuestion.CategoryId }, createdQuestion);
            });
        }

        [HttpGet]
        public async Task<ActionResult<List<QuestionDto>>> GetAllQuestions()
        {
            return await HandleActionWithErrorLoggingAsync<List<QuestionDto>>(async () =>
            {
                var questions = await _questionService.GetAllQuestionsAsync();
                return Ok(questions);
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

        [AllowAnonymous] // Cho phép gọi mà không cần token
        [HttpGet("categories")]
        public async Task<ActionResult<List<CategoryDto>>> GetAllCategories()
        {
            return await HandleActionWithErrorLoggingAsync<List<CategoryDto>>(async () =>
            {
                var categories = await _categoryService.GetAllCategoriesAsync();
                return Ok(categories);
            });
        }
    }
}