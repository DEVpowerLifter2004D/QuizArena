using AutoMapper;
using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;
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
        private readonly AppDbContext _context;
        private readonly IHubContext<GameHub> _hubContext;

        public RoomService(IRoomRepository roomRepository, IQuestionRepository questionRepository,
            IPlayerAnswerRepository playerAnswerRepository, IMapper mapper,
            AppDbContext context, IHubContext<GameHub> hubContext)
        {
            _roomRepository = roomRepository;
            _questionRepository = questionRepository;
            _playerAnswerRepository = playerAnswerRepository;
            _mapper = mapper;
            _context = context;
            _hubContext = hubContext;
        }
        public async Task<List<PlayerAnswerReviewDto>> GetMyAnswersAsync(int roomId, int userId)
        {
            var answers = await _context.PlayerAnswers
                .Where(pa => pa.RoomId == roomId && pa.UserId == userId)
                .Include(pa => pa.Question).ThenInclude(q => q.Options)
                .OrderBy(pa => pa.AnsweredAt)
                .ToListAsync();

            return answers.Select(pa =>
            {
                var correctOption = pa.Question.Options.First(o => o.IsCorrect);
                var chosenOption = pa.Question.Options.FirstOrDefault(o => o.Key == pa.ChosenOptionKey);

                return new PlayerAnswerReviewDto
                {
                    QuestionId = pa.QuestionId,
                    QuestionText = pa.Question.QuestionText,
                    ExplanationText = pa.Question.ExplanationText,
                    ChosenOptionKey = pa.ChosenOptionKey,
                    ChosenOptionText = chosenOption?.Text ?? "—",
                    CorrectOptionKey = correctOption.Key,
                    CorrectOptionText = correctOption.Text,
                    IsCorrect = pa.IsCorrect,
                    TimeSpent = pa.TimeSpent,
                    AllOptions = pa.Question.Options
                        .OrderBy(o => o.DisplayOrder)
                        .Select(o => new OptionForGameDto
                        {
                            Id = o.Id,
                            Key = o.Key,
                            Text = o.Text,
                            DisplayOrder = o.DisplayOrder
                        }).ToList()
                };
            }).ToList();
        }
        public async Task<List<GameResultDto>> GetResultsAsync(int roomId)
        {
            var results = await _context.Results
                .Where(r => r.RoomId == roomId)
                .Include(r => r.User)
                .OrderBy(r => r.FinalRank)
                .ToListAsync();

            return results.Select(r => new GameResultDto
            {
                UserId = r.UserId,
                Username = r.User.Username,
                AvatarUrl = r.User.AvatarUrl,
                TotalScore = r.TotalScore,
                FinalRank = r.FinalRank,
                AccuracyRate = r.AccuracyRate,
                FinishedAt = r.FinishedAt
            }).ToList();
        }
        public async Task SubmitAnswerAsync(int roomId, int userId, PlayerAnswerDto answerDto)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.Status != "Playing")
                throw new ValidException("Phong chua bat dau hoac da ket thuc.");

            var playerInRoom = await _roomRepository.GetRoomPlayerAsync(roomId, userId);
            if (playerInRoom == null)
                throw new UnauthorizedException("Ban khong trong phong.");

            var question = await _context.Questions
                .Include(q => q.Options)
                .FirstOrDefaultAsync(q => q.Id == answerDto.QuestionId)
                ?? throw new NotFoundException(answerDto.QuestionId.ToString(), "Question");

            var existingAnswer = await _context.PlayerAnswers
                .AnyAsync(pa => pa.RoomId == roomId && pa.UserId == userId && pa.QuestionId == answerDto.QuestionId);
            if (existingAnswer)
                throw new ValidException("Ban da tra loi cau hoi nay roi.");

            // Model mới: so sanh qua Options.IsCorrect thay vi CorrectAnswer string
            // Ho tr multiple keys (MultipleCorrect): gui cac key cach boi dau phay
            var chosenKeys = answerDto.ChosenAnswer
                .Split(',', StringSplitOptions.RemoveEmptyEntries)
                .Select(k => k.Trim().ToUpper())
                .ToList();
            var isCorrect = chosenKeys.Count > 0
                && chosenKeys.All(k => question.Options.Any(o => o.Key == k && o.IsCorrect))
                && chosenKeys.Count == question.Options.Count(o => o.IsCorrect);

            var answer = new PlayerAnswer
            {
                RoomId = roomId,
                UserId = userId,
                QuestionId = answerDto.QuestionId,
                ChosenOptionKey = chosenKeys.FirstOrDefault() ?? string.Empty,
                IsCorrect = isCorrect,
                AnsweredAt = DateTime.UtcNow,
                TimeSpent = answerDto.TimeSpent
            };
            await _playerAnswerRepository.CreateAnswerAsync(answer);

            if (isCorrect)
            {
                if (answerDto.SecondsLeft <= 0 || answerDto.SecondsLeft > room.TimePerQuestion)
                    throw new ValidException("Thoi gian con lai khong hop le.");

                double ratio = (double)answerDto.SecondsLeft / room.TimePerQuestion;
                int points = (int)(1000 * ratio * ratio);
                playerInRoom.Score += points;
                await _context.SaveChangesAsync();
            }

            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);

            await _hubContext.Clients.Group(updatedRoom.RoomCode)
                .SendAsync("LeaderboardUpdated", _mapper.Map<RoomDto>(updatedRoom));

            var totalPlayers = await _context.RoomPlayers
                .CountAsync(rp => rp.RoomId == roomId);

            var answeredThisQuestion = await _context.PlayerAnswers
                .CountAsync(pa =>
                    pa.RoomId == roomId &&
                    pa.QuestionId == answerDto.QuestionId);

            if (answeredThisQuestion >= totalPlayers)
            {
                await _hubContext.Clients.Group(updatedRoom.RoomCode)
                    .SendAsync("AllPlayersAnswered", new
                    {
                        questionId = answerDto.QuestionId,
                        roomId = roomId
                    });
            }
        }

        private async Task AutoFinishGameAsync(int roomId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.Status != "Playing") return;

            room.Status = "Finished";
            room.EndedAt = DateTime.UtcNow;
            await _roomRepository.UpdateRoomAsync(room);
            await SaveResultsAsync(roomId, room);

            var finalRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            await _hubContext.Clients.Group(room.RoomCode)
                .SendAsync("GameFinished", _mapper.Map<RoomDto>(finalRoom));
        }

        // Ham dung chung cho ca AutoFinish lan FinishGame
        private async Task SaveResultsAsync(int roomId, Room room)
        {
            var players = await _roomRepository.GetPlayersInRoomAsync(roomId);
            var ranked = players
                .OrderByDescending(p => p.Score)
                .ThenBy(p => p.JoinedAt)
                .Select((p, i) => new { Player = p, Rank = i + 1 })
                .ToList();

            foreach (var rp in ranked)
            {
                var correctCount = await _context.PlayerAnswers
                    .CountAsync(pa => pa.RoomId == roomId && pa.UserId == rp.Player.UserId && pa.IsCorrect);
                var accuracy = room.QuestionCount > 0
                    ? (float)correctCount / room.QuestionCount : 0f;

                // Model moi: FinalRank + AccuracyRate + FinishedAt
                // Bo: IsWinner, FinishTime, ScoreTotal
                await _context.Results.AddAsync(new Result
                {
                    RoomId = roomId,
                    UserId = rp.Player.UserId,
                    TotalScore = rp.Player.Score,
                    FinalRank = rp.Rank,
                    AccuracyRate = accuracy,
                    FinishedAt = DateTime.UtcNow
                });

                var user = await _context.Users.FindAsync(rp.Player.UserId);
                if (user != null)
                {
                    // Bo ScoreTotal - model moi khong co
                    user.MatchesPlayed += 1;
                    if (rp.Rank == 1) user.Wins += 1;
                }
            }
            await _context.SaveChangesAsync();
        }

        public async Task<RoomDto> CreateRoomAsync(CreateRoomRequestDto dto, int hostId)
        {
            // Model moi: QuizSetId BAT BUOC, khong co CategoryId, khong co IsSoloMode
            var quizSet = await _context.QuizSets.FindAsync(dto.QuizSetId);
            if (quizSet == null)
                throw new NotFoundException(dto.QuizSetId.ToString(), "QuizSet");

            var room = new Room
            {
                Title = dto.Title,
                RoomCode = GenerateRoomCode(),
                HostId = hostId,
                QuizSetId = dto.QuizSetId,
                GameMode = dto.GameMode ?? "Casual",
                QuestionCount = dto.QuestionCount,
                TimePerQuestion = dto.TimePerQuestion,
                MaxPlayers = dto.MaxPlayers,
                IsPublic = dto.IsPublic,
                Status = "Waiting",
                CreatedAt = DateTime.UtcNow
            };

            var created = await _roomRepository.CreateRoomAsync(room);
            await _roomRepository.AddPlayerToRoomAsync(new RoomPlayer
            {
                RoomId = created.Id,
                UserId = hostId,
                IsReady = true,
                Score = 0
            });

            return _mapper.Map<RoomDto>(await _roomRepository.GetRoomByIdAsync(created.Id));
        }

        public async Task<RoomDto> JoinRoomAsync(string roomCode, int playerId)
        {
            var room = await _roomRepository.GetRoomByCodeAsync(roomCode);
            if (room.Status != "Waiting") throw new ValidException("Phong da bat dau hoac ket thuc.");
            if (room.HostId == playerId) throw new ValidException("Host khong can join lai.");

            var currentPlayers = await _roomRepository.GetPlayersInRoomAsync(room.Id);
            if (currentPlayers.Count >= room.MaxPlayers) throw new ValidException("Phong da day.");

            var existing = await _roomRepository.GetRoomPlayerAsync(room.Id, playerId);
            if (existing != null) throw new ValidException("Ban da trong phong.");

            await _roomRepository.AddPlayerToRoomAsync(new RoomPlayer
            {
                RoomId = room.Id,
                UserId = playerId,
                IsReady = false,
                Score = 0,
                JoinedAt = DateTime.UtcNow
            });

            var updatedRoom = await _roomRepository.GetRoomByIdAsync(room.Id);
            await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomUpdated", _mapper.Map<RoomDto>(updatedRoom));
            return _mapper.Map<RoomDto>(updatedRoom);
        }

        public async Task<RoomDto> StartGameAsync(int roomId, int userId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.HostId != userId) throw new UnauthorizedException("Chi host moi duoc bat dau.");
            if (room.Status != "Waiting") throw new ValidException("Phong chua san sang hoac dang choi.");

            var players = await _roomRepository.GetPlayersInRoomAsync(roomId);
            if (players.Any(p => !p.IsReady)) throw new ValidException("Tat ca nguoi choi chua san sang.");

            room.Status = "Playing";
            room.StartedAt = DateTime.UtcNow;
            await _roomRepository.UpdateRoomAsync(room);
            await _hubContext.Clients.Group(room.RoomCode).SendAsync("GameStarted", _mapper.Map<RoomDto>(room));
            return _mapper.Map<RoomDto>(room);
        }

        public async Task<RoomDto> ResetRoomAsync(int roomId, int userId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.HostId != userId) throw new UnauthorizedException("Chi host moi duoc reset.");
            if (room.Status != "Finished") throw new ValidException("Chi reset phong da ket thuc.");

            room.Status = "Waiting";
            room.StartedAt = null;
            room.EndedAt = null;
            room.CurrentQuestionIndex = 0;

            foreach (var p in await _roomRepository.GetPlayersInRoomAsync(roomId))
            {
                p.Score = 0;
                p.IsReady = (p.UserId == room.HostId);
            }

            _context.PlayerAnswers.RemoveRange(
                await _context.PlayerAnswers.Where(pa => pa.RoomId == roomId).ToListAsync());

            _context.Results.RemoveRange(
                await _context.Results.Where(r => r.RoomId == roomId).ToListAsync());

            await _roomRepository.UpdateRoomAsync(room);
            await _context.SaveChangesAsync();

            var resetRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomReset", _mapper.Map<RoomDto>(resetRoom));
            return _mapper.Map<RoomDto>(resetRoom);
        }

        public async Task FinishGameAsync(int roomId, int hostId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.HostId != hostId) throw new UnauthorizedException("Chi host moi ket thuc.");
            if (room.Status != "Playing") throw new ValidException("Game chua bat dau hoac da ket thuc.");

            room.Status = "Finished";
            room.EndedAt = DateTime.UtcNow;
            await _roomRepository.UpdateRoomAsync(room);
            await SaveResultsAsync(roomId, room);

            var finalRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            await _hubContext.Clients.Group(room.RoomCode)
                .SendAsync("GameFinished", _mapper.Map<RoomDto>(finalRoom));
        }

        public async Task<RoomDto> UpdateRoomSettingsAsync(int roomId, int userId, UpdateRoomSettingsDto dto)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.HostId != userId) throw new UnauthorizedException("Chi host moi thay doi cai dat.");
            if (room.Status != "Waiting") throw new ValidException("Khong the thay doi khi dang choi.");

            if (dto.QuizSetId.HasValue && dto.QuizSetId.Value > 0)
            {
                var quizSet = await _context.QuizSets.FindAsync(dto.QuizSetId.Value);
                if (quizSet == null) throw new NotFoundException(dto.QuizSetId.ToString(), "QuizSet");
                room.QuizSetId = dto.QuizSetId.Value;
            }
            if (dto.QuestionCount.HasValue) room.QuestionCount = dto.QuestionCount.Value;
            if (dto.TimePerQuestion.HasValue) room.TimePerQuestion = dto.TimePerQuestion.Value;

            await _roomRepository.UpdateRoomAsync(room);
            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            await _hubContext.Clients.Group(room.RoomCode)
                .SendAsync("RoomUpdated", _mapper.Map<RoomDto>(updatedRoom));
            return _mapper.Map<RoomDto>(updatedRoom);
        }

        public async Task KickPlayerAsync(int roomId, int hostId, int playerId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.HostId != hostId) throw new UnauthorizedException("Chi host moi kick nguoi choi.");
            if (playerId == room.HostId) throw new ValidException("Khong the kick chinh ban.");

            var player = await _roomRepository.GetRoomPlayerAsync(roomId, playerId)
                ?? throw new NotFoundException(playerId.ToString(), "Player in Room");

            await _roomRepository.KickUserFromRoomAsync(roomId, playerId);
            await _hubContext.Clients.User(playerId.ToString()).SendAsync("KickedFromRoom", room.RoomCode);

            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomUpdated", _mapper.Map<RoomDto>(updatedRoom));
        }

        public async Task<RoomDto> ToggleReadyAsync(int roomId, int userId, bool isReady)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.Status != "Waiting") throw new ValidException("Khong the thay doi trang thai khi dang choi.");

            var player = await _roomRepository.GetRoomPlayerAsync(roomId, userId)
                ?? throw new UnauthorizedException("Ban khong trong phong nay.");

            player.IsReady = isReady;
            await _context.SaveChangesAsync();

            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomUpdated", _mapper.Map<RoomDto>(updatedRoom));
            return _mapper.Map<RoomDto>(updatedRoom);
        }

        public async Task HandlePlayerLeaveAsync(int roomId, int userId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            var remaining = await _roomRepository.GetPlayersInRoomAsync(roomId);

            if (remaining.Count == 0)
                await _roomRepository.CloseRoomAsync(roomId);
            else if (room.HostId == userId)
            {
                var newHost = remaining.OrderBy(p => p.Id).First();
                room.HostId = newHost.UserId;
                await _roomRepository.UpdateRoomAsync(room);
            }
        }

        public async Task<RoomDto> LeaveRoomAsync(int roomId, int playerId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId)
                ?? throw new NotFoundException(roomId.ToString(), "Room");

            var player = await _roomRepository.GetRoomPlayerAsync(roomId, playerId)
                ?? throw new ValidException("Ban khong trong phong.");

            var username = player.User?.Username ?? "Một người chơi";
            var roomCode = room.RoomCode;

            await _roomRepository.RemovePlayerFromRoomAsync(roomId, playerId);
            await HandlePlayerLeaveAsync(roomId, playerId);

            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);

            await _hubContext.Clients.Group(roomCode)
                .SendAsync("PlayerLeft", username);

            if (updatedRoom.Status != "Closed")
            {
                await _hubContext.Clients.Group(roomCode)
                    .SendAsync("RoomUpdated", _mapper.Map<RoomDto>(updatedRoom));
            }

            return _mapper.Map<RoomDto>(updatedRoom);
        }
        public async Task<List<QuestionForGameDto>> GetQuestionsForRoomAsync(int roomId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            var questions = await _context.Questions
                .Where(q => q.QuizSetId == room.QuizSetId)
                // Phase 1 governance: rooms are learning sessions — approved only.
                .Where(q => q.IsApproved)
                .Include(q => q.Options)
                .OrderBy(q => q.Id)
                .ToListAsync();

            return questions.Select(q => new QuestionForGameDto
            {
                Id = q.Id,
                QuestionText = q.QuestionText,
                ImageUrl = q.ImageUrl,
                Difficulty = q.Difficulty,
                QuestionType = q.QuestionType,
                Options = q.Options
                    .OrderBy(o => o.DisplayOrder)
                    .Select(o => new OptionForGameDto
                    {
                        Id = o.Id,
                        Key = o.Key,
                        Text = o.Text,
                        DisplayOrder = o.DisplayOrder
                        // IsCorrect bị ẩn hoàn toàn
                    }).ToList()
            }).ToList();
        }

        public async Task<RoomDto> GetRoomAsync(int roomId) =>
            _mapper.Map<RoomDto>(await _roomRepository.GetRoomByIdAsync(roomId));

        public async Task<RoomDto> GetRoomByCodeAsync(string roomCode) =>
            _mapper.Map<RoomDto>(await _roomRepository.GetRoomByCodeAsync(roomCode));

        public async Task<List<RoomDto>> GetOpenRoomsAsync()
            => _mapper.Map<List<RoomDto>>(await _roomRepository.GetOpenRoomsAsync());

        public async Task<RoomDto> EndRoomAsync(int roomId, int userId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.HostId != userId) throw new UnauthorizedException("Chi host moi duoc.");
            if (room.Status != "Playing") throw new ValidException("Phong chua choi.");
            room.Status = "Finished";
            room.EndedAt = DateTime.UtcNow;
            await _roomRepository.UpdateRoomAsync(room);
            return _mapper.Map<RoomDto>(room);
        }

        private string GenerateRoomCode()
        {
            const string chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
            return new string(Enumerable.Repeat(chars, 8)
                .Select(s => s[new Random().Next(s.Length)]).ToArray());
        }
    }
}