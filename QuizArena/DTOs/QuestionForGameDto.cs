namespace QuizArena.DTOs
{
    public class QuestionForGameDto
    {
        public int Id { get; set; }
        public string QuestionText { get; set; } = string.Empty;
        public string? ImageUrl { get; set; }
        public int Difficulty { get; set; }
        public string QuestionType { get; set; } = string.Empty;
        public List<OptionForGameDto> Options { get; set; } = new();
    }

    public class OptionForGameDto
    {
        public int Id { get; set; }
        public string Key { get; set; } = string.Empty;
        public string Text { get; set; } = string.Empty;
        public string? ImageUrl { get; set; }
        public int DisplayOrder { get; set; }
        // KHÔNG có IsCorrect
    }
}