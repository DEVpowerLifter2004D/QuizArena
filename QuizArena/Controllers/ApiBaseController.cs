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
            catch (OperationCanceledException) { throw; }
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
            catch (OperationCanceledException) { throw; }
            catch (Exception ex)
            {
                return DefaultErrorHandler(ex, HttpContext);
            }
        }

        protected virtual ActionResult<T> DefaultErrorHandler<T>(Exception ex, HttpContext context)
        {
            Log.Error(ex, "Error occurred in {RequestPath}. TraceId: {TraceId}. Message: {Message}",
                context.Request.Path, System.Diagnostics.Activity.Current?.TraceId.ToString() ?? context.TraceIdentifier, ex.Message);
            if (ex is ValidException or validException)
            {
                return BadRequest(new { error = ex.Message });
            }
            if (ex is FluentValidation.ValidationException)
                return BadRequest(new { error = "Request validation failed." });
            if (ex is Microsoft.EntityFrameworkCore.DbUpdateConcurrencyException)
                return StatusCode(409, new { error = "A concurrent update occurred. Please retry." });
            if (ex is NotFoundException)
            {
                return NotFound(new { error = ex.Message });
            }
            if (ex is ActiveRoomConflictException activeRoomConflict)
            {
                return StatusCode(409, new
                {
                    error = activeRoomConflict.Message,
                    code = "ACTIVE_ROOM_EXISTS",
                    activeRoom = activeRoomConflict.ActiveRoom
                });
            }
            if (ex is ConflictException)
            {
                return StatusCode(409, new { error = ex.Message });
            }
            if (ex is UnauthorizedException)
            {
                return Unauthorized(new { error = ex.Message });
            }
            if (ex is MediaStorageException)
            {
                return StatusCode(503, new { error = ex.Message });
            }
            return StatusCode(500, new
            {
                error = "An unexpected error occurred. Please try again later.",
                traceId = System.Diagnostics.Activity.Current?.TraceId.ToString() ?? context.TraceIdentifier
            });
        }

        protected virtual ActionResult DefaultErrorHandler(Exception ex, HttpContext context) // Thêm overload cho IActionResult
        {
            Log.Error(ex, "Error occurred in {RequestPath}. TraceId: {TraceId}. Message: {Message}",
                context.Request.Path, System.Diagnostics.Activity.Current?.TraceId.ToString() ?? context.TraceIdentifier, ex.Message);
            if (ex is ValidException or validException)
            {
                return BadRequest(new { error = ex.Message });
            }
            if (ex is FluentValidation.ValidationException)
                return BadRequest(new { error = "Request validation failed." });
            if (ex is Microsoft.EntityFrameworkCore.DbUpdateConcurrencyException)
                return StatusCode(409, new { error = "A concurrent update occurred. Please retry." });
            if (ex is NotFoundException)
            {
                return NotFound(new { error = ex.Message });
            }
            if (ex is ActiveRoomConflictException activeRoomConflict)
            {
                return StatusCode(409, new
                {
                    error = activeRoomConflict.Message,
                    code = "ACTIVE_ROOM_EXISTS",
                    activeRoom = activeRoomConflict.ActiveRoom
                });
            }
            if (ex is ConflictException)
            {
                return StatusCode(409, new { error = ex.Message });
            }
            if (ex is UnauthorizedException)
            {
                return Unauthorized(new { error = ex.Message });
            }
            if (ex is MediaStorageException)
            {
                return StatusCode(503, new { error = ex.Message });
            }
            return StatusCode(500, new
            {
                error = "An unexpected error occurred. Please try again later.",
                traceId = System.Diagnostics.Activity.Current?.TraceId.ToString() ?? context.TraceIdentifier
            });
        }
    }
}
