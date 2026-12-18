using System.Text.Json;

namespace QuizArena.Models
{
    /// <summary>
    /// Serialization contract for the frozen option snapshot stored on
    /// <see cref="RoomQuestion.OptionsJson"/>. Keep the JSON shape stable:
    /// it is persisted data, not a transient DTO.
    /// </summary>
    public sealed class RoomQuestionOptionSnapshot
    {
        public int Id { get; set; }
        public string Key { get; set; } = string.Empty;
        public string Text { get; set; } = string.Empty;
        public string? ImageUrl { get; set; }
        public int DisplayOrder { get; set; }
        public bool IsCorrect { get; set; }
    }

    public static class RoomQuestionSnapshot
    {
        private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

        public static string Serialize(IEnumerable<QuestionOption> options)
        {
            var snapshot = options
                .OrderBy(o => o.DisplayOrder)
                .ThenBy(o => o.Id)
                .Select(o => new RoomQuestionOptionSnapshot
                {
                    Id = o.Id,
                    Key = o.Key,
                    Text = o.Text,
                    ImageUrl = o.ImageUrl,
                    DisplayOrder = o.DisplayOrder,
                    IsCorrect = o.IsCorrect
                })
                .ToList();

            return JsonSerializer.Serialize(snapshot, JsonOptions);
        }

        public static List<RoomQuestionOptionSnapshot> Deserialize(string? json)
        {
            if (string.IsNullOrWhiteSpace(json)) return new List<RoomQuestionOptionSnapshot>();

            try
            {
                return JsonSerializer.Deserialize<List<RoomQuestionOptionSnapshot>>(json, JsonOptions)
                    ?? new List<RoomQuestionOptionSnapshot>();
            }
            catch (JsonException)
            {
                return new List<RoomQuestionOptionSnapshot>();
            }
        }
    }
}
