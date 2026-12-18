using QuizArena.DTOs;
using QuizArena.Models;

namespace QuizArena.Interfaces
{
    public interface IQuestionRepository
    {
        Task<Question> CreateQuestionAsync(Question question);
        Task<PagedResult<Question>> GetQuestionsAsync(QuestionQuery query);
        Task<List<Question>> GetQuestionsByCategoryAsync(int categoryId);
        Task<Question> GetQuestionByIdAsync(int questionId);
        Task UpdateQuestionAsync(Question question);
        Task DeleteQuestionAsync(int questionId);
        Task<bool> CategoryExistsAsync(int categoryId);

        Task<CursorResult<Question>> GetQuestionsByQuizSetCursorAsync(int quizSetId, int? cursor, int limit);
        // Phase 1 governance overload (see IQuizSetService note on Moq expression trees).
        Task<CursorResult<Question>> GetQuestionsByQuizSetCursorAsync(int quizSetId, int? cursor, int limit, bool approvedOnly);
        Task<List<Question>> GetRandomQuestionsByCreatorAsync(int creatorId, int? categoryId, int count);
        Task<List<Question>> GetRandomQuestionsAsync(int? categoryId, int? difficulty, int count);
        Task<List<Question>> GetQuestionsByQuizSetIdAsync(int quizSetId);
        // Phase 1 governance: application-level duplicate detection (same QuizSet scope).
        Task<bool> ExistsNormalizedDuplicateAsync(int? quizSetId, string normalizedText, int? excludeQuestionId = null);
        // Media lifecycle: a Cloudinary asset may only be removed when no question or
        // answer option still references the same URL.
        Task<bool> IsImageUrlReferencedAsync(string imageUrl);
        // Phase 2C: mappings feeding recommendation. Only authoritative sources
        // (MANUAL/RULE) and approved questions; optional QuizSet scope.
        Task<List<QuestionConcept>> GetMappingsForConceptsAsync(List<int> conceptIds, int? quizSetId = null);
    }
}