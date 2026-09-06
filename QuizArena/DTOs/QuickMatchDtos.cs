namespace QuizArena.DTOs
{
    // ── Topic ──────────────────────────────────────────────
    public class QuickMatchTopicDto
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? IconUrl { get; set; }
    }

    // ── Profile / ranking ────────────────────────────────
    public class QuickMatchProfileDto
    {
        public int UserId { get; set; }
        public string Username { get; set; } = string.Empty;
        public string? AvatarUrl { get; set; }
        public int Rating { get; set; }
        public int Xp { get; set; }
        public int BattleStreak { get; set; }
        public int LearningStreak { get; set; }
        public int Wins { get; set; }
        public int MatchesPlayed { get; set; }
        public string League { get; set; } = "Bronze";
        public int Rank { get; set; }      // "You are #7" — không bao giờ hiện global #42,391
        public int TotalPlayers { get; set; }
    }

    public class QuickMatchOpponentDto
    {
        public int UserId { get; set; }
        public string Username { get; set; } = string.Empty;
        public string? AvatarUrl { get; set; }
        public int Rating { get; set; }
    }

    // ── Gameplay payloads ────────────────────────────────
    public class QuickMatchStartPayload
    {
        public Guid MatchId { get; set; }
        public int QuestionCount { get; set; }
        public int TimePerQuestion { get; set; }
        public string CategoryLabel { get; set; } = "Random";
        public QuickMatchOpponentDto Opponent { get; set; } = new();
        public int YourRating { get; set; }
    }

    public class QuickMatchQuestionPayload
    {
        public Guid MatchId { get; set; }
        public int QuestionIndex { get; set; }
        public int TotalQuestions { get; set; }
        public int TimePerQuestion { get; set; }
        public QuestionForGameDto Question { get; set; } = new();
    }

    // Feedback duy nhất khi trả lời: "✓ CORRECT +135" — không chia nhỏ +100 +27 +15
    public class QuickMatchAnswerResultPayload
    {
        public Guid MatchId { get; set; }
        public int QuestionIndex { get; set; }
        public bool IsCorrect { get; set; }
        public int Gained { get; set; }        // TỔNG điểm nhận được (100 + speed + streak)
        public int BasePoints { get; set; }    // 100
        public int SpeedBonus { get; set; }    // 0..25
        public int StreakBonus { get; set; }   // 0..15
        public int Streak { get; set; }        // số câu đúng liên tiếp hiện tại
        public int TotalScore { get; set; }
    }

    public class QuickMatchReviewDto
    {
        public int QuestionId { get; set; }
        public string QuestionText { get; set; } = string.Empty;
        public string? ExplanationText { get; set; }
        public string ChosenOptionKey { get; set; } = string.Empty;
        public string CorrectOptionKey { get; set; } = string.Empty;
        public bool IsCorrect { get; set; }
        public int TimeSpent { get; set; }
        public List<OptionForGameDto> AllOptions { get; set; } = new();
    }

    public class QuickMatchResultPayload
    {
        public Guid MatchId { get; set; }
        public bool Won { get; set; }
        public bool Draw { get; set; }
        public int YourScore { get; set; }
        public int OpponentScore { get; set; }
        public float YourAccuracy { get; set; }
        public float OpponentAccuracy { get; set; }
        public int BestStreak { get; set; }
        // Rating / XP gains
        public int RatingBefore { get; set; }
        public int RatingAfter { get; set; }
        public int RatingDelta { get; set; }
        public int XpGained { get; set; }
        public int LearningStreak { get; set; }
        public int BattleStreak { get; set; }
        public QuickMatchOpponentDto Opponent { get; set; } = new();
        public List<QuickMatchReviewDto> Review { get; set; } = new();
    }

    public class QuickMatchChatPayload
    {
        public int UserId { get; set; }
        public string Username { get; set; } = string.Empty;
        public string Message { get; set; } = string.Empty;
        public DateTime Timestamp { get; set; }
    }

    // ── Recovery / reconnect payloads ──────────────────────────────
    public class QuickMatchRecoveryPayload
    {
        public Guid MatchId { get; set; }
        public QuickMatchOpponentDto Opponent { get; set; } = new();
        public int YourScore { get; set; }
        public int OpponentScore { get; set; }
        public int CurrentQuestionIndex { get; set; }
        public int TotalQuestions { get; set; }
        public int TimePerQuestion { get; set; }
        public string CategoryLabel { get; set; } = "Random";
        public int YourRating { get; set; }
        /// <summary>Seconds remaining for the current question (clamped 0..TimePerQuestion).</summary>
        public int SecondsLeft { get; set; }
        /// <summary>True if the reconnecting player has already answered the current question.</summary>
        public bool AnsweredCurrentQuestion { get; set; }
        /// <summary>The current question (without IsCorrect — client must not see correct answers).</summary>
        public QuickMatchQuestionDto? CurrentQuestion { get; set; }
        /// <summary>History of all questions the reconnecting player has answered so far.</summary>
        public List<QuickMatchAnsweredQuestionDto> AnsweredQuestions { get; set; } = new();
    }

    public class QuickMatchQuestionDto
    {
        public int Id { get; set; }
        public string QuestionText { get; set; } = string.Empty;
        public string? ImageUrl { get; set; }
        public int Difficulty { get; set; }
        public string QuestionType { get; set; } = string.Empty;
        public List<OptionForGameDto> Options { get; set; } = new();
    }

    public class QuickMatchAnsweredQuestionDto
    {
        public int QuestionIndex { get; set; }
        public int QuestionId { get; set; }
        public string ChosenOptionKey { get; set; } = string.Empty;
        public bool IsCorrect { get; set; }
        public int TimeSpent { get; set; }
        public int Gained { get; set; }
    }
}