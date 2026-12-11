namespace QuizArena.DTOs
{
    public class PlayerAnswerDto
    {
        public int QuestionId { get; set; }

        /// <summary>Canonical answer form (server ignores all client timing fields).</summary>
        public List<string> ChosenOptionKeys { get; set; } = new();

        /// <summary>Legacy CSV fallback accepted for compatibility.</summary>
        public string ChosenAnswer { get; set; } = string.Empty;

        // Deprecated: accepted but never used for scoring.
        public int SecondsLeft { get; set; }
        public int TimeSpent { get; set; }
    }
}
