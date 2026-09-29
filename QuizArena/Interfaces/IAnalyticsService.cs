using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    public interface IAnalyticsService
    {
        /// <summary>
        /// Builds the Learning Analytics dashboard payload from persisted canonical answers.
        /// range: "7d" | "30d" | "3m" (default "7d"). mode: "ALL" | "LEARN" | "TEST" | "EXAM" | "AI_BATTLE" (default "ALL").
        /// Invalid values throw <see cref="Exceptions.ValidException"/> (mapped to 400).
        /// </summary>
        Task<AnalyticsResponseDto> GetAnalyticsAsync(int userId, string? range, string? mode);
    }
}
