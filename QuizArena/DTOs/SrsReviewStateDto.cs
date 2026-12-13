using System.Text.Json.Serialization;

namespace QuizArena.DTOs
{
    /// <summary>
    /// Response for GET /api/srs/state/{questionId}.
    /// </summary>
    public class GetReviewStateResponse
    {
        [JsonPropertyName("questionId")]
        public int QuestionId { get; set; }

        [JsonPropertyName("hasState")]
        public bool HasState { get; set; }

        [JsonPropertyName("repetitionCount")]
        public int RepetitionCount { get; set; }

        [JsonPropertyName("interval")]
        public int IntervalDays { get; set; }

        [JsonPropertyName("easeFactor")]
        public decimal EaseFactor { get; set; }

        [JsonPropertyName("nextReviewAt")]
        public DateTime? NextReviewAt { get; set; }

        [JsonPropertyName("lastReviewedAt")]
        public DateTime? LastReviewedAt { get; set; }

        [JsonPropertyName("lapseCount")]
        public int LapseCount { get; set; }

        [JsonPropertyName("isDue")]
        public bool IsDue { get; set; }

        [JsonPropertyName("secondsUntilDue")]
        public long? SecondsUntilDue { get; set; }
    }
}
