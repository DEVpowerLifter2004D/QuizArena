using System.Collections.Concurrent;

namespace QuizArena.Services
{
    /// <summary>
    /// Tracks which authenticated users currently have at least one learning
    /// notification connection, plus the last due count published to each user.
    /// Singleton: connection counts survive individual hub instances.
    /// </summary>
    public class LearningNotificationTracker
    {
        private readonly ConcurrentDictionary<int, int> _connections = new();
        private readonly ConcurrentDictionary<int, int> _lastPublished = new();

        public void AddConnection(int userId)
            => _connections.AddOrUpdate(userId, 1, (_, current) => current + 1);

        public void RemoveConnection(int userId)
        {
            while (true)
            {
                if (!_connections.TryGetValue(userId, out var current)) return;
                if (current <= 1)
                {
                    if (_connections.TryRemove(new KeyValuePair<int, int>(userId, current)))
                    {
                        _lastPublished.TryRemove(userId, out _);
                        return;
                    }
                }
                else if (_connections.TryUpdate(userId, current - 1, current))
                {
                    return;
                }
            }
        }

        public IReadOnlyList<int> ConnectedUserIds() => _connections.Keys.ToArray();

        public bool TryGetPublished(int userId, out int count) => _lastPublished.TryGetValue(userId, out count);

        public void RecordPublished(int userId, int count) => _lastPublished[userId] = count;

        public void Forget(int userId)
        {
            _lastPublished.TryRemove(userId, out _);
        }
    }
}
