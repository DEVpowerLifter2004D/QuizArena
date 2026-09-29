namespace QuizArena.Dtos
{
    public class UserDto
    {
        public int Id { get; set; }
        public string Username { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public int ScoreTotal { get; set; }
        public int MatchesPlayed { get; set; }
        public int Wins { get; set; }
        public int Rank { get; set; }
        // Phase 1 governance: exposed so the frontend can gate admin-only UI
        // (e.g. question Approve/Reject). Authorization is still enforced server-side.
        public string Role { get; set; } = "User";
    }
}