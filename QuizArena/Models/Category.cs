using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Chủ đề/danh mục — chỉ dùng cho Quick Play Mode (admin tạo sẵn).
    /// Custom Mode (user tự tạo QuizSet) KHÔNG cần gắn Category.
    /// </summary>
    public class Category
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [MaxLength(50)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(200)]
        public string? Description { get; set; }

        /// <summary>URL icon hiển thị trên UI (emoji hoặc image).</summary>
        [MaxLength(500)]
        public string? IconUrl { get; set; }

        /// <summary>Admin có thể ẩn category mà không cần xóa.</summary>
        public bool IsActive { get; set; } = true;

        // Navigation
        [JsonIgnore]
        public List<QuizSet> QuizSets { get; set; } = new();

        [JsonIgnore]
        public List<Question> Questions { get; set; } = new();

        // Quick Match
        [JsonIgnore]
        public List<QuickMatchMatch> QuickMatchMatches { get; set; } = new();

        // Phase 2B: knowledge taxonomy root (Category 1──N SubTopic).
        [JsonIgnore]
        public List<SubTopic> SubTopics { get; set; } = new();
    }
}