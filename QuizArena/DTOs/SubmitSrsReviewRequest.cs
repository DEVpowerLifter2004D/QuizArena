using System.Text.Json.Serialization;

namespace QuizArena.DTOs
{
    public class SubmitSrsReviewRequest
    {
        [JsonPropertyName("questionId")]
        public int QuestionId { get; set; }

        [JsonPropertyName("rating")]
        public string? Rating { get; set; }
    }
}
