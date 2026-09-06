using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Persisted Quick Match — lưu lại kết quả trận đấu 1v1.
    /// Trận gameplay vẫn chạy in-memory; entity này là audit trail + reconnect source.
    /// </summary>
    public class QuickMatchMatch
    {
        /// <summary>
        /// Application-generated Guid. Set before SaveChanges — do NOT rely on DB generation.
        /// </summary>
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.None)]
        public Guid Id { get; set; } = Guid.NewGuid();

        [Required]
        public int PlayerAId { get; set; }
        [JsonIgnore]
        public User PlayerA { get; set; } = null!;

        [Required]
        public int PlayerBId { get; set; }
        [JsonIgnore]
        public User PlayerB { get; set; } = null!;

        /// <summary>
        /// Topic (Category) selected when entering queue. FK → Category.
        /// </summary>
        [Required]
        public int TopicId { get; set; }
        [JsonIgnore]
        public Category Topic { get; set; } = null!;

        /// <summary>"Playing" | "Finished" | "Aborted"</summary>
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = "Playing";

        public int PlayerAScore { get; set; } = 0;
        public int PlayerBScore { get; set; } = 0;

        public int RatingDeltaA { get; set; } = 0;
        public int RatingDeltaB { get; set; } = 0;

        /// <summary>Index of the currently active question (0-based). Updated as match progresses.</summary>
        public int CurrentQuestionIndex { get; set; } = 0;

        /// <summary>UTC timestamp when the current question was sent to players. Used for server-side timer recovery.</summary>
        public DateTime? QuestionSentAt { get; set; }

        public DateTime StartedAt { get; set; } = DateTime.UtcNow;
        public DateTime? FinishedAt { get; set; }

        // Navigation
        [JsonIgnore] public List<QuickMatchMatchQuestion> MatchQuestions { get; set; } = new();
        [JsonIgnore] public List<QuickMatchAnswer> Answers { get; set; } = new();
    }
}
