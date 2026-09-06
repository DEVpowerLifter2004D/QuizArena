using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Per-user, per-question history record. Tracks when a user last saw a question
    /// and their correct/wrong counts — used by Question Selection Engine to avoid
    /// recently-seen questions and prefer questions the user struggled with.
    /// Composite primary key: (UserId, QuestionId).
    /// </summary>
    public class UserQuestionHistory
    {
        [Required]
        public int UserId { get; set; }
        [JsonIgnore]
        public User User { get; set; } = null!;

        [Required]
        public int QuestionId { get; set; }
        [JsonIgnore]
        public Question Question { get; set; } = null!;

        /// <summary>UTC timestamp when this user last encountered this question.</summary>
        public DateTime LastSeenAt { get; set; } = DateTime.UtcNow;

        /// <summary>Number of times the user answered this question correctly.</summary>
        public int CorrectCount { get; set; } = 0;

        /// <summary>Number of times the user answered this question incorrectly.</summary>
        public int WrongCount { get; set; } = 0;
    }
}
