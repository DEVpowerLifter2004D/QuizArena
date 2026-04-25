using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Câu hỏi user đánh dấu để ôn lại sau.
    /// Dùng cho tính năng "Bookmark câu khó" trong Practice Mode.
    ///
    /// Kết hợp với PlayerAnswer.IsCorrect = false để hiển thị
    /// danh sách "Câu sai + câu đã bookmark" → trang Ôn tập.
    /// </summary>
    public class BookmarkedQuestion
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int UserId { get; set; }
        [JsonIgnore]
        public User User { get; set; } = null!;

        [Required]
        public int QuestionId { get; set; }
        [JsonIgnore]
        public Question Question { get; set; } = null!;

        public DateTime BookmarkedAt { get; set; } = DateTime.UtcNow;
    }
}