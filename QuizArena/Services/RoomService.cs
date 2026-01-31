using AutoMapper;
using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using QuizArena.Repositories;
using Microsoft.AspNetCore.SignalR;
using QuizArena.Hubs;
namespace QuizArena.Services
{
    public class RoomService : IRoomService
    {
        private readonly IRoomRepository _roomRepository;
        private readonly IQuestionRepository _questionRepository;
        private readonly IPlayerAnswerRepository _playerAnswerRepository;
        private readonly IMapper _mapper;
        private readonly AppDbContext _context;  // THÊM context
        private readonly IHubContext<GameHub> _hubContext;
        public RoomService(
            IRoomRepository roomRepository,
            IQuestionRepository questionRepository,
            IPlayerAnswerRepository playerAnswerRepository,
            IMapper mapper,
            AppDbContext context,
            IHubContext<GameHub> hubContext)
        {
            _roomRepository = roomRepository;
            _questionRepository = questionRepository;
            _playerAnswerRepository = playerAnswerRepository;
            _mapper = mapper;
            _context = context;
            _hubContext = hubContext;
        }


        public async Task HandlePlayerLeaveAsync(int roomId, int userId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);

            // Đếm lại số người chơi sau khi rời
            var remainingPlayers = await _roomRepository.GetPlayersInRoomAsync(roomId);

            if (remainingPlayers.Count == 0)
            {
                // Không còn ai → đóng phòng
                await _roomRepository.CloseRoomAsync(roomId);
            }
            else if (room.HostId == userId)
            {
                // Host rời → chuyển host cho người join sớm nhất
                var newHost = remainingPlayers
                    .OrderBy(p => p.Id) // hoặc thêm trường JoinedAt nếu có
                    .FirstOrDefault();

                if (newHost != null)
                {
                    room.HostId = newHost.UserId;
                    await _roomRepository.UpdateRoomAsync(room);
                }
            }
        }
        public async Task<RoomDto> CreateRoomAsync(CreateRoomRequestDto dto, int hostId)
        {
            // Validate QuizSet hoặc Category tồn tại
            if (dto.QuizSetId.HasValue)
            {
                var quizSet = await _context.QuizSets.FindAsync(dto.QuizSetId.Value);
                if (quizSet == null) throw new NotFoundException(dto.QuizSetId.ToString(), "QuizSet");
            }
            else
            {
                await _roomRepository.ValidateCategoryAsync(dto.CategoryId);
            }

            var room = new Room
            {
                Title = dto.Title,
                RoomCode = GenerateRoomCode(),
                HostId = hostId,
                QuizSetId = dto.QuizSetId,
                CategoryId = dto.CategoryId,
                QuestionCount = dto.QuestionCount,
                TimePerQuestion = dto.TimePerQuestion,
                MaxPlayers = dto.MaxPlayers,
                IsPublic = dto.IsPublic,
                IsSoloMode = dto.IsSoloMode,
                Status = "Open",
                CreatedAt = DateTime.UtcNow
            };

            var createdRoom = await _roomRepository.CreateRoomAsync(room);

            // Tự động add host vào RoomPlayers
            var hostPlayer = new RoomPlayer
            {
                RoomId = createdRoom.Id,
                UserId = hostId,
                IsReady = true,
                Score = 0
            };
            await _roomRepository.AddPlayerToRoomAsync(hostPlayer);
            var roomWithData = await _roomRepository.GetRoomByIdAsync(createdRoom.Id);
            return _mapper.Map<RoomDto>(roomWithData);
        }

        // Trong RoomService.cs - SỬA HÀM JoinRoomAsync

        public async Task<RoomDto> JoinRoomAsync(string roomCode, int playerId)
        {
            var room = await _roomRepository.GetRoomByCodeAsync(roomCode);

            if (room.Status != "Open") throw new ValidException("Phòng đã bắt đầu hoặc kết thúc.");
            if (room.HostId == playerId) throw new ValidException("Host không cần join lại.");

            var currentPlayers = await _roomRepository.GetPlayersInRoomAsync(room.Id);
            if (currentPlayers.Count >= room.MaxPlayers) throw new ValidException("Phòng đã đầy.");

            var existing = await _roomRepository.GetRoomPlayerAsync(room.Id, playerId);
            if (existing != null) throw new ValidException("Bạn đã trong phòng.");

            var newPlayer = new RoomPlayer
            {
                RoomId = room.Id,
                UserId = playerId,
                IsReady = false,
                Score = 0,
                JoinedAt = DateTime.UtcNow  // THÊM NẾU THIẾU
            };
            await _roomRepository.AddPlayerToRoomAsync(newPlayer);

            // 🔥 QUAN TRỌNG: Load lại room ĐẦY ĐỦ players
            var updatedRoom = await _roomRepository.GetRoomByIdAsync(room.Id);

            // 🔥 Broadcast RoomDto (không phải Room entity)
            var roomDto = _mapper.Map<RoomDto>(updatedRoom);
            await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomUpdated", roomDto);

            return roomDto;
        }
        // RoomService.cs - StartGameAsync
        public async Task<RoomDto> StartGameAsync(int roomId, int userId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);

            if (room.HostId != userId)
                throw new UnauthorizedException("Chỉ host mới được bắt đầu.");

            // 🔥 CHO PHÉP START KHI "Open" hoặc "Finished" (sau khi reset)
            if (room.Status != "Open" && room.Status != "Finished")
                throw new ValidException("Phòng chưa sẵn sàng hoặc đang chơi.");

            var players = await _roomRepository.GetPlayersInRoomAsync(roomId);
            if (players.Any(p => !p.IsReady))
                throw new ValidException("Tất cả người chơi chưa sẵn sàng.");

            room.Status = "Playing";
            await _roomRepository.UpdateRoomAsync(room);

            var roomDto = _mapper.Map<RoomDto>(room);
            await _hubContext.Clients.Group(room.RoomCode).SendAsync("GameStarted", roomDto);

            return roomDto;
        }


        // THÊM/SỬA TRONG RoomService.cs

        // 🔥 SỬA HÀM SubmitAnswerAsync - THÊM LOGIC AUTO FINISH
        public async Task SubmitAnswerAsync(int roomId, int userId, PlayerAnswerDto answerDto)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.Status != "Playing")
                throw new ValidException("Phòng chưa bắt đầu chơi hoặc đã kết thúc.");

            var playerInRoom = await _roomRepository.GetRoomPlayerAsync(roomId, userId);
            if (playerInRoom == null)
                throw new UnauthorizedException("Bạn không trong phòng.");

            var question = await _questionRepository.GetQuestionByIdAsync(answerDto.QuestionId);
            if (question == null)
                throw new NotFoundException(answerDto.QuestionId.ToString(), "Question");

            // Kiểm tra xem người chơi đã trả lời câu này chưa
            var existingAnswer = await _context.PlayerAnswers
                .AnyAsync(pa => pa.RoomId == roomId && pa.UserId == userId && pa.QuestionId == answerDto.QuestionId);

            if (existingAnswer)
                throw new ValidException("Bạn đã trả lời câu hỏi này rồi.");

            var answer = new PlayerAnswer
            {
                RoomId = roomId,
                UserId = userId,
                QuestionId = answerDto.QuestionId,
                ChosenAnswer = answerDto.ChosenAnswer.ToUpper(),
                IsCorrect = answerDto.ChosenAnswer.ToUpper() == question.CorrectAnswer.ToUpper(),
                AnswerTime = DateTime.UtcNow
            };

            await _playerAnswerRepository.CreateAnswerAsync(answer);

            var player = await _roomRepository.GetRoomPlayerAsync(roomId, userId);
            if (player != null)
            {
                int points = 0;
                if (answer.IsCorrect)
                {
                    if (answerDto.SecondsLeft <= 0 || answerDto.SecondsLeft > room.TimePerQuestion)
                        throw new ValidException("Thời gian còn lại không hợp lệ.");

                    double ratio = (double)answerDto.SecondsLeft / room.TimePerQuestion;
                    points = (int)(1000 * ratio * ratio);
                }

                player.Score += points;
                await _context.SaveChangesAsync();
            }

            // 🔥 KIỂM TRA XEM TẤT CẢ PLAYERS ĐÃ TRẢ LỜI HẾT CHƯA
            var totalAnswersNeeded = room.QuestionCount * room.Players.Count;
            var totalAnswersSubmitted = await _context.PlayerAnswers
                .Where(pa => pa.RoomId == roomId)
                .CountAsync();

            Console.WriteLine($"📊 Answers: {totalAnswersSubmitted}/{totalAnswersNeeded}");

            // Gửi leaderboard realtime
            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            var roomDto = _mapper.Map<RoomDto>(updatedRoom);
            await _hubContext.Clients.Group(updatedRoom.RoomCode)
                .SendAsync("LeaderboardUpdated", roomDto);

            // 🔥 NẾU TẤT CẢ ĐÃ TRẢ LỜI → TỰ ĐỘNG FINISH GAME
            if (totalAnswersSubmitted >= totalAnswersNeeded)
            {
                Console.WriteLine("🏁 All players finished - auto finishing game...");
                await AutoFinishGameAsync(roomId);
            }
        }

        // 🔥 HÀM TỰ ĐỘNG FINISH (không cần check host)
        private async Task AutoFinishGameAsync(int roomId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);

            if (room.Status != "Playing")
            {
                Console.WriteLine($"⚠️ Room {roomId} already finished");
                return; // Đã finish rồi
            }

            room.Status = "Finished";
            await _roomRepository.UpdateRoomAsync(room);

            var players = await _roomRepository.GetPlayersInRoomAsync(roomId);

            var rankedPlayers = players
                .OrderByDescending(p => p.Score)
                .ThenBy(p => p.JoinedAt)
                .Select((p, index) => new { Player = p, Rank = index + 1 })
                .ToList();

            foreach (var rp in rankedPlayers)
            {
                var result = new Result
                {
                    RoomId = roomId,
                    UserId = rp.Player.UserId,
                    TotalScore = rp.Player.Score,
                    FinishTime = DateTime.UtcNow,
                    IsWinner = rp.Rank == 1
                };
                await _context.Results.AddAsync(result);

                var user = await _context.Users.FindAsync(rp.Player.UserId);
                if (user != null)
                {
                    user.ScoreTotal += rp.Player.Score;
                    user.MatchesPlayed += 1;
                    if (rp.Rank == 1) user.Wins += 1;
                }
            }

            await _context.SaveChangesAsync();

            var finalRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            await _hubContext.Clients.Group(room.RoomCode)
                .SendAsync("GameFinished", _mapper.Map<RoomDto>(finalRoom));

            Console.WriteLine($"✅ Game {roomId} auto-finished successfully");
        }

        // 🔥 THÊM HÀM RESET ROOM
        // RoomService.cs - ResetRoomAsync
        // RoomService.cs
        public async Task<RoomDto> ResetRoomAsync(int roomId, int userId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);

            if (room.HostId != userId)
                throw new UnauthorizedException("Chỉ host mới được reset phòng.");

            if (room.Status != "Finished")
                throw new ValidException("Chỉ có thể reset phòng đã kết thúc.");

            // 🔥 RESET ROOM STATE
            room.Status = "Open";

            // 🔥 RESET PLAYERS
            var players = await _roomRepository.GetPlayersInRoomAsync(roomId);
            foreach (var player in players)
            {
                player.Score = 0;
                player.IsReady = (player.UserId == room.HostId);
            }

            // 🔥 XÓA ANSWERS CŨ
            var oldAnswers = await _context.PlayerAnswers
                .Where(pa => pa.RoomId == roomId)
                .ToListAsync();
            _context.PlayerAnswers.RemoveRange(oldAnswers);

            await _roomRepository.UpdateRoomAsync(room);
            await _context.SaveChangesAsync();

            var resetRoom = await _roomRepository.GetRoomByIdAsync(roomId);

            // 🔥 BROADCAST EVENT "RoomReset" (KHÔNG PHẢI "RoomUpdated")
            await _hubContext.Clients.Group(room.RoomCode)
                .SendAsync("RoomReset", _mapper.Map<RoomDto>(resetRoom));

            return _mapper.Map<RoomDto>(resetRoom);
        }
        //private int CalculateScore(List<PlayerAnswer> answers)
        //{
        //    if (!answers.Any()) return 0;
        //    int correct = answers.Count(a => a.IsCorrect);
        //    // Tính tổng thời gian từ lúc bắt đầu (giả sử room có StartTime, hoặc dùng AnswerTime đầu)
        //    var firstAnswerTime = answers.Min(a => a.AnswerTime);
        //    int totalSeconds = (int)(answers.Max(a => a.AnswerTime) - firstAnswerTime).TotalSeconds;
        //    return correct * 100 - totalSeconds;
        //}

        private string GenerateRoomCode()
        {
            var random = new Random();
            const string chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
            return new string(Enumerable.Repeat(chars, 8).Select(s => s[random.Next(s.Length)]).ToArray());
        }

        // Các phương thức khác giữ nguyên
        public async Task<RoomDto> GetRoomAsync(int roomId) => _mapper.Map<RoomDto>(await _roomRepository.GetRoomByIdAsync(roomId));


        public async Task<RoomDto> LeaveRoomAsync(int roomId, int playerId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room == null) throw new NotFoundException(roomId.ToString(), "Room");

            var player = await _roomRepository.GetRoomPlayerAsync(roomId, playerId);
            if (player == null) throw new ValidException("Bạn không trong phòng.");

            // Xóa player khỏi phòng
            await _roomRepository.RemovePlayerFromRoomAsync(roomId, playerId);

            // Xử lý logic đóng phòng / chuyển host
            await HandlePlayerLeaveAsync(roomId, playerId);

            // Load lại room mới nhất để broadcast
            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);


            // Broadcast cập nhật (nếu phòng chưa closed)
            if (updatedRoom.Status != "Closed")
            {
                await _hubContext.Clients.Group(updatedRoom.RoomCode)
                    .SendAsync("RoomUpdated", _mapper.Map<RoomDto>(updatedRoom));
            }

            return _mapper.Map<RoomDto>(updatedRoom);
        }

        public async Task<List<RoomDto>> GetOpenRoomsAsync()
        {
            var rooms = await _roomRepository.GetOpenRoomsAsync();
            return _mapper.Map<List<RoomDto>>(rooms);
        }

        public async Task<List<QuestionDto>> GetQuestionsForRoomAsync(int roomId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);

            List<Question> questions;

            if (room.QuizSetId.HasValue)
            {
                questions = await _context.Questions
                    .Where(q => q.QuizSetId == room.QuizSetId)
                    .ToListAsync();
            }
            else
            {
                questions = await _questionRepository.GetRandomQuestionsAsync(room.CategoryId, room.QuestionCount);
            }

            return _mapper.Map<List<QuestionDto>>(questions);
        }

        public async Task<RoomDto> GetRoomByCodeAsync(string roomCode)
        {
            var room = await _roomRepository.GetRoomByCodeAsync(roomCode);
            return _mapper.Map<RoomDto>(room);
        }


        public async Task<RoomDto> UpdateRoomSettingsAsync(int roomId, int userId, UpdateRoomSettingsDto dto)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);

            // Chỉ host được phép thay đổi
            if (room.HostId != userId)
                throw new UnauthorizedException("Chỉ host mới được thay đổi cài đặt phòng.");

            // Phòng phải đang Open (chưa Start)
            if (room.Status != "Open")
                throw new ValidException("Không thể thay đổi khi trò chơi đã bắt đầu.");

            // Validate dữ liệu mới
            if (dto.QuizSetId.HasValue && dto.QuizSetId > 0)
            {
                var quizSet = await _context.QuizSets.FindAsync(dto.QuizSetId.Value);
                if (quizSet == null) throw new NotFoundException(dto.QuizSetId.ToString(), "QuizSet");

                room.QuizSetId = dto.QuizSetId;
                room.CategoryId = 0; // hoặc giữ nguyên, nhưng ưu tiên QuizSet
            }
            else
            {
                // Chơi random → cần category hợp lệ
                if (dto.CategoryId.HasValue && dto.CategoryId > 0)
                {
                    await _roomRepository.ValidateCategoryAsync(dto.CategoryId.Value);
                    room.CategoryId = dto.CategoryId.Value;
                }
                room.QuizSetId = null;
            }

            if (dto.QuestionCount.HasValue)
                room.QuestionCount = dto.QuestionCount.Value;

            if (dto.TimePerQuestion.HasValue)
                room.TimePerQuestion = dto.TimePerQuestion.Value;

            await _roomRepository.UpdateRoomAsync(room);

            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);

            // Broadcast thay đổi cho mọi người trong phòng thấy ngay
            await _hubContext.Clients.Group(room.RoomCode)
                .SendAsync("RoomUpdated", _mapper.Map<RoomDto>(updatedRoom));

            return _mapper.Map<RoomDto>(updatedRoom);
        }


        public async Task KickPlayerAsync(int roomId, int hostId, int playerId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.HostId != hostId)
                throw new UnauthorizedException("Chỉ host mới được kick người chơi.");
            var player = await _roomRepository.GetRoomPlayerAsync(roomId, playerId);
            if (playerId == room.HostId)
                throw new ValidException("Không thể kick chính bạn.");
            if (player == null)
                throw new NotFoundException(playerId.ToString(), "Player in Room");
            await _roomRepository.KickUserFromRoomAsync(roomId, playerId);
            await _hubContext.Clients.User(playerId.ToString())
                .SendAsync("KickedFromRoom", room.RoomCode);
            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            await _hubContext.Clients.Group(room.RoomCode)
                .SendAsync("RoomUpdated", _mapper.Map<RoomDto>(updatedRoom));
        }


        public async Task<RoomDto> ToggleReadyAsync(int roomId, int userId, bool isReady)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);

            // Phòng phải đang Open
            if (room.Status != "Open")
                throw new ValidException("Không thể thay đổi trạng thái sẵn sàng khi trò chơi đã bắt đầu.");

            var player = await _roomRepository.GetRoomPlayerAsync(roomId, userId);
            if (player == null)
                throw new UnauthorizedException("Bạn không trong phòng này.");

            // Cập nhật trạng thái ready
            player.IsReady = isReady;

            await _context.SaveChangesAsync(); // Vì RoomPlayer không có repo update riêng

            // Reload room đầy đủ để broadcast
            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);

            // Broadcast cập nhật realtime
            await _hubContext.Clients.Group(room.RoomCode)
                .SendAsync("RoomUpdated", _mapper.Map<RoomDto>(updatedRoom));

            return _mapper.Map<RoomDto>(updatedRoom);
        }



        public async Task FinishGameAsync(int roomId, int hostId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.HostId != hostId) throw new UnauthorizedException("Chỉ host mới kết thúc.");
            if (room.Status != "Playing") throw new ValidException("Game chưa bắt đầu hoặc đã kết thúc.");

            room.Status = "Finished";
            await _roomRepository.UpdateRoomAsync(room);

            var players = await _roomRepository.GetPlayersInRoomAsync(roomId);

            var rankedPlayers = players
                .OrderByDescending(p => p.Score)
                .ThenBy(p => p.JoinedAt) 
                .Select((p, index) => new { Player = p, Rank = index + 1 })
                .ToList();

            foreach (var rp in rankedPlayers)
            {
                var result = new Result
                {
                    RoomId = roomId,
                    UserId = rp.Player.UserId,
                    TotalScore = rp.Player.Score,
                    FinishTime = DateTime.UtcNow,
                    IsWinner = rp.Rank == 1
                };
                await _context.Results.AddAsync(result);

                var user = await _context.Users.FindAsync(rp.Player.UserId);
                if (user != null)
                {
                    user.ScoreTotal += rp.Player.Score;
                    user.MatchesPlayed += 1;
                    if (rp.Rank == 1) user.Wins += 1;
                }
            }

            await _context.SaveChangesAsync();

            var finalRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            await _hubContext.Clients.Group(room.RoomCode)
                .SendAsync("GameFinished", _mapper.Map<RoomDto>(finalRoom));
        }


        public async Task<RoomDto> EndRoomAsync(int roomId, int userId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.HostId != userId) throw new UnauthorizedException("Chỉ host mới được.");
            if (room.Status != "Playing") throw new ValidException("Phòng chưa chơi.");

            room.Status = "Finished";
            await _roomRepository.UpdateRoomAsync(room);

            // TODO: Tính điểm từ Players (làm sau)
            return _mapper.Map<RoomDto>(room);
        }
    }
}