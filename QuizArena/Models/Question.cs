using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    // Cau hoi - khong luu option truc tiep, thay bang QuestionOption rieng.
    // Ho tro: 2/3/4/5 dap an, multiple correct answers, True/False...
    // CorrectAnswer da chuyen sang QuestionOption.IsCorrect
    public class Question
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int CreatorId { get; set; }
        [JsonIgnore]
        public User Creator { get; set; } = null!;

        // NULL = Custom Mode (khong phan loai)
        // Co ID = Quick Play (thuoc category he thong)
        public int? CategoryId { get; set; }
        [JsonIgnore]
        public Category? Category { get; set; }

        // NULL = pool chung cua category
        // Co ID = thuoc bo de cu the
        public int? QuizSetId { get; set; }
        [JsonIgnore]
        public QuizSet? QuizSet { get; set; }

        [Required]
        [MaxLength(1000)]
        public string QuestionText { get; set; } = string.Empty;

        // URL anh minh hoa (optional)
        [MaxLength(500)]
        public string? ImageUrl { get; set; }

        // Giai thich dap an dung - quan trong nhat cho muc tieu "hoc tu sai lam"
        [MaxLength(2000)]
        public string? ExplanationText { get; set; }

        // 1 = De, 2 = Trung binh, 3 = Kho
        [Required]
        [Range(1, 3)]
        public int Difficulty { get; set; } = 1;

        /// <summary>
        /// Phase 2B: calibrated difficulty 1-3 derived deterministically from
        /// actual LearningEvent history (see mastery service). Null = insufficient
        /// evidence. Never overwrites <see cref="Difficulty"/> (self-declared) and
        /// never rewrites historical LearningEvent.DifficultySnapshot rows.
        /// </summary>
        [Range(1, 3)]
        public int? CalibratedDifficulty { get; set; }
        /// <summary>Question-scoped optimistic calibration fence, changed on every aggregate write.</summary>
        [JsonIgnore] public Guid CalibrationVersion { get; set; } = Guid.NewGuid();

        // "MultipleChoice" | "TrueFalse" | "MultipleCorrect" (mo rong sau)
        [Required]
        [MaxLength(30)]
        public string QuestionType { get; set; } = "MultipleChoice";

        // Phase 1 governance: new questions are DRAFT by default.
        // false = draft / awaiting admin review (server-controlled, never from client)
        // true  = approved via the admin approval endpoint only.
        public bool IsApproved { get; set; } = false;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Navigation
        public List<QuestionOption> Options { get; set; } = new();
        [JsonIgnore] public List<QuestionConcept> QuestionConcepts { get; set; } = new();
        [JsonIgnore] public List<PlayerAnswer> PlayerAnswers { get; set; } = new();
        [JsonIgnore] public List<BookmarkedQuestion> BookmarkedByUsers { get; set; } = new();
        // Quick Match
        [JsonIgnore] public List<QuickMatchMatchQuestion> QuickMatchMatchQuestions { get; set; } = new();
        [JsonIgnore] public List<UserQuestionHistory> QuestionHistory { get; set; } = new();
        [JsonIgnore] public List<UserReviewState> UserReviewStates { get; set; } = new();
    }
}
