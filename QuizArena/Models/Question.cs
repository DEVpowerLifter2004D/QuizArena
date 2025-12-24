using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    public class Question
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int CategoryId { get; set; }

        [Required]
        public int UserId { get; set; } // Thêm trường này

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

        [JsonIgnore]
        public Category Category { get; set; } = null!;

        [JsonIgnore]
        public User User { get; set; } = null!; // Navigation property

        [JsonIgnore]
        public List<PlayerAnswer> PlayerAnswers { get; set; } = new List<PlayerAnswer>();


        public bool IsAIGenerated { get; set; } = false;  // <-- THÊM: Flag nếu AI tạo

        public bool UseRandomDistractors { get; set; } = true;  // <-- THÊM: Flag random đáp án sai từ pool khác


        public int? QuizSetId { get; set; }  // <-- THÊM: nullable vì question có thể thuộc QuizSet hoặc không
        public QuizSet? QuizSet { get; set; }  // <-- THÊM navigation
    }
}