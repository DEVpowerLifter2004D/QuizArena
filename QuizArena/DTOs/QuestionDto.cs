using System.ComponentModel.DataAnnotations;

namespace QuizArena.DTOs
{
    public class QuestionOptionDto
    {
        public int Id { get; set; }
        public int QuestionId { get; set; }

        [Required]
        [MaxLength(5)]
        public string Key { get; set; } = string.Empty;

        [Required]
        [MaxLength(500)]
        public string Text { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? ImageUrl { get; set; }

        public bool IsCorrect { get; set; }
        public int DisplayOrder { get; set; }
    }

    public class QuestionDto
    {
        public int Id { get; set; }
        public int? CategoryId { get; set; }

        public int UserId { get; set; }
        public int? QuizSetId { get; set; }

        [Required]
        [MaxLength(1000)]
        public string QuestionText { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? ImageUrl { get; set; }

        [MaxLength(2000)]
        public string? ExplanationText { get; set; }

        [Required]
        [MaxLength(30)]
        public string QuestionType { get; set; } = "MultipleChoice";

        [Required]
        [Range(1, 3)]
        public int Difficulty { get; set; } = 1;

        public bool IsApproved { get; set; } = true;
        public List<QuestionOptionDto> Options { get; set; } = new();

        // Legacy fields for older UI payloads.
        [MaxLength(500)]
        public string? OptionA { get; set; }

        [MaxLength(500)]
        public string? OptionB { get; set; }

        [MaxLength(500)]
        public string? OptionC { get; set; }

        [MaxLength(500)]
        public string? OptionD { get; set; }

        [MaxLength(500)]
        public string? CorrectAnswer { get; set; }
    }
}
