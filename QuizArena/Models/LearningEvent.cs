using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Phase 2A: canonical outcome vocabulary for learning data.
    /// Objective modes (LEARN / TEST / EXAM / SMART_PRACTICE) use CORRECT /
    /// INCORRECT, always derived server-side from QuestionOptions — never from
    /// the client. FLASHCARD uses SELF_MASTERED / SELF_NOT_MASTERED, which record
    /// the user's self-assessment ("Đã thuộc" / "Chưa thuộc") with IsCorrect left
    /// null, so future mastery models can tell subjective self-assessment apart
    /// from objective correctness.
    /// </summary>
    public static class LearningOutcomes
    {
        public const string Correct = "CORRECT";
        public const string Incorrect = "INCORRECT";
        public const string SelfMastered = "SELF_MASTERED";
        public const string SelfNotMastered = "SELF_NOT_MASTERED";

        public static readonly IReadOnlySet<string> FlashcardOutcomes =
            new HashSet<string>(StringComparer.Ordinal) { SelfMastered, SelfNotMastered };
    }

    public static class DiagnosisReceiptResults
    {
        public const string Applied = "APPLIED";
        public const string IgnoredResult = "IGNORED_RESULT";
        public const string IgnoredMapping = "IGNORED_MAPPING";
        public const string IgnoredState = "IGNORED_STATE";
        public const string IgnoredLate = "IGNORED_LATE";
        public const string IgnoredTimestamp = "IGNORED_TIMESTAMP";
    }

    /// <summary>
    /// Phase 2A: unified append-only learning event stream (SQL Server is the
    /// source of truth; no Python/FastAPI involved).
    ///
    /// Grain: exactly one row per actual answer attempt that the server accepted.
    /// Solo modes (LEARN / TEST / EXAM / SMART_PRACTICE / FLASHCARD) write one
    /// LearningEvent per StudyAnswer inside the same transaction (SessionId links
    /// them 1:1), so there is exactly one canonical event per attempt — never
    /// double-counted. Game modes (QuickMatch / Room / AI Battle) keep their own
    /// tables untouched in Phase 2A; future phases may project them here.
    ///
    /// AttemptNo is server-sequenced per (UserId, QuestionId, Mode): the first
    /// accepted event for that triple is 1, the next is 2, and so on — regardless
    /// of sessions, page reloads, or retry passes. This differs from
    /// StudyAnswer.AttemptNo, which is session-scoped (restarts at 1 per session).
    ///
    /// DifficultySnapshot / CategoryIdSnapshot freeze the question context at
    /// answer time: later edits to Question.Difficulty / CategoryId must never
    /// rewrite history. All snapshots are server-derived, never client-supplied.
    /// </summary>
    public class LearningEvent
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int UserId { get; set; }
        [JsonIgnore]
        public User User { get; set; } = null!;

        [Required]
        public int QuestionId { get; set; }
        [JsonIgnore]
        public Question Question { get; set; } = null!;

        /// <summary>Solo mode: LEARN | TEST | EXAM | SMART_PRACTICE | FLASHCARD.</summary>
        [Required]
        [MaxLength(20)]
        public string Mode { get; set; } = string.Empty;

        /// <summary>Server-sequenced attempt number per (UserId, QuestionId, Mode), 1-based.</summary>
        [Required]
        public int AttemptNo { get; set; } = 1;

        /// <summary>See <see cref="LearningOutcomes"/>.</summary>
        [Required]
        [MaxLength(32)]
        public string Outcome { get; set; } = string.Empty;

        /// <summary>Mirror of the graded result. Null for flashcard self-assessment.</summary>
        public bool? IsCorrect { get; set; }

        /// <summary>Seconds the user spent, when measured. Null = not measured (never fabricated).</summary>
        public int? TimeSpentSeconds { get; set; }

        /// <summary>Authoritative server timestamp (mirrors the session FinishedAt).</summary>
        [Required]
        public DateTime AnsweredAt { get; set; } = DateTime.UtcNow;

        /// <summary>Question.Difficulty frozen at answer time.</summary>
        [Required]
        public int DifficultySnapshot { get; set; }

        /// <summary>Effective CategoryId frozen at answer time. Null = uncategorized.</summary>
        public int? CategoryIdSnapshot { get; set; }

        /// <summary>QuizSet context at answer time, when the session had one.</summary>
        public int? QuizSetId { get; set; }

        /// <summary>Owning solo session (1:1 with the sibling StudyAnswer).</summary>
        [Required]
        public int SessionId { get; set; }
        /// <summary>Validated 1-based order in the owning session; null for historical events.</summary>
        public int? SessionSequence { get; set; }
        [JsonIgnore]
        public StudySession Session { get; set; } = null!;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        /// <summary>Atomic diagnosis receipt, including events with no eligible mapping/result.</summary>
        public DateTime? DiagnosisProcessedAt { get; set; }
        /// <summary>Atomic scheduling receipt. Historical events are never automatically backfilled.</summary>
        public DateTime? SrsProcessedAt { get; set; }
        [MaxLength(40)] public string? SrsResult { get; set; }
        /// <summary>Receipt outcome; legacy receipts remain nullable and are never automatically replayed.</summary>
        [MaxLength(40)] public string? DiagnosisResult { get; set; }



public int? QualityScore { get; set; }

public string? ReviewMethod { get; set; }

public string? ReviewRating { get; set; }


    }
}
