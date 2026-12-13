using System.Text.Json.Serialization;

namespace QuizArena.DTOs
{
    /// <summary>
    /// Response for GET /api/srs/due — one review-due question.
    /// Does NOT reveal the correct answer (review mode must not leak answers).
    /// </summary>
    public class SrsDueReviewDto
    {
        [JsonPropertyName("questionId")]
        public int QuestionId { get; set; }

        [JsonPropertyName("questionText")]
        public string QuestionText { get; set; } = string.Empty;

        [JsonPropertyName("difficulty")]
        public int Difficulty { get; set; }

        [JsonPropertyName("categoryId")]
        public int? CategoryId { get; set; }

        [JsonPropertyName("categoryName")]
        public string? CategoryName { get; set; }

        [JsonPropertyName("nextReviewAt")]
        public DateTime NextReviewAt { get; set; }

        [JsonPropertyName("lastReviewedAt")]
        public DateTime? LastReviewedAt { get; set; }

        [JsonPropertyName("repetitionCount")]
        public int RepetitionCount { get; set; }

        [JsonPropertyName("interval")]
        public int IntervalDays { get; set; }

        [JsonPropertyName("easeFactor")]
        public decimal EaseFactor { get; set; }

        [JsonPropertyName("lapseCount")]
        public int LapseCount { get; set; }

        [JsonPropertyName("isOverdue")]
        public bool IsOverdue { get; set; }

        [JsonPropertyName("secondsOverdue")]
        public long SecondsOverdue { get; set; }
    }

    public class GetDueReviewsResponse
    {
        [JsonPropertyName("items")]
        public List<SrsDueReviewDto> Items { get; set; } = new();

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
