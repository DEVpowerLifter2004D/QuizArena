// DTOs/PlayerDto.cs
namespace QuizArena.DTOs
{
    public class PlayerDto
    {
        public int UserId { get; set; }

        // Nested user object kept for older clients.
        public UserBasicDto User { get; set; } = new();

        public string Username { get; set; } = string.Empty;
        public string? AvatarUrl { get; set; }

        public int Score { get; set; }
        public bool IsReady { get; set; }
        public DateTime JoinedAt { get; set; }

        public string ConnectionStatus { get; set; } = "Online";

        // Optional fields
        public int CorrectAnswers { get; set; }
        public int TotalAnswers { get; set; }
    }

    public class UserBasicDto
    {
        public int Id { get; set; }
        public string Username { get; set; } = string.Empty;
        public string? AvatarUrl { get; set; }
    }
}
