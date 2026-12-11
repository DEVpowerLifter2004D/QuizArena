using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Persisted lifecycle record for one Room game. Runtime gameplay details
    /// (phase, deadline, timers) live in memory only; this row is the durable
    /// source of truth for Active/Finished/Aborted after a restart.
    /// </summary>
    public class RoomMatch
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();

        [Required]
        public int RoomId { get; set; }
        [JsonIgnore]
        public Room Room { get; set; } = null!;

        [Required]
        public int QuizSetId { get; set; }

        /// <summary>Active | Finished | Aborted</summary>
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = "Active";

        [Required]
        public DateTime StartedAt { get; set; } = DateTime.UtcNow;

        public DateTime? EndedAt { get; set; }
        public DateTime? AbortedAt { get; set; }

        [MaxLength(50)]
        public string? AbortReason { get; set; }

        [Required]
        public int QuestionCount { get; set; }

        [Required]
        public int TimePerQuestion { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [JsonIgnore] public List<RoomQuestion> Questions { get; set; } = new();
        [JsonIgnore] public List<Result> Results { get; set; } = new();
    }
}
