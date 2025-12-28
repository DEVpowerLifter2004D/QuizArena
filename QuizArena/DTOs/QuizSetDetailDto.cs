namespace QuizArena.DTOs
{
    public class QuizSetDetailDto : QuizSetDto
    {
        public List<QuestionDto> Questions { get; set; } = new();
    }
}
