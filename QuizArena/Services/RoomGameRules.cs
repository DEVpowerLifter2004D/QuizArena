using QuizArena.DTOs;

namespace QuizArena.Services
{
    /// <summary>
    /// Single source of truth for Room gameplay constants and scoring.
    /// Room scoring is deliberately unrelated to QuickMatch scoring.
    /// </summary>
    public static class RoomGameRules
    {
        public const int PointsBase = 1000;
        public const int SubmissionGraceMs = 500;
        public const int RevealDelayMs = 3000;
        public const int OfflineGraceMs = 15000;
        public const int FinalizeSafetyMarginMs = 50;
        public const int DefaultTimePerQuestion = 30;

        public static long RemainingMs(DateTime deadlineAt, DateTime receivedAt, int timePerQuestion)
        {
            var max = Math.Max(1, timePerQuestion) * 1000L;
            var remaining = (long)(deadlineAt - receivedAt).TotalMilliseconds;
            return Math.Clamp(remaining, 0, max);
        }

        /// <summary>
        /// Score = (int)(1000 * ratio * ratio), ratio clamped to [0,1].
        /// Integer cast truncates (never rounds).
        /// </summary>
        public static int ComputePoints(bool isCorrect, long remainingMs, int timePerQuestion)
        {
            if (!isCorrect) return 0;

            var totalMs = Math.Max(1, timePerQuestion) * 1000d;
            var ratio = Math.Clamp(remainingMs / totalMs, 0d, 1d);
            return (int)(PointsBase * ratio * ratio);
        }

        public static int ComputePoints(bool isCorrect, DateTime deadlineAt, DateTime receivedAt, int timePerQuestion)
        {
            return ComputePoints(isCorrect, RemainingMs(deadlineAt, receivedAt, timePerQuestion), timePerQuestion);
        }

        public static bool IsWithinGrace(DateTime receivedAt, DateTime deadlineAt)
        {
            return receivedAt <= deadlineAt.AddMilliseconds(SubmissionGraceMs);
        }

        public static int CompareLeaderboard(LeaderboardEntryDto a, LeaderboardEntryDto b)
        {
            var byPoints = b.Points.CompareTo(a.Points);
            if (byPoints != 0) return byPoints;

            var byJoined = a.JoinedAt.CompareTo(b.JoinedAt);
            if (byJoined != 0) return byJoined;

            return string.CompareOrdinal(a.UserId.ToString(), b.UserId.ToString());
        }

        public static List<string> NormalizeKeys(IEnumerable<string>? keys)
        {
            return (keys ?? Enumerable.Empty<string>())
                .Where(k => !string.IsNullOrWhiteSpace(k))
                .Select(k => k.Trim().ToUpperInvariant())
                .Distinct()
                .OrderBy(k => k, StringComparer.Ordinal)
                .ToList();
        }
    }
}
