using AutoMapper;
using Microsoft.AspNetCore.SignalR;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Hubs;
using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Services
{
    /// <summary>
    /// Lobby/lifecycle service. Gameplay (scoring, timers, answers, power-ups)
    /// lives in IRoomGameService and is never duplicated here.
    /// </summary>
    public class RoomService : IRoomService
    {
        private readonly IRoomRepository _roomRepository;
        private readonly IQuestionRepository _questionRepository;
        private readonly IPlayerAnswerRepository _playerAnswerRepository;
        private readonly IRoomMatchRepository _roomMatchRepository;
        private readonly IQuizSetRepository _quizSetRepository;
        private readonly IRoomGameService _gameService;
        private readonly IMapper _mapper;
        private readonly IHubContext<GameHub> _hubContext;

        public RoomService(IRoomRepository roomRepository, IQuestionRepository questionRepository,
            IPlayerAnswerRepository playerAnswerRepository, IRoomMatchRepository roomMatchRepository,
            IQuizSetRepository quizSetRepository,
            IRoomGameService gameService, IMapper mapper,
            IHubContext<GameHub> hubContext)
        {
            _roomRepository = roomRepository;
            _questionRepository = questionRepository;
            _playerAnswerRepository = playerAnswerRepository;
            _roomMatchRepository = roomMatchRepository;
            _quizSetRepository = quizSetRepository;
            _gameService = gameService;
            _mapper = mapper;
            _hubContext = hubContext;
        }

        public async Task<List<PlayerAnswerReviewDto>> GetMyAnswersAsync(int roomId, int userId)
        {
            if (!await _roomRepository.IsPlayerInRoomAsync(roomId, userId))
                throw new UnauthorizedException("Bạn không trong phòng.");

            // Correctness for the active question is private until Reveal.
            // Review is only available after the match ends.
            var activeMatch = await _roomMatchRepository.GetActiveMatchAsync(roomId);
            if (activeMatch != null)
                throw new ValidException("Chỉ xem lại đáp án sau khi trận đấu kết thúc.");

            var answers = await _playerAnswerRepository.GetAnswersByRoomAndUserWithQuestionAsync(roomId, userId);

            return answers.Select(pa =>
            {
                var correctOption = pa.Question.Options.FirstOrDefault(o => o.IsCorrect);
                var chosenKey = !string.IsNullOrWhiteSpace(pa.ChosenOptionKeys)
                    ? pa.ChosenOptionKeys!.Split(',', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault()
                    : pa.ChosenOptionKey;
                var chosenOption = pa.Question.Options.FirstOrDefault(o => o.Key == chosenKey);

                return new PlayerAnswerReviewDto
                {
                    QuestionId = pa.QuestionId,
                    QuestionText = pa.Question.QuestionText,
                    ExplanationText = pa.Question.ExplanationText,
                    ChosenOptionKey = chosenKey ?? string.Empty,
                    ChosenOptionText = chosenOption?.Text ?? "-",
                    CorrectOptionKey = correctOption?.Key ?? string.Empty,
                    CorrectOptionText = correctOption?.Text ?? string.Empty,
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

        public async Task<List<GameResultDto>> GetResultsAsync(int roomId, int userId)
        {
            if (!await _roomRepository.IsPlayerInRoomAsync(roomId, userId))
                throw new UnauthorizedException("Bạn không trong phòng.");

            var results = await _roomMatchRepository.GetLatestResultsAsync(roomId);
            return results.Select(r => new GameResultDto
            {
                UserId = r.UserId,
                Username = r.User?.Username ?? string.Empty,
                AvatarUrl = r.User?.AvatarUrl,
                TotalScore = r.TotalScore,
                FinalRank = r.FinalRank,
                AccuracyRate = r.AccuracyRate,
                FinishedAt = r.FinishedAt
            }).ToList();
        }

        public async Task SubmitAnswerAsync(int roomId, int userId, PlayerAnswerDto answerDto)
        {
            var result = await _gameService.SubmitAnswerAsync(roomId, userId, new SubmitAnswerCommand
            {
                QuestionId = answerDto.QuestionId,
                ChosenOptionKeys = answerDto.ChosenOptionKeys,
                ChosenAnswer = answerDto.ChosenAnswer
            });

            if (!result.Accepted && !result.Duplicate)
            {
                throw new ValidException(result.Message ?? result.Code ?? "Không thể gửi câu trả lời.");
            }
        }

        public async Task<RoomDto> CreateRoomAsync(CreateRoomRequestDto dto, int hostId)
        {
            if (!await _quizSetRepository.QuizSetExistsAsync(dto.QuizSetId))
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
                Score = 0,
                ConnectionStatus = "Online"
            });

            return _mapper.Map<RoomDto>(await _roomRepository.GetRoomByIdAsync(created.Id));
        }

        public async Task<RoomDto> JoinRoomAsync(string roomCode, int playerId)
        {
            var room = await _roomRepository.GetRoomByCodeAsync(roomCode);
            if (room.Status != "Waiting") throw new ValidException("Phòng đã bắt đầu hoặc kết thúc.");
            if (room.HostId == playerId) throw new ValidException("Host không cần join lại.");

            var currentPlayers = await _roomRepository.GetPlayersInRoomAsync(room.Id);
            if (currentPlayers.Count >= room.MaxPlayers) throw new ValidException("Phòng đã đầy.");

            var existing = await _roomRepository.GetRoomPlayerAsync(room.Id, playerId);
            if (existing != null) throw new ValidException("Bạn đã trong phòng.");

            await _roomRepository.AddPlayerToRoomAsync(new RoomPlayer
            {
                RoomId = room.Id,
                UserId = playerId,
                IsReady = false,
                Score = 0,
                JoinedAt = DateTime.UtcNow,
                ConnectionStatus = "Online"
            });

            var updatedRoom = await _roomRepository.GetRoomByIdAsync(room.Id);
            await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomUpdated", _mapper.Map<RoomDto>(updatedRoom));
            return _mapper.Map<RoomDto>(updatedRoom);
        }

        public async Task<RoomDto> StartGameAsync(int roomId, int userId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.HostId != userId) throw new UnauthorizedException("Chỉ host mới được bắt đầu.");
            if (room.Status != "Waiting") throw new ValidException("Phòng chưa sẵn sàng hoặc đang chơi.");

            var players = await _roomRepository.GetPlayersInRoomAsync(roomId);
            if (players.Count == 0) throw new ValidException("Phòng chưa có người chơi.");
            if (players.Any(p => !p.IsReady)) throw new ValidException("Tất cả người chơi chưa sẵn sàng.");

            await _gameService.StartMatchAsync(roomId, userId);

            // StartMatchAsync runs in its own DI scope/DbContext and updates the
            // room to Playing. Re-query through the repository so the response
            // (and the host UI transition) sees Playing.
            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            return _mapper.Map<RoomDto>(updatedRoom);
        }

        public async Task<RoomDto> ResetRoomAsync(int roomId, int userId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.HostId != userId) throw new UnauthorizedException("Chỉ host mới được reset.");
            if (room.Status != "Finished" && room.Status != "Aborted")
                throw new ValidException("Chỉ reset phòng đã kết thúc hoặc bị hủy.");

            // Keep match/answer/result history. Only clear the live room state.
            await _roomMatchRepository.ResetRoomForLobbyAsync(roomId);
            await _gameService.CleanupRoomAsync(roomId);

            var resetRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomReset", _mapper.Map<RoomDto>(resetRoom));
            return _mapper.Map<RoomDto>(resetRoom);
        }

        public Task FinishGameAsync(int roomId, int hostId)
        {
            throw new ValidException("Trận đấu được máy chủ tự động kết thúc. Host không thể kết thúc thủ công.");
        }

        public async Task<RoomDto> UpdateRoomSettingsAsync(int roomId, int userId, UpdateRoomSettingsDto dto)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.HostId != userId) throw new UnauthorizedException("Chỉ host mới thay đổi cài đặt.");
            if (room.Status != "Waiting") throw new ValidException("Không thể thay đổi khi đang chơi.");

            if (dto.QuizSetId.HasValue && dto.QuizSetId.Value > 0)
            {
                if (!await _quizSetRepository.QuizSetExistsAsync(dto.QuizSetId.Value))
                    throw new NotFoundException(dto.QuizSetId.ToString(), "QuizSet");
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
            if (room.HostId != hostId) throw new UnauthorizedException("Chỉ host mới kick người chơi.");
            if (playerId == room.HostId) throw new ValidException("Không thể kick chính bạn.");
            if (room.Status == "Playing") throw new ValidException("Không thể kick khi trận đấu đang diễn ra.");

            if (await _roomRepository.GetRoomPlayerAsync(roomId, playerId) == null)
                throw new NotFoundException(playerId.ToString(), "Player in Room");

            await _roomRepository.KickUserFromRoomAsync(roomId, playerId);
            await _hubContext.Clients.User(playerId.ToString()).SendAsync("KickedFromRoom", room.RoomCode);

            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomUpdated", _mapper.Map<RoomDto>(updatedRoom));
        }

        public async Task<RoomDto> TransferHostAsync(int roomId, int currentHostId, int newHostId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);

            if (room.Status == "Playing")
                throw new ValidException("Không thể đổi host khi trận đấu đang diễn ra.");
            if (room.HostId != currentHostId)
                throw new UnauthorizedException("Chỉ host mới được chuyển quyền host.");
            if (newHostId == currentHostId)
                throw new ValidException("Bạn đã là host của phòng.");

            var target = room.Players.FirstOrDefault(p => p.UserId == newHostId)
                ?? throw new NotFoundException(newHostId.ToString(), "Player in Room");

            room.HostId = newHostId;
            await _roomRepository.UpdateRoomAsync(room);

            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            var dto = _mapper.Map<RoomDto>(updatedRoom);

            await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomUpdated", dto);
            await _hubContext.Clients.Group(room.RoomCode).SendAsync("HostChanged", new
            {
                userId = newHostId,
                username = target.User?.Username ?? "Một người chơi",
                previousHostId = currentHostId
            });

            return dto;
        }

        /// <summary>
        /// Fallback promotion used when the host disconnects from the lobby or
        /// leaves. The oldest remaining member inherits the room and its quiz.
        /// </summary>
        public async Task<RoomDto> PromoteNextHostAsync(int roomId, int expectedHostId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);

            if (room.Status != "Waiting" || room.HostId != expectedHostId)
                return _mapper.Map<RoomDto>(room);

            var next = room.Players
                .Where(p => p.UserId != expectedHostId)
                .OrderBy(p => p.JoinedAt)
                .ThenBy(p => p.Id)
                .FirstOrDefault();

            if (next == null) return _mapper.Map<RoomDto>(room);

            room.HostId = next.UserId;
            await _roomRepository.UpdateRoomAsync(room);

            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            var dto = _mapper.Map<RoomDto>(updatedRoom);

            await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomUpdated", dto);
            await _hubContext.Clients.Group(room.RoomCode).SendAsync("HostChanged", new
            {
                userId = next.UserId,
                username = next.User?.Username ?? "Một người chơi",
                previousHostId = expectedHostId
            });

            return dto;
        }

        public async Task<RoomDto> ToggleReadyAsync(int roomId, int userId, bool isReady)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.Status != "Waiting") throw new ValidException("Không thể thay đổi trạng thái khi đang chơi.");

            await _roomRepository.TogglePlayerReadyAsync(roomId, userId, isReady);

            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomUpdated", _mapper.Map<RoomDto>(updatedRoom));
            return _mapper.Map<RoomDto>(updatedRoom);
        }

        public async Task HandlePlayerLeaveAsync(int roomId, int userId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            var remaining = await _roomRepository.GetPlayersInRoomAsync(roomId);

            if (remaining.Count == 0)
            {
                room.Status = "Finished";
                room.EndedAt = DateTime.UtcNow;
                await _roomRepository.UpdateRoomAsync(room);
            }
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

            // OQ-12: no voluntary leave while Playing.
            if (room.Status == "Playing")
                throw new ValidException("Không thể rời phòng khi trận đấu đang diễn ra.");

            var player = await _roomRepository.GetRoomPlayerAsync(roomId, playerId)
                ?? throw new ValidException("Bạn không trong phòng.");

            var username = player.User?.Username ?? "Một người chơi";
            var roomCode = room.RoomCode;
            var previousHostId = room.HostId;

            await _roomRepository.RemovePlayerFromRoomAsync(roomId, playerId);
            await HandlePlayerLeaveAsync(roomId, playerId);

            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            var updatedDto = _mapper.Map<RoomDto>(updatedRoom);

            await _hubContext.Clients.Group(roomCode).SendAsync("PlayerLeft", username);
            await _hubContext.Clients.Group(roomCode).SendAsync("RoomUpdated", updatedDto);

            if (previousHostId == playerId && updatedRoom.HostId != playerId)
            {
                var newHost = updatedRoom.Players.FirstOrDefault(p => p.UserId == updatedRoom.HostId);
                await _hubContext.Clients.Group(roomCode).SendAsync("HostChanged", new
                {
                    userId = updatedRoom.HostId,
                    username = newHost?.User?.Username ?? "Một người chơi",
                    previousHostId
                });
            }

            return updatedDto;
        }

        public async Task<List<QuestionForGameDto>> GetQuestionsForRoomAsync(int roomId, int userId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);

            if (!await _roomRepository.IsPlayerInRoomAsync(roomId, userId))
                throw new UnauthorizedException("Bạn không trong phòng.");

            // Once a match exists, the frozen RoomQuestion snapshot is the only
            // source of truth. Editing the QuizSet must not change a match.
            var latestMatch = await _roomMatchRepository.GetLatestMatchAsync(roomId);
            if (latestMatch != null)
            {
                var frozen = await _roomMatchRepository.GetFrozenQuestionsForMatchAsync(latestMatch.Id);

                if (frozen.Count > 0 && frozen.All(q => !string.IsNullOrEmpty(q.QuestionText)))
                {
                    return frozen.Select(q => new QuestionForGameDto
                    {
                        Id = q.QuestionId,
                        QuestionText = q.QuestionText,
                        ImageUrl = q.ImageUrl,
                        Difficulty = q.Difficulty,
                        QuestionType = q.QuestionType,
                        Options = RoomQuestionSnapshot.Deserialize(q.OptionsJson)
                            .OrderBy(o => o.DisplayOrder)
                            .Select(o => new OptionForGameDto
                            {
                                Id = o.Id,
                                Key = o.Key,
                                Text = o.Text,
                                DisplayOrder = o.DisplayOrder
                            }).ToList()
                    }).ToList();
                }
            }

            var questions = await _questionRepository.GetQuestionsByQuizSetIdAsync(room.QuizSetId);
            var approved = questions
                .Where(q => q.IsApproved)
                .OrderBy(q => q.Id)
                .Take(Math.Max(1, room.QuestionCount))
                .ToList();

            return approved.Select(q => new QuestionForGameDto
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
                    }).ToList()
            }).ToList();
        }

        public async Task<RoomDto> GetRoomAsync(int roomId) =>
            _mapper.Map<RoomDto>(await _roomRepository.GetRoomByIdAsync(roomId));

        public async Task<RoomDto> GetRoomByCodeAsync(string roomCode) =>
            _mapper.Map<RoomDto>(await _roomRepository.GetRoomByCodeAsync(roomCode));

        public async Task<List<RoomDto>> GetOpenRoomsAsync()
            => _mapper.Map<List<RoomDto>>(await _roomRepository.GetOpenRoomsAsync());

        private string GenerateRoomCode()
        {
            const string chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
            return new string(Enumerable.Repeat(chars, 8)
                .Select(s => s[Random.Shared.Next(s.Length)]).ToArray());
        }
    }
}
