using System.ComponentModel.DataAnnotations;

namespace QuizArena.Models
{
    public class QuizSet
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int CreatorId { get; set; }  // User tạo (host hoặc AI)
        public User Creator { get; set; } = null!;

        [Required]
        [MaxLength(100)]
        public string Title { get; set; } = string.Empty;  // Tên quiz

        public string? Description { get; set; }

        public int? CategoryId { get; set; }
        public Category? Category { get; set; }

        public bool IsPublic { get; set; } = true;  // Có thể search/share

        public bool IsAIGenerated { get; set; } = false;  // AI tạo tự động

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public List<Question> Questions { get; set; } = new List<Question>();  // Bộ câu hỏi
    }
}
