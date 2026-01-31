namespace QuizArena.DTOs
{
    public class UserProfileDto
    {
        public int Id { get; set; }          // ← Đảm bảo có property Id

        public string Username { get; set; } = string.Empty;

        public string Email { get; set; } = string.Empty;   // ← Sửa thành Email (hoa E) để chuẩn C# convention

        public int ScoreTotal { get; set; }
        public int MatchesPlayed { get; set; }
        public int Wins { get; set; }
        public double WinRate => MatchesPlayed > 0 ? (double)Wins / MatchesPlayed * 100 : 0;
        public int Rank { get; set; }
    }
}