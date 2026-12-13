using System.Text.Json.Serialization;

namespace QuizArena.DTOs
{
    public class SubmitSrsReviewResponse
    {
        [JsonPropertyName("success")]
        public bool Success { get; set; }

        [JsonPropertyName("message")]
        public string? Message { get; set; }

        [JsonPropertyName("data")]
        public SrsReviewData? Data { get; set; }
    }

    public class SrsReviewData
    {
        [JsonPropertyName("schedulingApplied")] public bool SchedulingApplied { get; set; }
        [JsonPropertyName("schedulingOutcome")] public string? SchedulingOutcome { get; set; }
        [JsonPropertyName("questionId")]
        public int QuestionId { get; set; }

        [JsonPropertyName("rating")]
        public string? Rating { get; set; }

        [JsonPropertyName("quality")]
        public int Quality { get; set; }

        [JsonPropertyName("repetitionCount")]
        public int RepetitionCount { get; set; }

        [JsonPropertyName("easeFactor")]
        public decimal EaseFactor { get; set; }

        [JsonPropertyName("interval")]
        public int Interval { get; set; }

        [JsonPropertyName("lastReviewedAt")]
        public DateTime? LastReviewedAt { get; set; }

        [JsonPropertyName("nextReviewAt")]
        public DateTime NextReviewAt { get; set; }

        [JsonPropertyName("lapseCount")]
        public int LapseCount { get; set; }
    }
}
