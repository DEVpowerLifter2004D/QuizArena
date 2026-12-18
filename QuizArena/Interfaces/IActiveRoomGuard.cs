using QuizArena.DTOs;
using QuizArena.Repositories;

namespace QuizArena.Interfaces
{
    /// <summary>
    /// Single source of truth for "does this user currently participate in a
    /// Room Battle?" and for the database-backed per-user lock that makes
    /// membership changes atomic across browsers, tabs and backend processes.
    ///
    /// Active participation is derived from authoritative rows:
    ///   - RoomPlayer in a Room whose Status is Waiting or Playing, or
    ///   - RoomPlayer in a Room that still has an Active RoomMatch.
    /// Finished/Aborted rooms and temporary disconnections never count, so
    /// historical review stays available and reconnect keeps its claim.
    /// </summary>
    public interface IActiveRoomGuard
    {
        /// <summary>Primary active room for the user, or null when none exists.</summary>
        Task<ActiveRoomDto?> GetActiveRoomAsync(int userId);

        /// <summary>
        /// Opens a transaction and takes an exclusive SQL Server row lock on each
        /// user (ascending order to avoid deadlocks). Dispose without Commit rolls
        /// back. On non-relational providers this is a no-op scope.
        /// </summary>
        Task<RoomUserLock> LockUsersAsync(IReadOnlyCollection<int> userIds);

        /// <summary>
        /// Takes an exclusive row lock on one room inside the current lock scope.
        /// Must be called after LockUsersAsync so every writer uses the same order
        /// (users, then room) and cannot deadlock.
        /// </summary>
        Task LockRoomAsync(int roomId);

        /// <summary>
        /// Throws ActiveRoomConflictException when the user is active in a room
        /// other than targetRoomId. Re-entering the same room is recovery.
        /// </summary>
        Task EnsureCanEnterRoomAsync(int userId, int? targetRoomId);

        /// <summary>
        /// User ids among <paramref name="userIds"/> that are active in another
        /// room or match than <paramref name="roomId"/>.
        /// </summary>
        Task<IReadOnlyList<int>> FindUsersActiveElsewhereAsync(int roomId, IEnumerable<int> userIds);
    }
}
