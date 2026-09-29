using System.ComponentModel.DataAnnotations;

namespace QuizArena.DTOs
{
    public class SubTopicDto
    {
        public int Id { get; set; }
        public int CategoryId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class CreateSubTopicDto
    {
        [Required]
        public int CategoryId { get; set; }

        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Description { get; set; }
    }

    public class ConceptDto
    {
        public int Id { get; set; }
        public int SubTopicId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class CreateConceptDto
    {
        [Required]
        public int SubTopicId { get; set; }

        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Description { get; set; }
    }

    public class KnowledgePointDto
    {
        public int Id { get; set; }
        public int ConceptId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class CreateKnowledgePointDto
    {
        [Required]
        public int ConceptId { get; set; }

        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Description { get; set; }
    }

    public class QuestionConceptDto
    {
        public int Id { get; set; }
        public int QuestionId { get; set; }
        public int ConceptId { get; set; }
        public string ConceptName { get; set; } = string.Empty;
        public string Source { get; set; } = string.Empty;
        public int? Confidence { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class AssignQuestionConceptDto
    {
        [Required]
        public int ConceptId { get; set; }

        /// <summary>
        /// Optional; defaults to MANUAL. Must be one of ConceptMappingSources.
        /// </summary>
        [MaxLength(20)]
        public string? Source { get; set; }

        /// <summary>Optional informational confidence 0-100.</summary>
        public int? Confidence { get; set; }
    }
}
