using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Repositories
{
    /// <summary>
    /// Transaction scope protecting one or more users. The SQL Server row lock
    /// (UPDLOCK, HOLDLOCK) is held until Commit/Rollback, so two browsers or two
    /// backend processes can never both pass the "user has no active room" check.
    /// </summary>
    public sealed class RoomUserLock : IAsyncDisposable
    {
        private readonly IDbContextTransaction? _transaction;
        private bool _committed;
        private bool _disposed;

        internal RoomUserLock(IDbContextTransaction? transaction)
        {
            _transaction = transaction;
        }

        public async Task CommitAsync()
        {
            if (_committed) return;
            if (_transaction != null) await _transaction.CommitAsync();
            _committed = true;
        }

        public async ValueTask DisposeAsync()
        {
            if (_disposed) return;
            _disposed = true;
            if (_transaction == null) return;
            if (!_committed)
            {
                try { await _transaction.RollbackAsync(); }
                catch { /* the connection is already gone; nothing left to protect */ }
            }
            await _transaction.DisposeAsync();
        }
    }

    public sealed class ActiveRoomGuard : IActiveRoomGuard
    {
        private readonly AppDbContext _context;

        public ActiveRoomGuard(AppDbContext context)
        {
            _context = context;
        }

        private sealed record ActiveMembership(int UserId, Room Room, Guid? MatchId, int PlayerCount)
        {
            public bool IsLive => MatchId != null || Room.Status == "Playing";
        }

        public async Task<ActiveRoomDto?> GetActiveRoomAsync(int userId)
        {
            var active = await LoadActiveAsync(new[] { userId });
            if (active.Count == 0) return null;

            var ordered = Order(active);
            return ToDto(ordered[0], ordered.Skip(1).Select(a => a.Room.Id).Distinct().ToList());
        }

        public async Task<RoomUserLock> LockUsersAsync(IReadOnlyCollection<int> userIds)
        {
            var ids = (userIds ?? Array.Empty<int>())
                .Where(id => id > 0)
                .Distinct()
                .OrderBy(id => id)
                .ToList();

            // EF InMemory (tests) cannot take SQL locks; the sequential logic is
            // still verified there. SQL Server enforces the real cross-process serialization.
            if (ids.Count == 0 || !_context.Database.IsSqlServer())
                return new RoomUserLock(null);

            var transaction = await _context.Database.BeginTransactionAsync();
            try
            {
                foreach (var id in ids)
                {
                    // Parameterized, read-only, and held to transaction end. The
                    // row is the per-user mutex every membership mutation shares.
                    await _context.Database
                        .SqlQuery<int>($"SELECT Id AS Value FROM Users WITH (UPDLOCK, HOLDLOCK) WHERE Id = {id}")
                        .ToListAsync();
                }
                return new RoomUserLock(transaction);
            }
            catch
            {
                await transaction.RollbackAsync();
                await transaction.DisposeAsync();
                throw;
            }
        }

        public async Task LockRoomAsync(int roomId)
        {
            if (roomId <= 0 || !_context.Database.IsSqlServer()) return;
            if (_context.Database.CurrentTransaction == null)
                throw new InvalidOperationException("LockRoomAsync must run inside a user lock scope.");

            await _context.Database
                .SqlQuery<int>($"SELECT Id AS Value FROM Rooms WITH (UPDLOCK, HOLDLOCK) WHERE Id = {roomId}")
                .ToListAsync();
        }

        public async Task EnsureCanEnterRoomAsync(int userId, int? targetRoomId)
        {
            var active = await LoadActiveAsync(new[] { userId });
            if (active.Count == 0) return;
            if (targetRoomId.HasValue && active.Any(a => a.Room.Id == targetRoomId.Value)) return;

            var ordered = Order(active);
            throw new ActiveRoomConflictException(
                ToDto(ordered[0], ordered.Skip(1).Select(a => a.Room.Id).Distinct().ToList()));
        }

        public async Task<IReadOnlyList<int>> FindUsersActiveElsewhereAsync(int roomId, IEnumerable<int> userIds)
        {
            var ids = userIds.Where(id => id > 0).Distinct().ToList();
            if (ids.Count == 0) return Array.Empty<int>();

            var active = await LoadActiveAsync(ids);
            return active
                .Where(a => a.Room.Id != roomId)
                .Select(a => a.UserId)
                .Distinct()
                .ToList();
        }

        private static List<ActiveMembership> Order(IEnumerable<ActiveMembership> active) =>
            active
                .OrderByDescending(a => a.IsLive)
                .ThenByDescending(a => a.Room.CreatedAt)
                .ThenBy(a => a.Room.Id)
                .ToList();

        private static ActiveRoomDto ToDto(ActiveMembership primary, List<int> conflicts) => new()
        {
            HasActiveRoom = true,
            RoomId = primary.Room.Id,
            RoomCode = primary.Room.RoomCode,
            RoomTitle = primary.Room.Title,
            RoomStatus = primary.Room.Status,
            QuizSetTitle = primary.Room.QuizSet?.Title,
            MatchId = primary.MatchId,
            IsHost = primary.Room.HostId == primary.UserId,
            PlayerCount = primary.PlayerCount,
            ResumePath = primary.IsLive
                ? $"/battle/rooms/{primary.Room.Id}/play"
                : $"/battle/rooms/{primary.Room.Id}",
            ConflictingRoomIds = conflicts
        };

        /// <summary>
        /// Batch authoritative read. Historical membership (Finished/Aborted
        /// rooms with no active match) is deliberately excluded, so completing a
        /// match releases the user without deleting anything.
        /// </summary>
        private async Task<List<ActiveMembership>> LoadActiveAsync(IReadOnlyCollection<int> userIds)
        {
            if (userIds.Count == 0) return new List<ActiveMembership>();

            var memberships = await _context.RoomPlayers
                .AsNoTracking()
                .Include(p => p.Room).ThenInclude(r => r.QuizSet)
                .Where(p => userIds.Contains(p.UserId))
                .ToListAsync();

            if (memberships.Count == 0) return new List<ActiveMembership>();

            var roomIds = memberships.Select(p => p.RoomId).Distinct().ToList();

            var activeMatches = await _context.RoomMatches
                .AsNoTracking()
                .Where(m => roomIds.Contains(m.RoomId) && m.Status == "Active")
                .Select(m => new { m.RoomId, m.Id })
                .ToListAsync();

            var counts = await _context.RoomPlayers
                .AsNoTracking()
                .Where(p => roomIds.Contains(p.RoomId))
                .GroupBy(p => p.RoomId)
                .Select(g => new { RoomId = g.Key, Count = g.Count() })
                .ToListAsync();

            return memberships
                .Where(p => p.Room.Status == "Waiting"
                    || p.Room.Status == "Playing"
                    || activeMatches.Any(m => m.RoomId == p.RoomId))
                .GroupBy(p => new { p.UserId, p.RoomId })
                .Select(g => g.First())
                .Select(p => new ActiveMembership(
                    p.UserId,
                    p.Room,
                    activeMatches.FirstOrDefault(m => m.RoomId == p.RoomId)?.Id,
                    counts.FirstOrDefault(c => c.RoomId == p.RoomId)?.Count ?? 0))
                .ToList();
        }
    }
}
