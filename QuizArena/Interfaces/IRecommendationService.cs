using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    /// <summary>
    /// Phase 2C: stateless deterministic recommendation. Reads only:
    /// UserConceptMastery (via IUserConceptMasteryService), QuestionConcept +
    /// Question (via IQuestionRepository), LearningEvent recency. No writes,
    /// no persistence, no ML.
    /// </summary>
    public interface IRecommendationService
    {
        Task<List<WeakConceptDto>> GetWeakConceptsAsync(int userId);
        Task<List<RecommendedQuestionDto>> GetRecommendedQuestionsAsync(int userId, int count = 10, int? quizSetId = null);
    }
}
