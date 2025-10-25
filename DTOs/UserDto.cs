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
    }
}