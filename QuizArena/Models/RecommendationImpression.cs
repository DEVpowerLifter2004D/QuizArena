using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Phase 2D: append-only exposure log for deterministic recommendations.
    /// One row per successful GET /api/recommendations/questions, built from the
    /// exact response payload (same result object — never recomputed).
    /// Empty responses ([]) still produce one row with empty arrays, so "no
    /// recommendation found" stays observable. Application code never UPDATEs
    /// or DELETEs impressions; each exposure is a new observation.
    ///
    /// The three JSON arrays are parallel and position-aligned with the returned
    /// response order: QuestionIds[i], ConceptIds[i], Scores[i] describe
    /// response[i]. Scores are the internal deterministic ranking scores.
    /// </summary>
    public class RecommendationImpression
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int UserId { get; set; }
        [JsonIgnore]
        public User User { get; set; } = null!;

        /// <summary>Server-side timestamp of the recommendation response.</summary>
        [Required]
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        /// <summary>Single constant (RecommendationService.AlgorithmVersion).</summary>
        [Required]
        [MaxLength(20)]
        public string AlgorithmVersion { get; set; } = string.Empty;

        /// <summary>JSON array of recommended QuestionIds, in response order.</summary>
        [Required]
        public string QuestionIdsJson { get; set; } = "[]";

        /// <summary>JSON array of per-item ConceptIds, aligned with QuestionIdsJson.</summary>
        [Required]
        public string ConceptIdsJson { get; set; } = "[]";

        /// <summary>JSON array of per-item ranking scores, aligned with QuestionIdsJson.</summary>
        [Required]
        public string ScoresJson { get; set; } = "[]";
    }
}
