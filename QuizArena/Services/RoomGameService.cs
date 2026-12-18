using System.Collections.Concurrent;
using System.Threading;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Hubs;
using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Services
{
    /// <summary>
    /// Server-authoritative Room gameplay engine.
    ///
    /// Responsibilities:
    ///  - start/freeze match and questions
    ///  - server-side question deadline and scoring
    ///  - 500ms submission grace, explicit timeout rows
    ///  - reveal after 3s and automatic advance/finish
    ///  - server-side 50:50 and Double Points
    ///  - disconnect/reconnect state and snapshots
    ///
    /// Lifetime is singleton. Runtime state is per-room in memory (single-instance MVP).
    /// Scoped database access is created through IServiceScopeFactory.
    /// </summary>
    public sealed class RoomGameService : IRoomGameService
    {
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly IHubContext<GameHub> _hub;
        private readonly TimeProvider _timeProvider;
        private readonly ILogger<RoomGameService> _logger;

        private readonly ConcurrentDictionary<int, RoomGameState> _states = new();
        private readonly ConcurrentDictionary<int, SemaphoreSlim> _roomGates = new();
        private readonly ConcurrentDictionary<string, (int RoomId, int UserId)> _connections = new();

        public RoomGameService(
            IServiceScopeFactory scopeFactory,
            IHubContext<GameHub> hub,
            TimeProvider timeProvider,
            ILogger<RoomGameService> logger)
        {
            _scopeFactory = scopeFactory;
            _hub = hub;
            _timeProvider = timeProvider;
            _logger = logger;
        }

        private DateTime Now => _timeProvider.GetUtcNow().UtcDateTime;

        // ------------------------------------------------------------------
        // Start
        // ------------------------------------------------------------------

        public async Task<MatchStartResultDto> StartMatchAsync(int roomId, int hostId)
        {
            var gate = _roomGates.GetOrAdd(roomId, _ => new SemaphoreSlim(1, 1));
            string roomCode;
            RoomDto roomDto;
            object questionPayload;
            MatchStartResultDto result;

            await gate.WaitAsync();
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var repo = scope.ServiceProvider.GetRequiredService<IRoomMatchRepository>();
                var roomRepo = scope.ServiceProvider.GetRequiredService<IRoomRepository>();
                var activeGuard = scope.ServiceProvider.GetRequiredService<IActiveRoomGuard>();

                var room = await repo.GetRoomWithPlayersAsync(roomId)
                    ?? throw new NotFoundException(roomId.ToString(), "Room");

                if (room.HostId != hostId)
                    throw new UnauthorizedException("Chỉ host mới được bắt đầu trận.");

                if (room.Status != "Waiting")
                    throw new ValidException("Phòng chưa sẵn sàng hoặc đang chơi.");

                if (room.Players.Count == 0)
                    throw new ValidException("Phòng chưa có người chơi.");

                // Host readiness is an invariant; only ordinary players must
                // explicitly confirm. Start is never blocked by the host row.
                var hostPlayer = room.Players.FirstOrDefault(p => p.UserId == room.HostId)
                    ?? throw new ValidException("Host không còn trong phòng.");
                hostPlayer.IsReady = true;

                if (room.Players.Any(p => p.UserId != room.HostId && !p.IsReady))
                    throw new ValidException("Còn người chơi chưa sẵn sàng.");

                if (room.QuizSet == null)
                    throw new ValidException("Bộ đề của phòng không còn khả dụng. Hãy chọn bộ đề khác.");

                // The assigned quiz must remain legal for the current host. After
                // a host transfer, a former host's private quiz requires a
                // replacement selected by the new host.
                if (!room.QuizSet.IsPublic && room.QuizSet.CreatorId != hostId)
                    throw new ValidException("Bộ đề hiện tại không khả dụng cho host. Hãy chọn bộ đề khác.");

                var approved = await repo.GetApprovedQuestionsAsync(room.QuizSetId);
                if (approved.Count == 0)
                    throw new ValidException("Bộ đề chưa có câu hỏi đã được duyệt.");

                // Never silently shrink the configured match. The host must pick
                // a valid question count (or another quiz) in room settings.
                if (approved.Count < room.QuestionCount)
                {
                    throw new ValidException(
                        $"Bộ đề chỉ có {approved.Count} câu đã duyệt, không đủ {room.QuestionCount} câu. Hãy chọn bộ đề khác hoặc giảm số câu.");
                }

                var frozenQuestions = approved
                    .OrderBy(q => q.Id)
                    .Take(room.QuestionCount)
                    .ToList();
                var startedAt = Now;
                RoomMatch match;

                // The room gate serializes starts inside this process; the user
                // row locks make the same guarantee across browsers/devices and
                // backend processes. Every participant is checked, not just the
                // host, so two overlapping starts can never put one account in
                // two live matches.
                await using (var userLock = await activeGuard.LockUsersAsync(room.Players.Select(p => p.UserId).ToList()))
                {
                    await activeGuard.LockRoomAsync(roomId);

                    // The participant list was read before the locks. Reject if
                    // it changed instead of starting a match with a stale roster.
                    var lockedUserIds = room.Players.Select(p => p.UserId).OrderBy(id => id).ToList();
                    var freshUserIds = (await repo.GetPlayerUserIdsAsync(roomId)).OrderBy(id => id).ToList();
                    if (!lockedUserIds.SequenceEqual(freshUserIds))
                        throw new ConflictException("Danh sách người chơi vừa thay đổi. Hãy thử bắt đầu lại.");

                    var freshStatus = await roomRepo.GetRoomStatusAsync(roomId);
                    if (freshStatus != "Waiting")
                        throw new ValidException("Phòng chưa sẵn sàng hoặc đang chơi.");

                    if (await repo.GetActiveMatchAsync(roomId) != null)
                        throw new ConflictException("Trận đấu đã bắt đầu.");

                    var conflictingUsers = await activeGuard.FindUsersActiveElsewhereAsync(
                        roomId, room.Players.Select(p => p.UserId));
                    if (conflictingUsers.Count > 0)
                    {
                        throw new ConflictException(
                            "Một số người chơi đang tham gia phòng hoặc trận khác. Hãy để họ rời nơi đó trước khi bắt đầu.");
                    }

                    try
                    {
                        match = await repo.StartMatchAsync(room, frozenQuestions, room.TimePerQuestion, startedAt);
                    }
                    catch (DbUpdateException ex) when (ex.InnerException is Microsoft.Data.SqlClient.SqlException { Number: 2601 or 2627 })
                    {
                        // Final database backstop: filtered unique indexes on an
                        // Active match / answer row rejected a duplicate start.
                        throw new ConflictException("Trận đấu đã bắt đầu hoặc một người chơi đang tham gia trận khác.");
                    }

                    await userLock.CommitAsync();
                }

                if (_states.TryGetValue(roomId, out var oldState))
                {
                    oldState.CancelQuestionTimers();
                }

                var state = BuildState(room, match, gate);
                _states[roomId] = state;

                BeginQuestionLocked(state, 0, startedAt);

                roomCode = state.RoomCode;
                roomDto = BuildRoomDto(room);
                questionPayload = BuildQuestionStartedPayload(state, startedAt);
                result = new MatchStartResultDto { MatchId = state.MatchId, RoomId = roomId };
            }
            finally
            {
                gate.Release();
            }

            await BroadcastAsync(roomCode, "GameStarted", roomDto);
            await BroadcastAsync(roomCode, "QuestionStarted", questionPayload);
            return result;
        }

        // ------------------------------------------------------------------
        // Answer submission (shared by REST and SignalR)
        // ------------------------------------------------------------------

        public async Task<SubmitAnswerResultDto> SubmitAnswerAsync(int roomId, int userId, SubmitAnswerCommand command)
        {
            // Receipt time MUST be captured at service ingress, before lock/DB.
            var receivedAt = Now;

            if (!_states.TryGetValue(roomId, out var state))
            {
                return Rejected("MatchStateUnavailable", "Không tìm thấy trạng thái trận đấu trên server.", receivedAt);
            }

            // Register before waiting for the gate so a finalize timer that
            // wins the race waits for this submission instead of revealing
            // first. Registration never extends the acceptance window: the
            // DeadlineAt + grace check below still uses ReceivedAt.
            var submission = state.RegisterSubmission();

            var gate = state.Gate;
            var gateHeld = false;
            SubmitAnswerResultDto result;
            int generation = 0;
            var shouldReveal = false;

            try
            {
                if (!await gate.WaitAsync(TimeSpan.FromSeconds(5)))
                {
                    return Rejected("Busy", "Server đang xử lý, vui lòng thử lại.", receivedAt);
                }
                gateHeld = true;

                generation = state.QuestionGeneration;

                if (state.Status == "Aborted")
                    return Rejected("MatchAborted", "Trận đấu đã bị hủy.", receivedAt);

                if (state.Status != "Active")
                    return Rejected("QuestionClosed", "Trận đấu đã kết thúc.", receivedAt);

                if (!state.Players.TryGetValue(userId, out var player))
                    return Rejected("NotRoomMember", "Bạn không trong phòng.", receivedAt);

                var question = state.Current;
                if (command.QuestionId != question.QuestionId)
                {
                    // Duplicate retry after reveal is still an idempotent accept.
                    if (state.Answers.TryGetValue(userId, out var existingForQuestion)
                        && existingForQuestion.QuestionId == command.QuestionId)
                    {
                        return new SubmitAnswerResultDto
                        {
                            Accepted = true,
                            Duplicate = true,
                            ReceivedAt = receivedAt
                        };
                    }

                    return Rejected("QuestionClosed", "Câu hỏi không còn mở.", receivedAt);
                }

                if (state.Answers.TryGetValue(userId, out var existing))
                {
                    return new SubmitAnswerResultDto
                    {
                        Accepted = true,
                        Duplicate = true,
                        AnswerId = null,
                        ReceivedAt = receivedAt
                    };
                }

                if (!RoomGameRules.IsWithinGrace(receivedAt, state.DeadlineAt))
                    return Rejected("QuestionClosed", "Đã quá thời gian nhận câu trả lời.", receivedAt);

                if (state.Phase == QuestionPhase.Revealed || state.Phase == QuestionPhase.Completed)
                    return Rejected("QuestionClosed", "Câu hỏi đã đóng.", receivedAt);

                var chosen = RoomGameRules.NormalizeKeys(
                    command.ChosenOptionKeys.Count > 0
                        ? command.ChosenOptionKeys
                        : (command.ChosenAnswer ?? string.Empty).Split(',', StringSplitOptions.RemoveEmptyEntries));

                var validKeys = question.Options.Select(o => o.Key).ToHashSet(StringComparer.Ordinal);
                if (chosen.Count == 0 || chosen.Any(k => !validKeys.Contains(k)))
                    return Rejected("InvalidAnswer", "Đáp án không hợp lệ.", receivedAt);

                var correct = new HashSet<string>(question.CorrectKeys, StringComparer.Ordinal);
                var isCorrect = new HashSet<string>(chosen, StringComparer.Ordinal).SetEquals(correct);

                var remainingMs = RoomGameRules.RemainingMs(state.DeadlineAt, receivedAt, state.TimePerQuestion);
                var points = RoomGameRules.ComputePoints(isCorrect, remainingMs, state.TimePerQuestion);

                var doublePoints = player.DoublePointsUsed
                    && player.DoublePointsTargetQuestionId == question.QuestionId;
                if (doublePoints && isCorrect)
                {
                    points *= 2;
                }

                var answer = new PlayerAnswer
                {
                    RoomId = roomId,
                    MatchId = state.MatchId,
                    UserId = userId,
                    QuestionId = question.QuestionId,
                    QuestionIndex = state.CurrentIndex,
                    ChosenOptionKey = chosen.FirstOrDefault() ?? string.Empty,
                    ChosenOptionKeys = string.Join(',', chosen),
                    IsCorrect = isCorrect,
                    AnswerStatus = "Answered",
                    PointsAwarded = points,
                    ResponseTimeMs = (int)Math.Max(0, (receivedAt - state.QuestionStartedAt).TotalMilliseconds),
                    AnsweredAt = receivedAt
                };

                using (var scope = _scopeFactory.CreateScope())
                {
                    var repo = scope.ServiceProvider.GetRequiredService<IRoomMatchRepository>();
                    await repo.AddAnswerAsync(roomId, userId, answer, points);
                }

                state.Answers[userId] = new AnswerRuntime
                {
                    UserId = userId,
                    QuestionId = question.QuestionId,
                    QuestionIndex = state.CurrentIndex,
                    ChosenOptionKeys = chosen,
                    IsCorrect = isCorrect,
                    PointsAwarded = points,
                    Accepted = true,
                    AnsweredAt = receivedAt,
                    Status = "Answered"
                };
                state.AnsweredUserIds.Add(userId);
                player.Score += points;

                result = new SubmitAnswerResultDto
                {
                    Accepted = true,
                    Duplicate = false,
                    ReceivedAt = receivedAt
                };

                shouldReveal = AllEligiblePlayersAnswered(state);
            }
            finally
            {
                if (gateHeld) gate.Release();
                state.CompleteSubmission(submission);
            }

            await BroadcastAsync(state.RoomCode, "AnswerSubmitted", new
            {
                roomId,
                matchId = state.MatchId,
                questionId = command.QuestionId,
                userId,
                accepted = true,
                duplicate = false
            });

            if (shouldReveal)
            {
                await RevealAsync(roomId, generation);
            }

            return result;
        }

        // ------------------------------------------------------------------
        // Reveal / advance / finish
        // ------------------------------------------------------------------

        private async Task RevealAsync(int roomId, int expectedGeneration)
        {
            if (!_states.TryGetValue(roomId, out var state)) return;

            await state.WaitForInFlightSubmissionsAsync(TimeSpan.FromSeconds(5));

            RevealDto? reveal;
            List<LeaderboardEntryDto> leaderboard;
            var gate = state.Gate;
            await gate.WaitAsync();
            try
            {
                if (state.Status != "Active"
                    || state.QuestionGeneration != expectedGeneration
                    || (state.Phase != QuestionPhase.Open && state.Phase != QuestionPhase.Closing))
                {
                    return;
                }

                reveal = await RevealLockedAsync(state);
                leaderboard = BuildLeaderboard(state, includeCurrentQuestion: true);
            }
            finally
            {
                gate.Release();
            }

            if (reveal == null) return;

            await BroadcastAsync(state.RoomCode, "QuestionRevealed", new
            {
                roomId,
                matchId = state.MatchId,
                questionIndex = reveal.QuestionIndex,
                questionId = reveal.QuestionId,
                correctOptionKeys = reveal.CorrectOptionKeys,
                explanationText = reveal.ExplanationText,
                results = reveal.Results,
                leaderboard,
                revealAt = reveal.RevealAt,
                advanceAt = reveal.AdvanceAt
            });

            await BroadcastAsync(state.RoomCode, "LeaderboardUpdated", new
            {
                roomId,
                matchId = state.MatchId,
                leaderboard,
                rival = (LeaderboardEntryDto?)null
            });
        }

        private async Task<RevealDto?> RevealLockedAsync(RoomGameState state)
        {
            if (state.Phase != QuestionPhase.Open && state.Phase != QuestionPhase.Closing)
                return null;

            state.Phase = QuestionPhase.Revealed;
            state.RevealedAt = Now;
            state.CloseTimer?.Dispose();
            state.FinalizeTimer?.Dispose();
            state.CloseTimer = null;
            state.FinalizeTimer = null;

            var question = state.Current;
            var missingUserIds = state.Players.Keys
                .Where(uid => !state.Answers.ContainsKey(uid))
                .ToList();

            if (missingUserIds.Count > 0)
            {
                using var scope = _scopeFactory.CreateScope();
                var repo = scope.ServiceProvider.GetRequiredService<IRoomMatchRepository>();
                await repo.AddTimeoutAnswersAsync(
                    state.RoomId,
                    state.MatchId,
                    question.QuestionId,
                    state.CurrentIndex,
                    missingUserIds,
                    Now);
            }

            var results = new List<RevealResultDto>();
            foreach (var player in state.Players.Values)
            {
                if (state.Answers.TryGetValue(player.UserId, out var answer))
                {
                    results.Add(new RevealResultDto
                    {
                        UserId = player.UserId,
                        Answered = true,
                        ChosenOptionKeys = answer.ChosenOptionKeys.ToList(),
                        IsCorrect = answer.IsCorrect,
                        PointsAwarded = answer.PointsAwarded,
                        TotalScore = player.Score
                    });
                }
                else
                {
                    results.Add(new RevealResultDto
                    {
                        UserId = player.UserId,
                        Answered = false,
                        ChosenOptionKeys = new List<string>(),
                        IsCorrect = false,
                        PointsAwarded = 0,
                        TotalScore = player.Score
                    });
                }
            }

            var revealAt = Now;
            var advanceAt = revealAt.AddMilliseconds(RoomGameRules.RevealDelayMs);
            var generation = state.QuestionGeneration;
            var questionIndex = state.CurrentIndex;

            state.RevealTimer = _timeProvider.CreateTimer(
                _ => RunGuarded(() => AdvanceAsync(state.RoomId, generation, questionIndex)),
                null,
                TimeSpan.FromMilliseconds(RoomGameRules.RevealDelayMs),
                Timeout.InfiniteTimeSpan);

            return new RevealDto
            {
                QuestionId = question.QuestionId,
                QuestionIndex = state.CurrentIndex,
                CorrectOptionKeys = question.CorrectKeys.ToList(),
                ExplanationText = question.ExplanationText,
                Results = results,
                RevealAt = revealAt,
                AdvanceAt = advanceAt
            };
        }

        private async Task AdvanceAsync(int roomId, int expectedGeneration, int expectedQuestionIndex)
        {
            if (!_states.TryGetValue(roomId, out var state)) return;

            var shouldFinish = false;
            object? nextPayload = null;
            var gate = state.Gate;
            await gate.WaitAsync();
            try
            {
                if (state.Status != "Active"
                    || state.QuestionGeneration != expectedGeneration
                    || state.CurrentIndex != expectedQuestionIndex
                    || state.Phase != QuestionPhase.Revealed)
                {
                    return;
                }

                state.RevealTimer?.Dispose();
                state.RevealTimer = null;
                state.Phase = QuestionPhase.Completed;

                if (state.HasNextQuestion)
                {
                    var nextIndex = state.CurrentIndex + 1;
                    BeginQuestionLocked(state, nextIndex, Now);

                    using var scope = _scopeFactory.CreateScope();
                    var repo = scope.ServiceProvider.GetRequiredService<IRoomMatchRepository>();
                    await repo.UpdateRoomQuestionIndexAsync(roomId, nextIndex);

                    nextPayload = BuildQuestionStartedPayload(state, state.QuestionStartedAt);
                }
                else
                {
                    shouldFinish = true;
                }
            }
            finally
            {
                gate.Release();
            }

            if (nextPayload != null)
            {
                // A single advance event; clients must not reset twice.
                await BroadcastAsync(state.RoomCode, "QuestionAdvanced", nextPayload);
            }

            if (shouldFinish)
            {
                await FinishMatchAsync(roomId);
            }
        }

        public async Task ForceFinishAsync(int roomId)
        {
            if (!_states.TryGetValue(roomId, out var state))
                throw new ConflictException("MatchStateUnavailable");
            await FinishMatchAsync(roomId);
        }

        private async Task FinishMatchAsync(int roomId)
        {
            if (!_states.TryGetValue(roomId, out var state)) return;

            List<GameResultDto> results;
            var gate = state.Gate;
            await gate.WaitAsync();
            try
            {
                if (state.Status != "Active" || state.FinishPending) return;

                state.FinishPending = true;
                state.CancelQuestionTimers();

                using var scope = _scopeFactory.CreateScope();
                var repo = scope.ServiceProvider.GetRequiredService<IRoomMatchRepository>();
                var answers = await repo.GetAnswersAsync(state.MatchId);
                var correctByUser = answers
                    .Where(a => a.IsCorrect)
                    .GroupBy(a => a.UserId)
                    .ToDictionary(g => g.Key, g => g.Count());

                var ranked = state.RankedPlayers();
                var finals = new List<FinalPlayerResult>();
                results = new List<GameResultDto>();
                var finishedAt = Now;

                for (var i = 0; i < ranked.Count; i++)
                {
                    var player = ranked[i];
                    var correct = correctByUser.GetValueOrDefault(player.UserId, 0);
                    var accuracy = state.TotalQuestions > 0
                        ? (float)correct / state.TotalQuestions
                        : 0f;
                    var rank = i + 1;

                    finals.Add(new FinalPlayerResult(player.UserId, player.Score, rank, accuracy));
                    results.Add(new GameResultDto
                    {
                        MatchId = state.MatchId,
                        UserId = player.UserId,
                        Username = player.Username,
                        AvatarUrl = player.AvatarUrl,
                        TotalScore = player.Score,
                        FinalRank = rank,
                        AccuracyRate = accuracy,
                        FinishedAt = finishedAt
                    });
                }

                await repo.FinishMatchAsync(state.MatchId, state.RoomId, finals, finishedAt);

                state.Status = "Finished";
                state.Phase = QuestionPhase.Completed;
                state.FinishedAt = finishedAt;
                state.FinishPending = false;
            }
            catch
            {
                state.Status = "Active";
                state.FinishPending = false;
                throw;
            }
            finally
            {
                gate.Release();
            }

            await BroadcastAsync(state.RoomCode, "GameFinished", new
            {
                roomId,
                matchId = state.MatchId,
                results,
                leaderboard = BuildLeaderboard(state, includeCurrentQuestion: true)
            });
        }

        // ------------------------------------------------------------------
        // Power-ups
        // ------------------------------------------------------------------

        public async Task<PowerUpResultDto> UseFiftyFiftyAsync(int roomId, int userId, int questionId)
        {
            if (!_states.TryGetValue(roomId, out var state))
                return PowerUpRejected(questionId, "MatchStateUnavailable", "Không tìm thấy trạng thái trận đấu.");

            var gate = state.Gate;
            await gate.WaitAsync();
            try
            {
                if (state.Status != "Active")
                    return PowerUpRejected(questionId, "MatchAborted", "Trận đấu không còn hoạt động.");

                if (!state.Players.TryGetValue(userId, out var player))
                    return PowerUpRejected(questionId, "NotRoomMember", "Bạn không trong phòng.");

                if (state.Phase != QuestionPhase.Open && state.Phase != QuestionPhase.Closing)
                    return PowerUpRejected(questionId, "QuestionClosed", "Câu hỏi đã đóng.");

                var question = state.Current;
                if (questionId != question.QuestionId)
                    return PowerUpRejected(questionId, "QuestionMismatch", "Câu hỏi không khớp.");

                if (state.Answers.ContainsKey(userId))
                    return PowerUpRejected(questionId, "AnswerAlreadySubmitted", "Bạn đã trả lời câu này.");

                if (player.FiftyFiftyUsed)
                {
                    var keys = player.FiftyFiftyQuestionId == questionId
                        ? player.FiftyFiftyEliminatedKeys.ToList()
                        : new List<string>();
                    return new PowerUpResultDto
                    {
                        Applied = false,
                        AlreadyUsed = true,
                        Code = "AlreadyUsed",
                        Message = "Bạn đã dùng 50:50 trong trận này.",
                        QuestionId = questionId,
                        EliminatedKeys = keys
                    };
                }

                var wrong = question.Options.Where(o => !o.IsCorrect).ToList();
                if (wrong.Count < 2)
                {
                    return PowerUpRejected(questionId, "PowerUpNotApplicable", "Câu hỏi không đủ hai đáp án sai để loại.");
                }

                var eliminated = wrong
                    .OrderBy(_ => Random.Shared.Next())
                    .Take(2)
                    .Select(o => o.Key)
                    .OrderBy(k => k, StringComparer.Ordinal)
                    .ToList();

                using (var scope = _scopeFactory.CreateScope())
                {
                    var repo = scope.ServiceProvider.GetRequiredService<IRoomMatchRepository>();
                    await repo.TryApplyFiftyFiftyAsync(roomId, userId, questionId, string.Join(',', eliminated));
                }

                player.FiftyFiftyUsed = true;
                player.FiftyFiftyQuestionId = questionId;
                player.FiftyFiftyEliminatedKeys = eliminated;

                return new PowerUpResultDto
                {
                    Applied = true,
                    AlreadyUsed = false,
                    QuestionId = questionId,
                    EliminatedKeys = eliminated
                };
            }
            finally
            {
                gate.Release();
            }
        }

        public async Task<PowerUpResultDto> UseDoublePointsAsync(int roomId, int userId, int questionId)
        {
            if (!_states.TryGetValue(roomId, out var state))
                return PowerUpRejected(questionId, "MatchStateUnavailable", "Không tìm thấy trạng thái trận đấu.");

            var gate = state.Gate;
            await gate.WaitAsync();
            try
            {
                if (state.Status != "Active")
                    return PowerUpRejected(questionId, "MatchAborted", "Trận đấu không còn hoạt động.");

                if (!state.Players.TryGetValue(userId, out var player))
                    return PowerUpRejected(questionId, "NotRoomMember", "Bạn không trong phòng.");

                if (state.Phase != QuestionPhase.Open && state.Phase != QuestionPhase.Closing)
                    return PowerUpRejected(questionId, "QuestionClosed", "Câu hỏi đã đóng.");

                if (questionId != state.Current.QuestionId)
                    return PowerUpRejected(questionId, "QuestionMismatch", "Câu hỏi không khớp.");

                if (state.Answers.ContainsKey(userId))
                    return PowerUpRejected(questionId, "AnswerAlreadySubmitted", "Bạn đã trả lời câu này.");

                if (player.DoublePointsUsed)
                {
                    return new PowerUpResultDto
                    {
                        Applied = false,
                        AlreadyUsed = true,
                        Code = "AlreadyUsed",
                        Message = "Bạn đã dùng Double Points trong trận này.",
                        QuestionId = questionId,
                        TargetQuestionId = player.DoublePointsTargetQuestionId,
                        IsFinalQuestion = player.DoublePointsTargetQuestionId == null
                    };
                }

                var targetQuestionId = state.HasNextQuestion
                    ? state.Questions[state.CurrentIndex + 1].QuestionId
                    : (int?)null;
                var activatedAt = Now;

                using (var scope = _scopeFactory.CreateScope())
                {
                    var repo = scope.ServiceProvider.GetRequiredService<IRoomMatchRepository>();
                    await repo.TryApplyDoublePointsAsync(roomId, userId, targetQuestionId, activatedAt);
                }

                player.DoublePointsUsed = true;
                player.DoublePointsTargetQuestionId = targetQuestionId;
                player.DoublePointsActivatedAt = activatedAt;

                return new PowerUpResultDto
                {
                    Applied = true,
                    AlreadyUsed = false,
                    QuestionId = questionId,
                    TargetQuestionId = targetQuestionId,
                    IsFinalQuestion = targetQuestionId == null
                };
            }
            finally
            {
                gate.Release();
            }
        }

        // ------------------------------------------------------------------
        // Connection lifecycle / reconnect
        // ------------------------------------------------------------------

        public async Task HandleConnectedAsync(int roomId, int userId, string connectionId)
        {
            _connections[connectionId] = (roomId, userId);

            if (!_states.TryGetValue(roomId, out var state)) return;

            var changed = false;
            var gate = state.Gate;
            await gate.WaitAsync();
            try
            {
                if (!state.Players.TryGetValue(userId, out var player)) return;

                player.ConnectionIds.Add(connectionId);
                if (state.OfflineTimers.TryGetValue(userId, out var timer))
                {
                    timer.Dispose();
                    state.OfflineTimers.Remove(userId);
                }

                if (player.ConnectionStatus != "Online")
                {
                    player.ConnectionStatus = "Online";
                    changed = true;
                }
            }
            finally
            {
                gate.Release();
            }

            using (var scope = _scopeFactory.CreateScope())
            {
                var repo = scope.ServiceProvider.GetRequiredService<IRoomMatchRepository>();
                await repo.UpdateConnectionStatusAsync(roomId, userId, "Online", null);
            }

            if (changed)
            {
                await BroadcastAsync(state.RoomCode, "PlayerConnectionChanged", new PlayerConnectionChangedDto
                {
                    UserId = userId,
                    Status = "Online"
                });
            }
        }

        public Task HandleDisconnectedAsync(string connectionId)
        {
            if (_connections.TryRemove(connectionId, out var conn))
            {
                return HandleDisconnectedAsync(conn.RoomId, conn.UserId, connectionId);
            }
            return Task.CompletedTask;
        }

        public bool TryGetRoomForConnection(string connectionId, out int roomId, out int userId)
        {
            if (_connections.TryGetValue(connectionId, out var conn))
            {
                roomId = conn.RoomId;
                userId = conn.UserId;
                return true;
            }

            roomId = 0;
            userId = 0;
            return false;
        }

        public async Task HandleDisconnectedAsync(int roomId, int userId, string connectionId)
        {
            if (!_states.TryGetValue(roomId, out var state)) return;

            var changed = false;
            var gate = state.Gate;
            await gate.WaitAsync();
            try
            {
                if (!state.Players.TryGetValue(userId, out var player)) return;

                player.ConnectionIds.Remove(connectionId);
                if (player.ConnectionIds.Count == 0 && state.Status == "Active")
                {
                    player.ConnectionStatus = "Reconnecting";
                    changed = true;

                    if (state.OfflineTimers.TryGetValue(userId, out var oldTimer))
                    {
                        oldTimer.Dispose();
                    }

                    state.OfflineTimers[userId] = _timeProvider.CreateTimer(
                        _ => RunGuarded(() => MarkOfflineAsync(roomId, userId)),
                        null,
                        TimeSpan.FromMilliseconds(RoomGameRules.OfflineGraceMs),
                        Timeout.InfiniteTimeSpan);
                }
            }
            finally
            {
                gate.Release();
            }

            if (!changed) return;

            using (var scope = _scopeFactory.CreateScope())
            {
                var repo = scope.ServiceProvider.GetRequiredService<IRoomMatchRepository>();
                await repo.UpdateConnectionStatusAsync(roomId, userId, "Reconnecting", Now);
            }

            await BroadcastAsync(state.RoomCode, "PlayerConnectionChanged", new PlayerConnectionChangedDto
            {
                UserId = userId,
                Status = "Reconnecting"
            });
        }

        private async Task MarkOfflineAsync(int roomId, int userId)
        {
            if (!_states.TryGetValue(roomId, out var state)) return;

            var changed = false;
            var gate = state.Gate;
            await gate.WaitAsync();
            try
            {
                if (!state.Players.TryGetValue(userId, out var player)) return;
                if (player.ConnectionIds.Count > 0 || player.ConnectionStatus == "Offline") return;

                player.ConnectionStatus = "Offline";
                state.OfflineTimers.Remove(userId);
                changed = true;
            }
            finally
            {
                gate.Release();
            }

            if (!changed) return;

            using (var scope = _scopeFactory.CreateScope())
            {
                var repo = scope.ServiceProvider.GetRequiredService<IRoomMatchRepository>();
                await repo.UpdateConnectionStatusAsync(roomId, userId, "Offline", Now);
            }

            await BroadcastAsync(state.RoomCode, "PlayerConnectionChanged", new PlayerConnectionChangedDto
            {
                UserId = userId,
                Status = "Offline"
            });
        }

        public async Task<RoomGameSnapshotDto> ReconnectAsync(string roomCode, int userId, string connectionId)
        {
            using var scope = _scopeFactory.CreateScope();
            var repo = scope.ServiceProvider.GetRequiredService<IRoomMatchRepository>();
            var room = await repo.GetRoomByCodeWithPlayersAsync(roomCode)
                ?? throw new NotFoundException(roomCode, "Room");

            return await ReconnectByRoomIdAsync(room.Id, userId, connectionId);
        }

        public async Task<RoomGameSnapshotDto> GetSnapshotAsync(int roomId, int userId)
        {
            using var scope = _scopeFactory.CreateScope();
            var repo = scope.ServiceProvider.GetRequiredService<IRoomMatchRepository>();
            var room = await repo.GetRoomWithPlayersAsync(roomId)
                ?? throw new NotFoundException(roomId.ToString(), "Room");

            if (room.Players.All(p => p.UserId != userId))
                throw new UnauthorizedException("Bạn không trong phòng.");

            if (_states.TryGetValue(roomId, out var state))
            {
                var gate = state.Gate;
                await gate.WaitAsync();
                try
                {
                    if (state.Status == "Finished")
                    {
                        var finishedResults = await repo.GetResultsForMatchAsync(state.MatchId);
                        return BuildFinishedSnapshot(room, state, userId, finishedResults);
                    }

                    if (state.Status == "Aborted")
                    {
                        return BuildAbortedSnapshot(room, state.MatchId, state.AbortReason, state.AbortedAt);
                    }

                    return await BuildActiveSnapshotAsync(room, state, userId, repo);
                }
                finally
                {
                    gate.Release();
                }
            }

            var latest = await repo.GetLatestMatchAsync(roomId);
            if (latest == null)
            {
                return new RoomGameSnapshotDto
                {
                    Room = BuildRoomDto(room),
                    Match = new MatchInfoDto { Status = "None" },
                    Phase = "Waiting",
                    Me = new GameMeDto { UserId = userId },
                    Leaderboard = BuildLeaderboardFromRoom(room)
                };
            }

            if (latest.Status == "Active")
                throw new ConflictException("MatchStateUnavailable");

            if (latest.Status == "Aborted")
                return BuildAbortedSnapshot(room, latest.Id, latest.AbortReason, latest.AbortedAt);

            var results = await repo.GetResultsForMatchAsync(latest.Id);
            return BuildFinishedSnapshot(room, null, userId, results, latest);
        }

        /// <summary>
        /// Reconnect by room code. The hub resolves the room id before calling
        /// this, but this helper keeps the service API useful for REST fallback.
        /// </summary>
        public async Task<RoomGameSnapshotDto> ReconnectByRoomIdAsync(int roomId, int userId, string connectionId)
        {
            await HandleConnectedAsync(roomId, userId, connectionId);
            return await GetSnapshotAsync(roomId, userId);
        }

        public async Task CleanupRoomAsync(int roomId)
        {
            if (_states.TryRemove(roomId, out var state))
            {
                state.CancelQuestionTimers();
                foreach (var timer in state.OfflineTimers.Values)
                {
                    timer.Dispose();
                }
                state.OfflineTimers.Clear();
            }

            var toRemove = _connections.Where(kv => kv.Value.RoomId == roomId).Select(kv => kv.Key).ToList();
            foreach (var connectionId in toRemove)
            {
                _connections.TryRemove(connectionId, out _);
            }

            await Task.CompletedTask;
        }

        // ------------------------------------------------------------------
        // Snapshot builders
        // ------------------------------------------------------------------

        private async Task<RoomGameSnapshotDto> BuildActiveSnapshotAsync(
            Room room, RoomGameState state, int userId, IRoomMatchRepository repo)
        {
            var player = state.Players[userId];
            var leaderboard = BuildLeaderboard(state, includeCurrentQuestion: state.Phase == QuestionPhase.Revealed);
            var rival = FindRival(leaderboard, userId);
            var history = await repo.GetAnswersAsync(state.MatchId, userId);

            // Do not leak points from the still-open question. Until Reveal,
            // the visible score is the confirmed total from previous questions.
            var unconfirmedPoints = state.Phase == QuestionPhase.Revealed
                ? 0
                : (state.Answers.TryGetValue(userId, out var pendingAnswer) ? pendingAnswer.PointsAwarded : 0);

            var answerHistory = history
                .Where(a => a.QuestionIndex.HasValue
                    && (a.QuestionIndex.Value < state.CurrentIndex
                        || (a.QuestionIndex.Value == state.CurrentIndex && state.Phase == QuestionPhase.Revealed)))
                .Select(a => new AnswerHistoryEntryDto
                {
                    QuestionId = a.QuestionId,
                    QuestionIndex = a.QuestionIndex ?? 0,
                    ChosenOptionKeys = string.IsNullOrWhiteSpace(a.ChosenOptionKeys)
                        ? new List<string>()
                        : a.ChosenOptionKeys.Split(',', StringSplitOptions.RemoveEmptyEntries).ToList(),
                    AnswerStatus = a.AnswerStatus,
                    IsCorrect = a.IsCorrect,
                    PointsAwarded = a.PointsAwarded
                })
                .ToList();

            AnswerSnapshotDto? currentAnswer = null;
            if (state.Answers.TryGetValue(userId, out var current))
            {
                currentAnswer = new AnswerSnapshotDto
                {
                    QuestionId = current.QuestionId,
                    ChosenOptionKeys = current.ChosenOptionKeys.ToList(),
                    Answered = true,
                    Accepted = current.Accepted,
                    IsCorrect = state.Phase == QuestionPhase.Revealed && current.IsCorrect,
                    PointsAwarded = state.Phase == QuestionPhase.Revealed ? current.PointsAwarded : 0
                };
            }

            RevealDto? reveal = null;
            if (state.Phase == QuestionPhase.Revealed)
            {
                var question = state.Current;
                reveal = new RevealDto
                {
                    QuestionId = question.QuestionId,
                    QuestionIndex = state.CurrentIndex,
                    CorrectOptionKeys = question.CorrectKeys.ToList(),
                    ExplanationText = question.ExplanationText,
                    RevealAt = state.RevealedAt ?? Now,
                    AdvanceAt = (state.RevealedAt ?? Now).AddMilliseconds(RoomGameRules.RevealDelayMs),
                    Results = state.Players.Values.Select(p =>
                    {
                        var answered = state.Answers.TryGetValue(p.UserId, out var a);
                        return new RevealResultDto
                        {
                            UserId = p.UserId,
                            Answered = answered,
                            ChosenOptionKeys = a?.ChosenOptionKeys.ToList() ?? new List<string>(),
                            IsCorrect = a?.IsCorrect ?? false,
                            PointsAwarded = a?.PointsAwarded ?? 0,
                            TotalScore = p.Score
                        };
                    }).ToList()
                };
            }

            return new RoomGameSnapshotDto
            {
                Room = BuildRoomDto(room),
                Match = new MatchInfoDto
                {
                    MatchId = state.MatchId,
                    Status = state.Status,
                    StartedAt = state.QuestionStartedAt == default ? null : room.StartedAt
                },
                Phase = state.Phase.ToString(),
                Question = state.Current.ToClientDto(state.TotalQuestions),
                Timing = new GameTimingDto
                {
                    StartedAt = state.QuestionStartedAt,
                    DeadlineAt = state.DeadlineAt,
                    ServerTime = Now,
                    RemainingMs = RoomGameRules.RemainingMs(state.DeadlineAt, Now, state.TimePerQuestion),
                    GraceMs = RoomGameRules.SubmissionGraceMs,
                    RevealDelayMs = RoomGameRules.RevealDelayMs,
                    TimePerQuestion = state.TimePerQuestion
                },
                Me = new GameMeDto
                {
                    UserId = userId,
                    Score = Math.Max(0, player.Score - unconfirmedPoints),
                    Rank = leaderboard.FirstOrDefault(e => e.UserId == userId)?.Rank ?? 0,
                    ConnectionStatus = player.ConnectionStatus,
                    Answer = currentAnswer,
                    AnswerHistory = answerHistory,
                    PowerUps = BuildPowerUps(player, state)
                },
                Leaderboard = leaderboard,
                Rival = rival,
                Reveal = reveal
            };
        }

        private RoomGameSnapshotDto BuildFinishedSnapshot(
            Room room,
            RoomGameState? state,
            int userId,
            List<Result> results,
            RoomMatch? match = null)
        {
            var resultDtos = results.Select(r => new GameResultDto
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

            var leaderboard = resultDtos.Select(r => new LeaderboardEntryDto
            {
                UserId = r.UserId,
                Username = r.Username,
                AvatarUrl = r.AvatarUrl,
                Points = r.TotalScore,
                Rank = r.FinalRank,
                JoinedAt = room.Players.FirstOrDefault(p => p.UserId == r.UserId)?.JoinedAt ?? DateTime.MinValue,
                ConnectionStatus = "Online"
            }).ToList();

            var meResult = resultDtos.FirstOrDefault(r => r.UserId == userId);

            return new RoomGameSnapshotDto
            {
                Room = BuildRoomDto(room),
                Match = new MatchInfoDto
                {
                    MatchId = match?.Id ?? state?.MatchId,
                    Status = "Finished",
                    StartedAt = match?.StartedAt ?? room.StartedAt,
                    EndedAt = match?.EndedAt ?? state?.FinishedAt
                },
                Phase = "Finished",
                Question = null,
                Timing = null,
                Me = new GameMeDto
                {
                    UserId = userId,
                    Score = meResult?.TotalScore ?? 0,
                    Rank = meResult?.FinalRank ?? 0
                },
                Leaderboard = leaderboard,
                Rival = FindRival(leaderboard, userId),
                Results = resultDtos
            };
        }

        private RoomGameSnapshotDto BuildAbortedSnapshot(Room room, Guid matchId, string? reason, DateTime? abortedAt)
        {
            return new RoomGameSnapshotDto
            {
                Room = BuildRoomDto(room),
                Match = new MatchInfoDto
                {
                    MatchId = matchId,
                    Status = "Aborted",
                    AbortedAt = abortedAt,
                    AbortReason = reason
                },
                Phase = "Aborted",
                Message = "Trận đấu bị gián đoạn do sự cố kết nối máy chủ."
            };
        }

        private static PowerUpsDto BuildPowerUps(PlayerGameState player, RoomGameState state)
        {
            var fiftyKeys = player.FiftyFiftyQuestionId == state.Current.QuestionId
                ? player.FiftyFiftyEliminatedKeys.ToList()
                : new List<string>();

            return new PowerUpsDto
            {
                FiftyFifty = new FiftyFiftyStateDto
                {
                    Used = player.FiftyFiftyUsed,
                    QuestionId = player.FiftyFiftyQuestionId,
                    EliminatedKeys = fiftyKeys
                },
                DoublePoints = new DoublePointsStateDto
                {
                    Used = player.DoublePointsUsed,
                    TargetQuestionId = player.DoublePointsTargetQuestionId,
                    // Only a consumed charge that targeted "the next question" with
                    // no following question is a final-question activation. An
                    // unused charge also has a null target but is NOT final.
                    IsFinalQuestion = player.DoublePointsUsed && player.DoublePointsTargetQuestionId == null
                }
            };
        }

        private static List<LeaderboardEntryDto> BuildLeaderboard(RoomGameState state, bool includeCurrentQuestion)
        {
            var currentPoints = new Dictionary<int, int>();
            if (!includeCurrentQuestion)
            {
                foreach (var answer in state.Answers.Values)
                {
                    currentPoints[answer.UserId] = answer.PointsAwarded;
                }
            }

            return state.Players.Values
                .Select(p => new
                {
                    Player = p,
                    Points = p.Score - currentPoints.GetValueOrDefault(p.UserId, 0)
                })
                .OrderByDescending(x => x.Points)
                .ThenBy(x => x.Player.JoinedAt)
                .ThenBy(x => x.Player.UserId.ToString(), StringComparer.Ordinal)
                .Select((x, i) => new LeaderboardEntryDto
                {
                    UserId = x.Player.UserId,
                    Username = x.Player.Username,
                    AvatarUrl = x.Player.AvatarUrl,
                    Points = x.Points,
                    Rank = i + 1,
                    JoinedAt = x.Player.JoinedAt,
                    ConnectionStatus = x.Player.ConnectionStatus
                })
                .ToList();
        }

        private static List<LeaderboardEntryDto> BuildLeaderboardFromRoom(Room room)
        {
            return room.Players
                .OrderByDescending(p => p.Score)
                .ThenBy(p => p.JoinedAt)
                .ThenBy(p => p.UserId.ToString(), StringComparer.Ordinal)
                .Select((p, i) => new LeaderboardEntryDto
                {
                    UserId = p.UserId,
                    Username = p.User?.Username ?? string.Empty,
                    AvatarUrl = p.User?.AvatarUrl,
                    Points = p.Score,
                    Rank = i + 1,
                    JoinedAt = p.JoinedAt,
                    ConnectionStatus = p.ConnectionStatus ?? "Online"
                })
                .ToList();
        }

        private static LeaderboardEntryDto? FindRival(List<LeaderboardEntryDto> leaderboard, int userId)
        {
            var index = leaderboard.FindIndex(e => e.UserId == userId);
            if (index < 0) return null;
            if (index == 0) return leaderboard.Count > 1 ? leaderboard[1] : null;
            return leaderboard[index - 1];
        }

        // ------------------------------------------------------------------
        // State creation / question timing
        // ------------------------------------------------------------------

        private static RoomGameState BuildState(
            Room room,
            RoomMatch match,
            SemaphoreSlim gate)
        {
            var state = new RoomGameState
            {
                RoomId = room.Id,
                HostId = room.HostId,
                RoomCode = room.RoomCode,
                MatchId = match.Id,
                Status = "Active",
                TimePerQuestion = match.TimePerQuestion,
                Gate = gate,
                Questions = match.Questions
                    .OrderBy(q => q.QuestionIndex)
                    .Select(q => new FrozenQuestion
                    {
                        QuestionId = q.QuestionId,
                        Index = q.QuestionIndex,
                        QuestionText = q.QuestionText,
                        ImageUrl = q.ImageUrl,
                        QuestionType = q.QuestionType,
                        Difficulty = q.Difficulty,
                        ExplanationText = q.ExplanationText,
                        Options = RoomQuestionSnapshot.Deserialize(q.OptionsJson)
                            .OrderBy(o => o.DisplayOrder)
                            .ThenBy(o => o.Id)
                            .Select(o => new FrozenOption
                            {
                                Id = o.Id,
                                Key = o.Key,
                                Text = o.Text,
                                ImageUrl = o.ImageUrl,
                                DisplayOrder = o.DisplayOrder,
                                IsCorrect = o.IsCorrect
                            })
                            .ToList()
                    }).ToList()
            };

            foreach (var player in room.Players)
            {
                state.Players[player.UserId] = new PlayerGameState
                {
                    UserId = player.UserId,
                    Username = player.User?.Username ?? $"Player {player.UserId}",
                    AvatarUrl = player.User?.AvatarUrl,
                    JoinedAt = player.JoinedAt,
                    Score = 0,
                    ConnectionStatus = "Online"
                };
            }

            return state;
        }

        private void BeginQuestionLocked(RoomGameState state, int index, DateTime startedAt)
        {
            state.CurrentIndex = index;
            state.QuestionGeneration++;
            state.Phase = QuestionPhase.Open;
            state.QuestionStartedAt = startedAt;
            state.DeadlineAt = startedAt.AddSeconds(state.TimePerQuestion);
            state.RevealedAt = null;
            state.AnsweredUserIds.Clear();
            state.Answers.Clear();

            state.CancelQuestionTimers();

            var generation = state.QuestionGeneration;
            var now = Now;

            var closeDue = state.DeadlineAt - now;
            state.CloseTimer = _timeProvider.CreateTimer(
                _ => RunGuarded(() => SetClosingAsync(state.RoomId, generation)),
                null,
                closeDue > TimeSpan.Zero ? closeDue : TimeSpan.Zero,
                Timeout.InfiniteTimeSpan);

            var finalizeDue = state.DeadlineAt
                .AddMilliseconds(RoomGameRules.SubmissionGraceMs + RoomGameRules.FinalizeSafetyMarginMs) - now;
            state.FinalizeTimer = _timeProvider.CreateTimer(
                _ => RunGuarded(() => FinalizeQuestionAsync(state.RoomId, generation)),
                null,
                finalizeDue > TimeSpan.Zero ? finalizeDue : TimeSpan.Zero,
                Timeout.InfiniteTimeSpan);
        }

        private async Task SetClosingAsync(int roomId, int expectedGeneration)
        {
            if (!_states.TryGetValue(roomId, out var state)) return;

            var gate = state.Gate;
            if (!await gate.WaitAsync(TimeSpan.FromSeconds(5))) return;
            try
            {
                if (state.Status == "Active"
                    && state.QuestionGeneration == expectedGeneration
                    && state.Phase == QuestionPhase.Open)
                {
                    state.Phase = QuestionPhase.Closing;
                }
            }
            finally
            {
                gate.Release();
            }
        }

        private async Task FinalizeQuestionAsync(int roomId, int expectedGeneration)
        {
            if (!_states.TryGetValue(roomId, out var state)) return;

            // Let answers that were already received before the finalize timer
            // finish persisting. Waiting here does not extend the acceptance
            // window; each submission is still checked against DeadlineAt.
            await state.WaitForInFlightSubmissionsAsync(TimeSpan.FromSeconds(5));

            var gate = state.Gate;
            await gate.WaitAsync();

            RevealDto? reveal;
            List<LeaderboardEntryDto> leaderboard;
            try
            {
                if (state.Status != "Active"
                    || state.QuestionGeneration != expectedGeneration
                    || (state.Phase != QuestionPhase.Open && state.Phase != QuestionPhase.Closing))
                {
                    return;
                }

                reveal = await RevealLockedAsync(state);
                leaderboard = BuildLeaderboard(state, includeCurrentQuestion: true);
            }
            finally
            {
                gate.Release();
            }

            if (reveal == null) return;

            await BroadcastAsync(state.RoomCode, "QuestionRevealed", new
            {
                roomId,
                matchId = state.MatchId,
                questionIndex = reveal.QuestionIndex,
                questionId = reveal.QuestionId,
                correctOptionKeys = reveal.CorrectOptionKeys,
                explanationText = reveal.ExplanationText,
                results = reveal.Results,
                leaderboard,
                revealAt = reveal.RevealAt,
                advanceAt = reveal.AdvanceAt
            });

            await BroadcastAsync(state.RoomCode, "LeaderboardUpdated", new
            {
                roomId,
                matchId = state.MatchId,
                leaderboard,
                rival = (LeaderboardEntryDto?)null
            });
        }

        private static bool AllEligiblePlayersAnswered(RoomGameState state)
        {
            var eligible = state.Players.Values
                .Where(p => p.ConnectionStatus == "Online")
                .Select(p => p.UserId)
                .ToList();

            if (eligible.Count == 0) return false;
            if (state.AnsweredUserIds.Count == 0) return false;

            return eligible.All(uid => state.AnsweredUserIds.Contains(uid));
        }

        // ------------------------------------------------------------------
        // Helpers
        // ------------------------------------------------------------------

        private static object BuildQuestionStartedPayload(RoomGameState state, DateTime serverTime)
        {
            return new
            {
                roomId = state.RoomId,
                matchId = state.MatchId,
                questionIndex = state.CurrentIndex,
                totalQuestions = state.TotalQuestions,
                question = state.Current.ToClientDto(state.TotalQuestions),
                startedAt = state.QuestionStartedAt,
                deadlineAt = state.DeadlineAt,
                serverTime,
                timePerQuestion = state.TimePerQuestion
            };
        }

        private static RoomDto BuildRoomDto(Room room)
        {
            return new RoomDto
            {
                Id = room.Id,
                Title = room.Title,
                RoomCode = room.RoomCode,
                HostId = room.HostId,
                HostUsername = room.Host?.Username ?? string.Empty,
                QuizSetId = room.QuizSetId,
                QuizSetTitle = room.QuizSet?.Title,
                Status = room.Status,
                GameMode = room.GameMode,
                CurrentQuestionIndex = room.CurrentQuestionIndex,
                CreatedAt = room.CreatedAt,
                StartedAt = room.StartedAt,
                EndedAt = room.EndedAt,
                QuestionCount = room.QuestionCount,
                TimePerQuestion = room.TimePerQuestion,
                MaxPlayers = room.MaxPlayers,
                CurrentPlayers = room.Players.Count,
                IsPublic = room.IsPublic,
                Players = room.Players.Select(p => new PlayerDto
                {
                    UserId = p.UserId,
                    User = new UserBasicDto
                    {
                        Id = p.UserId,
                        Username = p.User?.Username ?? $"Player {p.UserId}",
                        AvatarUrl = p.User?.AvatarUrl
                    },
                    Username = p.User?.Username ?? $"Player {p.UserId}",
                    AvatarUrl = p.User?.AvatarUrl,
                    Score = p.Score,
                    IsReady = p.IsReady,
                    JoinedAt = p.JoinedAt,
                    ConnectionStatus = p.ConnectionStatus
                }).ToList()
            };
        }

        private static SubmitAnswerResultDto Rejected(string code, string message, DateTime receivedAt)
        {
            return new SubmitAnswerResultDto
            {
                Accepted = false,
                Duplicate = false,
                Code = code,
                Message = message,
                ReceivedAt = receivedAt
            };
        }

        private static PowerUpResultDto PowerUpRejected(int questionId, string code, string message)
        {
            return new PowerUpResultDto
            {
                Applied = false,
                Code = code,
                Message = message,
                QuestionId = questionId
            };
        }

        private async Task BroadcastAsync(string roomCode, string method, object payload)
        {
            try
            {
                await _hub.Clients.Group(roomCode).SendAsync(method, payload);
            }
            catch (Exception ex)
            {
                // Persistence and state transitions must not fail because a
                // transport broadcast failed. Clients reconcile via snapshot.
                _logger.LogWarning(ex, "Room game broadcast {Method} failed for room {RoomCode}", method, roomCode);
            }
        }

        private void RunGuarded(Func<Task> action)
        {
            _ = RunGuardedAsync(action);
        }

        private async Task RunGuardedAsync(Func<Task> action)
        {
            try
            {
                await action();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Room game timer callback failed");
            }
        }
    }
}
