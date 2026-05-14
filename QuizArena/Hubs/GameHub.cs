// Hubs/GameHub.cs
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Interfaces;
using QuizArena.Repositories;
using System.Security.Claims;

namespace QuizArena.Hubs
{
    [Authorize]
    public class GameHub : Hub
    {
        private readonly IUserRepository _userRepo;
        // Inject thêm AppDbContext
        private readonly AppDbContext _context;

        public GameHub(IUserRepository userRepository, AppDbContext context)
        {
            _userRepo = userRepository;
            _context = context;
        }

        // Host gọi khi muốn chuyển sang câu tiếp theo
        public async Task NextQuestion(string roomCode, int questionIndex)
        {
            var userId = GetUserId();
            if (userId == null) return;

            var room = await _context.Rooms
                .Include(r => r.QuizSet)
                .FirstOrDefaultAsync(r => r.RoomCode == roomCode);

            if (room == null || room.HostId != userId) return;

            // Lấy câu hỏi theo index, ẩn IsCorrect
            var questions = await _context.Questions
                .Where(q => q.QuizSetId == room.QuizSetId)
                .Include(q => q.Options)
                .OrderBy(q => q.Id)
                .ToListAsync();

            if (questionIndex >= questions.Count)
            {
                // Hết câu → báo kết thúc
                await Clients.Group(roomCode).SendAsync("AllQuestionsFinished");
                return;
            }

            var q = questions[questionIndex];
            var payload = new
            {
                questionIndex,
                totalQuestions = questions.Count,
                timePerQuestion = room.TimePerQuestion,
                question = new
                {
                    id = q.Id,
                    questionText = q.QuestionText,
                    imageUrl = q.ImageUrl,
                    questionType = q.QuestionType,
                    options = q.Options.OrderBy(o => o.DisplayOrder).Select(o => new
                    {
                        id = o.Id,
                        key = o.Key,
                        text = o.Text,
                        displayOrder = o.DisplayOrder
                        // KHÔNG có isCorrect
                    })
                }
            };

            // Cập nhật CurrentQuestionIndex trong DB
            room.CurrentQuestionIndex = questionIndex;
            await _context.SaveChangesAsync();

            await Clients.Group(roomCode).SendAsync("NextQuestion", payload);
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
            var userId = GetUserId();

            if (userId == null)
            {
                Console.WriteLine("❌ LeaveRoom failed: No user identity");
                return;
            }

            var username = await _userRepo.GetUsernameByIdAsync(userId.Value);

            await Groups.RemoveFromGroupAsync(Context.ConnectionId, roomCode);

            Console.WriteLine($"✅ {username} left room {roomCode}");

            // Bắn realtime cho mọi người trong room
            await Clients.Group(roomCode).SendAsync("PlayerLeft", username);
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