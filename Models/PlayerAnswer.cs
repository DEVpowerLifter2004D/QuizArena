using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    public class PlayerAnswer
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int UserId { get; set; }

        [Required]
        public int QuestionId { get; set; }

        [Required]
        [MaxLength(100)]
        public string ChosenAnswer { get; set; } = string.Empty;

        [Required]
        public bool IsCorrect { get; set; }

        [Required]
        public DateTime AnswerTime { get; set; } = DateTime.UtcNow;

        // Navigation properties
        [JsonIgnore]
        public User User { get; set; } = null!;

        [JsonIgnore]
        public Question Question { get; set; } = null!;
    }
}
