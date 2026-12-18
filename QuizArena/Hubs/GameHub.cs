// Hubs/GameHub.cs
using System.Collections.Concurrent;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using QuizArena.DTOs;
using QuizArena.Interfaces;

namespace QuizArena.Hubs
{
    /// <summary>
    /// Thin SignalR entry point. All gameplay validation/scoring/persistence is
    /// delegated to IRoomGameService (the same service used by REST).
    /// </summary>
    [Authorize]
    public class GameHub : Hub
    {
        private static readonly ConcurrentDictionary<string, Queue<DateTime>> ChatRateLimits = new();

        /// <summary>
        /// Lobby connections are tracked separately from live-match connections so
        /// a host who drops before the match starts can hand the room over cleanly.
        /// </summary>
        private static readonly ConcurrentDictionary<string, (int RoomId, int UserId)> LobbyConnections = new();

        private readonly IUserRepository _userRepo;
        private readonly IRoomRepository _roomRepo;
        private readonly IRoomGameService _gameService;
        private readonly IActiveRoomGuard _activeRoomGuard;
        private readonly IConfiguration _configuration;
        private readonly IServiceScopeFactory _scopeFactory;

        public GameHub(
            IUserRepository userRepository,
            IRoomRepository roomRepository,
            IRoomGameService gameService,
            IActiveRoomGuard activeRoomGuard,
            IConfiguration configuration,
            IServiceScopeFactory scopeFactory)
        {
            _userRepo = userRepository;
            _roomRepo = roomRepository;
            _gameService = gameService;
            _activeRoomGuard = activeRoomGuard;
            _configuration = configuration;
            _scopeFactory = scopeFactory;
        }

        public override async Task OnConnectedAsync()
        {
            var userId = GetUserId();
            if (userId == null)
            {
                Context.Abort();
                return;
            }

            await base.OnConnectedAsync();
        }

        public override async Task OnDisconnectedAsync(Exception? exception)
        {
            var hadLobbyConnection = LobbyConnections.TryRemove(Context.ConnectionId, out var lobby);
            await _gameService.HandleDisconnectedAsync(Context.ConnectionId);

            if (hadLobbyConnection)
            {
                ScheduleHostPromotion(lobby.RoomId, lobby.UserId);
            }

            await base.OnDisconnectedAsync(exception);
        }

        private void ScheduleHostPromotion(int roomId, int userId)
        {
            _ = Task.Run(async () =>
            {
                try
                {
                    var graceSeconds = _configuration.GetValue("RoomGame:HostDisconnectGraceSeconds", 15);
                    await Task.Delay(TimeSpan.FromSeconds(Math.Max(3, graceSeconds)));

                    // The host may have reconnected in another tab during the grace period.
                    if (LobbyConnections.Values.Any(entry => entry.RoomId == roomId && entry.UserId == userId))
                        return;

                    using var scope = _scopeFactory.CreateScope();
                    var roomService = scope.ServiceProvider.GetRequiredService<IRoomService>();
                    await roomService.PromoteNextHostAsync(roomId, userId);
                }
                catch
                {
                    // A background handover must never take down the hub.
                }
            });
        }

        /// <summary>
        /// Join a room group. Membership is required; a new player can only join
        /// through the REST lobby endpoint while the room is Waiting.
        /// </summary>
        public async Task JoinRoom(string roomCode)
        {
            var userId = GetUserId() ?? throw new HubException("Unauthorized");

            var room = await _roomRepo.GetRoomByCodeAsync(roomCode);
            var member = await _roomRepo.GetRoomPlayerAsync(room.Id, userId);
            if (member == null)
                throw new HubException("NotRoomMember");

            // Multiple browsers may recover the SAME room, but a connection may
            // never attach to a different active room under the same account.
            if (room.Status is "Waiting" or "Playing")
            {
                try { await _activeRoomGuard.EnsureCanEnterRoomAsync(userId, room.Id); }
                catch (QuizArena.Exceptions.ActiveRoomConflictException) { throw new HubException("ActiveRoomExists"); }
            }

            await Groups.AddToGroupAsync(Context.ConnectionId, room.RoomCode);
            LobbyConnections[Context.ConnectionId] = (room.Id, userId);
            await _gameService.HandleConnectedAsync(room.Id, userId, Context.ConnectionId);

            if (room.Status == "Playing")
            {
                var snapshot = await _gameService.GetSnapshotAsync(room.Id, userId);
                await Clients.Caller.SendAsync("RoomSnapshot", snapshot);
            }
            else if (room.Status == "Finished" || room.Status == "Aborted")
            {
                var snapshot = await _gameService.GetSnapshotAsync(room.Id, userId);
                await Clients.Caller.SendAsync("RoomSnapshot", snapshot);
            }

            var username = await _userRepo.GetUsernameByIdAsync(userId);
            await Clients.Group(room.RoomCode).SendAsync("PlayerJoined", username);
        }

        /// <summary>
        /// Reconnect any time before the match ends. Returns the full snapshot.
        /// </summary>
        public async Task<RoomGameSnapshotDto> ReconnectRoom(string roomCode)
        {
            var userId = GetUserId() ?? throw new HubException("Unauthorized");

            var room = await _roomRepo.GetRoomByCodeAsync(roomCode);
            var member = await _roomRepo.GetRoomPlayerAsync(room.Id, userId);
            if (member == null)
                throw new HubException("NotRoomMember");

            if (room.Status is "Waiting" or "Playing")
            {
                try { await _activeRoomGuard.EnsureCanEnterRoomAsync(userId, room.Id); }
                catch (QuizArena.Exceptions.ActiveRoomConflictException) { throw new HubException("ActiveRoomExists"); }
            }

            await Groups.AddToGroupAsync(Context.ConnectionId, room.RoomCode);
            LobbyConnections[Context.ConnectionId] = (room.Id, userId);
            var snapshot = await _gameService.ReconnectAsync(room.RoomCode, userId, Context.ConnectionId);
            await Clients.Caller.SendAsync("RoomSnapshot", snapshot);
            return snapshot;
        }

        public async Task<SubmitAnswerResultDto> SubmitAnswer(SubmitAnswerCommand command)
        {
            var (roomId, userId) = ResolveConnection();

            var result = await _gameService.SubmitAnswerAsync(roomId, userId, command);

            if (!result.Accepted && !result.Duplicate)
            {
                await Clients.Caller.SendAsync("AnswerRejected", new
                {
                    questionId = command.QuestionId,
                    code = result.Code ?? "Rejected",
                    message = result.Message
                });
            }

            return result;
        }

        public async Task<PowerUpResultDto> UseFiftyFifty(int questionId)
        {
            var (roomId, userId) = ResolveConnection();

            var result = await _gameService.UseFiftyFiftyAsync(roomId, userId, questionId);
            if (result.Applied || result.AlreadyUsed)
            {
                await Clients.Caller.SendAsync("FiftyFiftyApplied", result);
            }
            else
            {
                await Clients.Caller.SendAsync("PowerUpRejected", result);
            }

            return result;
        }

        public async Task<PowerUpResultDto> UseDoublePoints(int questionId)
        {
            var (roomId, userId) = ResolveConnection();

            var result = await _gameService.UseDoublePointsAsync(roomId, userId, questionId);
            if (result.Applied || result.AlreadyUsed)
            {
                await Clients.Caller.SendAsync("DoublePointsArmed", result);
            }
            else
            {
                await Clients.Caller.SendAsync("PowerUpRejected", result);
            }

            return result;
        }

        public async Task<RoomGameSnapshotDto> GetGameState()
        {
            var (roomId, userId) = ResolveConnection();
            var snapshot = await _gameService.GetSnapshotAsync(roomId, userId);
            await Clients.Caller.SendAsync("RoomSnapshot", snapshot);
            return snapshot;
        }

        public async Task LeaveRoom(string roomCode)
        {
            var userId = GetUserId() ?? throw new HubException("Unauthorized");

            var room = await _roomRepo.GetRoomByCodeAsync(roomCode);
            if (room.Status == "Playing")
                throw new HubException("CannotLeaveWhilePlaying");

            var member = await _roomRepo.GetRoomPlayerAsync(room.Id, userId);
            if (member == null) return;

            await Groups.RemoveFromGroupAsync(Context.ConnectionId, room.RoomCode);
            var username = await _userRepo.GetUsernameByIdAsync(userId);
            await Clients.Group(room.RoomCode).SendAsync("PlayerLeft", username);
        }

        public async Task SendMessage(string roomCode, string message)
        {
            if (string.IsNullOrWhiteSpace(message)) return;

            var userId = GetUserId();
            if (userId == null) return;

            var uid = userId.Value;

            if (!AllowChat(Context.ConnectionId))
            {
                await Clients.Caller.SendAsync("ChatRateLimited");
                return;
            }

            var room = await _roomRepo.GetRoomByCodeAsync(roomCode);
            var member = await _roomRepo.GetRoomPlayerAsync(room.Id, uid);
            if (member == null) throw new HubException("NotRoomMember");

            var username = await _userRepo.GetUsernameByIdAsync(uid);
            var chatMessage = new
            {
                userId = uid,
                username,
                message = message.Trim(),
                timestamp = DateTime.UtcNow
            };

            await Clients.Group(room.RoomCode).SendAsync("NewMessage", chatMessage);
        }

        private (int RoomId, int UserId) ResolveConnection()
        {
            var userId = GetUserId() ?? throw new HubException("Unauthorized");
            if (!_gameService.TryGetRoomForConnection(Context.ConnectionId, out var roomId, out var mappedUserId)
                || mappedUserId != userId)
            {
                throw new HubException("NotConnectedToRoom");
            }

            return (roomId, userId);
        }

        private bool AllowChat(string connectionId)
        {
            var max = _configuration.GetValue("RoomGame:ChatRateLimitCount", 5);
            var windowSeconds = _configuration.GetValue("RoomGame:ChatRateLimitWindowSeconds", 5);
            var now = DateTime.UtcNow;
            var window = TimeSpan.FromSeconds(Math.Max(1, windowSeconds));

            var queue = ChatRateLimits.GetOrAdd(connectionId, _ => new Queue<DateTime>());
            lock (queue)
            {
                while (queue.Count > 0 && now - queue.Peek() > window)
                {
                    queue.Dequeue();
                }

                if (queue.Count >= Math.Max(1, max)) return false;

                queue.Enqueue(now);
                return true;
            }
        }

        private int? GetUserId()
        {
            var userIdClaim = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim) || !int.TryParse(userIdClaim, out var userId))
            {
                return null;
            }
            return userId;
        }
    }
}
