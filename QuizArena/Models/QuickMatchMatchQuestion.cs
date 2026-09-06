using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Question assigned to a Quick Match. 0-based QuestionOrder (0..6).
    /// Both players share the same set — this is the fairness guarantee.
    /// </summary>
    public class QuickMatchMatchQuestion
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public Guid MatchId { get; set; }
        [JsonIgnore]
        public QuickMatchMatch Match { get; set; } = null!;

        [Required]
        public int QuestionId { get; set; }
        [JsonIgnore]
        public Question Question { get; set; } = null!;

        /// <summary>0-based order (0, 1, 2, 3, 4, 5, 6).</summary>
        [Required]
        public int QuestionOrder { get; set; }
    }
}
