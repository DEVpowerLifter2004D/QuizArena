// Hubs/GameHub.cs
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using QuizArena.DTOs;
using QuizArena.Repositories;
using System.Security.Claims;

namespace QuizArena.Hubs
{
    [Authorize]
    public class GameHub : Hub
    {
        private readonly UserRepository _userRepo;

        public GameHub(UserRepository userRepository)
        {
            _userRepo = userRepository;
        }

        public override async Task OnConnectedAsync()
        {
            var userId = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            var username = Context.User?.Identity?.Name;

            Console.WriteLine($"✅ SignalR Connected: UserId={userId}, Username={username}");

            if (string.IsNullOrEmpty(userId))
            {
                Console.WriteLine("❌ ERROR: User identity not found in SignalR connection");
                Context.Abort(); // Đóng kết nối nếu không có user
                return;
            }

            await base.OnConnectedAsync();
        }

        public async Task JoinRoom(string roomCode)
        {
            var userId = GetUserId();
            if (userId == null)
            {
                Console.WriteLine($"❌ JoinRoom failed: No user identity");
                return;
            }

            await Groups.AddToGroupAsync(Context.ConnectionId, roomCode);
            Console.WriteLine($"✅ User {userId} joined room {roomCode}");

            var username = await _userRepo.GetUsernameByIdAsync(userId.Value);
            await Clients.Group(roomCode).SendAsync("PlayerJoined", username);
        }

        public async Task LeaveRoom(string roomCode)
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, roomCode);
            Console.WriteLine($"✅ User left room {roomCode}");
        }

        public async Task StartGame(string roomCode)
        {
            await Clients.Group(roomCode).SendAsync("GameStarted");
        }

        public async Task UpdateRoom(string roomCode, RoomDto room)
        {
            await Clients.Group(roomCode).SendAsync("RoomUpdated", room);
        }

        public async Task SendMessage(string roomCode, string message)
        {
            if (string.IsNullOrWhiteSpace(message)) return;

            var userId = GetUserId();
            if (userId == null)
            {
                Console.WriteLine("❌ SendMessage failed: No user identity");
                return;
            }

            var username = await _userRepo.GetUsernameByIdAsync(userId.Value);
            var chatMessage = new
            {
                userId = userId.Value,
                username,
                message = message.Trim(),
                timestamp = DateTime.UtcNow
            };

            Console.WriteLine($"💬 Message from {username}: {message}");
            await Clients.Group(roomCode).SendAsync("NewMessage", chatMessage);
        }

        // 🔥 HELPER METHOD ĐỂ LẤY USER ID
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