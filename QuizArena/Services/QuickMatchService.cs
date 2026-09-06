using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Hubs;
using QuizArena.Models;

namespace QuizArena.Services
{
    /// <summary>
    /// Quick Match 1v1 — subsystem độc lập (không đụng vào Room flow).
    /// Queue + matchmaking theo rating (dãn dần), Accuracy-first scoring, XP/Rating, rematch, quick-chat.
    /// Trận đấu lưu In-Memory; chỉ User.Xp/Rating/Streak được persist sau trận.
    /// </summary>
    public class QuickMatchService : IQuickMatchService
    {
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly IHubContext<QuickMatchHub> _hub;

        private readonly object _gate = new();
        private readonly Dictionary<int, QueueEntry> _queue = new();
        private readonly Dictionary<Guid, QuickMatch> _matches = new();
        private readonly Dictionary<int, Guid> _playerActive = new();
        private readonly Dictionary<int, PendingDisconnect> _pendingDisconnects = new();

        public QuickMatchService(IServiceScopeFactory scopeFactory, IHubContext<QuickMatchHub> hub)
        {
            _scopeFactory = scopeFactory;
            _hub = hub;
            _ = Task.Run(QueueSweepLoopAsync); // tự tìm trận dán với window lớn dần theo thời gian
        }

        private async Task QueueSweepLoopAsync()
        {
            while (true)
            {
                try { await MatchFromQueueAsync(); }
                catch (Exception ex) { Console.WriteLine($"QuickMatch sweep error: {ex.Message}"); }
                await Task.Delay(500);
            }
        }

        // ── Queue / matchmaking ──────────────────────────────────────────
        public async Task JoinQueueAsync(int userId, int topicId)
        {
            using var scope = _scopeFactory.CreateScope();
            var ctx = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var user = await ctx.Users.FindAsync(userId);
            if (user == null) return;

            var topic = await ctx.Categories.FirstOrDefaultAsync(c => c.Id == topicId && c.IsActive);
            if (topic == null) return;

            // dọn match finished quá lâu (rematch window)
            lock (_gate)
            {
                var stale = _matches.Values
                    .Where(m => m.Status == "Finished" && m.FinishedAt.HasValue &&
                                DateTime.UtcNow - m.FinishedAt.Value > TimeSpan.FromMinutes(5))
                    .Select(m => m.Id)
                    .ToList();
                foreach (var id in stale)
                {
                    _matches.Remove(id, out _);
                    var ids = _playerActive.Where(kv => kv.Value == id).Select(kv => kv.Key).ToList();
                    foreach (var uid in ids) _playerActive.Remove(uid);
                }

                // Clean up pending disconnects for players no longer active
                var staleDc = _pendingDisconnects.Where(kv => !_playerActive.ContainsKey(kv.Key)).Select(kv => kv.Key).ToList();
                foreach (var uid in staleDc) { _pendingDisconnects[uid].Cts.Cancel(); _pendingDisconnects.Remove(uid); }

                if (_queue.ContainsKey(userId)) return;
                if (_playerActive.ContainsKey(userId)) return;

                _queue[userId] = new QueueEntry { UserId = userId, Rating = user.Rating, TopicId = topicId, EnqueuedAt = DateTime.UtcNow };
            }

            await MatchFromQueueAsync();
        }

        public async Task LeaveQueueAsync(int userId)
        {
            lock (_gate) { _queue.Remove(userId); }
            await Task.CompletedTask;
        }

        private async Task MatchFromQueueAsync()
        {
            List<(int A, int B, int TopicId)> pairs = new();
            lock (_gate)
            {
                var pending = _queue.Values
                    .Where(e => !_playerActive.ContainsKey(e.UserId))
                    .OrderBy(e => e.EnqueuedAt)
                    .ToList();

                var used = new HashSet<int>();
                for (var i = 0; i < pending.Count; i++)
                {
                    if (used.Contains(pending[i].UserId)) continue;
                    for (var j = i + 1; j < pending.Count; j++)
                    {
                        if (used.Contains(pending[j].UserId)) continue;

                        var a = pending[i];
                        var b = pending[j];
                        // HARD filter: same TopicId required — never broadened
                        if (a.TopicId != b.TopicId) continue;

                        // window dựa trên người chờ lâu nhất (mở rộng dần theo thời gian)
                        var waited = DateTime.UtcNow - (a.EnqueuedAt < b.EnqueuedAt ? a.EnqueuedAt : b.EnqueuedAt);
                        var window = QuickMatchRules.GetRatingWindow(waited);

                        if (Math.Abs(a.Rating - b.Rating) <= window)
                        {
                            pairs.Add((a.UserId, b.UserId, a.TopicId));
                            used.Add(a.UserId);
                            used.Add(b.UserId);
                            break;
                        }
                    }
                }

                foreach (var pair in pairs)
                {
                    _queue.Remove(pair.A);
                    _queue.Remove(pair.B);
                }
            }

            foreach (var pair in pairs)
                await CreateMatchAsync(pair.A, pair.B, pair.TopicId);
        }

        private async Task<List<QuickMatchQuestionState>> PickQuestionsAsync(
            AppDbContext ctx, int topicId, int userIdA, int userIdB)
        {
            // ── 1. Load eligible question IDs by difficulty (hard filter: approved + topic + type) ──
            var now = DateTime.UtcNow;
            var cutoff1d = now.AddDays(-1);
            var cutoff3d = now.AddDays(-3);

            var eligibleByDifficulty = await ctx.Questions
                .Where(q => q.IsApproved
                    && q.CategoryId == topicId
                    && q.QuestionType != "MultipleCorrect")
                .GroupBy(q => q.Difficulty)
                .Select(g => new
                {
                    Difficulty = g.Key,
                    Ids = g.Select(q => q.Id).ToList()
                })
                .ToDictionaryAsync(g => g.Difficulty, g => g.Ids);

            // ── 2. Load history for both players ──
            var userIds = new[] { userIdA, userIdB };
            var history = await ctx.UserQuestionHistories
                .Where(h => userIds.Contains(h.UserId))
                .Select(h => new { h.UserId, h.QuestionId, h.LastSeenAt })
                .ToListAsync();

            var seenByUser = new Dictionary<int, HashSet<int>>();
            var lastSeenByUser = new Dictionary<int, Dictionary<int, DateTime>>();
            foreach (var h in history)
            {
                if (!seenByUser.ContainsKey(h.UserId))
                {
                    seenByUser[h.UserId] = new HashSet<int>();
                    lastSeenByUser[h.UserId] = new Dictionary<int, DateTime>();
                }
                seenByUser[h.UserId].Add(h.QuestionId);
                lastSeenByUser[h.UserId][h.QuestionId] = h.LastSeenAt;
            }

            // Combined "seen recently" sets for both players
            var seenByEitherRecently1d = new HashSet<int>();
            var seenByEitherRecently3d = new HashSet<int>();
            foreach (var h in history)
            {
                if (h.LastSeenAt >= cutoff1d)
                    seenByEitherRecently1d.Add(h.QuestionId);
                else if (h.LastSeenAt >= cutoff3d)
                    seenByEitherRecently3d.Add(h.QuestionId);
            }

            // ── 3. Selection targets ──
            const int easyTarget = 2;
            const int mediumTarget = 3;
            const int hardTarget = 2;

            // ── Helper: pick N random IDs from candidates, avoiding excluded set ──
            static List<int> PickRandom(List<int> candidates, HashSet<int> excluded, int count)
            {
                return candidates
                    .Where(id => !excluded.Contains(id))
                    .OrderBy(_ => Random.Shared.Next())
                    .Take(count)
                    .ToList();
            }

            // ── STEP 1: Ideal — avoid questions seen by either player within 1 day ──
            var easyIds = eligibleByDifficulty.TryGetValue(1, out var e1) ? e1 : new List<int>();
            var mediumIds = eligibleByDifficulty.TryGetValue(2, out var m1) ? m1 : new List<int>();
            var hardIds = eligibleByDifficulty.TryGetValue(3, out var h1) ? h1 : new List<int>();

            var selectedEasy = PickRandom(easyIds, seenByEitherRecently1d, easyTarget);
            var selectedMedium = PickRandom(mediumIds, seenByEitherRecently1d, mediumTarget);
            var selectedHard = PickRandom(hardIds, seenByEitherRecently1d, hardTarget);

            var allSelected = new HashSet<int>(selectedEasy.Concat(selectedMedium).Concat(selectedHard));

            // ── STEP 2: If insufficient, relax 1-day restriction — allow seen >= 1 day ago ──
            // Prefer questions not seen within 3 days when possible
            if (selectedEasy.Count < easyTarget)
            {
                var remaining = easyIds
                    .Where(id => !allSelected.Contains(id))
                    .OrderBy(id => seenByEitherRecently3d.Contains(id) ? 1 : 0) // prefer >3d old
                    .ThenBy(_ => Random.Shared.Next())
                    .Take(easyTarget - selectedEasy.Count)
                    .ToList();
                selectedEasy.AddRange(remaining);
                allSelected.UnionWith(remaining);
            }

            if (selectedMedium.Count < mediumTarget)
            {
                var remaining = mediumIds
                    .Where(id => !allSelected.Contains(id))
                    .OrderBy(id => seenByEitherRecently3d.Contains(id) ? 1 : 0)
                    .ThenBy(_ => Random.Shared.Next())
                    .Take(mediumTarget - selectedMedium.Count)
                    .ToList();
                selectedMedium.AddRange(remaining);
                allSelected.UnionWith(remaining);
            }

            if (selectedHard.Count < hardTarget)
            {
                var remaining = hardIds
                    .Where(id => !allSelected.Contains(id))
                    .OrderBy(id => seenByEitherRecently3d.Contains(id) ? 1 : 0)
                    .ThenBy(_ => Random.Shared.Next())
                    .Take(hardTarget - selectedHard.Count)
                    .ToList();
                selectedHard.AddRange(remaining);
                allSelected.UnionWith(remaining);
            }

            // ── STEP 3: If still insufficient, allow any remaining eligible questions ──
            if (selectedEasy.Count < easyTarget)
            {
                var remaining = easyIds
                    .Where(id => !allSelected.Contains(id))
                    .OrderBy(_ => Random.Shared.Next())
                    .Take(easyTarget - selectedEasy.Count)
                    .ToList();
                selectedEasy.AddRange(remaining);
                allSelected.UnionWith(remaining);
            }

            if (selectedMedium.Count < mediumTarget)
            {
                var remaining = mediumIds
                    .Where(id => !allSelected.Contains(id))
                    .OrderBy(_ => Random.Shared.Next())
                    .Take(mediumTarget - selectedMedium.Count)
                    .ToList();
                selectedMedium.AddRange(remaining);
                allSelected.UnionWith(remaining);
            }

            if (selectedHard.Count < hardTarget)
            {
                var remaining = hardIds
                    .Where(id => !allSelected.Contains(id))
                    .OrderBy(_ => Random.Shared.Next())
                    .Take(hardTarget - selectedHard.Count)
                    .ToList();
                selectedHard.AddRange(remaining);
                allSelected.UnionWith(remaining);
            }

            // ── STEP 4: If fewer than 7 total, return max available (preserve empty-list = abort) ──
            var finalIds = selectedEasy.Concat(selectedMedium).Concat(selectedHard).ToList();

            if (finalIds.Count == 0)
                return new List<QuickMatchQuestionState>();

            // ── Shuffle final list (hide difficulty ordering) ──
            finalIds = finalIds.OrderBy(_ => Random.Shared.Next()).ToList();

            // ── Load full question objects with options ──
            var questions = await ctx.Questions
                .Where(q => finalIds.Contains(q.Id))
                .Include(q => q.Options)
                .ToListAsync();

            return finalIds
                .Select(id => questions.FirstOrDefault(q => q.Id == id))
                .Where(q => q != null)
                .Select(q => new QuickMatchQuestionState { Question = q! })
                .ToList();
        }

        private async Task CreateMatchAsync(int userIdA, int userIdB, int topicId)
        {
            QuickMatch match;
            using (var scope = _scopeFactory.CreateScope())
            {
                var ctx = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                var users = await ctx.Users.Where(u => u.Id == userIdA || u.Id == userIdB).ToListAsync();
                var ua = users.FirstOrDefault(u => u.Id == userIdA);
                var ub = users.FirstOrDefault(u => u.Id == userIdB);
                if (ua == null || ub == null) return;

                var topic = await ctx.Categories.FirstOrDefaultAsync(c => c.Id == topicId && c.IsActive);
                var topicName = topic?.Name ?? "Unknown";

                var questions = await PickQuestionsAsync(ctx, topicId, userIdA, userIdB);
                if (questions.Count == 0)
                {
                    // không có câu hỏi — đẩy lại queue (tránh mất người chơi)
                    lock (_gate)
                    {
                        _queue[userIdA] = new QueueEntry { UserId = userIdA, Rating = ua.Rating, TopicId = topicId, EnqueuedAt = DateTime.UtcNow };
                        _queue[userIdB] = new QueueEntry { UserId = userIdB, Rating = ub.Rating, TopicId = topicId, EnqueuedAt = DateTime.UtcNow };
                    }
                    return;
                }

                match = new QuickMatch { Questions = questions, TopicId = topicId, TopicName = topicName };
                match.Players[userIdA] = new QuickMatchPlayerState
                {
                    UserId = userIdA, Username = ua.Username, AvatarUrl = ua.AvatarUrl, RatingBefore = ua.Rating
                };
                match.Players[userIdB] = new QuickMatchPlayerState
                {
                    UserId = userIdB, Username = ub.Username, AvatarUrl = ub.AvatarUrl, RatingBefore = ub.Rating
                };

                // ── Persist Match + MatchQuestions to DB ──
                var now = DateTime.UtcNow;
                var dbMatch = new QuickMatchMatch
                {
                    Id = match.Id,
                    PlayerAId = userIdA,
                    PlayerBId = userIdB,
                    TopicId = topicId,
                    Status = "Playing",
                    PlayerAScore = 0,
                    PlayerBScore = 0,
                    RatingDeltaA = 0,
                    RatingDeltaB = 0,
                    CurrentQuestionIndex = 0,
                    QuestionSentAt = now,
                    StartedAt = now,
                    FinishedAt = null
                };

                var dbMatchQuestions = questions.Select((q, i) => new QuickMatchMatchQuestion
                {
                    MatchId = match.Id,
                    QuestionId = q.Question.Id,
                    QuestionOrder = i
                }).ToList();

                ctx.QuickMatchMatches.Add(dbMatch);
                ctx.QuickMatchMatchQuestions.AddRange(dbMatchQuestions);

                try
                {
                    await ctx.SaveChangesAsync();
                }
                catch
                {
                    // Persistence failed — cleanup in-memory state, do NOT notify players
                    lock (_gate)
                    {
                        _matches.Remove(match.Id, out _);
                        _playerActive.Remove(userIdA, out _);
                        _playerActive.Remove(userIdB, out _);
                    }
                    return;
                }

                match.PersistedMatchId = match.Id;

                lock (_gate)
                {
                    _matches[match.Id] = match;
                    _playerActive[userIdA] = match.Id;
                    _playerActive[userIdB] = match.Id;
                }
            }

            await SendToUserAsync(userIdA, "MatchFound", StartPayloadFor(match, userIdA));
            await SendToUserAsync(userIdB, "MatchFound", StartPayloadFor(match, userIdB));

            await BroadcastQuestionAsync(match, 0);
            ScheduleTimeout(match, 0);
        }

        private QuickMatchStartPayload StartPayloadFor(QuickMatch match, int selfId)
        {
            var self = match.Players[selfId];
            var opp = match.Players.Values.First(p => p.UserId != selfId);
            return new QuickMatchStartPayload
            {
                MatchId = match.Id,
                QuestionCount = match.Questions.Count,
                TimePerQuestion = QuickMatchRules.TimePerQuestion,
                CategoryLabel = match.TopicName,
                YourRating = self.RatingBefore,
                Opponent = new QuickMatchOpponentDto
                {
                    UserId = opp.UserId, Username = opp.Username, AvatarUrl = opp.AvatarUrl, Rating = opp.RatingBefore
                }
            };
        }

        // ── Gameplay ─────────────────────────────────────────────────────
        public async Task<QuickMatchAnswerResultPayload?> SubmitAnswerAsync(
            int userId, Guid matchId, int questionIndex, string? chosenOptionKey, int secondsLeft, int timeSpent)
        {
            QuickMatch? match;
            lock (_gate)
            {
                if (!_matches.TryGetValue(matchId, out match)) return null;
                if (match.Status != "Playing") return null;
                if (!match.Players.ContainsKey(userId)) return null;
            }

            QuickMatchAnswerResultPayload payload;
            QuickMatchPlayerState opponentState;
            var shouldAdvance = false;

            lock (match)
            {
                if (match.Status != "Playing") return null;
                if (match.CurrentIndex != questionIndex) return null;

                var player = match.Players[userId];
                if (player.Answers.ContainsKey(questionIndex)) return null; // idempotent

                var q = match.Questions[questionIndex].Question;
                var key = chosenOptionKey?.Trim().ToUpper() ?? string.Empty;
                var isCorrect = !string.IsNullOrEmpty(key) &&
                                q.Options.Any(o => o.Key == key && o.IsCorrect);

                // ── Server-side response time (ignore client timeSpent) ──
                int responseTime;
                var questionSentAt = match.QuestionSentAt;
                if (questionSentAt.HasValue)
                {
                    var elapsed = (int)(DateTime.UtcNow - questionSentAt.Value).TotalSeconds;
                    responseTime = Math.Clamp(elapsed, 0, QuickMatchRules.TimePerQuestion);
                }
                else
                {
                    // Fallback: no QuestionSentAt recorded (should not happen in normal flow)
                    responseTime = QuickMatchRules.TimePerQuestion;
                }

                var gained = 0;
                if (isCorrect)
                {
                    player.CorrectStreak += 1;
                    player.BestStreak = Math.Max(player.BestStreak, player.CorrectStreak);
                    player.CorrectCount += 1;

                    var speedBonus = QuickMatchRules.SpeedBonusFor(responseTime, QuickMatchRules.TimePerQuestion);
                    var streakBonus = QuickMatchRules.StreakBonusFor(player.CorrectStreak);
                    gained = QuickMatchRules.CorrectBasePoints + speedBonus + streakBonus; // max 140
                }
                else
                {
                    player.CorrectStreak = 0;
                }

                player.Score += gained;
                player.Answers[questionIndex] = new QuickMatchAnswerState
                {
                    IsCorrect = isCorrect,
                    TimeSpent = responseTime,
                    ChosenOptionKey = key,
                    Gained = gained
                };

                payload = new QuickMatchAnswerResultPayload
                {
                    MatchId = match.Id,
                    QuestionIndex = questionIndex,
                    IsCorrect = isCorrect,
                    Gained = gained,
                    BasePoints = isCorrect ? QuickMatchRules.CorrectBasePoints : 0,
                    SpeedBonus = isCorrect ? QuickMatchRules.SpeedBonusFor(responseTime, QuickMatchRules.TimePerQuestion) : 0,
                    StreakBonus = isCorrect ? QuickMatchRules.StreakBonusFor(player.CorrectStreak) : 0,
                    Streak = isCorrect ? player.CorrectStreak : 0,
                    TotalScore = player.Score
                };

                opponentState = match.Players.Values.First(p => p.UserId != userId);
                shouldAdvance = match.Players.Values.All(p => p.Answers.ContainsKey(questionIndex));
            }

            await SendToUserAsync(userId, "AnswerResult", payload);
            await SendToUserAsync(opponentState.UserId, "OpponentAnswered");

            if (shouldAdvance) await AdvanceMatchAsync(match);

            // ── Persist QuickMatchAnswer + UserQuestionHistory to DB ──
            // Only persist if player actually selected an option (not a timeout/empty answer)
            var hasSelectedOption = !string.IsNullOrEmpty(chosenOptionKey?.Trim());
            if (match.PersistedMatchId.HasValue && hasSelectedOption)
            {
                try
                {
                    using var scope = _scopeFactory.CreateScope();
                    var ctx = scope.ServiceProvider.GetRequiredService<AppDbContext>();

                    // Resolve MatchQuestionId from (MatchId, QuestionOrder)
                    var matchQuestion = await ctx.QuickMatchMatchQuestions
                        .FirstOrDefaultAsync(mq => mq.MatchId == match.PersistedMatchId.Value
                                                    && mq.QuestionOrder == questionIndex);
                    if (matchQuestion != null)
                    {
                        var inMemAnswer = match.Players[userId].Answers[questionIndex];
                        var dbAnswer = new QuickMatchAnswer
                        {
                            MatchId = match.PersistedMatchId.Value,
                            MatchQuestionId = matchQuestion.Id,
                            UserId = userId,
                            SelectedOptionKey = inMemAnswer.ChosenOptionKey,
                            IsCorrect = inMemAnswer.IsCorrect,
                            ResponseTime = inMemAnswer.TimeSpent,
                            Score = inMemAnswer.Gained,
                            AnsweredAt = DateTime.UtcNow
                        };

                        ctx.QuickMatchAnswers.Add(dbAnswer);

                        // Upsert UserQuestionHistory
                        var questionId = match.Questions[questionIndex].Question.Id;
                        var history = await ctx.UserQuestionHistories
                            .FirstOrDefaultAsync(h => h.UserId == userId && h.QuestionId == questionId);
                        if (history == null)
                        {
                            ctx.UserQuestionHistories.Add(new UserQuestionHistory
                            {
                                UserId = userId,
                                QuestionId = questionId,
                                LastSeenAt = DateTime.UtcNow,
                                CorrectCount = inMemAnswer.IsCorrect ? 1 : 0,
                                WrongCount = inMemAnswer.IsCorrect ? 0 : 1
                            });
                        }
                        else
                        {
                            history.LastSeenAt = DateTime.UtcNow;
                            if (inMemAnswer.IsCorrect)
                                history.CorrectCount += 1;
                            else
                                history.WrongCount += 1;
                        }

                        await ctx.SaveChangesAsync();
                    }
                }
                catch (Exception ex)
                {
                    // DB persistence failed — in-memory is source of truth, gameplay continues
                    Console.WriteLine($"QuickMatch answer persist error: {ex.Message}");
                }
            }

            return payload;
        }

        private void ScheduleTimeout(QuickMatch match, int index)
        {
            var cts = new CancellationTokenSource();
            lock (match) match.TimeoutCts = cts;
            _ = TimeoutLoopAsync(match, index, cts.Token);
        }

        private async Task TimeoutLoopAsync(QuickMatch match, int index, CancellationToken ct)
        {
            try
            {
                await Task.Delay((QuickMatchRules.TimePerQuestion + 3) * 1000, ct);
            }
            catch (TaskCanceledException)
            {
                return;
            }
            if (ct.IsCancellationRequested) return;

            var advance = false;
            lock (match)
            {
                if (match.Status != "Playing" || match.CurrentIndex != index) return;
                foreach (var p in match.Players.Values)
                {
                    if (!p.Answers.ContainsKey(index))
                    {
                        p.Answers[index] = new QuickMatchAnswerState
                        {
                            IsCorrect = false,
                            TimeSpent = QuickMatchRules.TimePerQuestion,
                            ChosenOptionKey = string.Empty,
                            Gained = 0
                        };
                        p.CorrectStreak = 0;
                    }
                }
                advance = match.Players.Values.All(p => p.Answers.ContainsKey(index));
            }

            if (advance) await AdvanceMatchAsync(match);
        }

        private async Task AdvanceMatchAsync(QuickMatch match)
        {
            var shouldFinish = false;
            int nextIndex;
            lock (match)
            {
                if (match.Status != "Playing") return;
                match.CancelTimeout();
                nextIndex = match.CurrentIndex + 1;
                if (nextIndex >= match.Questions.Count)
                {
                    match.Status = "Finished";
                    match.FinishedAt = DateTime.UtcNow;
                    shouldFinish = true;
                }
                else
                {
                    match.CurrentIndex = nextIndex;
                }
            }

            if (shouldFinish)
            {
                await FinishMatchAsync(match);
                return;
            }

            // Persist CurrentQuestionIndex + QuestionSentAt (groundwork for reconnect)
            if (match.PersistedMatchId.HasValue)
            {
                try
                {
                    using var scope = _scopeFactory.CreateScope();
                    var ctx = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                    var dbMatch = await ctx.QuickMatchMatches.FindAsync(match.PersistedMatchId.Value);
                    if (dbMatch != null)
                    {
                        dbMatch.CurrentQuestionIndex = nextIndex;
                        dbMatch.QuestionSentAt = DateTime.UtcNow;
                        await ctx.SaveChangesAsync();
                    }
                }
                catch
                {
                    // DB update failed — in-memory is source of truth, gameplay continues
                }
            }

            await BroadcastQuestionAsync(match, nextIndex);
            ScheduleTimeout(match, nextIndex);
        }

        private async Task BroadcastQuestionAsync(QuickMatch match, int index)
        {
            // Record server timestamp for server-side response time calculation
            var sentAt = DateTime.UtcNow;
            lock (match)
            {
                match.QuestionSentAt = sentAt;
            }

            var q = match.Questions[index].Question;
            var payload = new QuickMatchQuestionPayload
            {
                MatchId = match.Id,
                QuestionIndex = index,
                TotalQuestions = match.Questions.Count,
                TimePerQuestion = QuickMatchRules.TimePerQuestion,
                Question = new QuestionForGameDto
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
                            // KHÔNG gửi IsCorrect
                        }).ToList()
                }
            };

            foreach (var player in match.Players.Values)
                await SendToUserAsync(player.UserId, "NextQuestion", payload);
        }

        // ── Result / persist ─────────────────────────────────────────────
        private async Task FinishMatchAsync(QuickMatch match)
        {
            QuickMatchPlayerState a;
            QuickMatchPlayerState b;
            lock (match)
            {
                var players = match.Players.Values.ToList();
                a = players[0];
                b = players[1];
            }

            var won = a.Score > b.Score;
            var draw = a.Score == b.Score;
            var winner = won ? a : b;
            var loser = won ? b : a;

            var (winDelta, loseDelta) = QuickMatchRules.GetRatingDelta(winner.RatingBefore, loser.RatingBefore);
            var deltaA = draw ? 0 : (a == winner ? winDelta : -loseDelta);
            var deltaB = draw ? 0 : (b == winner ? winDelta : -loseDelta);

            using var scope = _scopeFactory.CreateScope();
            var ctx = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var users = await ctx.Users.Where(u => u.Id == a.UserId || u.Id == b.UserId).ToListAsync();
            var ua = users.FirstOrDefault(u => u.Id == a.UserId);
            var ub = users.FirstOrDefault(u => u.Id == b.UserId);

            // Áp dụng XP / Rating / Streak (chỉ khi trận chơi đủ, không áp dụng khi abort)
            if (ua != null) ApplyResult(ua, a, a == winner, draw, deltaA);
            if (ub != null) ApplyResult(ub, b, b == winner, draw, deltaB);

            // Persist match final state (Status, scores, deltas, FinishedAt)
            if (match.PersistedMatchId.HasValue)
            {
                var dbMatch = await ctx.QuickMatchMatches.FindAsync(match.PersistedMatchId.Value);
                if (dbMatch != null)
                {
                    dbMatch.Status = "Finished";
                    dbMatch.PlayerAScore = a.Score;
                    dbMatch.PlayerBScore = b.Score;
                    dbMatch.RatingDeltaA = deltaA;
                    dbMatch.RatingDeltaB = deltaB;
                    dbMatch.FinishedAt = DateTime.UtcNow;
                }
            }

            await ctx.SaveChangesAsync();

            await SendToUserAsync(a.UserId, "MatchResult", ResultPayloadFor(match, a, b, a == winner, draw, deltaA,
                ua?.LearningStreak ?? 0, ua?.BattleStreak ?? 0));
            await SendToUserAsync(b.UserId, "MatchResult", ResultPayloadFor(match, b, a, b == winner, draw, deltaB,
                ub?.LearningStreak ?? 0, ub?.BattleStreak ?? 0));

            lock (_gate)
            {
                _playerActive.Remove(a.UserId);
                _playerActive.Remove(b.UserId);
                if (_pendingDisconnects.TryGetValue(a.UserId, out var pda)) { pda.Cts.Cancel(); _pendingDisconnects.Remove(a.UserId); }
                if (_pendingDisconnects.TryGetValue(b.UserId, out var pdb)) { pdb.Cts.Cancel(); _pendingDisconnects.Remove(b.UserId); }
            }
        }

        private static void ApplyResult(User user, QuickMatchPlayerState player, bool won, bool draw, int delta)
        {
            var accuracy = player.CorrectCount > 0
                ? (float)player.CorrectCount / QuickMatchRules.QuestionCount
                : 0f;

            user.Rating = Math.Max(100, user.Rating + delta);
            user.Xp += QuickMatchRules.XpFor(accuracy, won);
            user.BattleStreak = won ? user.BattleStreak + 1 : 0;

            // Learning Streak: +1 mỗi câu đúng, reset 0 khi sai — KHÔNG bị reset vì thua trận
            foreach (var answer in player.Answers.Values)
            {
                user.LearningStreak = answer.IsCorrect ? user.LearningStreak + 1 : 0;
            }

            user.MatchesPlayed += 1;
            if (won) user.Wins += 1;
        }

        private QuickMatchResultPayload ResultPayloadFor(
            QuickMatch match, QuickMatchPlayerState self, QuickMatchPlayerState opp,
            bool won, bool draw, int delta, int learningStreak, int battleStreak)
        {
            var accuracy = self.CorrectCount > 0 ? (float)self.CorrectCount / match.Questions.Count : 0f;
            var oppAccuracy = opp.CorrectCount > 0 ? (float)opp.CorrectCount / match.Questions.Count : 0f;

            return new QuickMatchResultPayload
            {
                MatchId = match.Id,
                Won = won,
                Draw = draw,
                YourScore = self.Score,
                OpponentScore = opp.Score,
                YourAccuracy = accuracy,
                OpponentAccuracy = oppAccuracy,
                BestStreak = self.BestStreak,
                RatingBefore = self.RatingBefore,
                RatingAfter = Math.Max(100, self.RatingBefore + delta),
                RatingDelta = delta,
                XpGained = QuickMatchRules.XpFor(accuracy, won),
                LearningStreak = learningStreak,
                BattleStreak = battleStreak,
                Opponent = new QuickMatchOpponentDto
                {
                    UserId = opp.UserId, Username = opp.Username, AvatarUrl = opp.AvatarUrl, Rating = opp.RatingBefore
                },
                Review = BuildReview(match, self)
            };
        }

        private List<QuickMatchReviewDto> BuildReview(QuickMatch match, QuickMatchPlayerState self)
        {
            var review = new List<QuickMatchReviewDto>();
            for (var i = 0; i < match.Questions.Count; i++)
            {
                var q = match.Questions[i].Question;
                var answer = self.Answers.GetValueOrDefault(i);
                if (answer == null) continue;

                review.Add(new QuickMatchReviewDto
                {
                    QuestionId = q.Id,
                    QuestionText = q.QuestionText,
                    ExplanationText = q.ExplanationText,
                    ChosenOptionKey = answer.ChosenOptionKey,
                    CorrectOptionKey = q.Options.First(o => o.IsCorrect).Key,
                    IsCorrect = answer.IsCorrect,
                    TimeSpent = answer.TimeSpent,
                    AllOptions = q.Options
                        .OrderBy(o => o.DisplayOrder)
                        .Select(o => new OptionForGameDto
                        {
                            Id = o.Id, Key = o.Key, Text = o.Text, DisplayOrder = o.DisplayOrder
                        }).ToList()
                });
            }
            return review;
        }

        // ── Rematch / chat / leave ───────────────────────────────────────
        public async Task RequestRematchAsync(int userId, Guid matchId)
        {
            QuickMatch? match;
            lock (_gate)
            {
                if (!_matches.TryGetValue(matchId, out match)) return;
                if (match.Status != "Finished") return;
            }

            var opponentId = 0;
            var bothAccepted = false;
            var shouldCreate = false;
            lock (match)
            {
                match.RematchAccepted.Add(userId);
                opponentId = match.Players.Values.First(p => p.UserId != userId).UserId;
                bothAccepted = match.RematchAccepted.Count >= 2;
                if (bothAccepted && !match.RematchCreating)
                {
                    match.RematchCreating = true;
                    shouldCreate = true;
                }
            }

            if (shouldCreate)
            {
                var a = match.Players[userId];
                var b = match.Players[opponentId];
                lock (_gate) _matches.Remove(match.Id, out _);

                await SendToUserAsync(userId, "RematchStarted");
                await SendToUserAsync(opponentId, "RematchStarted");
                await CreateMatchAsync(a.UserId, b.UserId, match.TopicId);
            }
            else if (bothAccepted)
            {
                // Another thread already creating the match — just notify
                await SendToUserAsync(userId, "RematchStarted");
                await SendToUserAsync(opponentId, "RematchStarted");
            }
            else
            {
                await SendToUserAsync(opponentId, "RematchRequested");
            }
        }

        public async Task CancelRematchAsync(int userId, Guid matchId)
        {
            QuickMatch? match;
            lock (_gate)
            {
                if (!_matches.TryGetValue(matchId, out match)) return;
            }

            lock (match)
            {
                match.RematchAccepted.Remove(userId);
            }
            await Task.CompletedTask;
        }

        public async Task SendQuickChatAsync(int userId, Guid matchId, string message)
        {
            if (string.IsNullOrWhiteSpace(message) || message.Length > 100) return;

            QuickMatch? match;
            lock (_gate)
            {
                if (!_matches.TryGetValue(matchId, out match)) return;
                if (!match.Players.ContainsKey(userId)) return;
            }

            var self = match.Players[userId];
            var payload = new QuickMatchChatPayload
            {
                UserId = self.UserId,
                Username = self.Username,
                Message = message,
                Timestamp = DateTime.UtcNow
            };
            foreach (var p in match.Players.Values)
                await SendToUserAsync(p.UserId, "ChatMessage", payload);
        }

        public async Task LeaveMatchAsync(int userId, Guid matchId)
        {
            QuickMatch? match;
            lock (_gate)
            {
                if (!_matches.TryGetValue(matchId, out match)) return;
            }

            lock (match)
            {
                if (match.Status == "Playing") match.Status = "Aborted";
                match.CancelTimeout();
            }

            lock (_gate)
            {
                _matches.Remove(matchId, out _);
                _playerActive.Remove(userId);
            }

            var opponent = match.Players.Values.FirstOrDefault(p => p.UserId != userId);
            if (opponent != null)
                await SendToUserAsync(opponent.UserId, "OpponentLeft");
        }

        public Task HandleDisconnectAsync(int userId)
        {
            Guid matchId;
            var inMatch = false;
            lock (_gate)
            {
                _queue.Remove(userId);
                if (_playerActive.TryGetValue(userId, out matchId)) { inMatch = true; }
            }

            if (!inMatch) return Task.CompletedTask;

            // Start grace period instead of immediate abort
            QuickMatch? match;
            lock (_gate)
            {
                if (!_matches.TryGetValue(matchId, out match)) return Task.CompletedTask;
            }

            lock (match)
            {
                if (match.Status != "Playing") return Task.CompletedTask;
                match.CancelTimeout();
            }

            StartDisconnectGracePeriodAsync(userId, matchId);
            return Task.CompletedTask;
        }

        private void StartDisconnectGracePeriodAsync(int userId, Guid matchId)
        {
            var cts = new CancellationTokenSource();
            lock (_gate)
            {
                if (_pendingDisconnects.TryGetValue(userId, out var existing))
                {
                    existing.Cts.Cancel();
                    _pendingDisconnects.Remove(userId);
                }
                _pendingDisconnects[userId] = new PendingDisconnect { MatchId = matchId, Cts = cts };
            }

            _ = Task.Run(async () =>
            {
                try { await Task.Delay(TimeSpan.FromSeconds(10), cts.Token); }
                catch (TaskCanceledException) { return; }

                QuickMatch? match;
                lock (_gate)
                {
                    _pendingDisconnects.Remove(userId);
                    if (!_matches.TryGetValue(matchId, out match)) return;
                    if (!_playerActive.ContainsKey(userId)) return;
                }

                lock (match)
                {
                    if (match.Status != "Playing") return;
                }

                await LeaveMatchAsync(userId, matchId);
            });
        }

        // ── Profile ──────────────────────────────────────────────────────
        public async Task<QuickMatchProfileDto> GetProfileAsync(int userId)
        {
            using var scope = _scopeFactory.CreateScope();
            var ctx = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            var user = await ctx.Users.FindAsync(userId);
            if (user == null) return new QuickMatchProfileDto { UserId = userId };

            var higherCount = await ctx.Users.CountAsync(u => u.Rating > user.Rating);
            var totalPlayers = await ctx.Users.CountAsync(u => u.Rating > 0);

            return new QuickMatchProfileDto
            {
                UserId = user.Id,
                Username = user.Username,
                AvatarUrl = user.AvatarUrl,
                Rating = user.Rating,
                Xp = user.Xp,
                BattleStreak = user.BattleStreak,
                LearningStreak = user.LearningStreak,
                Wins = user.Wins,
                MatchesPlayed = user.MatchesPlayed,
                League = QuickMatchRules.LeagueFor(user.Rating),
                Rank = higherCount + 1,
                TotalPlayers = totalPlayers
            };
        }

        public async Task<List<QuickMatchTopicDto>> GetTopicsAsync()
        {
            using var scope = _scopeFactory.CreateScope();
            var ctx = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            return await ctx.Categories
                .Where(c => c.IsActive)
                .OrderBy(c => c.Name)
                .Select(c => new QuickMatchTopicDto
                {
                    Id = c.Id,
                    Name = c.Name,
                    Description = c.Description,
                    IconUrl = c.IconUrl
                })
                .ToListAsync();
        }

        // ── Reconnect / recovery ─────────────────────────────────────
        public async Task<QuickMatchRecoveryPayload?> RecoverMatchAsync(int userId)
        {
            // Cancel any pending disconnect grace period
            lock (_gate)
            {
                if (_pendingDisconnects.TryGetValue(userId, out var pending))
                {
                    pending.Cts.Cancel();
                    _pendingDisconnects.Remove(userId);
                }
            }

            // 1. Check in-memory first (server running, match active)
            lock (_gate)
            {
                if (_playerActive.TryGetValue(userId, out var matchId) &&
                    _matches.TryGetValue(matchId, out var existing))
                {
                    var opp = existing.Players.Values.First(p => p.UserId != userId);
                    var self = existing.Players[userId];
                    var existingIndex = existing.CurrentIndex;
                    var total = existing.Questions.Count;
                    var answered = self.Answers.ContainsKey(existingIndex);
                    var timeLeft = answered ? QuickMatchRules.TimePerQuestion : CalcSecondsLeft(existing);

                    return new QuickMatchRecoveryPayload
                    {
                        MatchId = existing.Id,
                        Opponent = new QuickMatchOpponentDto
                        {
                            UserId = opp.UserId, Username = opp.Username,
                            AvatarUrl = opp.AvatarUrl, Rating = opp.RatingBefore
                        },
                        YourScore = self.Score,
                        OpponentScore = opp.Score,
                        CurrentQuestionIndex = existingIndex,
                        TotalQuestions = total,
                        TimePerQuestion = QuickMatchRules.TimePerQuestion,
                        CategoryLabel = existing.TopicName,
                        YourRating = self.RatingBefore,
                        SecondsLeft = timeLeft,
                        AnsweredCurrentQuestion = answered,
                        CurrentQuestion = BuildQuestionDto(existing.Questions[existingIndex].Question),
                        AnsweredQuestions = BuildAnsweredList(self, existing.Questions)
                    };
                }
            }

            // 2. Not in-memory — reconstruct from DB (server restart scenario)
            QuickMatchMatch? dbMatch;
            using (var scope = _scopeFactory.CreateScope())
            {
                var ctx = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                dbMatch = await ctx.QuickMatchMatches
                    .Include(m => m.MatchQuestions).ThenInclude(mq => mq.Question).ThenInclude(q => q.Options)
                    .Include(m => m.Topic)
                    .FirstOrDefaultAsync(m =>
                        m.Status == "Playing" && (m.PlayerAId == userId || m.PlayerBId == userId));
            }

            if (dbMatch == null) return null;

            // 3. Load players
            User? dbUserA, dbUserB;
            using (var scope = _scopeFactory.CreateScope())
            {
                var ctx = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                dbUserA = await ctx.Users.FindAsync(dbMatch.PlayerAId);
                dbUserB = await ctx.Users.FindAsync(dbMatch.PlayerBId);
            }
            if (dbUserA == null || dbUserB == null) return null;

            // 4. Load answers for both players
            List<QuickMatchAnswer> dbAnswers;
            using (var scope = _scopeFactory.CreateScope())
            {
                var ctx = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                dbAnswers = await ctx.QuickMatchAnswers
                    .Where(a => a.MatchId == dbMatch.Id)
                    .ToListAsync();
            }

            // 5. Map answers → question order
            var mqOrderMap = dbMatch.MatchQuestions.ToDictionary(mq => mq.Id, mq => mq.QuestionOrder);
            var answersByOrder = new Dictionary<int, List<QuickMatchAnswer>>();
            foreach (var a in dbAnswers)
            {
                if (!mqOrderMap.TryGetValue(a.MatchQuestionId, out var order)) continue;
                if (!answersByOrder.ContainsKey(order)) answersByOrder[order] = new List<QuickMatchAnswer>();
                answersByOrder[order].Add(a);
            }

            // 6. Build full Question objects from DB (Include loaded them)
            var orderedMQs = dbMatch.MatchQuestions.OrderBy(mq => mq.QuestionOrder).ToList();
            var questions = orderedMQs.Select(mq =>
            {
                var q = mq.Question;
                return new QuickMatchQuestionState { Question = q };
            }).ToList();

            // 7. Build in-memory state
            var isA = dbMatch.PlayerAId == userId;
            var dbSelf = isA ? dbUserA : dbUserB;
            var dbOpp = isA ? dbUserB : dbUserA;

            var selfState = new QuickMatchPlayerState
            {
                UserId = dbSelf.Id, Username = dbSelf.Username,
                AvatarUrl = dbSelf.AvatarUrl, RatingBefore = dbSelf.Rating
            };
            var oppState = new QuickMatchPlayerState
            {
                UserId = dbOpp.Id, Username = dbOpp.Username,
                AvatarUrl = dbOpp.AvatarUrl, RatingBefore = dbOpp.Rating
            };

            for (var i = 0; i < questions.Count; i++)
            {
                if (!answersByOrder.TryGetValue(i, out var orderAnswers)) continue;
                foreach (var a in orderAnswers)
                {
                    var ps = a.UserId == dbSelf.Id ? selfState : oppState;
                    ps.Answers[i] = new QuickMatchAnswerState
                    {
                        IsCorrect = a.IsCorrect,
                        TimeSpent = a.ResponseTime,
                        ChosenOptionKey = a.SelectedOptionKey,
                        Gained = a.Score
                    };
                    ps.Score += a.Score;
                    if (a.IsCorrect)
                    {
                        ps.CorrectStreak += 1;
                        ps.BestStreak = Math.Max(ps.BestStreak, ps.CorrectStreak);
                        ps.CorrectCount += 1;
                    }
                    else
                    {
                        ps.CorrectStreak = 0;
                    }
                }
            }

            // 7b. Reconstruct timeout answers for questions that were passed but have no DB answer.
            //     If CurrentQuestionIndex advanced past question N and there's no answer for a player,
            //     the timeout already happened — reconstruct it to prevent extra time on recovery.
            //     Timeouts do NOT reset CorrectStreak (only wrong answers reset it).
            var currentIdx = dbMatch.CurrentQuestionIndex;
            for (var i = 0; i < Math.Min(currentIdx, questions.Count); i++)
            {
                if (answersByOrder.ContainsKey(i) && answersByOrder[i].Count >= 2) continue;

                foreach (var ps in new[] { selfState, oppState })
                {
                    if (ps.Answers.ContainsKey(i)) continue;
                    ps.Answers[i] = new QuickMatchAnswerState
                    {
                        IsCorrect = false,
                        TimeSpent = QuickMatchRules.TimePerQuestion,
                        ChosenOptionKey = string.Empty,
                        Gained = 0
                    };
                    // Note: CorrectStreak is NOT reset here — timeouts don't break streaks
                }
            }

            // 8. Check if match is actually complete (all questions answered, but status not updated)
            var allAnswered = questions.Count > 0 &&
                Enumerable.Range(0, questions.Count).All(i =>
                    answersByOrder.ContainsKey(i) && answersByOrder[i].Count >= 2);

            if (allAnswered)
            {
                return new QuickMatchRecoveryPayload
                {
                    MatchId = dbMatch.Id,
                    Opponent = new QuickMatchOpponentDto
                    {
                        UserId = dbOpp.Id, Username = dbOpp.Username,
                        AvatarUrl = dbOpp.AvatarUrl, Rating = dbOpp.Rating
                    },
                    YourScore = selfState.Score,
                    OpponentScore = oppState.Score,
                    CurrentQuestionIndex = questions.Count,
                    TotalQuestions = questions.Count,
                    TimePerQuestion = QuickMatchRules.TimePerQuestion,
                    CategoryLabel = dbMatch.Topic?.Name ?? "Unknown",
                    YourRating = dbSelf.Rating,
                    SecondsLeft = 0,
                    AnsweredCurrentQuestion = true,
                    CurrentQuestion = null,
                    AnsweredQuestions = BuildAnsweredList(selfState, questions)
                };
            }

            // 9. Register in-memory
            var match = new QuickMatch
            {
                Id = dbMatch.Id,
                PersistedMatchId = dbMatch.Id,
                Status = "Playing",
                TopicId = dbMatch.TopicId,
                TopicName = dbMatch.Topic?.Name ?? "Unknown",
                CurrentIndex = dbMatch.CurrentQuestionIndex,
                QuestionSentAt = dbMatch.QuestionSentAt,
                Questions = questions
            };
            match.Players[dbSelf.Id] = selfState;
            match.Players[dbOpp.Id] = oppState;

            lock (_gate)
            {
                if (!_matches.ContainsKey(match.Id))
                {
                    _matches[match.Id] = match;
                    _playerActive[dbSelf.Id] = match.Id;
                    _playerActive[dbOpp.Id] = match.Id;
                }
            }

            // 10. Schedule timeouts
            var currentIndex = match.CurrentIndex;
            var selfAnswered = selfState.Answers.ContainsKey(currentIndex);
            var oppAnswered = oppState.Answers.ContainsKey(currentIndex);

            if (selfAnswered && oppAnswered)
            {
                _ = AdvanceMatchAsync(match);
            }
            else if (!selfAnswered && !oppAnswered)
            {
                var secondsLeft = CalcSecondsLeft(match);
                if (secondsLeft <= 0)
                {
                    // Question expired while both were disconnected — timeout
                    lock (match)
                    {
                        if (!selfState.Answers.ContainsKey(currentIndex))
                        {
                            selfState.Answers[currentIndex] = new QuickMatchAnswerState
                            {
                                IsCorrect = false, TimeSpent = QuickMatchRules.TimePerQuestion,
                                ChosenOptionKey = string.Empty, Gained = 0
                            };
                            selfState.CorrectStreak = 0;
                        }
                        if (!oppState.Answers.ContainsKey(currentIndex))
                        {
                            oppState.Answers[currentIndex] = new QuickMatchAnswerState
                            {
                                IsCorrect = false, TimeSpent = QuickMatchRules.TimePerQuestion,
                                ChosenOptionKey = string.Empty, Gained = 0
                            };
                            oppState.CorrectStreak = 0;
                        }
                    }
                    _ = AdvanceMatchAsync(match);
                }
                else
                {
                    ScheduleTimeout(match, currentIndex);
                }
            }
            else
            {
                // One player answered, one didn't
                var secondsLeft = CalcSecondsLeft(match);
                if (secondsLeft <= 0)
                {
                    // Question expired — fill in timeout for unanswered player and advance
                    lock (match)
                    {
                        foreach (var p in match.Players.Values)
                        {
                            if (!p.Answers.ContainsKey(currentIndex))
                            {
                                p.Answers[currentIndex] = new QuickMatchAnswerState
                                {
                                    IsCorrect = false, TimeSpent = QuickMatchRules.TimePerQuestion,
                                    ChosenOptionKey = string.Empty, Gained = 0
                                };
                                p.CorrectStreak = 0;
                            }
                        }
                    }
                    _ = AdvanceMatchAsync(match);
                }
                else
                {
                    ScheduleTimeout(match, currentIndex);
                }
            }

            // 11. Build payload
            var secondsLeftFinal = CalcSecondsLeft(match);

            return new QuickMatchRecoveryPayload
            {
                MatchId = match.Id,
                Opponent = new QuickMatchOpponentDto
                {
                    UserId = dbOpp.Id, Username = dbOpp.Username,
                    AvatarUrl = dbOpp.AvatarUrl, Rating = dbOpp.Rating
                },
                YourScore = selfState.Score,
                OpponentScore = oppState.Score,
                CurrentQuestionIndex = match.CurrentIndex,
                TotalQuestions = match.Questions.Count,
                TimePerQuestion = QuickMatchRules.TimePerQuestion,
                CategoryLabel = match.TopicName,
                YourRating = dbSelf.Rating,
                SecondsLeft = secondsLeftFinal,
                AnsweredCurrentQuestion = selfAnswered,
                CurrentQuestion = match.CurrentIndex < match.Questions.Count
                    ? BuildQuestionDto(match.Questions[match.CurrentIndex].Question)
                    : null,
                AnsweredQuestions = BuildAnsweredList(selfState, match.Questions)
            };
        }

        private static int CalcSecondsLeft(QuickMatch match)
        {
            if (!match.QuestionSentAt.HasValue) return QuickMatchRules.TimePerQuestion;
            var elapsed = (int)(DateTime.UtcNow - match.QuestionSentAt.Value).TotalSeconds;
            return Math.Max(0, QuickMatchRules.TimePerQuestion - elapsed);
        }

        private static QuickMatchQuestionDto BuildQuestionDto(Question q)
        {
            return new QuickMatchQuestionDto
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
                        Id = o.Id, Key = o.Key, Text = o.Text, DisplayOrder = o.DisplayOrder
                    }).ToList()
            };
        }

        private static List<QuickMatchAnsweredQuestionDto> BuildAnsweredList(
            QuickMatchPlayerState self, List<QuickMatchQuestionState> questions)
        {
            return self.Answers
                .OrderBy(kvp => kvp.Key)
                .Select(kvp => new QuickMatchAnsweredQuestionDto
                {
                    QuestionIndex = kvp.Key,
                    QuestionId = kvp.Key < questions.Count ? questions[kvp.Key].Question.Id : 0,
                    ChosenOptionKey = kvp.Value.ChosenOptionKey,
                    IsCorrect = kvp.Value.IsCorrect,
                    TimeSpent = kvp.Value.TimeSpent,
                    Gained = kvp.Value.Gained
                })
                .ToList();
        }

        private async Task SendToUserAsync(int userId, string method, object? arg = null)
        {
            if (arg == null)
                await _hub.Clients.User(userId.ToString()).SendAsync(method);
            else
                await _hub.Clients.User(userId.ToString()).SendAsync(method, arg);
        }
    }
}