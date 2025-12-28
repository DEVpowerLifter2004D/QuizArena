namespace QuizArena.DTOs
{
    public class QuizSetDto
    {
        public int Id { get; set; }
        public string Title { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string CreatorUsername { get; set; } = string.Empty;
        public int QuestionCount { get; set; }
        public int? CategoryId { get; set; }
        public string? CategoryName { get; set; }
        public bool IsPublic { get; set; }
        public bool IsAIGenerated { get; set; }
        public DateTime CreatedAt { get; set; }
        public int CreatorId { get; set; }
    }
}
