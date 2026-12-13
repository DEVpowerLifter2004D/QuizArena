using System.Text.Json.Serialization;

namespace QuizArena.DTOs
{
    /// <summary>
    /// One item in the SRS review history (from LearningEvent stream).
    /// </summary>
    public class SrsReviewHistoryDto
    {
        public string? SchedulingOutcome { get; set; }
        [JsonPropertyName("questionId")]
        public int QuestionId { get; set; }

        [JsonPropertyName("questionText")]
        public string? QuestionText { get; set; }

        [JsonPropertyName("rating")]
        public string? Rating { get; set; }

        [JsonPropertyName("qualityScore")]
        public int? QualityScore { get; set; }

        [JsonPropertyName("reviewMethod")]
        public string? ReviewMethod { get; set; }

        [JsonPropertyName("attemptNo")]
        public int AttemptNo { get; set; }

        [JsonPropertyName("reviewedAt")]
        public DateTime AnsweredAt { get; set; }

        [JsonPropertyName("isCorrect")]
        public bool? IsCorrect { get; set; }

        [JsonPropertyName("outcome")]
        public string? Outcome { get; set; }

        [JsonPropertyName("nextReviewAt")]
        public DateTime? NextReviewAt { get; set; }

        [JsonPropertyName("intervalDays")]
        public int? IntervalDays { get; set; }
    }

    public class GetReviewHistoryResponse
    {
        [JsonPropertyName("items")]
        public List<SrsReviewHistoryDto> Items { get; set; } = new();

        [JsonPropertyName("page")]
        public int Page { get; set; }

        [JsonPropertyName("pageSize")]
        public int PageSize { get; set; }

        [JsonPropertyName("totalCount")]
        public int TotalCount { get; set; }

        [JsonPropertyName("totalPages")]
        public int TotalPages { get; set; }
    }
}
