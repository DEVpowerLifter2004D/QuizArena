using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    public interface ITaxonomyService
    {
        Task<SubTopicDto> CreateSubTopicAsync(CreateSubTopicDto dto);
        Task<ConceptDto> CreateConceptAsync(CreateConceptDto dto);
        Task<KnowledgePointDto> CreateKnowledgePointAsync(CreateKnowledgePointDto dto);

        Task<List<SubTopicDto>> GetSubTopicsAsync(int categoryId);
        Task<List<ConceptDto>> GetConceptsAsync(int subTopicId);
        Task<List<KnowledgePointDto>> GetKnowledgePointsAsync(int conceptId);

        Task<List<QuestionConceptDto>> GetQuestionConceptsAsync(int questionId);
        Task<QuestionConceptDto> AssignQuestionConceptAsync(int questionId, AssignQuestionConceptDto dto);
        Task UnassignQuestionConceptAsync(int questionId, int conceptId);
    }
}
