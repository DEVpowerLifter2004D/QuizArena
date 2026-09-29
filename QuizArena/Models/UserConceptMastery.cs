using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Phase 2B: deterministic, rule-based mastery of one concept by one user,
    /// derived exclusively from the <see cref="LearningEvent"/> stream (never
    /// written by clients). Rows are fully recomputed by
    /// UserConceptMasteryService.RebuildUserAsync, so they are always
    /// reproducible from history — never hand-edited, never ML-inferred.
    ///
    /// CorrectCount/WrongCount mix objective outcomes (CORRECT/INCORRECT) and
    /// flashcard self-assessments (SELF_MASTERED/SELF_NOT_MASTERED); the two
    /// stay distinguishable in the underlying LearningEvents. MasteryScore is
    /// null while SeenCount is 0 (honest "unknown", never fabricated).
    /// </summary>
    public class UserConceptMastery
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int UserId { get; set; }
        [JsonIgnore]
        public User User { get; set; } = null!;

        [Required]
        public int ConceptId { get; set; }
        [JsonIgnore]
        public Concept Concept { get; set; } = null!;

        /// <summary>EMA mastery 0..1. Null = no evidence yet.</summary>
        public double? MasteryScore { get; set; }

        /// <summary>LearningEvents applied (objective + self-assessment).</summary>
        public int SeenCount { get; set; } = 0;

        /// <summary>CORRECT objective outcomes + SELF_MASTERED self-assessments.</summary>
        public int CorrectCount { get; set; } = 0;

        /// <summary>INCORRECT objective outcomes + SELF_NOT_MASTERED self-assessments.</summary>
        public int WrongCount { get; set; } = 0;

        public DateTime? LastSeenAt { get; set; }
        public DateTime? LastCorrectAt { get; set; }
        public DateTime? LastWrongAt { get; set; }

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
