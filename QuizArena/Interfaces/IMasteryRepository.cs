using QuizArena.DTOs;
using QuizArena.Models;

namespace QuizArena.Interfaces;

public interface IMasteryRepository
{
    Task TouchLearningVersionAsync(int userId, CancellationToken cancellationToken = default);
    Task<List<LearningEvent>> GetProjectionEventsAsync(int userId, CancellationToken cancellationToken = default);
    Task<Dictionary<int, List<int>>> GetProjectionMappingsAsync(int[] questionIds, CancellationToken cancellationToken = default);
    Task<List<UserConceptMastery>> GetProjectionRowsAsync(int userId, CancellationToken cancellationToken = default);
    void AddProjectionRow(UserConceptMastery row);
    void RemoveProjectionRows(IEnumerable<UserConceptMastery> rows);
    Task RecalibrateAsync(IReadOnlyList<LearningEvent> events, CancellationToken cancellationToken = default);
    Task<List<MasteryDto>> ReadMasteryAsync(int userId, int? conceptId, CancellationToken cancellationToken = default);
    Task SaveChangesAsync(CancellationToken cancellationToken = default);
    void ClearTracking();
}
