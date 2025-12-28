using System.ComponentModel.DataAnnotations;

namespace QuizArena.DTOs
{
    public class CreateQuizSetDto
    {
        [Required]
        [MaxLength(100)]
        public string Title { get; set; } = string.Empty;

        public string? Description { get; set; }

        public int? CategoryId { get; set; } // Optional, để filter sau

        public bool IsPublic { get; set; } = true;

        public bool IsAIGenerated { get; set; } = false;
    }
}
