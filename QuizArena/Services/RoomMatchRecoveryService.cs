using QuizArena.Interfaces;

namespace QuizArena.Services
{
    /// <summary>
    /// Startup recovery: any RoomMatch left in Active state by a previous process
    /// is marked Aborted with Server_Restart_Interruption. Runtime gameplay state
    /// is in memory only, so an Active row with no matching RAM state must never
    /// be resumed. Recovery is idempotent: it only touches Active rows.
    /// </summary>
    public sealed class RoomMatchRecoveryService : IHostedService
    {
        public const string AbortReason = "Server_Restart_Interruption";

        private readonly IServiceScopeFactory _scopeFactory;
        private readonly TimeProvider _timeProvider;
        private readonly ILogger<RoomMatchRecoveryService> _logger;

        public RoomMatchRecoveryService(
            IServiceScopeFactory scopeFactory,
            TimeProvider timeProvider,
            ILogger<RoomMatchRecoveryService> logger)
        {
            _scopeFactory = scopeFactory;
            _timeProvider = timeProvider;
            _logger = logger;
        }

        public async Task StartAsync(CancellationToken cancellationToken)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var repository = scope.ServiceProvider.GetRequiredService<IRoomMatchRepository>();
                var abortedAt = _timeProvider.GetUtcNow().UtcDateTime;
                var count = await repository.AbortActiveMatchesAsync(AbortReason, abortedAt);
                var orphanedRooms = await repository.AbortOrphanPlayingRoomsAsync(abortedAt);

                if (count > 0)
                {
                    _logger.LogWarning(
                        "Room match recovery aborted {Count} active match(es) with reason {Reason}.",
                        count,
                        AbortReason);
                }

                if (orphanedRooms > 0)
                {
                    _logger.LogWarning(
                        "Room match recovery aborted {Count} stale Playing room(s).",
                        orphanedRooms);
                }
            }
            catch (Exception ex)
            {
                // Recovery must not prevent the app from starting; the next start
                // will try again and the operation is idempotent.
                _logger.LogError(ex, "Room match startup recovery failed.");
            }
        }

        public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
    }
}
