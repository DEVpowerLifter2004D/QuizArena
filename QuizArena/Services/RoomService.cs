using AutoMapper;
using Microsoft.AspNetCore.SignalR;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Hubs;
using QuizArena.Interfaces;
using QuizArena.Models;
using System.Collections.Concurrent;

namespace QuizArena.Services
{
    /// <summary>
    /// Lobby/lifecycle service. Gameplay (scoring, timers, answers, power-ups)
    /// lives in IRoomGameService and is never duplicated here.
    /// </summary>
    public class RoomService : IRoomService
    {
        // Host transfer / readiness / settings are authoritative state transitions.
        // A per-room gate serializes them across scoped service instances so two
        // competing requests can never publish an intermediate room state.
        private static readonly ConcurrentDictionary<int, SemaphoreSlim> RoomGates = new();

        private static SemaphoreSlim GateFor(int roomId) =>
            RoomGates.GetOrAdd(roomId, _ => new SemaphoreSlim(1, 1));

        private readonly IRoomRepository _roomRepository;
        private readonly IQuestionRepository _questionRepository;
        private readonly IPlayerAnswerRepository _playerAnswerRepository;
        private readonly IRoomMatchRepository _roomMatchRepository;
        private readonly IQuizSetRepository _quizSetRepository;
        private readonly IRoomGameService _gameService;
        private readonly IMapper _mapper;
        private readonly IHubContext<GameHub> _hubContext;
        private readonly IActiveRoomGuard _activeRoomGuard;

        public RoomService(IRoomRepository roomRepository, IQuestionRepository questionRepository,
            IPlayerAnswerRepository playerAnswerRepository, IRoomMatchRepository roomMatchRepository,
            IQuizSetRepository quizSetRepository,
            IRoomGameService gameService, IMapper mapper,
            IHubContext<GameHub> hubContext,
            IActiveRoomGuard activeRoomGuard)
        {
            _roomRepository = roomRepository;
            _questionRepository = questionRepository;
            _playerAnswerRepository = playerAnswerRepository;
            _roomMatchRepository = roomMatchRepository;
            _quizSetRepository = quizSetRepository;
            _gameService = gameService;
            _mapper = mapper;
            _hubContext = hubContext;
            _activeRoomGuard = activeRoomGuard;
        }

        public async Task<ActiveRoomDto> GetMyActiveRoomAsync(int userId)
        {
            var active = await _activeRoomGuard.GetActiveRoomAsync(userId);
            return active ?? new ActiveRoomDto { HasActiveRoom = false };
        }

        public async Task<List<PlayerAnswerReviewDto>> GetMyAnswersAsync(int roomId, int userId, Guid? matchId = null)
        {
            // A valid room is required, but historical review is scoped to the
            // completed match and stays available after a lobby reset or a
            // later match, as long as this user answered that match.
            await _roomRepository.GetRoomByIdAsync(roomId);

            RoomMatch? match;
            if (matchId.HasValue && matchId.Value != Guid.Empty)
            {
                match = await _roomMatchRepository.GetMatchByIdAsync(matchId.Value);
                if (match == null || match.RoomId != roomId)
                    throw new NotFoundException(matchId.Value.ToString(), "Match");
            }
            else
            {
                match = await _roomMatchRepository.GetLatestMatchAsync(roomId);
            }

            if (match == null)
                return new List<PlayerAnswerReviewDto>();

            // Correctness for the active question is private until Reveal.
            if (string.Equals(match.Status, "Active", StringComparison.OrdinalIgnoreCase))
                throw new ValidException("Chỉ xem lại đáp án sau khi trận đấu kết thúc.");

            var answers = await _roomMatchRepository.GetAnswersAsync(match.Id, userId);

            // Current membership OR verified participation in this exact match.
            // Never another player's answers: the query is always user-scoped.
            var isMember = await _roomRepository.IsPlayerInRoomAsync(roomId, userId);
            if (!isMember && answers.Count == 0)
                throw new UnauthorizedException("Bạn không có quyền xem lại trận đấu này.");

            var frozen = await _roomMatchRepository.GetFrozenQuestionsForMatchAsync(match.Id);
            var answerByQuestion = answers
                .GroupBy(a => a.QuestionId)
                .ToDictionary(g => g.Key, g => g.OrderByDescending(a => a.Id).First());

            // Frozen snapshots are authoritative. Live questions are a read-only
            // fallback for legacy matches whose snapshot content is empty.
            Dictionary<int, Question>? live = null;
            if (frozen.Count == 0 || frozen.Any(NeedsLiveFallback))
            {
                live = (await _questionRepository.GetQuestionsByQuizSetIdAsync(match.QuizSetId))
                    .GroupBy(q => q.Id)
                    .ToDictionary(g => g.Key, g => g.First());
            }

            var review = new List<PlayerAnswerReviewDto>();
            var seenQuestionIds = new HashSet<int>();

            foreach (var frozenQuestion in frozen)
            {
                seenQuestionIds.Add(frozenQuestion.QuestionId);
                answerByQuestion.TryGetValue(frozenQuestion.QuestionId, out var answer);
                review.Add(MapFrozenReview(frozenQuestion, answer, live));
            }

            // Answer rows without a frozen question row (legacy data): show the
            // user's own answer honestly, without inventing missing media.
            foreach (var answer in answers.Where(a => !seenQuestionIds.Contains(a.QuestionId)))
            {
                live ??= (await _questionRepository.GetQuestionsByQuizSetIdAsync(match.QuizSetId))
                    .GroupBy(q => q.Id)
                    .ToDictionary(g => g.Key, g => g.First());
                live.TryGetValue(answer.QuestionId, out var liveQuestion);
                review.Add(MapLiveReview(liveQuestion, answer));
            }

            return review;
        }

        private static bool NeedsLiveFallback(RoomQuestion question)
        {
            if (string.IsNullOrWhiteSpace(question.QuestionText)) return true;
            return RoomQuestionSnapshot.Deserialize(question.OptionsJson).Count == 0;
        }

        private static List<string> ParseChosenKeys(PlayerAnswer? answer)
        {
            if (answer == null) return new List<string>();

            if (!string.IsNullOrWhiteSpace(answer.ChosenOptionKeys))
            {
                return answer.ChosenOptionKeys
                    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();
            }

            return string.IsNullOrWhiteSpace(answer.ChosenOptionKey)
                ? new List<string>()
                : new List<string> { answer.ChosenOptionKey };
        }

        private static string ResolveAnswerStatus(PlayerAnswer? answer, IReadOnlyCollection<string> chosenKeys)
        {
            if (answer == null)
                return chosenKeys.Count == 0 ? "Unanswered" : "Answered";
            if (!string.IsNullOrWhiteSpace(answer.AnswerStatus))
                return answer.AnswerStatus;
            return chosenKeys.Count == 0 ? "Unanswered" : "Answered";
        }

        private static RoomQuestionOptionSnapshot ToSnapshot(QuestionOption option) => new()
        {
            Id = option.Id,
            Key = option.Key,
            Text = option.Text,
            ImageUrl = option.ImageUrl,
            DisplayOrder = option.DisplayOrder,
            IsCorrect = option.IsCorrect
        };

        private static PlayerAnswerReviewDto MapFrozenReview(
            RoomQuestion frozen,
            PlayerAnswer? answer,
            IReadOnlyDictionary<int, Question>? live)
        {
            var options = RoomQuestionSnapshot.Deserialize(frozen.OptionsJson)
                .OrderBy(o => o.DisplayOrder)
                .ToList();
            var questionText = frozen.QuestionText;
            var imageUrl = frozen.ImageUrl;
            var explanation = frozen.ExplanationText;

            if ((string.IsNullOrWhiteSpace(questionText) || options.Count == 0)
                && live != null
                && live.TryGetValue(frozen.QuestionId, out var liveQuestion))
            {
                if (string.IsNullOrWhiteSpace(questionText)) questionText = liveQuestion.QuestionText;
                if (string.IsNullOrWhiteSpace(imageUrl)) imageUrl = liveQuestion.ImageUrl;
                if (string.IsNullOrWhiteSpace(explanation)) explanation = liveQuestion.ExplanationText;
                if (options.Count == 0)
                {
                    options = liveQuestion.Options
                        .OrderBy(o => o.DisplayOrder)
                        .ThenBy(o => o.Id)
                        .Select(ToSnapshot)
                        .ToList();
                }
            }

            return BuildReviewDto(
                frozen.QuestionId,
                questionText,
                imageUrl,
                explanation,
                options,
                answer);
        }

        private static PlayerAnswerReviewDto MapLiveReview(Question? question, PlayerAnswer answer)
        {
            if (question == null)
            {
                return BuildReviewDto(
                    answer.QuestionId,
                    "Nội dung câu hỏi không còn khả dụng cho trận này.",
                    null,
                    null,
                    new List<RoomQuestionOptionSnapshot>(),
                    answer);
            }

            var options = question.Options
                .OrderBy(o => o.DisplayOrder)
                .ThenBy(o => o.Id)
                .Select(ToSnapshot)
                .ToList();

            return BuildReviewDto(
                question.Id,
                question.QuestionText,
                question.ImageUrl,
                question.ExplanationText,
                options,
                answer);
        }

        private static PlayerAnswerReviewDto BuildReviewDto(
            int questionId,
            string questionText,
            string? imageUrl,
            string? explanation,
            IReadOnlyList<RoomQuestionOptionSnapshot> options,
            PlayerAnswer? answer)
        {
            var chosenKeys = ParseChosenKeys(answer);
            var chosenOption = options.FirstOrDefault(o =>
                chosenKeys.Contains(o.Key, StringComparer.OrdinalIgnoreCase));
            var correctOptions = options.Where(o => o.IsCorrect).ToList();

            return new PlayerAnswerReviewDto
            {
                QuestionId = questionId,
                QuestionText = questionText,
                QuestionImageUrl = string.IsNullOrWhiteSpace(imageUrl) ? null : imageUrl,
                ExplanationText = string.IsNullOrWhiteSpace(explanation) ? null : explanation,
                ChosenOptionKey = chosenKeys.FirstOrDefault() ?? string.Empty,
                ChosenOptionText = chosenOption?.Text ?? "-",
                ChosenOptionKeys = chosenKeys,
                CorrectOptionKey = correctOptions.FirstOrDefault()?.Key ?? string.Empty,
                CorrectOptionText = correctOptions.FirstOrDefault()?.Text ?? string.Empty,
                CorrectOptionKeys = correctOptions.Select(o => o.Key).ToList(),
                IsCorrect = answer?.IsCorrect ?? false,
                AnswerStatus = ResolveAnswerStatus(answer, chosenKeys),
                PointsAwarded = answer?.PointsAwarded ?? 0,
                TimeSpent = answer?.TimeSpent ?? 0,
                AllOptions = options
                    .OrderBy(o => o.DisplayOrder)
                    .Select(o => new OptionForGameDto
                    {
                        Id = o.Id,
                        Key = o.Key,
                        Text = o.Text,
                        ImageUrl = o.ImageUrl,
                        DisplayOrder = o.DisplayOrder
                    }).ToList()
            };
        }

        public async Task<List<GameResultDto>> GetResultsAsync(int roomId, int userId, Guid? matchId = null)
        {
            if (!await _roomRepository.IsPlayerInRoomAsync(roomId, userId))
                throw new UnauthorizedException("Bạn không trong phòng.");

            List<Result> results;
            if (matchId.HasValue && matchId.Value != Guid.Empty)
            {
                // Historical results URLs must show their intended match, never
                // the latest unrelated one.
                var match = await _roomMatchRepository.GetMatchByIdAsync(matchId.Value);
                if (match == null || match.RoomId != roomId)
                    throw new NotFoundException(matchId.Value.ToString(), "Match");
                results = await _roomMatchRepository.GetResultsForMatchAsync(matchId.Value);
            }
            else
            {
                results = await _roomMatchRepository.GetLatestResultsAsync(roomId);
            }

            return results.Select(r => new GameResultDto
            {
                MatchId = r.MatchId,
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
            var quizSet = await _quizSetRepository.GetQuizSetByIdAsync(dto.QuizSetId)
                ?? throw new NotFoundException(dto.QuizSetId.ToString(), "QuizSet");

            EnsureQuizEligible(quizSet, hostId);
            EnsureSettingsBounds(dto.QuestionCount, dto.TimePerQuestion);

            var approvedCount = await CountApprovedQuestionsAsync(dto.QuizSetId);
            if (approvedCount < dto.QuestionCount)
            {
                throw new ValidException(
                    $"Bộ đề chỉ có {approvedCount} câu đã duyệt, không đủ {dto.QuestionCount} câu. Hãy chọn bộ đề khác hoặc giảm số câu.");
            }

            // One user → one active room. The user row lock is held across the
            // room + host membership writes, so two concurrent creates from two
            // browsers cannot both pass the check, and a rejected create leaves
            // no orphan room behind.
            await using var userLock = await _activeRoomGuard.LockUsersAsync(new[] { hostId });
            await _activeRoomGuard.EnsureCanEnterRoomAsync(hostId, null);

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

            await userLock.CommitAsync();

            return _mapper.Map<RoomDto>(await _roomRepository.GetRoomByIdAsync(created.Id));
        }

        public async Task<RoomDto> JoinRoomAsync(string roomCode, int playerId)
        {
            // Read once to resolve the room id, then serialize with every other
            // mutation of this room through the same per-room gate.
            var probe = await _roomRepository.GetRoomByCodeAsync(roomCode);
            var gate = GateFor(probe.Id);
            await gate.WaitAsync();
            try
            {
                await using var userLock = await _activeRoomGuard.LockUsersAsync(new[] { playerId });
                await _activeRoomGuard.LockRoomAsync(probe.Id);

                var room = await _roomRepository.GetRoomByCodeAsync(roomCode);

                // Legitimate recovery: the same account opening its own room in
                // another browser/tab reuses the existing player identity.
                var existing = await _roomRepository.GetRoomPlayerAsync(room.Id, playerId);
                if (existing != null)
                {
                    await userLock.CommitAsync();
                    return _mapper.Map<RoomDto>(room);
                }

                // Fresh reads under the locks: a stale tracked entity must never
                // let a join slip into a room that already started.
                var status = await _roomRepository.GetRoomStatusAsync(room.Id) ?? room.Status;
                if (status != "Waiting") throw new ValidException("Phòng đã bắt đầu hoặc kết thúc.");
                if (room.HostId == playerId) throw new ValidException("Host không cần join lại.");

                var currentPlayers = await _roomRepository.CountPlayersInRoomAsync(room.Id);
                if (currentPlayers >= room.MaxPlayers) throw new ValidException("Phòng đã đầy.");

                await _activeRoomGuard.EnsureCanEnterRoomAsync(playerId, room.Id);

                await _roomRepository.AddPlayerToRoomAsync(new RoomPlayer
                {
                    RoomId = room.Id,
                    UserId = playerId,
                    IsReady = false,
                    Score = 0,
                    JoinedAt = DateTime.UtcNow,
                    ConnectionStatus = "Online"
                });

                await userLock.CommitAsync();

                var updatedRoom = await _roomRepository.GetRoomByIdAsync(room.Id);
                await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomUpdated", _mapper.Map<RoomDto>(updatedRoom));
                return _mapper.Map<RoomDto>(updatedRoom);
            }
            finally
            {
                gate.Release();
            }
        }

        public async Task<RoomDto> StartGameAsync(int roomId, int userId)
        {
            var gate = GateFor(roomId);
            await gate.WaitAsync();
            try
            {
                var room = await _roomRepository.GetRoomByIdAsync(roomId);
                if (room.HostId != userId) throw new UnauthorizedException("Chỉ host mới được bắt đầu.");
                if (room.Status != "Waiting") throw new ValidException("Phòng chưa sẵn sàng hoặc đang chơi.");

                var players = room.Players.ToList();
                if (players.Count == 0) throw new ValidException("Phòng chưa có người chơi.");

                // The host is always Ready by policy; only ordinary players are
                // required to confirm readiness before the match can start.
                var hostPlayer = players.FirstOrDefault(p => p.UserId == room.HostId)
                    ?? throw new ValidException("Host không còn trong phòng.");
                if (!hostPlayer.IsReady)
                {
                    // Safely reconcile a stale host row and persist it now, so the
                    // lobby never depends on gameplay persistence to look correct.
                    hostPlayer.IsReady = true;
                    await _roomRepository.UpdateRoomAsync(room);
                }

                if (players.Any(p => p.UserId != room.HostId && !p.IsReady))
                    throw new ValidException("Còn người chơi chưa sẵn sàng.");

                if (room.QuizSet == null)
                    throw new ValidException("Bộ đề của phòng không còn khả dụng. Hãy chọn bộ đề khác.");
                EnsureQuizEligible(room.QuizSet, userId);

                // Authoritative match start re-validates the same policy and the
                // approved question pool inside the gameplay service gate.
                await _gameService.StartMatchAsync(roomId, userId);
            }
            finally
            {
                gate.Release();
            }

            // StartMatchAsync runs in its own DI scope/DbContext and updates the
            // room to Playing. Re-query through the repository so the response
            // (and the host UI transition) sees Playing.
            var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);
            return _mapper.Map<RoomDto>(updatedRoom);
        }

        public async Task<RoomDto> ResetRoomAsync(int roomId, int userId)
        {
            var gate = GateFor(roomId);
            await gate.WaitAsync();
            try
            {
                var room = await _roomRepository.GetRoomByIdAsync(roomId);
                if (room.HostId != userId) throw new UnauthorizedException("Chỉ host mới được reset.");
                if (room.Status != "Finished" && room.Status != "Aborted")
                    throw new ValidException("Chỉ reset phòng đã kết thúc hoặc bị hủy.");

                var memberIds = room.Players.Select(p => p.UserId).Append(userId).Distinct().ToList();

                // Reset turns a finished room back into an active waiting room,
                // so every retained member must be free of another active room.
                // Users who already moved on are never pulled out of their new
                // room; the host can remove them from this lobby first.
                await using var userLock = await _activeRoomGuard.LockUsersAsync(memberIds);
                await _activeRoomGuard.LockRoomAsync(roomId);
                var conflicts = await _activeRoomGuard.FindUsersActiveElsewhereAsync(roomId, memberIds);
                if (conflicts.Count > 0)
                {
                    var names = room.Players
                        .Where(p => conflicts.Contains(p.UserId))
                        .Select(p => p.User?.Username ?? $"#{p.UserId}")
                        .ToList();
                    throw new ConflictException(
                        $"Không thể chơi lại: {string.Join(", ", names)} đang tham gia phòng khác. Hãy mời họ rời phòng đó hoặc kick họ khỏi phòng này trước.");
                }

                // Keep match/answer/result history. Only clear the live room state.
                // ResetRoomForLobbyAsync also restores the host-ready invariant.
                await _roomMatchRepository.ResetRoomForLobbyAsync(roomId);
                await _gameService.CleanupRoomAsync(roomId);
                await userLock.CommitAsync();

                var resetRoom = await _roomRepository.GetRoomByIdAsync(roomId);
                var resetDto = _mapper.Map<RoomDto>(resetRoom);
                await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomReset", resetDto);
                return resetDto;
            }
            finally
            {
                gate.Release();
            }
        }

        public Task FinishGameAsync(int roomId, int hostId)
        {
            throw new ValidException("Trận đấu được máy chủ tự động kết thúc. Host không thể kết thúc thủ công.");
        }

        public async Task<RoomDto> UpdateRoomSettingsAsync(int roomId, int userId, UpdateRoomSettingsDto dto)
        {
            var gate = GateFor(roomId);
            await gate.WaitAsync();
            try
            {
                var room = await _roomRepository.GetRoomByIdAsync(roomId);
                if (room.HostId != userId) throw new UnauthorizedException("Chỉ host mới thay đổi cài đặt.");
                if (room.Status != "Waiting") throw new ValidException("Không thể thay đổi khi đang chơi.");

                var targetQuizSetId = dto.QuizSetId.HasValue && dto.QuizSetId.Value > 0
                    ? dto.QuizSetId.Value
                    : room.QuizSetId;
                var targetQuestionCount = dto.QuestionCount ?? room.QuestionCount;
                var targetTimePerQuestion = dto.TimePerQuestion ?? room.TimePerQuestion;

                // Validate the combined resulting configuration before writing.
                EnsureSettingsBounds(targetQuestionCount, targetTimePerQuestion);

                var quizSet = targetQuizSetId == room.QuizSetId && room.QuizSet != null
                    ? room.QuizSet
                    : await _quizSetRepository.GetQuizSetByIdAsync(targetQuizSetId)
                        ?? throw new NotFoundException(targetQuizSetId.ToString(), "QuizSet");

                EnsureQuizEligible(quizSet, userId);

                var approvedCount = await CountApprovedQuestionsAsync(targetQuizSetId);
                if (approvedCount < targetQuestionCount)
                {
                    throw new ValidException(
                        $"Bộ đề chỉ có {approvedCount} câu đã duyệt, không đủ {targetQuestionCount} câu. Hãy chọn bộ đề khác hoặc giảm số câu trước khi lưu.");
                }

                var changed = targetQuizSetId != room.QuizSetId
                    || targetQuestionCount != room.QuestionCount
                    || targetTimePerQuestion != room.TimePerQuestion;

                if (!changed)
                {
                    // No-op requests must never reset readiness or churn clients.
                    return _mapper.Map<RoomDto>(room);
                }

                room.QuizSetId = targetQuizSetId;
                // Keep the tracked navigation aligned with the new FK so the
                // re-query, DTO and RoomUpdated broadcast all carry the new title.
                room.QuizSet = quizSet;
                room.QuestionCount = targetQuestionCount;
                room.TimePerQuestion = targetTimePerQuestion;

                // A meaningful configuration change invalidates prior consent:
                // ordinary players must confirm readiness again. Host is Ready.
                foreach (var player in room.Players)
                {
                    player.IsReady = player.UserId == room.HostId;
                }

                await _roomRepository.UpdateRoomAsync(room);

                var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);
                var updatedDto = _mapper.Map<RoomDto>(updatedRoom);
                await _hubContext.Clients.Group(room.RoomCode)
                    .SendAsync("RoomUpdated", updatedDto);
                return updatedDto;
            }
            finally
            {
                gate.Release();
            }
        }

        public async Task KickPlayerAsync(int roomId, int hostId, int playerId)
        {
            var gate = GateFor(roomId);
            await gate.WaitAsync();
            try
            {
                var room = await _roomRepository.GetRoomByIdAsync(roomId);
                if (room.HostId != hostId) throw new UnauthorizedException("Chỉ host mới kick người chơi.");
                if (playerId == room.HostId) throw new ValidException("Không thể kick chính bạn.");
                if (room.Status == "Playing") throw new ValidException("Không thể kick khi trận đấu đang diễn ra.");

                if (await _roomRepository.GetRoomPlayerAsync(roomId, playerId) == null)
                    throw new NotFoundException(playerId.ToString(), "Player in Room");

                // Removing the membership releases the kicked user's active
                // participation; serialize with that user's own join/leave.
                await using var userLock = await _activeRoomGuard.LockUsersAsync(new[] { playerId });
                await _roomRepository.KickUserFromRoomAsync(roomId, playerId);
                await userLock.CommitAsync();

                await _hubContext.Clients.User(playerId.ToString()).SendAsync("KickedFromRoom", room.RoomCode);

                var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);
                await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomUpdated", _mapper.Map<RoomDto>(updatedRoom));
            }
            finally
            {
                gate.Release();
            }
        }

        public async Task<RoomDto> TransferHostAsync(int roomId, int currentHostId, int newHostId)
        {
            var gate = GateFor(roomId);
            await gate.WaitAsync();
            try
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
                var formerHost = room.Players.FirstOrDefault(p => p.UserId == currentHostId);

                // Host ownership and readiness change together, persisted in one
                // SaveChanges: no intermediate state where the new host is unready
                // or the former host still appears as host.
                await using var userLock = await _activeRoomGuard.LockUsersAsync(new[] { currentHostId, newHostId });
                await _activeRoomGuard.LockRoomAsync(roomId);
                room.HostId = newHostId;
                target.IsReady = true;
                if (formerHost != null)
                    formerHost.IsReady = false;

                await _roomRepository.UpdateRoomAsync(room);
                await userLock.CommitAsync();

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
            finally
            {
                gate.Release();
            }
        }

        /// <summary>
        /// Fallback promotion used when the host disconnects from the lobby or
        /// leaves. The oldest remaining member inherits the room and its quiz.
        /// </summary>
        public async Task<RoomDto> PromoteNextHostAsync(int roomId, int expectedHostId)
        {
            var gate = GateFor(roomId);
            await gate.WaitAsync();
            try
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

                var previousHost = room.Players.FirstOrDefault(p => p.UserId == expectedHostId);

                await using var userLock = await _activeRoomGuard.LockUsersAsync(new[] { expectedHostId, next.UserId });
                await _activeRoomGuard.LockRoomAsync(roomId);
                room.HostId = next.UserId;
                next.IsReady = true;
                if (previousHost != null && previousHost.UserId != next.UserId)
                    previousHost.IsReady = false;

                await _roomRepository.UpdateRoomAsync(room);
                await userLock.CommitAsync();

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
            finally
            {
                gate.Release();
            }
        }

        public async Task<RoomDto> ToggleReadyAsync(int roomId, int userId, bool isReady)
        {
            var gate = GateFor(roomId);
            await gate.WaitAsync();
            try
            {
                var room = await _roomRepository.GetRoomByIdAsync(roomId);
                if (room.Status != "Waiting") throw new ValidException("Không thể thay đổi trạng thái khi đang chơi.");

                var player = room.Players.FirstOrDefault(p => p.UserId == userId)
                    ?? throw new UnauthorizedException("Bạn không trong phòng này.");

                if (room.HostId == userId && !isReady)
                    throw new ValidException("Host luôn ở trạng thái sẵn sàng và không thể bỏ sẵn sàng.");

                // Host readiness is an invariant, not a toggle.
                player.IsReady = room.HostId == userId || isReady;
                await _roomRepository.UpdateRoomAsync(room);

                var updatedRoom = await _roomRepository.GetRoomByIdAsync(roomId);
                var updatedDto = _mapper.Map<RoomDto>(updatedRoom);
                await _hubContext.Clients.Group(room.RoomCode).SendAsync("RoomUpdated", updatedDto);
                return updatedDto;
            }
            finally
            {
                gate.Release();
            }
        }

        public async Task HandlePlayerLeaveAsync(int roomId, int userId)
        {
            var gate = GateFor(roomId);
            await gate.WaitAsync();
            try
            {
                await HandlePlayerLeaveCoreAsync(roomId, userId);
            }
            finally
            {
                gate.Release();
            }
        }

        private async Task HandlePlayerLeaveCoreAsync(int roomId, int userId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            var remaining = await _roomRepository.GetPlayersInRoomAsync(roomId);

            if (remaining.Count == 0)
            {
                room.Status = "Finished";
                room.EndedAt = DateTime.UtcNow;
                await _roomRepository.UpdateRoomAsync(room);
                return;
            }

            if (room.HostId == userId)
            {
                var newHost = remaining.OrderBy(p => p.Id).First();
                room.HostId = newHost.UserId;

                var newHostPlayer = room.Players.FirstOrDefault(p => p.UserId == newHost.UserId);
                if (newHostPlayer != null)
                    newHostPlayer.IsReady = true;

                await _roomRepository.UpdateRoomAsync(room);
                return;
            }

            // Safe reconcile for a pre-existing inconsistent host row: the host
            // is always Ready. This touches only the current room.
            var host = room.Players.FirstOrDefault(p => p.UserId == room.HostId);
            if (host != null && !host.IsReady)
            {
                host.IsReady = true;
                await _roomRepository.UpdateRoomAsync(room);
            }
        }

        public async Task<RoomDto> LeaveRoomAsync(int roomId, int playerId)
        {
            var gate = GateFor(roomId);
            await gate.WaitAsync();
            try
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

                // The explicit leave is the only voluntary release of active
                // participation. Serialize it with the same user's joins.
                await using var userLock = await _activeRoomGuard.LockUsersAsync(new[] { playerId });
                await _activeRoomGuard.LockRoomAsync(roomId);
                await _roomRepository.RemovePlayerFromRoomAsync(roomId, playerId);
                await HandlePlayerLeaveCoreAsync(roomId, playerId);
                await userLock.CommitAsync();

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
            finally
            {
                gate.Release();
            }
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
                                ImageUrl = o.ImageUrl,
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
                        ImageUrl = o.ImageUrl,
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

        private static void EnsureSettingsBounds(int questionCount, int timePerQuestion)
        {
            if (questionCount is < 5 or > 50)
                throw new ValidException("Số câu hỏi phải nằm trong khoảng 5 đến 50.");
            if (timePerQuestion is < 10 or > 60)
                throw new ValidException("Thời gian mỗi câu phải nằm trong khoảng 10 đến 60 giây.");
        }

        /// <summary>
        /// A room may use a public QuizSet or one created by its current host.
        /// Room creation and subsequent settings changes share this rule so a
        /// host transfer cannot silently grant access to another user's private
        /// quiz library.
        /// </summary>
        private static void EnsureQuizEligible(QuizSet quizSet, int hostId)
        {
            if (!quizSet.IsPublic && quizSet.CreatorId != hostId)
            {
                throw new UnauthorizedException(
                    "Bạn không có quyền sử dụng bộ đề này. Hãy chọn bộ đề công khai hoặc bộ đề của bạn.");
            }
        }

        private async Task<int> CountApprovedQuestionsAsync(int quizSetId)
        {
            var questions = await _questionRepository.GetQuestionsByQuizSetIdAsync(quizSetId);
            return questions.Count(q => q.IsApproved);
        }

        private string GenerateRoomCode()
        {
            const string chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
            return new string(Enumerable.Repeat(chars, 8)
                .Select(s => s[Random.Shared.Next(s.Length)]).ToArray());
        }
    }
}
