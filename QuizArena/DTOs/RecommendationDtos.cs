namespace QuizArena.DTOs
{
    /// <summary>
    /// Phase 2C: a concept the user is measurably weak at.
    /// Stateless read over UserConceptMastery (no persistence).
    /// </summary>
    public class WeakConceptDto
    {
        public int ConceptId { get; set; }
        public string ConceptName { get; set; } = string.Empty;
        public int SubTopicId { get; set; }
        public double MasteryScore { get; set; }
        public int SeenCount { get; set; }
    }

    /// <summary>
    /// Phase 2C: one deterministic recommendation. Reason is built from real
    /// data only (mastery %, recency) — never LLM text, never AI claims, never
    /// semantic-similarity claims.
    /// </summary>
    public class RecommendedQuestionDto
    {
        public QuestionDto Question { get; set; } = new();
        public string Reason { get; set; } = string.Empty;
        public int ConceptId { get; set; }
        public string ConceptName { get; set; } = string.Empty;
        public double MasteryScore { get; set; }
        public int DifficultyUsed { get; set; }
        public int? DaysSinceLastAttempt { get; set; }
    }
}
