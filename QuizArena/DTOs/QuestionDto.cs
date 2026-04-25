using System.ComponentModel.DataAnnotations;

namespace QuizArena.DTOs
{
    public class QuestionDto
    {
        public int Id { get; set; } // Thêm trường Id
        [Required]
        public int? CategoryId { get; set; }

        public int UserId { get; set; } // Thêm trường này, nhưng có thể bỏ qua khi gửi từ client

        [Required]
        [MaxLength(500)]
        public string QuestionText { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string OptionA { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string OptionB { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string OptionC { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string OptionD { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string CorrectAnswer { get; set; } = string.Empty;

        [Required]
        [Range(1, 3)]
        public int Difficulty { get; set; }
        public int? QuizSetId { get; set; }
    }
}