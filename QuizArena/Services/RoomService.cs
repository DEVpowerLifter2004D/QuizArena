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
                IsReady = false,
                Score = 0
            };
            await _roomRepository.AddPlayerToRoomAsync(hostPlayer);
            var roomWithData = await _roomRepository.GetRoomByIdAsync(createdRoom.Id);
            return _mapper.Map<RoomDto>(roomWithData);
        }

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
                Score = 0
            };
            await _roomRepository.AddPlayerToRoomAsync(newPlayer);
            await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomUpdated", _mapper.Map<RoomDto>(room));
            // Update CurrentPlayers count nếu cần
            return _mapper.Map<RoomDto>(room);
        }
        public async Task<RoomDto> StartGameAsync(int roomId, int userId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.HostId != userId) throw new UnauthorizedException("Chỉ host mới được bắt đầu.");
            if (room.Status != "Open" && room.Status != "Full") throw new ValidException("Phòng chưa sẵn sàng.");

            List<Question> questions = new();

          

            room.Status = "Playing";
            await _roomRepository.UpdateRoomAsync(room);
            await _hubContext.Clients.Group(room.RoomCode).SendAsync("GameStarted");
            return _mapper.Map<RoomDto>(room);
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

        public async Task SubmitAnswerAsync(int roomId, int userId, PlayerAnswerDto answerDto)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.Status != "Playing") throw new ValidException("Phòng chưa chơi.");
            var playerInRoom = await _roomRepository.GetRoomPlayerAsync(roomId, userId);
            if (playerInRoom == null) throw new UnauthorizedException("Bạn không trong phòng.");

            var question = await _questionRepository.GetQuestionByIdAsync(answerDto.QuestionId);
            var answer = new PlayerAnswer
            {
                RoomId = roomId,
                UserId = userId,
                QuestionId = answerDto.QuestionId,
                ChosenAnswer = answerDto.ChosenAnswer,
                IsCorrect = answerDto.ChosenAnswer == question.CorrectAnswer,
                AnswerTime = DateTime.UtcNow
            };

            await _playerAnswerRepository.CreateAnswerAsync(answer);
        }

        private int CalculateScore(List<PlayerAnswer> answers)
        {
            if (!answers.Any()) return 0;
            int correct = answers.Count(a => a.IsCorrect);
            // Tính tổng thời gian từ lúc bắt đầu (giả sử room có StartTime, hoặc dùng AnswerTime đầu)
            var firstAnswerTime = answers.Min(a => a.AnswerTime);
            int totalSeconds = (int)(answers.Max(a => a.AnswerTime) - firstAnswerTime).TotalSeconds;
            return correct * 100 - totalSeconds;
        }

        private string GenerateRoomCode()
        {
            var random = new Random();
            const string chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
            return new string(Enumerable.Repeat(chars, 6).Select(s => s[random.Next(s.Length)]).ToArray());
        }

        // Các phương thức khác giữ nguyên
        public async Task<RoomDto> GetRoomAsync(int roomId) => _mapper.Map<RoomDto>(await _roomRepository.GetRoomByIdAsync(roomId));


        public async Task<RoomDto> LeaveRoomAsync(int roomId, int playerId)
        {
            var player = await _roomRepository.GetRoomPlayerAsync(roomId, playerId);
            if (player == null) throw new ValidException("Bạn không trong phòng.");

            _context.RoomPlayers.Remove(player);
            await _context.SaveChangesAsync();

            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomUpdated", _mapper.Map<RoomDto>(room));
            return _mapper.Map<RoomDto>(room);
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
    }
}