namespace QuizArena.Models
{
    /// <summary>
    /// Aggregated SRS statistics for a single user, computed at the database level.
    /// </summary>
    public class SrsStatisticsAggregate
    {
        public int TotalReviewed { get; set; }
        public int TotalDue { get; set; }
        public int TotalOverdue { get; set; }
        public int TotalTrackedQuestions { get; set; }
        public int TotalReviewsToday { get; set; }
        public double SuccessRate { get; set; }
        public int ObjectiveReviewCount { get; set; }
        public double? ObjectiveAccuracy { get; set; }
        public Dictionary<string, int> ReviewsByRating { get; set; } = new(StringComparer.OrdinalIgnoreCase);
    }
}
