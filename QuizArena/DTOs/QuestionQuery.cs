namespace QuizArena.DTOs
{
    public class QuestionQuery
    {
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 20;

        public int? CategoryId { get; set; }
        public int? Difficulty { get; set; }
        public string? Keyword { get; set; }

        public string SortBy { get; set; } = "createdAt";
        public string SortDir { get; set; } = "desc";
    }
}
