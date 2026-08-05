namespace QuizArena.DTOs
{
    public class CursorResult<T>
    {
        public List<T> Items { get; set; } = new();
        public int? NextCursor { get; set; }
        public bool HasMore { get; set; }
    }
}
