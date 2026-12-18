namespace QuizArena.DTOs
{
    public class UserProfileDto
    {
        public int Id { get; set; }
        public string Username { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;

        // ✅ THÊM 2 DÒNG NÀY
        public string? AvatarUrl { get; set; }           // ← THÊM
        public DateTime CreatedAt { get; set; }          // ← THÊM

        public int ScoreTotal { get; set; }
        public int MatchesPlayed { get; set; }
        public int Wins { get; set; }
        public double WinRate => MatchesPlayed > 0 ? (double)Wins / MatchesPlayed * 100 : 0;
        public int Rank { get; set; }

        /// <summary>Safe flag: false for provider-only accounts (e.g. Google) that
        /// have no QuizArena password to change. Never exposes the hash.</summary>
        public bool HasLocalPassword { get; set; }
    }
}