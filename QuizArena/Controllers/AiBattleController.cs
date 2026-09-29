using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Services;
using System.Security.Claims;

namespace QuizArena.Controllers
{
    [Route("api/aibattle")]
    [ApiController]
    [Authorize]
    public class AiBattleController : ApiBaseController
    {
        private readonly IAiBattleService _aiBattleService;

        public AiBattleController(IAiBattleService aiBattleService)
        {
            _aiBattleService = aiBattleService;
        }

        // Bước "AI hiểu material": phân tích lesson/custom material → topic, focus areas, chất lượng, settings mặc định.
        [HttpPost("analyze")]
        public async Task<ActionResult<AiMaterialAnalysisDto>> Analyze([FromBody] AiAnalyzeRequest request)
        {
            var userId = GetCurrentUserId();
            return await HandleActionWithErrorLoggingAsync<AiMaterialAnalysisDto>(async () =>
            {
                var result = await _aiBattleService.AnalyzeAsync(userId, request);
                return Ok(result);
            });
        }

        // Sinh toàn bộ bộ câu hỏi TRƯỚC trận (ngoài critical path gameplay) và trả manifest đã ký.
        [HttpPost("challenge")]
        public async Task<ActionResult<AiBattleBundleDto>> GenerateChallenge([FromBody] AiChallengeRequest request)
        {
            var userId = GetCurrentUserId();
            return await HandleActionWithErrorLoggingAsync<AiBattleBundleDto>(async () =>
            {
                var result = await _aiBattleService.GenerateChallengeAsync(userId, request);
                return Ok(result);
            });
        }

        // Chấm một câu trả lời (xác định, không gọi LLM). Client gửi lịch sử + câu hiện tại.
        [HttpPost("answer")]
        public async Task<ActionResult<AiAnswerResultDto>> GradeAnswer([FromBody] AiAnswerRequest request)
        {
            var userId = GetCurrentUserId();
            return await HandleActionWithErrorLoggingAsync<AiAnswerResultDto>(async () =>
            {
                var result = await _aiBattleService.GradeAnswerAsync(request);
                return Ok(result);
            });
        }

        // Kết thúc trận: chấm lại toàn bộ, tính điểm AI, XP, insights, review (+ persist lịch sử AI Battle).
        [HttpPost("finish")]
        public async Task<ActionResult<AiBattleResultDto>> Finish([FromBody] AiFinishRequest request)
        {
            var userId = GetCurrentUserId();
            return await HandleActionWithErrorLoggingAsync<AiBattleResultDto>(async () =>
            {
                var result = await _aiBattleService.FinishAsync(userId, request);
                return Ok(result);
            });
        }

        private int GetCurrentUserId()
        {
            var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(claim) || !int.TryParse(claim, out var userId))
                throw new UnauthorizedException("Invalid user token.");
            return userId;
        }
    }
}