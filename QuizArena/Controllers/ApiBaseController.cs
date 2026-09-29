using Microsoft.AspNetCore.Mvc;
using QuizArena.Exceptions;
using Serilog;

namespace QuizArena.Controllers
{
    [ApiController]
    public abstract class ApiBaseController : ControllerBase
    {
        protected async Task<ActionResult<T>> HandleActionWithErrorLoggingAsync<T>(Func<Task<ActionResult<T>>> action)
        {
            try
            {
                return await action();
            }
            catch (Exception ex)
            {
                return DefaultErrorHandler<T>(ex, HttpContext);
            }
        }

        protected async Task<ActionResult> HandleActionWithErrorLoggingAsync(Func<Task<IActionResult>> action) // Thêm overload cho IActionResult
        {
            try
            {
                return (ActionResult)await action();
            }
            catch (Exception ex)
            {
                return DefaultErrorHandler(ex, HttpContext);
            }
        }

        protected virtual ActionResult<T> DefaultErrorHandler<T>(Exception ex, HttpContext context)
        {
            Log.Error(ex, "Error occurred in {RequestPath}. Message: {Message}", context.Request.Path, ex.Message);
            if (ex is ValidException || ex.Message.Contains("already in use") || ex.Message.Contains("do not match"))
            {
                return BadRequest(new { error = ex.Message });
            }
            if (ex is NotFoundException)
            {
                return NotFound(new { error = ex.Message });
            }
            if (ex is ConflictException)
            {
                return StatusCode(409, new { error = ex.Message });
            }
            if (ex is UnauthorizedException)
            {
                return Unauthorized(new { error = ex.Message });
            }
            return StatusCode(500, new { error = ex.Message });
        }

        protected virtual ActionResult DefaultErrorHandler(Exception ex, HttpContext context) // Thêm overload cho IActionResult
        {
            Log.Error(ex, "Error occurred in {RequestPath}. Message: {Message}", context.Request.Path, ex.Message);
            if (ex is ValidException || ex.Message.Contains("already in use") || ex.Message.Contains("do not match"))
            {
                return BadRequest(new { error = ex.Message });
            }
            if (ex is NotFoundException)
            {
                return NotFound(new { error = ex.Message });
            }
            if (ex is ConflictException)
            {
                return StatusCode(409, new { error = ex.Message });
            }
            if (ex is UnauthorizedException)
            {
                return Unauthorized(new { error = ex.Message });
            }
            return StatusCode(500, new { error = ex.Message });
        }
    }
}