using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Phase 2B: middle layer of the knowledge taxonomy.
    /// Category (global, admin/system-owned) 1──N SubTopic.
    /// A SubTopic cannot exist without its Category.
    /// </summary>
    public class SubTopic
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int CategoryId { get; set; }
        [JsonIgnore]
        public Category Category { get; set; } = null!;

        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Description { get; set; }

        /// <summary>Admin can hide without deleting (mirrors Category.IsActive).</summary>
        public bool IsActive { get; set; } = true;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [JsonIgnore]
        public List<Concept> Concepts { get; set; } = new();
    }
}
