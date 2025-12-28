using System.ComponentModel.DataAnnotations;

namespace QuizArena.DTOs
{
    public class UpdateQuizSetDto
    {
        [MaxLength(100)]
        public string? Title { get; set; }

        public string? Description { get; set; }

        public int? CategoryId { get; set; }

        public bool? IsPublic { get; set; }
    }
}
