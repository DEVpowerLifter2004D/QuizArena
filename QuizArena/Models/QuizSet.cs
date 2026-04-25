using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Bộ câu hỏi — trung tâm của cả 2 chế độ:
    ///   Custom Mode : CategoryId = NULL, IsPublic = false → user tự tạo, chơi riêng
    ///   Quick Play  : CategoryId có giá trị, IsPublic = true → admin tạo, mọi người dùng
    ///
    /// Mọi Room đều phải gắn với 1 QuizSet → đảm bảo công bằng (cùng bộ câu hỏi).
    /// </summary>
    public class QuizSet
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int CreatorId { get; set; }
        public User Creator { get; set; } = null!;

        [Required]
        [MaxLength(100)]
        public string Title { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Description { get; set; }

        /// <summary>
        /// NULL  = Custom Mode (user tự tạo, không phân loại).
        /// Có ID = Quick Play (admin tạo, thuộc category).
        /// </summary>
        public int? CategoryId { get; set; }
        public Category? Category { get; set; }

        /// <summary>
        /// true  = Mọi người search được, dùng được (Quick Play / community share).
        /// false = Private, chỉ creator dùng hoặc join qua RoomCode.
        /// </summary>
        public bool IsPublic { get; set; } = false;

        /// <summary>
        /// "Easy" / "Medium" / "Hard" — tính trung bình từ các Question.Difficulty.
        /// Cache ở đây để hiển thị nhanh, không cần query lại.
        /// </summary>
        [MaxLength(20)]
        public string? DifficultyLabel { get; set; }

        /// <summary>Cache số câu để không phải COUNT(*) mỗi lần.</summary>
        public int TotalQuestions { get; set; } = 0;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Navigation
        public List<Question> Questions { get; set; } = new();

        [JsonIgnore]
        public List<Room> Rooms { get; set; } = new();
    }
}