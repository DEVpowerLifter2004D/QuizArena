using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    public class User
    {
        [Key] public int Id { get; set; }
        [Required][MaxLength(50)] public string Username { get; set; } = string.Empty;
        [Required][MaxLength(100)] public string Email { get; set; } = string.Empty;
        [Required][JsonIgnore] public string PasswordHash { get; set; } = string.Empty;
        // Role: User hoac Admin - khong can bang rieng
        [Required][MaxLength(20)] public string Role { get; set; } = "User";
        [MaxLength(500)] public string? AvatarUrl { get; set; }
        public bool IsBanned { get; set; } = false;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        // Stats cache
        public int MatchesPlayed { get; set; } = 0;
        public int Wins { get; set; } = 0;
        // Navigation
        [JsonIgnore] public List<Room> HostedRooms { get; set; } = new();
        [JsonIgnore] public List<RoomPlayer> RoomPlayers { get; set; } = new();
        [JsonIgnore] public List<PlayerAnswer> PlayerAnswers { get; set; } = new();
        [JsonIgnore] public List<Result> Results { get; set; } = new();
        [JsonIgnore] public List<QuizSet> CreatedQuizSets { get; set; } = new();
        [JsonIgnore] public List<Question> CreatedQuestions { get; set; } = new();
        [JsonIgnore] public List<BookmarkedQuestion> BookmarkedQuestions { get; set; } = new();
        [JsonIgnore] public List<PasswordResetToken> PasswordResetTokens { get; set; } = new();
    }
}