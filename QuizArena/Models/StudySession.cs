using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// One solo study session (Learn / Test / Exam / Smart Practice / Practice).
    /// Written once, at session finish, with a single request (fire-and-forget from the result screen).
    ///
    /// Analytics semantics:
    ///   - studyMinutes = SUM(DurationSeconds) / 60 (elapsed session time, server-clamped).
    ///   - CategoryId is SERVER-RESOLVED from QuizSet.CategoryId — never trusted from frontend.
    ///   - CorrectCount = distinct questions correct on FIRST attempt (AttemptNo = 1).
    /// </summary>
    public class StudySession
    {
        [Key]
        public int Id { get; set; }

        /// <summary>
        /// Client-generated idempotency key. Unique index — a retried finish POST
        /// must not double-count analytics.
        /// </summary>
        [Required]
        public Guid ClientKey { get; set; }
        /// <summary>Null for legacy sessions, whose original payload cannot be verified.</summary>
        [MaxLength(64)] public string? PayloadHash { get; set; }
        public int? PayloadHashVersion { get; set; }

        [Required]
        public int UserId { get; set; }
        [JsonIgnore]
        public User User { get; set; } = null!;

        /// <summary>"LEARN" | "TEST" | "EXAM" | "SMART_PRACTICE" | "FLASHCARD" — server-validated whitelist.</summary>
        [Required]
        [MaxLength(20)]
        public string Mode { get; set; } = string.Empty;

        public int? QuizSetId { get; set; }
        [JsonIgnore]
        public QuizSet? QuizSet { get; set; }

        /// <summary>
        /// Denormalized topic for join-free rollups. Server-resolved from QuizSet.CategoryId.
        /// Null = custom set without a category.
        /// </summary>
        public int? CategoryId { get; set; }
        [JsonIgnore]
        public Category? Category { get; set; }

        public DateTime StartedAt { get; set; } = DateTime.UtcNow;
        public DateTime FinishedAt { get; set; } = DateTime.UtcNow;

        /// <summary>Elapsed session time in seconds (studyMinutes source for solo modes).</summary>
        public int DurationSeconds { get; set; } = 0;

        /// <summary>Distinct questions presented in this session.</summary>
        public int TotalQuestions { get; set; } = 0;

        /// <summary>Distinct questions answered correctly on first attempt. Canonical accuracy numerator.</summary>
        public int CorrectCount { get; set; } = 0;

        // Navigation
        [JsonIgnore] public List<StudyAnswer> Answers { get; set; } = new();
    }
}
