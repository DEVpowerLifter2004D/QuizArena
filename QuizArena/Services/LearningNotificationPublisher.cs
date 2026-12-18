using Microsoft.AspNetCore.SignalR;
using QuizArena.DTOs;
using QuizArena.Hubs;
using QuizArena.Interfaces;

namespace QuizArena.Services
{
    /// <summary>
    /// Publishes the authoritative due-review count to one authenticated user.
    /// Counts are always read from the database; callers never pass client values.
    /// </summary>
    public class LearningNotificationPublisher
    {
        public const string DueReviewCountChanged = "DueReviewCountChanged";

        private readonly IHubContext<LearningNotificationHub> _hub;
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly LearningNotificationTracker _tracker;
        private readonly ILogger<LearningNotificationPublisher> _logger;

        public LearningNotificationPublisher(
            IHubContext<LearningNotificationHub> hub,
            IServiceScopeFactory scopeFactory,
            LearningNotificationTracker tracker,
            ILogger<LearningNotificationPublisher> logger)
        {
            _hub = hub;
            _scopeFactory = scopeFactory;
            _tracker = tracker;
            _logger = logger;
        }

        /// <summary>
        /// Reads the current due count for the user and sends it. Returns the count,
        /// or null when the read failed (nothing is published in that case).
        /// </summary>
        public async Task<int?> PublishCurrentCountAsync(int userId, CancellationToken cancellationToken = default)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var repository = scope.ServiceProvider.GetRequiredService<ISrsRepository>();
                var count = await repository.GetDueCountAsync(userId, cancellationToken);

                _tracker.RecordPublished(userId, count);
                await _hub.Clients.User(userId.ToString()).SendAsync(
                    DueReviewCountChanged,
                    new DueReviewCountChangedDto
                    {
                        Count = count,
                        Revision = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                    },
                    cancellationToken);
                return count;
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                return null;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Could not publish the due-review count for user {UserId}", userId);
                return null;
            }
        }
    }
}
