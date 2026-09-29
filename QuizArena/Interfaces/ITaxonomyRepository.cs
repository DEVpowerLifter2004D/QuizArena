using QuizArena.Models;

namespace QuizArena.Interfaces
{
    /// <summary>
    /// Phase 2B: single data-access surface for the knowledge taxonomy and the
    /// Question↔Concept links (one repository for the small aggregate instead of
    /// one per entity, per project minimal-abstraction guidance).
    /// </summary>
    public interface ITaxonomyRepository
    {
        Task<bool> CategoryExistsAsync(int categoryId);
        Task<bool> SubTopicExistsAsync(int subTopicId);
        Task<bool> ConceptExistsAsync(int conceptId);
        Task<bool> QuestionExistsAsync(int questionId);

        Task<SubTopic> CreateSubTopicAsync(SubTopic subTopic);
        Task<Concept> CreateConceptAsync(Concept concept);
        Task<KnowledgePoint> CreateKnowledgePointAsync(KnowledgePoint knowledgePoint);

        Task<bool> SubTopicNameExistsAsync(int categoryId, string name);
        Task<bool> ConceptNameExistsAsync(int subTopicId, string name);
        Task<bool> KnowledgePointNameExistsAsync(int conceptId, string name);

        Task<List<SubTopic>> GetSubTopicsByCategoryAsync(int categoryId, bool activeOnly);
        Task<List<Concept>> GetConceptsBySubTopicAsync(int subTopicId, bool activeOnly);
        Task<List<KnowledgePoint>> GetKnowledgePointsByConceptAsync(int conceptId, bool activeOnly);

        Task<bool> MappingExistsAsync(int questionId, int conceptId);
        Task<QuestionConcept> CreateQuestionConceptAsync(QuestionConcept mapping);
        Task<bool> DeleteQuestionConceptAsync(int questionId, int conceptId);
        Task<List<QuestionConcept>> GetQuestionConceptsAsync(int questionId);

        /// <summary>
        /// Authoritative (MANUAL/RULE) concept ids per question. AI/IMPORTED
        /// suggestions are never returned here (see ConceptMappingSources).
        /// </summary>
        Task<Dictionary<int, List<int>>> GetAuthoritativeConceptIdsAsync(List<int> questionIds);
    }
}
