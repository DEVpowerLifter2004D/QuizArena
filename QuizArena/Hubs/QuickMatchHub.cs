using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using QuizArena.Services;
using System.Security.Claims;

namespace QuizArena.Hubs
{
    [Authorize]
    public class QuickMatchHub : Hub
    {
        private readonly IQuickMatchService _quickMatchService;

        public QuickMatchHub(IQuickMatchService quickMatchService)
        {
            _quickMatchService = quickMatchService;
        }

        // Người chơi bấm "Play Now" → vào queue tìm đối thủ theo rating + topic
        public async Task JoinQueue(int topicId)
        {
            var userId = GetUserId();
            if (userId == null) return;
            await _quickMatchService.JoinQueueAsync(userId.Value, topicId);
        }

        public async Task LeaveQueue()
        {
            var userId = GetUserId();
            if (userId == null) return;
            await _quickMatchService.LeaveQueueAsync(userId.Value);
        }

        // Trả lời câu hỏi. chosenOptionKey = null khi hết giờ.
        public async Task SubmitAnswer(Guid matchId, int questionIndex, string? chosenOptionKey, int secondsLeft, int timeSpent)
        {
            var userId = GetUserId();
            if (userId == null) return;
            await _quickMatchService.SubmitAnswerAsync(userId.Value, matchId, questionIndex, chosenOptionKey, secondsLeft, timeSpent);
        }

        public async Task RequestRematch(Guid matchId)
        {
            var userId = GetUserId();
            if (userId == null) return;
            await _quickMatchService.RequestRematchAsync(userId.Value, matchId);
        }

        public async Task CancelRematch(Guid matchId)
        {
            var userId = GetUserId();
            if (userId == null) return;
            await _quickMatchService.CancelRematchAsync(userId.Value, matchId);
        }

        // Quick chat — chỉ chấp nhận preset thân thiện (GG, Nice!, Well played...)
        public async Task SendQuickChat(Guid matchId, string message)
        {
            var userId = GetUserId();
            if (userId == null) return;
            await _quickMatchService.SendQuickChatAsync(userId.Value, matchId, message);
        }

        public async Task LeaveMatch(Guid matchId)
        {
            var userId = GetUserId();
            if (userId == null) return;
            await _quickMatchService.LeaveMatchAsync(userId.Value, matchId);
        }

        public async Task RecoverMatch()
        {
            var userId = GetUserId();
            if (userId == null) return;
            var payload = await _quickMatchService.RecoverMatchAsync(userId.Value);
            if (payload != null)
                await Clients.Caller.SendAsync("MatchRecovered", payload);
        }

        public override async Task OnDisconnectedAsync(Exception? exception)
        {
            var userId = GetUserId();
            if (userId != null)
                await _quickMatchService.HandleDisconnectAsync(userId.Value);
            await base.OnDisconnectedAsync(exception);
        }

        private int? GetUserId()
        {
            var claim = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(claim) || !int.TryParse(claim, out var userId)) return null;
            return userId;
        }
    }
}