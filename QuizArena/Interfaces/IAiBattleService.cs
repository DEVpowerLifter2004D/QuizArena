using QuizArena.DTOs;

namespace QuizArena.Services
{
    public interface IAiBattleService
    {
        /// <summary>Bước "AI hiểu material": phân tích lesson/custom material → topic, focus areas, chất lượng, settings mặc định.</summary>
        Task<AiMaterialAnalysisDto> AnalyzeAsync(int userId, AiAnalyzeRequest request);

        /// <summary>Sinh toàn bộ bộ câu hỏi TRƯỚC trận (chạy ngoài critical path của gameplay).</summary>
        Task<AiBattleBundleDto> GenerateChallengeAsync(int userId, AiChallengeRequest request);

        /// <summary>Chấm một câu trả lời (xác định, không gọi LLM). Client gửi lịch sử + câu hiện tại.</summary>
        Task<AiAnswerResultDto> GradeAnswerAsync(AiAnswerRequest request);

        /// <summary>Kết thúc trận: chấm lại toàn bộ, tính điểm AI, XP, insights, review. Persists AiBattle history (analytics-only).</summary>
        Task<AiBattleResultDto> FinishAsync(int userId, AiFinishRequest request);
    }
}