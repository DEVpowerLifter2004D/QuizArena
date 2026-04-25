namespace QuizArena.DTOs
{
    public class PlayerAnswerDto
    {
        public int QuestionId { get; set; }
        public string ChosenAnswer { get; set; } = string.Empty;

        // ✅ THÊM 2 PROPERTY NÀY
        public int SecondsLeft { get; set; }   // ← Thời gian còn lại khi trả lời
        public int TimeSpent { get; set; }     // ← THÊM - Tổng thời gian đã dùng
    }
}