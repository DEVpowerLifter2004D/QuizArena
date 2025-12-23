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

        [Required]
        public int AnswerTime { get; set; } // Thời gian trả lời (giây)
    }
}