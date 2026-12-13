using QuizArena.DTOs;
using QuizArena.Models;

namespace QuizArena.Interfaces;

public interface IMisconceptionRepository
{
    Task<LearningEvent?> GetLearningEventAsync(int id, CancellationToken cancellationToken = default);
    Task<List<QuestionConcept>> GetAuthoritativeMappingsAsync(int questionId, CancellationToken cancellationToken = default);
    Task<List<QuestionConcept>> GetAuthoritativeMappingsAsync(IReadOnlyCollection<int> questionIds, CancellationToken cancellationToken = default);
    Task<UserMisconception?> GetForDiagnosisAsync(int userId, int conceptId, CancellationToken cancellationToken = default);
    void Add(UserMisconception misconception);
    void Touch(UserMisconception misconception, DateTime now);
    Task<int> GetNextCycleNumberAsync(UserMisconception misconception, CancellationToken cancellationToken = default);
    Task<int> CountDistinctQuestionsUpToAsync(MisconceptionCycle cycle, string type, int limit, CancellationToken cancellationToken = default);
    Task SaveChangesAsync(CancellationToken cancellationToken = default);
    void ClearTracking();
    Task<(List<UserMisconception> Items, int Total)> GetListAsync(int userId, MisconceptionQuery query, CancellationToken cancellationToken = default);
    Task<UserMisconception?> GetOwnedAsync(int userId, int id, CancellationToken cancellationToken = default);
    Task<MisconceptionDetailDto?> GetDetailAsync(int userId, int id, CancellationToken cancellationToken = default);
    Task<MisconceptionCycle?> GetLatestCycleAsync(int misconceptionId, CancellationToken cancellationToken = default);
    Task<MisconceptionEvidenceSummaryDto> GetSummaryAsync(int cycleId, CancellationToken cancellationToken = default);
    Task<(List<MisconceptionEvidence> Items, int Total)> GetEvidenceAsync(int userId, int id, MisconceptionEvidenceQuery query, CancellationToken cancellationToken = default);
    Task<(List<MisconceptionStateTransition> Items, int Total)> GetTransitionsAsync(int userId, int id, MisconceptionPageQuery query, CancellationToken cancellationToken = default);
}
