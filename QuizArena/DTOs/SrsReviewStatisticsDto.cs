using System.Text.Json.Serialization;

namespace QuizArena.DTOs
{
    /// <summary>
    /// Response for GET /api/srs/statistics.
    /// </summary>
    public class GetReviewStatisticsResponse
    {
        [JsonPropertyName("totalReviewed")]
        public int TotalReviewed { get; set; }

        [JsonPropertyName("totalDue")]
        public int TotalDue { get; set; }

        [JsonPropertyName("totalOverdue")]
        public int TotalOverdue { get; set; }

        [JsonPropertyName("totalMastered")]
        public int? TotalMastered { get; set; }
        [JsonPropertyName("masteryCriterion")]
        public string MasteryCriterion { get; set; } = "NOT_DEFINED";

        [JsonPropertyName("totalReviewsToday")]
        public int TotalReviewsToday { get; set; }

        [JsonPropertyName("reviewsByRating")]
        public Dictionary<string, int> ReviewsByRating { get; set; } = new(StringComparer.OrdinalIgnoreCase);

        [JsonPropertyName("successRate")]
        public double SuccessRate { get; set; }
        public int ObjectiveReviewCount { get; set; }
        public bool HasObjectiveAccuracy { get; set; }
        public double? ObjectiveAccuracy { get; set; }

        [JsonPropertyName("totalTrackedQuestions")]
        public int TotalTrackedQuestions { get; set; }
    }
}
