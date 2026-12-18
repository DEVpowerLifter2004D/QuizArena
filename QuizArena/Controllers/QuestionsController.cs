using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Services;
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
        private readonly IMediaStorageService _mediaStorage;

        public QuestionsController(
            IQuestionService questionService,
            ICategoryService categoryService,
            IMediaStorageService mediaStorage)
        {
            _questionService = questionService;
            _categoryService = categoryService;
            _mediaStorage = mediaStorage;
        }

        // Editor image upload: lets the author pick a file from their computer
        // instead of pasting a public URL. Images are stored in Cloudinary only.
        // `purpose` selects the server-controlled folder: "question" (default) or
        // "option". Clients can never choose a folder or public ID.
        [HttpPost("images")]
        [RequestSizeLimit(5 * 1024 * 1024)]
        public async Task<ActionResult<object>> UploadQuestionImage(
            IFormFile? file,
            [FromForm] string? purpose,
            CancellationToken cancellationToken)
        {
            return await HandleActionWithErrorLoggingAsync<object>(async () =>
            {
                if (file is null || file.Length == 0)
                {
                    throw new ValidException("Choose an image file to upload.");
                }

                if (file.Length > 5 * 1024 * 1024)
                {
                    throw new ValidException("The image must be 5 MB or smaller.");
                }

                var kind = ResolveMediaKind(purpose);

                var extension = await ImageUploadReader.DetectExtensionAsync(file, cancellationToken);
                if (extension is null)
                {
                    throw new ValidException("Use a PNG, JPEG, WebP or GIF image.");
                }

                await using var content = file.OpenReadStream();
                var upload = await _mediaStorage.UploadAsync(content, extension, kind, cancellationToken);
                if (!upload.Succeeded || string.IsNullOrWhiteSpace(upload.Url))
                {
                    throw new MediaStorageException(
                        upload.Error ?? "The image could not be uploaded.");
                }

                return Ok((object)new { url = upload.Url });
            });
        }

        private static MediaKind ResolveMediaKind(string? purpose)
        {
            if (string.IsNullOrWhiteSpace(purpose))
            {
                // Backward compatible default for existing editor clients.
                return MediaKind.Question;
            }

            return purpose.Trim().ToLowerInvariant() switch
            {
                "question" => MediaKind.Question,
                "option" or "answer" or "answer-option" => MediaKind.AnswerOption,
                _ => throw new ValidException("Unknown image purpose."),
            };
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