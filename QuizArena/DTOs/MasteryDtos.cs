namespace QuizArena.DTOs
{
    /// <summary>
    /// Phase 2B: server-derived mastery of one concept by the authenticated user.
    /// Never accepted from clients (no create/update endpoint takes this DTO).
    /// MasteryScore is null only when the concept has no applied evidence, in
    /// which case the concept is omitted from the list (honest "unknown").
    /// </summary>
    public class MasteryDto
    {
        public int ConceptId { get; set; }
        public string ConceptName { get; set; } = string.Empty;
        public int SubTopicId { get; set; }
        public double? MasteryScore { get; set; }
        public int SeenCount { get; set; }
        public int CorrectCount { get; set; }
        public int WrongCount { get; set; }
        public DateTime? LastSeenAt { get; set; }
        public DateTime? LastCorrectAt { get; set; }
        public DateTime? LastWrongAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}
