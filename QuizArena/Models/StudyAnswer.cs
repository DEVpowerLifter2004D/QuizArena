using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// One graded answer attempt inside a <see cref="StudySession"/>.
    /// Every attempt is persisted (including retries), but analytics must use
    /// AttemptNo = 1 as the canonical attempt: retries must not inflate the
    /// primary question count or accuracy.
    /// </summary>
    public class StudyAnswer
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int SessionId { get; set; }
        [JsonIgnore]
        public StudySession Session { get; set; } = null!;

        [Required]
        public int QuestionId { get; set; }
        [JsonIgnore]
        public Question Question { get; set; } = null!;

        /// <summary>
        /// 1-based attempt number per question within the session.
        /// AttemptNo = 1 is canonical for questionsAnswered and accuracy.
        /// </summary>
        [Required]
        public int AttemptNo { get; set; } = 1;

        /// <summary>
        /// Key of the option the user selected ("A".."H"). Null = left unanswered
        /// (server grades it as incorrect so denominators match the result screen).
        /// </summary>
        [MaxLength(5)]
        public string? ChosenOptionKey { get; set; }
        /// <summary>Complete normalized option set. Null means historical selection is unknown.</summary>
        public string? ChosenOptionKeysJson { get; set; }
        public int? SessionSequence { get; set; }

        /// <summary>
        /// Server-graded from QuestionOptions. Null = ungraded review
        /// (e.g. flashcards) — excluded from the accuracy denominator.
        /// </summary>
        public bool? IsCorrect { get; set; }

        /// <summary>
        /// Phase 2A: outcome semantics. Objective modes store CORRECT / INCORRECT
        /// (derived server-side, mirroring <see cref="IsCorrect"/>). FLASHCARD
        /// stores the user's self-assessment (SELF_MASTERED / SELF_NOT_MASTERED)
        /// with <see cref="IsCorrect"/> left null, so future mastery calculations
        /// can distinguish subjective self-assessment from objective correctness.
        /// Null = legacy rows written before Phase 2A.
        /// </summary>
        [MaxLength(32)]
        public string? Outcome { get; set; }

        public int? TimeSpentSeconds { get; set; }

        public DateTime AnsweredAt { get; set; } = DateTime.UtcNow;
    }
}
