using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    /// <summary>
    /// Phase 2B: deterministic, rule-based concept mastery derived exclusively
    /// from the LearningEvent stream. StageRebuildAsync and RebuildUserAsync
    /// share one calculator and optimistic fence; staging never commits.
    /// </summary>
    public interface IUserConceptMasteryService
    {
        Task StageRebuildAsync(int userId, CancellationToken cancellationToken = default);
        Task<List<MasteryDto>> RebuildUserAsync(int userId, CancellationToken cancellationToken);
        Task<List<MasteryDto>> GetUserMasteryAsync(int userId, CancellationToken cancellationToken);
        Task<MasteryDto?> GetUserMasteryForConceptAsync(int userId, int conceptId, CancellationToken cancellationToken);
        /// <summary>
        /// Recomputes one user's mastery from all of their LearningEvents and
        /// recalibrates touched questions. Deterministic: same history always
        /// yields the same rows. Only this user's rows are touched; history,
        /// questions (except CalibratedDifficulty), and concepts are preserved.
        /// </summary>
        Task<List<MasteryDto>> RebuildUserAsync(int userId);

        Task<List<MasteryDto>> GetUserMasteryAsync(int userId);
        Task<MasteryDto?> GetUserMasteryForConceptAsync(int userId, int conceptId);
    }
}
