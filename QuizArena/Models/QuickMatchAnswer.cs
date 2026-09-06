using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Per-player answer in a Quick Match. One row per player per question.
    /// </summary>
    public class QuickMatchAnswer
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public Guid MatchId { get; set; }
        [JsonIgnore]
        public QuickMatchMatch Match { get; set; } = null!;

        [Required]
        public int MatchQuestionId { get; set; }
        [JsonIgnore]
        public QuickMatchMatchQuestion MatchQuestion { get; set; } = null!;

        [Required]
        public int UserId { get; set; }
        [JsonIgnore]
        public User User { get; set; } = null!;

        /// <summary>Key of the option the player selected: "A", "B", "C", "D"...</summary>
        [Required]
        [MaxLength(5)]
        public string SelectedOptionKey { get; set; } = string.Empty;

        public bool IsCorrect { get; set; }

        /// <summary>Server-computed seconds from question start to answer (not trusted from client).</summary>
        public int ResponseTime { get; set; }

        /// <summary>Points earned for this answer (0-140).</summary>
        public int Score { get; set; }

        public DateTime AnsweredAt { get; set; } = DateTime.UtcNow;
    }
}
