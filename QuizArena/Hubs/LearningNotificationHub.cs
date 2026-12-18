using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using QuizArena.Services;

namespace QuizArena.Hubs
{
    /// <summary>
    /// Authenticated, read-only notification channel for learning events.
    /// Clients cannot subscribe to other users: every message is sent through
    /// SignalR's user identifier derived from the JWT NameIdentifier claim.
    /// </summary>
    [Authorize]
    public class LearningNotificationHub : Hub
    {
        private readonly LearningNotificationTracker _tracker;
        private readonly LearningNotificationPublisher _publisher;

        public LearningNotificationHub(
            LearningNotificationTracker tracker,
            LearningNotificationPublisher publisher)
        {
            _tracker = tracker;
            _publisher = publisher;
        }

        public override async Task OnConnectedAsync()
        {
            var userId = GetUserId();
            if (userId == null)
            {
                Context.Abort();
                return;
            }

            // Finish the connection first, then reconcile: Clients.User only routes
            // to connections already registered for the authenticated user.
            await base.OnConnectedAsync();
            _tracker.AddConnection(userId.Value);
            // Reconcile immediately: the client always starts from a server value.
            await _publisher.PublishCurrentCountAsync(userId.Value, Context.ConnectionAborted);
        }

        public override async Task OnDisconnectedAsync(Exception? exception)
        {
            var userId = GetUserId();
            if (userId != null) _tracker.RemoveConnection(userId.Value);
            await base.OnDisconnectedAsync(exception);
        }

        /// <summary>Explicit reconciliation request; always answers with the server value.</summary>
        public Task<int?> GetDueCount()
        {
            var userId = GetUserId();
            return userId == null ? Task.FromResult<int?>(null) : _publisher.PublishCurrentCountAsync(userId.Value, Context.ConnectionAborted);
        }

        private int? GetUserId()
        {
            var claim = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(claim) || !int.TryParse(claim, out var userId)) return null;
            return userId;
        }
    }
}
