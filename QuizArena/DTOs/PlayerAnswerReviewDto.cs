namespace QuizArena.DTOs
{
    public class PlayerAnswerReviewDto
    {
        public int QuestionId { get; set; }
        public string QuestionText { get; set; } = string.Empty;
        public string? ExplanationText { get; set; }
        public string ChosenOptionKey { get; set; } = string.Empty;
        public string ChosenOptionText { get; set; } = string.Empty;
        public string CorrectOptionKey { get; set; } = string.Empty;
        public string CorrectOptionText { get; set; } = string.Empty;
        public bool IsCorrect { get; set; }
        public int TimeSpent { get; set; }
        public List<OptionForGameDto> AllOptions { get; set; } = new(); // hiển thị lại full options
    }
}