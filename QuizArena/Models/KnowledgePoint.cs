using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Phase 2B: atomic learning point of the knowledge taxonomy.
    /// Concept 1──N KnowledgePoint. Reserved for future recommendation use;
    /// Phase 2B persists the structure but computes mastery at Concept grain only.
    /// </summary>
    public class KnowledgePoint
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int ConceptId { get; set; }
        [JsonIgnore]
        public Concept Concept { get; set; } = null!;

        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Description { get; set; }

        public bool IsActive { get; set; } = true;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
