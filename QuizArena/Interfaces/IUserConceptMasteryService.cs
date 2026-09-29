using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    /// <summary>
    /// Phase 2B: deterministic, rule-based concept mastery derived exclusively
    /// from the LearningEvent stream. The sole writer is RebuildUserAsync
    /// (delete + full replay); rows are never hand-edited and never ML-inferred.
    /// </summary>
    public interface IUserConceptMasteryService
    {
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
