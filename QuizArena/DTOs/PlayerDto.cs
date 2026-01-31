// DTOs/PlayerDto.cs
namespace QuizArena.DTOs
{
    public class PlayerDto
    {
        public int UserId { get; set; }

        // 🔥 THÊM NESTED OBJECT
        public UserBasicDto User { get; set; } = new();

        public int Score { get; set; }
        public bool IsReady { get; set; }
        public DateTime JoinedAt { get; set; }  // THÊM NẾU THIẾU

        // Optional fields
        public int CorrectAnswers { get; set; }
        public int TotalAnswers { get; set; }
    }

    // 🔥 THÊM CLASS MỚI
    public class UserBasicDto
    {
        public int Id { get; set; }
        public string Username { get; set; } = string.Empty;
    }
}