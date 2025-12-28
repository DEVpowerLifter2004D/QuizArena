using System.ComponentModel.DataAnnotations;

namespace QuizArena.DTOs
{
    public class PlayerAnswerDto
    {
        [Required]
        public int QuestionId { get; set; }

        [Required]
        [MaxLength(100)]
        public string ChosenAnswer { get; set; } = string.Empty;

        [Required] // Thêm Required để bắt buộc gửi
        [Range(0, 120)] // Giới hạn hợp lý (tối đa timePerQuestion)
        public double SecondsLeft { get; set; } // ← ĐỔI TỪ int → double
    }
}