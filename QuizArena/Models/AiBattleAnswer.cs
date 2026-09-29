using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Per-question answer in an AI Battle. One row per answered question, stored as-is
    /// from the finish grading pass (mirrors the in-memory AiGradedRecord).
    /// </summary>
    public class AiBattleAnswer
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public Guid BattleId { get; set; }
        [JsonIgnore]
        public AiBattle Battle { get; set; } = null!;

        /// <summary>0-based question index within the battle (mirrors manifest ordering).</summary>
        [Required]
        public int QuestionIndex { get; set; }

        /// <summary>
        /// Null: AI-generated questions are not DB rows. Reserved for future mapping.
        /// </summary>
        public int? QuestionId { get; set; }
        [JsonIgnore]
        public Question? Question { get; set; }

        /// <summary>Per-question focus area from generation — topic granularity for AI battles.</summary>
        [MaxLength(100)]
        public string? FocusArea { get; set; }

        /// <summary>Key of the option the player selected. Empty = left unanswered.</summary>
        [Required]
        [MaxLength(5)]
        public string ChosenOptionKey { get; set; } = string.Empty;

        [Required]
        public int TimeSpent { get; set; } = 0;

        [Required]
        public bool IsCorrect { get; set; } = false;

        [Required]
        public int Gained { get; set; } = 0;

        public DateTime AnsweredAt { get; set; } = DateTime.UtcNow;
    }
}
