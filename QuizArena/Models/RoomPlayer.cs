using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// A player's membership in a Room plus current-match power-up and
    /// connection state. Power-up fields reset when a new match starts.
    /// </summary>
    public class RoomPlayer
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int RoomId { get; set; }
        [JsonIgnore]
        public Room Room { get; set; } = null!;

        [Required]
        public int UserId { get; set; }
        [JsonIgnore]
        public User User { get; set; } = null!;

        public DateTime JoinedAt { get; set; } = DateTime.UtcNow;

        /// <summary>User has clicked "Ready". Host starts when all players are ready.</summary>
        public bool IsReady { get; set; } = false;

        /// <summary>Running total for the current match.</summary>
        public int Score { get; set; } = 0;

        // --- Power-ups (one charge per player per match) ---
        public bool FiftyFiftyUsed { get; set; }
        public int? FiftyFiftyQuestionId { get; set; }

        [MaxLength(50)]
        public string? FiftyFiftyEliminatedKeys { get; set; }

        public bool DoublePointsUsed { get; set; }
        public int? DoublePointsTargetQuestionId { get; set; }
        public DateTime? DoublePointsActivatedAt { get; set; }

        // --- Connection state ---
        [MaxLength(20)]
        public string? ConnectionStatus { get; set; } = "Online";
        public DateTime? DisconnectedAt { get; set; }
    }
}
