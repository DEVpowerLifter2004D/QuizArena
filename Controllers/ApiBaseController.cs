using Microsoft.AspNetCore.Mvc;
using Serilog;

namespace QuizArena.Controllers
{
    [ApiController]
    public abstract class ApiBaseController : ControllerBase
    {
        protected delegate IActionResult ErrorHandlerDelegate(Exception ex, HttpContext context);

      

        protected async Task<ActionResult<T>> HandleActionWithErrorLoggingAsync<T>(Func<Task<ActionResult<T>   >      > action)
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

        protected virtual ActionResult<T> DefaultErrorHandler<T>(Exception ex, HttpContext context)
        {
            // Log error with Serilog
            Log.Error(ex, "Error occurred in {RequestPath}. Message: {Message}", context.Request.Path, ex.Message);

            // Return appropriate response based on exception type
            if (ex.Message.Contains("already in use") || ex.Message.Contains("do not match"))
            {
                return BadRequest(new { error = ex.Message });
            }

            return StatusCode(500, new { error = "An unexpected error occurred. Please try again later." });
        }
    }
}