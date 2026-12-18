using QuizArena.Interfaces;

namespace QuizArena.Services
{
    /// <summary>
    /// Bounded server-side detector for reviews that become due as time passes.
    /// A review can fall due without any user action, so SignalR alone is not
    /// enough. Only users with an open notification connection are checked.
    /// Interval: 8 seconds (delivery latency up to ~8s plus query time).
    /// </summary>
    public class DueReviewNotificationMonitor : BackgroundService
    {
        private static readonly TimeSpan Interval = TimeSpan.FromSeconds(8);

        private readonly LearningNotificationTracker _tracker;
        private readonly LearningNotificationPublisher _publisher;
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly ILogger<DueReviewNotificationMonitor> _logger;

        public DueReviewNotificationMonitor(
            LearningNotificationTracker tracker,
            LearningNotificationPublisher publisher,
            IServiceScopeFactory scopeFactory,
            ILogger<DueReviewNotificationMonitor> logger)
        {
            _tracker = tracker;
            _publisher = publisher;
            _scopeFactory = scopeFactory;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            using var timer = new PeriodicTimer(Interval);
            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    if (!await timer.WaitForNextTickAsync(stoppingToken)) break;
                    await CheckConnectedUsersAsync(stoppingToken);
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break;
                }
                catch (Exception ex)
                {
                    // The monitor must survive a transient database or transport error.
                    _logger.LogWarning(ex, "Due-review notification cycle failed");
                }
            }
        }

        private async Task CheckConnectedUsersAsync(CancellationToken cancellationToken)
        {
            foreach (var userId in _tracker.ConnectedUserIds())
            {
                cancellationToken.ThrowIfCancellationRequested();
                try
                {
                    using var scope = _scopeFactory.CreateScope();
                    var repository = scope.ServiceProvider.GetRequiredService<ISrsRepository>();
                    var count = await repository.GetDueCountAsync(userId, cancellationToken);
                    if (_tracker.TryGetPublished(userId, out var previous) && previous == count) continue;

                    // Reuse the publisher so the recorded value and the sent payload agree.
                    await _publisher.PublishCurrentCountAsync(userId, cancellationToken);
                }
                catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
                {
                    throw;
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Could not check due reviews for user {UserId}", userId);
                }
            }
        }
    }
}
