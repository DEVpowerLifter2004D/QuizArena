namespace QuizArena.DTOs
{
    public class PlayerAnswerReviewDto
    {
        public int QuestionId { get; set; }
        public string QuestionText { get; set; } = string.Empty;
        public string? QuestionImageUrl { get; set; }
        public string? ExplanationText { get; set; }
        public string ChosenOptionKey { get; set; } = string.Empty;
        public string ChosenOptionText { get; set; } = string.Empty;
        public List<string> ChosenOptionKeys { get; set; } = new();
        public string CorrectOptionKey { get; set; } = string.Empty;
        public string CorrectOptionText { get; set; } = string.Empty;
        public List<string> CorrectOptionKeys { get; set; } = new();
        public bool IsCorrect { get; set; }
        public string AnswerStatus { get; set; } = "Answered";
        public int PointsAwarded { get; set; }
        public int TimeSpent { get; set; }
        public List<OptionForGameDto> AllOptions { get; set; } = new(); // hiển thị lại full options
    }
}