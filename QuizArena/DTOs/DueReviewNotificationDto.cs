using System.Text.Json.Serialization;

namespace QuizArena.DTOs
{
    /// <summary>
    /// Payload of the SignalR "DueReviewCountChanged" event.
    /// Only the authoritative due-review count and a monotonic revision are sent.
    /// No learning content, answers or private records are included.
    /// </summary>
    public class DueReviewCountChangedDto
    {
        [JsonPropertyName("count")]
        public int Count { get; set; }

        /// <summary>Server timestamp in Unix milliseconds. Clients use it to drop out-of-order events.</summary>
        [JsonPropertyName("revision")]
        public long Revision { get; set; }
    }
}
