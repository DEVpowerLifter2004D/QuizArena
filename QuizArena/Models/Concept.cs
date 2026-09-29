using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Phase 2B: stable mastery-tracking unit of the knowledge taxonomy.
    /// SubTopic 1──N Concept. Concepts are the grain of <see cref="UserConceptMastery"/>.
    /// </summary>
    public class Concept
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int SubTopicId { get; set; }
        [JsonIgnore]
        public SubTopic SubTopic { get; set; } = null!;

        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Description { get; set; }

        public bool IsActive { get; set; } = true;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [JsonIgnore]
        public List<KnowledgePoint> KnowledgePoints { get; set; } = new();
        [JsonIgnore]
        public List<QuestionConcept> QuestionConcepts { get; set; } = new();
    }
}
