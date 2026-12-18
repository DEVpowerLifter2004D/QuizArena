namespace QuizArena.DTOs
{
    public class GameResultDto
    {
        /// <summary>Completed match identity. Null only for legacy results.</summary>
        public Guid? MatchId { get; set; }
        public int UserId { get; set; }
        public string Username { get; set; } = string.Empty;
        public string? AvatarUrl { get; set; }
        public int TotalScore { get; set; }
        public int FinalRank { get; set; }
        public float AccuracyRate { get; set; }
        public DateTime FinishedAt { get; set; }
    }
}