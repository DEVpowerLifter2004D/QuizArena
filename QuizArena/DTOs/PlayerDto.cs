
namespace QuizArena.DTOs
{
    public class PlayerDto
    {
        public int UserId { get; set; }
        public string Username { get; set; }
        public int Score { get; set; }
        public bool IsReady { get; set; }

        public int CorrectAnswers { get; set; }     // Số câu đúng
        public int TotalAnswers { get; set; }
    }
}
