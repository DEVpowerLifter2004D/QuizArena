using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Phase 2B: allowed provenance of a <see cref="QuestionConcept"/> mapping.
    /// String convention matches the codebase (uppercase constants like
    /// "LEARN", "MultipleChoice", "Casual").
    /// </summary>
    public static class ConceptMappingSources
    {
        /// <summary>Confirmed by a human (admin/staff). Authoritative for mastery.</summary>
        public const string Manual = "MANUAL";
        /// <summary>Produced by a deterministic system rule. Authoritative for mastery.</summary>
        public const string Rule = "RULE";
        /// <summary>Suggested by AI. NEVER authoritative: excluded from mastery.</summary>
        public const string Ai = "AI";
        /// <summary>Bulk-imported from an external source. Excluded from mastery.</summary>
        public const string Imported = "IMPORTED";

        public static readonly IReadOnlySet<string> All =
            new HashSet<string>(StringComparer.Ordinal) { Manual, Rule, Ai, Imported };

        /// <summary>Sources trusted by the mastery calculator.</summary>
        public static readonly IReadOnlySet<string> Authoritative =
            new HashSet<string>(StringComparer.Ordinal) { Manual, Rule };
    }

    /// <summary>
    /// Phase 2B: many-to-many link between Question and Concept.
    /// A question may have 0, 1, or many concepts; unmapped questions are
    /// honestly represented as unmapped (never fabricated).
    /// AI-suggested mappings stay visibly distinct from human-confirmed ones
    /// via <see cref="Source"/> and are excluded from mastery (see
    /// <see cref="ConceptMappingSources"/>).
    /// </summary>
    public class QuestionConcept
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int QuestionId { get; set; }
        [JsonIgnore]
        public Question Question { get; set; } = null!;

        [Required]
        public int ConceptId { get; set; }
        [JsonIgnore]
        public Concept Concept { get; set; } = null!;

        /// <summary>One of <see cref="ConceptMappingSources"/>; server-validated.</summary>
        [Required]
        [MaxLength(20)]
        public string Source { get; set; } = ConceptMappingSources.Manual;

        /// <summary>
        /// Optional mapper confidence 0-100. Informational only in Phase 2B:
        /// never treated as ground truth, never used by mastery.
        /// </summary>
        public int? Confidence { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
