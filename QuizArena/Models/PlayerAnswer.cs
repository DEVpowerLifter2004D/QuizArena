using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// One persisted answer (or explicit timeout row) for a Room match question.
    /// Scoring is server-authoritative: PointsAwarded and ResponseTimeMs are
    /// calculated from server receipt time, never from client input.
    /// </summary>
    public class PlayerAnswer
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int RoomId { get; set; }
        [JsonIgnore]
        public Room Room { get; set; } = null!;

        /// <summary>Null only for legacy answers created before match persistence.</summary>
        public Guid? MatchId { get; set; }
        [JsonIgnore]
        public RoomMatch? Match { get; set; }

        [Required]
        public int UserId { get; set; }
        [JsonIgnore]
        public User User { get; set; } = null!;

        [Required]
        public int QuestionId { get; set; }
        [JsonIgnore]
        public Question Question { get; set; } = null!;

        public int? QuestionIndex { get; set; }

        /// <summary>
        /// Legacy single key kept for compatibility/review.
        /// </summary>
        [Required]
        [MaxLength(5)]
        public string ChosenOptionKey { get; set; } = string.Empty;

        /// <summary>Normalized, sorted CSV of all keys selected by the player.</summary>
        [MaxLength(50)]
        public string? ChosenOptionKeys { get; set; }

        public bool IsCorrect { get; set; }

        /// <summary>Answered | Timeout | NoAnswer</summary>
        [Required]
        [MaxLength(20)]
        public string AnswerStatus { get; set; } = "Answered";

        public int PointsAwarded { get; set; }

        /// <summary>Server receipt time minus question start, in milliseconds.</summary>
        public int ResponseTimeMs { get; set; }

        public DateTime AnsweredAt { get; set; } = DateTime.UtcNow;

        /// <summary>Legacy client-supplied value; never used for scoring.</summary>
        public int TimeSpent { get; set; } = 0;
    }
}
