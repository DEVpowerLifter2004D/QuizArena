namespace QuizArena.DTOs
{
    /// <summary>Nguồn vật liệu học — "My Lessons" = QuizSet của user, hoặc custom text do user dán vào.</summary>
    public static class AiMaterialSource
    {
        public const string Custom = "Custom";
        public const string QuizSet = "QuizSet";
    }

    // ── Input ──────────────────────────────────────────────
    public class AiAnalyzeRequest
    {
        public string Source { get; set; } = AiMaterialSource.Custom;
        public int? QuizSetId { get; set; }
        public string? CustomText { get; set; }
    }

    public class AiChallengeRequest
    {
        public string Source { get; set; } = AiMaterialSource.Custom;
        public int? QuizSetId { get; set; }
        public string? CustomText { get; set; }
        public AiBattleSettingsDto? Settings { get; set; }
        /// <summary>Scope do người chơi chỉnh sửa sau bước analyze — CHỈ LÀ guidance cho generation, không phải nguồn sự thật.</summary>
        public string? Topic { get; set; }
        public List<string>? FocusAreas { get; set; }
    }

    /// <summary>Cài đặt trận đấu — ẩn sau "⚙ Battle Settings", có giới hạn server-side.</summary>
    public class AiBattleSettingsDto
    {
        public int QuestionCount { get; set; } = 10;    // cho phép 5 / 10 / 15 / 20
        public int TimePerQuestion { get; set; } = 15;  // cho phép 10 / 15 / 20
        public string Difficulty { get; set; } = "Adaptive"; // Easy / Medium / Hard / Adaptive
        public List<string> QuestionTypes { get; set; } = new() { "MultipleChoice" }; // MultipleChoice / TrueFalse
    }

    public class AiAnswerRecordDto
    {
        public int QuestionIndex { get; set; }
        public string ChosenOptionKey { get; set; } = string.Empty;
        public int TimeSpent { get; set; }
    }

    public class AiAnswerRequest
    {
        public Guid BattleId { get; set; }
        /// <summary>Token ký HMAC do server trả khi tạo challenge — client không thể đọc/gian lận đáp án.</summary>
        public string Manifest { get; set; } = string.Empty;
        /// <summary>Câu đang trả lời giữ phải được nối vào cuối danh sách (lịch sử + câu hiện tại).</summary>
        public List<AiAnswerRecordDto> Answers { get; set; } = new();
        /// <summary>Index câu cần báo kết quả (mặc định là câu cuối trong Answers).</summary>
        public int QuestionIndex { get; set; }
    }

    public class AiFinishRequest
    {
        public Guid BattleId { get; set; }
        public string Manifest { get; set; } = string.Empty;
        public List<AiAnswerRecordDto> Answers { get; set; } = new();
        /// <summary>Client-observed battle start (for DurationSeconds). Optional; server falls back to SUM(TimeSpent).</summary>
        public DateTime? StartedAt { get; set; }
    }

    // ── Analyze ────────────────────────────────────────────
    /// <summary>Kết quả bước "AI hiểu material" — NOVA tóm tắt scope, chất lượng, settings mặc định.</summary>
    public class AiMaterialAnalysisDto
    {
        public string Topic { get; set; } = string.Empty;
        public List<string> FocusAreas { get; set; } = new();
        public string Quality { get; set; } = "limited";   // "rich" | "limited" | "invalid"
        public List<string> Messages { get; set; } = new();
        public string Difficulty { get; set; } = "Adaptive";
        public int QuestionCount { get; set; } = 10;
        public int TimePerQuestion { get; set; } = 15;
    }

    // ── Challenge (bundle) ────────────────────────────────
    public class AiBattleBundleDto
    {
        public Guid BattleId { get; set; }
        public string Topic { get; set; } = string.Empty;
        public List<string> FocusAreas { get; set; } = new();
        public int QuestionCount { get; set; }
        public int TimePerQuestion { get; set; }
        public string Difficulty { get; set; } = "Adaptive";
        /// <summary>"ai" khi câu hỏi do LLM sinh và pass validation; "fallback" khi dùng deterministic generator.</summary>
        public string GenerationMode { get; set; } = "ai";
        public List<string> Sources { get; set; } = new();
        /// <summary>Câu hỏi KHÔNG kèm đáp án đúng (tương tự QuestionForGameDto).</summary>
        public List<AiBattleQuestionDto> Questions { get; set; } = new();
        /// <summary>Manifest đã ký — client phải gửi lại để server chấm.</summary>
        public string Manifest { get; set; } = string.Empty;
    }

    public class AiBattleQuestionDto
    {
        public int Index { get; set; }
        public string QuestionText { get; set; } = string.Empty;
        /// <summary>Nội dung statement của câu True/False (hiển thị cho người chơi đọc để chọn True/False).</summary>
        public string? Statement { get; set; }
        public string? ImageUrl { get; set; }
        public int Difficulty { get; set; } = 2;
        public string QuestionType { get; set; } = "MultipleChoice";
        public string? SourceRef { get; set; }
        public List<OptionForGameDto> Options { get; set; } = new();
    }

    // ── Answer ─────────────────────────────────────────────
    public class AiAnswerResultDto
    {
        public Guid BattleId { get; set; }
        public int QuestionIndex { get; set; }
        public bool IsCorrect { get; set; }
        public int Gained { get; set; }
        public int BasePoints { get; set; }
        public int SpeedBonus { get; set; }
        public int StreakBonus { get; set; }
        public int Streak { get; set; }
        public int TotalScore { get; set; }
        /// <summary>Điểm NOVA chạy theo prefix (0..current question) — xác định, cùng seed như /finish.</summary>
        public int AiScore { get; set; }
        public string Reaction { get; set; } = string.Empty;
        public string AiStatus { get; set; } = "answered";
    }

    // ── Finish / Result ────────────────────────────────────
    public class AiInsightsDto
    {
        public List<string> StrongAreas { get; set; } = new();
        public List<string> WeakAreas { get; set; } = new();
    }

    public class AiReviewItemDto
    {
        public int QuestionIndex { get; set; }
        public string QuestionText { get; set; } = string.Empty;
        /// <summary>Nội dung statement của câu True/False (hiển thị ở review để người chơi đối chiếu).</summary>
        public string? Statement { get; set; }
        public string? ExplanationText { get; set; }
        public string ChosenOptionKey { get; set; } = string.Empty;
        public string CorrectOptionKey { get; set; } = string.Empty;
        public bool IsCorrect { get; set; }
        public int TimeSpent { get; set; }
        public string? SourceRef { get; set; }
        public List<OptionForGameDto> AllOptions { get; set; } = new();
    }

    public class AiBattleResultDto
    {
        public Guid BattleId { get; set; }
        public bool Won { get; set; }
        public bool Draw { get; set; }
        public int YourScore { get; set; }
        public int AiScore { get; set; }
        public float Accuracy { get; set; }
        public int BestStreak { get; set; }
        public int QuestionsAnswered { get; set; }
        public int XpGained { get; set; }
        public string AiPerformance { get; set; } = string.Empty;
        public AiInsightsDto Insights { get; set; } = new();
        public List<AiReviewItemDto> Review { get; set; } = new();
    }
}