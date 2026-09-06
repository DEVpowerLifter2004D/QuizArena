namespace QuizArena.Services
{
    // MỌI hằng số gameplay của Quick Match tập trung tại đây — dễ chỉnh sau khi user muốn thay đổi.
    public static class QuickMatchRules
    {
        public const int QuestionCount = 7;          // Quick Match: 7 câu
        public const int TimePerQuestion = 15;       // 10-15s/câu (spec: dùng 15s)
        public const int BaseRating = 1000;

        // Scoring: Accuracy-first. Correct = 100 + speed(0..25) + streak(0..15), max 140. Wrong = 0 (không trừ).
        public const int CorrectBasePoints = 100;
        public const int MaxSpeedBonus = 25;
        public const int MaxStreakBonus = 15;

        // Streak bonus cap theo spec: 1 streak = +0, 2 = +5, 3 = +10, 4+ = +15
        public static int StreakBonusFor(int streak)
        {
            return streak switch
            {
                >= 4 => MaxStreakBonus,
                3 => 10,
                2 => 5,
                _ => 0
            };
        }

        /// <summary>Speed bonus tuyến tính: trả lời ngay → 25, hết giờ → 0.</summary>
        public static int SpeedBonusFor(int timeSpent, int timePerQuestion)
        {
            var ratio = 1.0 - (double)Math.Clamp(timeSpent, 0, timePerQuestion) / Math.Max(1, timePerQuestion);
            return (int)Math.Round(MaxSpeedBonus * ratio);
        }

        // Matchmaking: dãn dần theo thời gian chờ — 0-5s ±40, 5-10s ±80, 10-20s ±150, 20-30s ±250, 30s+ ±400
        public static int GetRatingWindow(TimeSpan waited)
        {
            if (waited.TotalSeconds < 5) return 40;
            if (waited.TotalSeconds < 10) return 80;
            if (waited.TotalSeconds < 20) return 150;
            if (waited.TotalSeconds < 30) return 250;
            return 400;
        }

        // Rating delta nhỏ, không bao giờ ±100. Chênh >150 → xem như overdog/underdog.
        public static (int Win, int Lose) GetRatingDelta(int winnerRating, int loserRating)
        {
            if (Math.Abs(winnerRating - loserRating) > 150) return (10, 8);
            return (15, 15);
        }

        // XP là progression — dựa chủ yếu vào accuracy, không phải streak.
        public static int XpFor(float accuracy, bool won)
        {
            var acc = Math.Clamp(accuracy, 0f, 1f);
            return 20 + (int)Math.Round(acc * 40) + (won ? 10 : 0);
        }

        public static string LeagueFor(int rating)
        {
            if (rating >= 2000) return "Master";
            if (rating >= 1800) return "Diamond";
            if (rating >= 1600) return "Platinum";
            if (rating >= 1400) return "Gold";
            if (rating >= 1200) return "Silver";
            return "Bronze";
        }

        // Quick chat: CHỈ preset thân thiện, không free-text (tránh toxic)
        public static readonly string[] QuickChatPresets =
        {
            "👋 Good luck!",
            "GG!",
            "Nice!",
            "Well played!",
            "That was close!",
            "Rematch?"
        };

        public static bool IsValidPreset(string message) =>
            QuickChatPresets.Any(p => string.Equals(p, message, StringComparison.Ordinal));
    }
}