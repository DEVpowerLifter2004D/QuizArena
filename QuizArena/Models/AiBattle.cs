using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Persisted AI Battle summary — one row per finished battle, written once at finish time.
    /// Minimum data required for analytics only; generation/scoring behavior is untouched.
    ///
    /// Notes:
    ///   - XpGained is recorded, intentionally NOT applied to User.Xp (no behavior change in Phase 1).
    ///   - LearningStreak behavior is untouched.
    ///   - studyMinutes for AI_BATTLE = DurationSeconds / 60 (elapsed battle time).
    ///   - CategoryId is nullable: QuizSet source resolves from QuizSet, Custom material stays null.
    /// </summary>
    public class AiBattle
    {
        /// <summary>
        /// Reuses the challenge BattleId. Set before SaveChanges — do NOT rely on DB generation.
        /// Natural idempotency key for retried finish requests.
        /// </summary>
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.None)]
        public Guid Id { get; set; }

        [Required]
        public int UserId { get; set; }
        [JsonIgnore]
        public User User { get; set; } = null!;

        /// <summary>"QuizSet" | "Custom" (AiMaterialSource) — minimum needed to interpret CategoryId.</summary>
        [Required]
        [MaxLength(20)]
        public string Source { get; set; } = string.Empty;

        public int? QuizSetId { get; set; }
        [JsonIgnore]
        public QuizSet? QuizSet { get; set; }

        /// <summary>Nullable: resolved from QuizSet for QuizSet source; null for Custom material.</summary>
        public int? CategoryId { get; set; }
        [JsonIgnore]
        public Category? Category { get; set; }

        /// <summary>"ai" | "fallback" when known.</summary>
        [MaxLength(20)]
        public string? GenerationMode { get; set; }

        [Required]
        public int QuestionCount { get; set; } = 0;

        [Required]
        public int CorrectCount { get; set; } = 0;

        /// <summary>Correct / total. Mirrors the finish result payload.</summary>
        [Required]
        public float Accuracy { get; set; } = 0f;

        [Required]
        public int YourScore { get; set; } = 0;

        [Required]
        public int AiScore { get; set; } = 0;

        public bool Won { get; set; } = false;
        public bool Draw { get; set; } = false;

        [Required]
        public int BestStreak { get; set; } = 0;

        /// <summary>Computed XP only — recorded for analytics, NOT applied to the user.</summary>
        [Required]
        public int XpGained { get; set; } = 0;

        public DateTime? StartedAt { get; set; }
        public DateTime FinishedAt { get; set; } = DateTime.UtcNow;

        /// <summary>Elapsed battle time in seconds (studyMinutes source for AI_BATTLE).</summary>
        public int DurationSeconds { get; set; } = 0;

        // Navigation
        [JsonIgnore] public List<AiBattleAnswer> Answers { get; set; } = new();
    }
}
