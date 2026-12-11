using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Frozen question order and content for one RoomMatch. Questions and
    /// options are copied into this table at match start so editing a QuizSet
    /// (or deleting/changing an option) cannot change a running match.
    /// Options are stored as a JSON snapshot because option ids/keys/text and
    /// correctness are all part of the frozen state.
    /// </summary>
    public class RoomQuestion
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public Guid MatchId { get; set; }
        [JsonIgnore]
        public RoomMatch Match { get; set; } = null!;

        [Required]
        public int QuestionId { get; set; }
        [JsonIgnore]
        public Question Question { get; set; } = null!;

        [Required]
        public int QuestionIndex { get; set; }

        // ---- Frozen content snapshot ----

        [Required]
        [MaxLength(1000)]
        public string QuestionText { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? ImageUrl { get; set; }

        [Required]
        [MaxLength(30)]
        public string QuestionType { get; set; } = "MultipleChoice";

        public int Difficulty { get; set; }

        [MaxLength(2000)]
        public string? ExplanationText { get; set; }

        /// <summary>
        /// JSON array of { id, key, text, displayOrder, isCorrect } frozen at
        /// match start and ordered by DisplayOrder.
        /// </summary>
        [Required]
        public string OptionsJson { get; set; } = "[]";
    }
}
