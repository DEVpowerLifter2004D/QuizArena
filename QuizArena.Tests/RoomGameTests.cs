using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Hubs;
using QuizArena.Interfaces;
using QuizArena.Models;
using QuizArena.Repositories;
using QuizArena.Services;

namespace QuizArena.Tests;

/// <summary>
/// Deterministic TimeProvider for room timer tests. Timers never fire on their
/// own; AdvanceAsync fires due callbacks in order and waits for the async work
/// they start (the game loop runs timer callbacks as fire-and-forget tasks).
/// </summary>
public sealed class ManualTimeProvider : TimeProvider
{
    private readonly object _gate = new();
    private readonly List<ManualTimer> _timers = new();
    private DateTimeOffset _now;

    public ManualTimeProvider(DateTimeOffset start)
    {
        _now = start;
    }

    public override DateTimeOffset GetUtcNow() => _now;

    public void SetNow(DateTimeOffset now) => _now = now;

    public override ITimer CreateTimer(TimerCallback callback, object? state, TimeSpan dueTime, TimeSpan period)
    {
        var due = dueTime == Timeout.InfiniteTimeSpan
            ? DateTimeOffset.MaxValue
            : _now + dueTime;

        var timer = new ManualTimer(callback, state, due, () => _now);
        lock (_gate)
        {
            _timers.Add(timer);
        }
        return timer;
    }

    public async Task AdvanceAsync(TimeSpan delta)
    {
        var target = _now + delta;

        while (true)
        {
            ManualTimer? next;
            lock (_gate)
            {
                next = _timers
                    .Where(t => !t.Disposed && t.Due <= target)
                    .OrderBy(t => t.Due)
                    .FirstOrDefault();

                if (next != null)
                {
                    _timers.Remove(next);
                }
            }

            if (next == null) break;

            _now = next.Due;
            next.Fire();
            await Task.Delay(50);
        }

        _now = target;
        await Task.Delay(50);
    }

    private sealed class ManualTimer : ITimer
    {
        private readonly TimerCallback _callback;
        private readonly object? _state;
        private readonly Func<DateTimeOffset> _now;

        public ManualTimer(TimerCallback callback, object? state, DateTimeOffset due, Func<DateTimeOffset> now)
        {
            _callback = callback;
            _state = state;
            Due = due;
            _now = now;
        }

        public DateTimeOffset Due { get; private set; }
        public bool Disposed { get; private set; }

        public bool Change(TimeSpan dueTime, TimeSpan period)
        {
            if (Disposed) return false;
            Due = dueTime == Timeout.InfiniteTimeSpan ? DateTimeOffset.MaxValue : _now() + dueTime;
            return true;
        }

        public void Fire() => _callback(_state);

        public void Dispose() => Disposed = true;

        public ValueTask DisposeAsync()
        {
            Disposed = true;
            return ValueTask.CompletedTask;
        }
    }
}

public class RoomGameTests
{
    private static readonly DateTimeOffset StartTime =
        new(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);

    private sealed class RoomFixture
    {
        public required AppDbContext Ctx { get; init; }
        public required RoomGameService Service { get; init; }
        public required ManualTimeProvider Clock { get; init; }
        public required SignalRCapture Capture { get; init; }
        public int RoomId { get; init; } = 20;
        public string RoomCode { get; init; } = "ROOM01";
    }

    private static async Task<RoomFixture> CreateFixtureAsync(
        bool start = true,
        int questionCount = 2,
        int timePerQuestion = 10,
        int seedQuestions = 3,
        bool twoOptionFirstQuestion = false)
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var clock = new ManualTimeProvider(StartTime);

        ctx.Users.AddRange(
            TestDataBuilders.CreateUser(1, "Host"),
            TestDataBuilders.CreateUser(2, "PlayerB"));
        ctx.QuizSets.Add(new QuizSet { Id = 10, CreatorId = 1, Title = "Room set" });

        for (var id = 1; id <= seedQuestions; id++)
        {
            var question = TestDataBuilders.CreateQuestion(id, 1, 1, $"Question {id}");
            question.QuizSetId = 10;
            question.IsApproved = true;

            if (twoOptionFirstQuestion && id == 1)
            {
                question.Options = new List<QuestionOption>
                {
                    new() { Id = 101, QuestionId = 1, Key = "A", Text = "Right", IsCorrect = true, DisplayOrder = 0 },
                    new() { Id = 102, QuestionId = 1, Key = "B", Text = "Wrong", IsCorrect = false, DisplayOrder = 1 }
                };
            }

            ctx.Questions.Add(question);
        }

        ctx.Rooms.Add(new Room
        {
            Id = 20,
            Title = "Test room",
            RoomCode = "ROOM01",
            HostId = 1,
            QuizSetId = 10,
            Status = "Waiting",
            GameMode = "Casual",
            QuestionCount = questionCount,
            TimePerQuestion = timePerQuestion,
            MaxPlayers = 10,
            IsPublic = true,
            CreatedAt = StartTime.UtcDateTime
        });

        ctx.RoomPlayers.AddRange(
            new RoomPlayer
            {
                RoomId = 20,
                UserId = 1,
                IsReady = true,
                JoinedAt = StartTime.UtcDateTime,
                ConnectionStatus = "Online"
            },
            new RoomPlayer
            {
                RoomId = 20,
                UserId = 2,
                IsReady = true,
                JoinedAt = StartTime.UtcDateTime.AddMinutes(1),
                ConnectionStatus = "Online"
            });

        await ctx.SaveChangesAsync();

        var (hub, capture) = TestHelpers.CreateMockGameHub();
        var service = new RoomGameService(
            TestHelpers.CreateRoomScopeFactory(ctx),
            hub.Object,
            clock,
            NullLogger<RoomGameService>.Instance);

        var fixture = new RoomFixture
        {
            Ctx = ctx,
            Service = service,
            Clock = clock,
            Capture = capture
        };

        if (start)
        {
            await service.StartMatchAsync(fixture.RoomId, 1);
        }

        return fixture;
    }

    private static SubmitAnswerCommand Answer(int questionId, params string[] keys) => new()
    {
        QuestionId = questionId,
        ChosenOptionKeys = keys.ToList()
    };

    private static async Task WaitUntilAsync(Func<Task<bool>> condition, string because, int timeoutMs = 5000)
    {
        var deadline = DateTime.UtcNow.AddMilliseconds(timeoutMs);
        while (DateTime.UtcNow < deadline)
        {
            if (await condition()) return;
            await Task.Delay(25);
        }
        throw new TimeoutException($"Timed out waiting for {because}.");
    }

    private static Task<RoomGameSnapshotDto> SnapshotAsync(RoomFixture f, int userId = 1) =>
        f.Service.GetSnapshotAsync(f.RoomId, userId);

    // ------------------------------------------------------------------
    // Scoring
    // ------------------------------------------------------------------

    [Theory]
    [InlineData(10000, 10, 1000)]
    [InlineData(9000, 10, 810)]
    [InlineData(5000, 10, 250)]
    [InlineData(2500, 10, 62)]
    [InlineData(1000, 10, 10)]
    [InlineData(0, 10, 0)]
    [InlineData(12000, 10, 1000)]
    public void RoomScoring_MatchesFormula(int remainingMs, int timePerQuestion, int expected)
    {
        Assert.Equal(expected, RoomGameRules.ComputePoints(true, remainingMs, timePerQuestion));
    }

    [Fact]
    public void RoomScoring_WrongAnswerAlwaysZero()
    {
        Assert.Equal(0, RoomGameRules.ComputePoints(false, 10000, 10));
        Assert.Equal(0, RoomGameRules.ComputePoints(false, 0, 10));
    }

    [Fact]
    public async Task StartMatch_PersistsMatchAndFreezesQuestionsInIdOrder()
    {
        var f = await CreateFixtureAsync(questionCount: 2, seedQuestions: 3);

        var match = await f.Ctx.RoomMatches.SingleAsync();
        Assert.Equal("Active", match.Status);
        Assert.Equal(2, match.QuestionCount);

        var frozen = await f.Ctx.RoomQuestions
            .Where(q => q.MatchId == match.Id)
            .OrderBy(q => q.QuestionIndex)
            .ToListAsync();

        Assert.Equal(new[] { 1, 2 }, frozen.Select(q => q.QuestionId).ToArray());

        var room = await f.Ctx.Rooms.FindAsync(f.RoomId);
        Assert.Equal("Playing", room!.Status);
        Assert.NotNull(room.StartedAt);

        Assert.Contains(f.Capture.Messages, m => m.Method == "GameStarted");
        Assert.Contains(f.Capture.Messages, m => m.Method == "QuestionStarted");
    }

    // ------------------------------------------------------------------
    // Grace period
    // ------------------------------------------------------------------

    [Theory]
    [InlineData(499, true)]
    [InlineData(500, true)]
    [InlineData(501, false)]
    public async Task SubmitAnswer_GraceBoundary(int offsetMs, bool expectedAccepted)
    {
        var f = await CreateFixtureAsync();
        var deadline = StartTime.AddSeconds(10);
        f.Clock.SetNow(deadline.AddMilliseconds(offsetMs));

        var result = await f.Service.SubmitAnswerAsync(f.RoomId, 1, Answer(1, "A"));

        Assert.Equal(expectedAccepted, result.Accepted);
        if (!expectedAccepted)
        {
            Assert.Equal("QuestionClosed", result.Code);
        }

        var rows = await f.Ctx.PlayerAnswers
            .Where(a => a.UserId == 1 && a.QuestionId == 1)
            .ToListAsync();
        Assert.Equal(expectedAccepted ? 1 : 0, rows.Count);
    }

    [Fact]
    public async Task SubmitAnswer_DuplicateDoesNotDoubleScore()
    {
        var f = await CreateFixtureAsync();
        f.Clock.SetNow(StartTime.AddSeconds(1));

        var first = await f.Service.SubmitAnswerAsync(f.RoomId, 1, Answer(1, "A"));
        var second = await f.Service.SubmitAnswerAsync(f.RoomId, 1, Answer(1, "A"));

        Assert.True(first.Accepted);
        Assert.True(second.Duplicate);

        var rows = await f.Ctx.PlayerAnswers
            .Where(a => a.UserId == 1 && a.QuestionId == 1)
            .ToListAsync();
        Assert.Single(rows);
        Assert.Equal(810, rows[0].PointsAwarded);

        var player = await f.Ctx.RoomPlayers.SingleAsync(p => p.RoomId == f.RoomId && p.UserId == 1);
        Assert.Equal(810, player.Score);
    }

    [Fact]
    public async Task SubmitAnswer_RejectsUnknownOptionWithoutWriting()
    {
        var f = await CreateFixtureAsync();
        f.Clock.SetNow(StartTime.AddSeconds(1));

        var result = await f.Service.SubmitAnswerAsync(f.RoomId, 1, Answer(1, "Z"));

        Assert.False(result.Accepted);
        Assert.Equal("InvalidAnswer", result.Code);
        Assert.Empty(await f.Ctx.PlayerAnswers.Where(a => a.UserId == 1).ToListAsync());
    }

    [Fact]
    public async Task SubmitAnswer_BroadcastNeverLeaksCorrectnessOrPoints()
    {
        var f = await CreateFixtureAsync();
        f.Clock.SetNow(StartTime.AddSeconds(1));

        await f.Service.SubmitAnswerAsync(f.RoomId, 1, Answer(1, "A"));

        var message = Assert.Single(f.Capture.Messages.Where(m => m.Method == "AnswerSubmitted"));
        var properties = message.Arg!.GetType().GetProperties().Select(p => p.Name).ToArray();

        Assert.DoesNotContain("IsCorrect", properties);
        Assert.DoesNotContain("PointsAwarded", properties);
    }

    // ------------------------------------------------------------------
    // Power-ups
    // ------------------------------------------------------------------

    [Fact]
    public async Task FiftyFifty_EliminatesTwoWrongOptions_OnlyForCaller()
    {
        var f = await CreateFixtureAsync();

        var result = await f.Service.UseFiftyFiftyAsync(f.RoomId, 1, 1);

        Assert.True(result.Applied);
        Assert.Equal(2, result.EliminatedKeys.Count);
        Assert.All(result.EliminatedKeys, key => Assert.Contains(key, new[] { "B", "C", "D" }));
        Assert.DoesNotContain("A", result.EliminatedKeys);

        var caller = await SnapshotAsync(f, 1);
        Assert.Equal(result.EliminatedKeys.OrderBy(k => k), caller.Me.PowerUps.FiftyFifty.EliminatedKeys.OrderBy(k => k));

        var other = await SnapshotAsync(f, 2);
        Assert.Empty(other.Me.PowerUps.FiftyFifty.EliminatedKeys);

        var retry = await f.Service.UseFiftyFiftyAsync(f.RoomId, 1, 1);
        Assert.False(retry.Applied);
        Assert.True(retry.AlreadyUsed);

        var player = await f.Ctx.RoomPlayers.SingleAsync(p => p.UserId == 1 && p.RoomId == f.RoomId);
        Assert.True(player.FiftyFiftyUsed);
    }

    [Fact]
    public async Task FiftyFifty_WithFewerThanTwoWrongOptions_DoesNotConsumeCharge()
    {
        var f = await CreateFixtureAsync(twoOptionFirstQuestion: true);

        var result = await f.Service.UseFiftyFiftyAsync(f.RoomId, 1, 1);

        Assert.False(result.Applied);
        Assert.False(result.AlreadyUsed);
        Assert.Equal("PowerUpNotApplicable", result.Code);

        var player = await f.Ctx.RoomPlayers.SingleAsync(p => p.UserId == 1 && p.RoomId == f.RoomId);
        Assert.False(player.FiftyFiftyUsed);
    }

    [Fact]
    public async Task DoublePoints_AppliesOnlyToNextQuestion()
    {
        var f = await CreateFixtureAsync(questionCount: 3, seedQuestions: 3);

        var armed = await f.Service.UseDoublePointsAsync(f.RoomId, 1, 1);
        Assert.True(armed.Applied);
        Assert.Equal(2, armed.TargetQuestionId);

        f.Clock.SetNow(StartTime.AddSeconds(2));
        await f.Service.SubmitAnswerAsync(f.RoomId, 1, Answer(1, "A"));

        f.Clock.SetNow(StartTime.AddSeconds(3));
        await f.Service.SubmitAnswerAsync(f.RoomId, 2, Answer(1, "A"));

        await WaitUntilAsync(
            async () => (await SnapshotAsync(f)).Phase == "Revealed",
            "question 1 reveal");

        var q1 = await f.Ctx.PlayerAnswers.SingleAsync(a => a.UserId == 1 && a.QuestionId == 1);
        Assert.Equal(640, q1.PointsAwarded);

        await f.Clock.AdvanceAsync(TimeSpan.FromMilliseconds(3200));
        await WaitUntilAsync(
            async () => (await SnapshotAsync(f)).Question?.Index == 1 && (await SnapshotAsync(f)).Phase == "Open",
            "question 2 start");

        f.Clock.SetNow(StartTime.AddSeconds(8));
        await f.Service.SubmitAnswerAsync(f.RoomId, 1, Answer(2, "A"));

        var q2 = await f.Ctx.PlayerAnswers.SingleAsync(a => a.UserId == 1 && a.QuestionId == 2);
        Assert.Equal(1280, q2.PointsAwarded);

        var player = await f.Ctx.RoomPlayers.SingleAsync(p => p.UserId == 1 && p.RoomId == f.RoomId);
        Assert.Equal(1920, player.Score);
        Assert.True(player.DoublePointsUsed);
        Assert.Equal(2, player.DoublePointsTargetQuestionId);
    }

    [Fact]
    public async Task DoublePoints_OnFinalQuestionConsumesChargeWithoutMultiplier()
    {
        var f = await CreateFixtureAsync(questionCount: 1, seedQuestions: 3);

        var armed = await f.Service.UseDoublePointsAsync(f.RoomId, 1, 1);
        Assert.True(armed.Applied);
        Assert.True(armed.IsFinalQuestion);
        Assert.Null(armed.TargetQuestionId);

        f.Clock.SetNow(StartTime.AddSeconds(2));
        await f.Service.SubmitAnswerAsync(f.RoomId, 1, Answer(1, "A"));

        var answer = await f.Ctx.PlayerAnswers.SingleAsync(a => a.UserId == 1 && a.QuestionId == 1);
        Assert.Equal(640, answer.PointsAwarded);

        var player = await f.Ctx.RoomPlayers.SingleAsync(p => p.UserId == 1 && p.RoomId == f.RoomId);
        Assert.True(player.DoublePointsUsed);
        Assert.Null(player.DoublePointsTargetQuestionId);
    }

    // ------------------------------------------------------------------
    // Timeout / reveal / finish
    // ------------------------------------------------------------------

    [Fact]
    public async Task Timeout_RevealAdvanceFinish_PersistsExplicitTimeoutRowsAndResults()
    {
        var f = await CreateFixtureAsync(questionCount: 2, seedQuestions: 3);

        await f.Clock.AdvanceAsync(TimeSpan.FromMilliseconds(10700));
        await WaitUntilAsync(
            async () => (await SnapshotAsync(f)).Phase == "Revealed",
            "question 1 timeout reveal");

        var timeoutsQ1 = await f.Ctx.PlayerAnswers
            .Where(a => a.QuestionId == 1)
            .ToListAsync();
        Assert.Equal(2, timeoutsQ1.Count);
        Assert.All(timeoutsQ1, a =>
        {
            Assert.Equal("Timeout", a.AnswerStatus);
            Assert.Equal(0, a.PointsAwarded);
        });

        await f.Clock.AdvanceAsync(TimeSpan.FromMilliseconds(3200));
        await WaitUntilAsync(
            async () => (await SnapshotAsync(f)).Question?.Index == 1,
            "question 2 start");

        await f.Clock.AdvanceAsync(TimeSpan.FromMilliseconds(10700));
        await WaitUntilAsync(
            async () => (await SnapshotAsync(f)).Phase == "Revealed",
            "question 2 timeout reveal");

        await f.Clock.AdvanceAsync(TimeSpan.FromMilliseconds(3200));
        await WaitUntilAsync(
            async () =>
            {
                var room = await f.Ctx.Rooms.FindAsync(f.RoomId);
                return room?.Status == "Finished";
            },
            "match finish");

        var match = await f.Ctx.RoomMatches.SingleAsync();
        Assert.Equal("Finished", match.Status);
        Assert.NotNull(match.EndedAt);
        Assert.Null(match.AbortReason);

        var results = await f.Ctx.Results.Where(r => r.MatchId == match.Id).OrderBy(r => r.FinalRank).ToListAsync();
        Assert.Equal(2, results.Count);
        Assert.Equal(new[] { 1, 2 }, results.Select(r => r.FinalRank).ToArray());
        Assert.All(results, r => Assert.Equal(0f, r.AccuracyRate));

        var finalSnapshot = await SnapshotAsync(f, 1);
        Assert.Equal("Finished", finalSnapshot.Phase);
        Assert.NotNull(finalSnapshot.Results);

        var host = await f.Ctx.Users.FindAsync(1);
        Assert.Equal(1, host!.MatchesPlayed);
        Assert.Equal(1, host.Wins);
    }

    [Fact]
    public async Task ResetRoom_KeepsMatchHistory()
    {
        var f = await CreateFixtureAsync(questionCount: 1, seedQuestions: 3);

        await f.Service.ForceFinishAsync(f.RoomId);
        await WaitUntilAsync(
            async () => (await f.Ctx.Rooms.FindAsync(f.RoomId))?.Status == "Finished",
            "forced finish");

        var repo = new RoomMatchRepository(f.Ctx);
        await repo.ResetRoomForLobbyAsync(f.RoomId);

        var player2 = await f.Ctx.RoomPlayers.SingleAsync(p => p.RoomId == f.RoomId && p.UserId == 2);
        player2.IsReady = true;
        await f.Ctx.SaveChangesAsync();

        await f.Service.StartMatchAsync(f.RoomId, 1);

        var matches = await f.Ctx.RoomMatches.Where(m => m.RoomId == f.RoomId).ToListAsync();
        Assert.Equal(2, matches.Count);
        Assert.Single(matches, m => m.Status == "Finished");
        Assert.Single(matches, m => m.Status == "Active");
    }

    // ------------------------------------------------------------------
    // Disconnect / reconnect / snapshots
    // ------------------------------------------------------------------

    [Fact]
    public async Task Disconnect_SetsReconnectingThenOffline_AndReconnectRestoresOriginalDeadline()
    {
        var f = await CreateFixtureAsync(timePerQuestion: 60);

        await f.Service.HandleConnectedAsync(f.RoomId, 1, "conn-1");
        await f.Service.HandleConnectedAsync(f.RoomId, 2, "conn-2");

        var before = await SnapshotAsync(f, 2);
        var deadline = before.Timing!.DeadlineAt;

        await f.Service.HandleDisconnectedAsync(f.RoomId, 2, "conn-2");
        Assert.Equal("Reconnecting", (await SnapshotAsync(f, 2)).Me.ConnectionStatus);

        await f.Clock.AdvanceAsync(TimeSpan.FromMilliseconds(15200));
        await WaitUntilAsync(
            async () => (await SnapshotAsync(f, 2)).Me.ConnectionStatus == "Offline",
            "offline after grace");

        var snapshot = await f.Service.ReconnectAsync(f.RoomCode, 2, "conn-3");

        Assert.Equal("Online", snapshot.Me.ConnectionStatus);
        Assert.Equal("Open", snapshot.Phase);
        Assert.Equal(deadline, snapshot.Timing!.DeadlineAt);
        Assert.Equal(0, snapshot.Question!.Index);
    }

    [Fact]
    public async Task Snapshot_RejectsNonMember()
    {
        var f = await CreateFixtureAsync();

        await Assert.ThrowsAsync<UnauthorizedException>(
            () => f.Service.GetSnapshotAsync(f.RoomId, 99));
    }

    [Fact]
    public async Task StartMatch_RejectsNonHost()
    {
        var f = await CreateFixtureAsync(start: false);

        await Assert.ThrowsAsync<UnauthorizedException>(
            () => f.Service.StartMatchAsync(f.RoomId, 2));
    }

    // ------------------------------------------------------------------
    // Restart recovery
    // ------------------------------------------------------------------

    [Fact]
    public async Task StartupRecovery_AbortsOnlyActiveMatchesAndIsIdempotent()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Rooms.AddRange(
            new Room
            {
                Id = 20,
                Title = "Active",
                RoomCode = "ACTIVE01",
                HostId = 1,
                QuizSetId = 10,
                Status = "Playing"
            },
            new Room
            {
                Id = 21,
                Title = "Waiting",
                RoomCode = "WAIT0001",
                HostId = 1,
                QuizSetId = 10,
                Status = "Waiting"
            },
            new Room
            {
                Id = 22,
                Title = "Orphan playing",
                RoomCode = "ORPHAN01",
                HostId = 1,
                QuizSetId = 10,
                Status = "Playing"
            });

        ctx.RoomMatches.AddRange(
            new RoomMatch
            {
                Id = Guid.NewGuid(),
                RoomId = 20,
                QuizSetId = 10,
                Status = "Active",
                QuestionCount = 2,
                TimePerQuestion = 10
            },
            new RoomMatch
            {
                Id = Guid.NewGuid(),
                RoomId = 21,
                QuizSetId = 10,
                Status = "Finished",
                QuestionCount = 2,
                TimePerQuestion = 10,
                EndedAt = StartTime.UtcDateTime
            });
        await ctx.SaveChangesAsync();

        var repo = new RoomMatchRepository(ctx);
        var abortedAt = StartTime.UtcDateTime.AddHours(1);

        var count = await repo.AbortActiveMatchesAsync("Server_Restart_Interruption", abortedAt);
        Assert.Equal(1, count);

        var activeMatch = await ctx.RoomMatches.SingleAsync(m => m.RoomId == 20);
        Assert.Equal("Aborted", activeMatch.Status);
        Assert.Equal("Server_Restart_Interruption", activeMatch.AbortReason);
        Assert.Equal(abortedAt, activeMatch.AbortedAt);

        var activeRoom = await ctx.Rooms.FindAsync(20);
        Assert.Equal("Aborted", activeRoom!.Status);
        Assert.Equal(abortedAt, activeRoom.EndedAt);

        var waitingRoom = await ctx.Rooms.FindAsync(21);
        Assert.Equal("Waiting", waitingRoom!.Status);

        var orphanedRooms = await repo.AbortOrphanPlayingRoomsAsync(abortedAt);
        Assert.Equal(1, orphanedRooms);

        var orphanRoom = await ctx.Rooms.FindAsync(22);
        Assert.Equal("Aborted", orphanRoom!.Status);
        Assert.Equal(abortedAt, orphanRoom.EndedAt);

        var secondRun = await repo.AbortActiveMatchesAsync("Server_Restart_Interruption", abortedAt);
        Assert.Equal(0, secondRun);
        Assert.Equal(0, await repo.AbortOrphanPlayingRoomsAsync(abortedAt));
    }

    // ------------------------------------------------------------------
    // Frozen snapshot / privacy / idempotency hardening
    // ------------------------------------------------------------------

    [Fact]
    public async Task StartMatch_PersistsFrozenQuestionContentAndOptions()
    {
        var f = await CreateFixtureAsync(questionCount: 2);
        f.Clock.SetNow(StartTime.AddSeconds(1));

        var frozen = await f.Ctx.RoomQuestions
            .OrderBy(q => q.QuestionIndex)
            .ToListAsync();

        Assert.Equal(2, frozen.Count);
        Assert.Equal("Question 1", frozen[0].QuestionText);
        Assert.Equal("MultipleChoice", frozen[0].QuestionType);
        Assert.Contains("\"key\":\"A\"", frozen[0].OptionsJson);
        Assert.Contains("\"isCorrect\":true", frozen[0].OptionsJson);

        // Editing the source question must not change the running match.
        var source = await f.Ctx.Questions.Include(q => q.Options).SingleAsync(q => q.Id == 1);
        source.QuestionText = "EDITED AFTER START";
        source.Options.First(o => o.Key == "A").Text = "EDITED OPTION";
        await f.Ctx.SaveChangesAsync();

        var snapshot = await SnapshotAsync(f);
        Assert.Equal("Question 1", snapshot.Question!.QuestionText);
        Assert.Equal("Option A", snapshot.Question.Options.First(o => o.Key == "A").Text);
        Assert.Equal("Question 1", frozen[0].QuestionText);
    }

    [Fact]
    public async Task Snapshot_HidesPendingQuestionPointsUntilReveal()
    {
        var f = await CreateFixtureAsync(timePerQuestion: 10);
        f.Clock.SetNow(StartTime.AddSeconds(1));

        var accepted = await f.Service.SubmitAnswerAsync(f.RoomId, 1, Answer(1, "A"));
        Assert.True(accepted.Accepted);

        var beforeReveal = await SnapshotAsync(f);
        Assert.Equal("Open", beforeReveal.Phase);
        Assert.Equal(0, beforeReveal.Me.Score);
        Assert.Equal(0, beforeReveal.Leaderboard.Single(e => e.UserId == 1).Points);

        await f.Clock.AdvanceAsync(TimeSpan.FromMilliseconds(11000));
        await WaitUntilAsync(
            async () => (await SnapshotAsync(f)).Phase == "Revealed",
            "question reveal");

        var afterReveal = await SnapshotAsync(f);
        Assert.Equal(810, afterReveal.Me.Score);
        Assert.Equal(810, afterReveal.Leaderboard.Single(e => e.UserId == 1).Points);
    }

    [Fact]
    public async Task DoublePoints_AfterSubmit_IsRejectedWithoutConsumingCharge()
    {
        var f = await CreateFixtureAsync();
        f.Clock.SetNow(StartTime.AddSeconds(1));

        var accepted = await f.Service.SubmitAnswerAsync(f.RoomId, 1, Answer(1, "A"));
        Assert.True(accepted.Accepted);

        var result = await f.Service.UseDoublePointsAsync(f.RoomId, 1, 1);

        Assert.False(result.Applied);
        Assert.Equal("AnswerAlreadySubmitted", result.Code);
        Assert.False(result.AlreadyUsed);

        var player = await f.Ctx.RoomPlayers.SingleAsync(p => p.RoomId == f.RoomId && p.UserId == 1);
        Assert.False(player.DoublePointsUsed);
        Assert.Null(player.DoublePointsTargetQuestionId);
    }

    [Fact]
    public async Task ForceFinish_IsIdempotent_AndOnlyRunsOnce()
    {
        var f = await CreateFixtureAsync(questionCount: 2);
        f.Clock.SetNow(StartTime.AddSeconds(1));

        await f.Service.ForceFinishAsync(f.RoomId);
        await f.Service.ForceFinishAsync(f.RoomId);
        await f.Service.ForceFinishAsync(f.RoomId);

        var match = await f.Ctx.RoomMatches.SingleAsync();
        Assert.Equal("Finished", match.Status);
        Assert.NotNull(match.EndedAt);

        var results = await f.Ctx.Results.Where(r => r.MatchId == match.Id).ToListAsync();
        Assert.Equal(2, results.Count);

        var users = await f.Ctx.Users.OrderBy(u => u.Id).ToListAsync();
        Assert.All(users, u => Assert.Equal(1, u.MatchesPlayed));

        Assert.Single(f.Capture.Messages.Where(m => m.Method == "GameFinished"));
    }

    [Fact]
    public async Task Advance_BroadcastsQuestionAdvancedOnlyOnce_AndNotQuestionStarted()
    {
        var f = await CreateFixtureAsync(questionCount: 2, timePerQuestion: 10);
        f.Clock.SetNow(StartTime.AddSeconds(1));

        await f.Service.SubmitAnswerAsync(f.RoomId, 1, Answer(1, "A"));
        await f.Service.SubmitAnswerAsync(f.RoomId, 2, Answer(1, "A"));

        await WaitUntilAsync(
            async () => (await SnapshotAsync(f)).Phase == "Revealed",
            "early reveal");

        await f.Clock.AdvanceAsync(TimeSpan.FromMilliseconds(3100));
        await WaitUntilAsync(
            async () => (await SnapshotAsync(f)).Question!.Index == 1,
            "advance to question 2");

        Assert.Single(f.Capture.Messages.Where(m => m.Method == "QuestionAdvanced"));
        // Only the initial QuestionStarted from match start.
        Assert.Single(f.Capture.Messages.Where(m => m.Method == "QuestionStarted"));
    }

    [Fact]
    public async Task SubmissionTracker_DrainsRegisteredSubmissions()
    {
        var state = new RoomGameState();
        var completion = state.RegisterSubmission();

        var wait = state.WaitForInFlightSubmissionsAsync(TimeSpan.FromSeconds(5));
        await Task.Delay(50);
        Assert.False(wait.IsCompleted);

        state.CompleteSubmission(completion);
        await wait;

        Assert.Same(wait, await Task.WhenAny(wait, Task.Delay(1000)));
    }

    // Phase 7.2: a start is rejected when ANY participant (not only the host)
    // is active in another room, and nothing is partially started.
    [Fact]
    public async Task Start_RejectsWhenParticipantIsActiveInAnotherRoom()
    {
        var f = await CreateFixtureAsync(start: false);

        f.Ctx.Rooms.Add(new Room
        {
            Id = 77, Title = "Other room", RoomCode = "OTHER077", HostId = 2, QuizSetId = 10, Status = "Waiting"
        });
        f.Ctx.RoomPlayers.Add(new RoomPlayer { RoomId = 77, UserId = 2, IsReady = true });
        await f.Ctx.SaveChangesAsync();

        await Assert.ThrowsAsync<ConflictException>(() => f.Service.StartMatchAsync(f.RoomId, 1));

        Assert.Empty(f.Ctx.RoomMatches);
        Assert.Equal("Waiting", f.Ctx.Rooms.Single(r => r.Id == f.RoomId).Status);
        Assert.DoesNotContain(f.Capture.Messages, m => m.Method == "GameStarted");
    }

    // Phase 7.2: existing inconsistent data where the host is in two rooms
    // cannot start either match.
    [Fact]
    public async Task Start_RejectsWhenHostIsActiveInAnotherRoom()
    {
        var f = await CreateFixtureAsync(start: false);

        f.Ctx.Rooms.Add(new Room
        {
            Id = 78, Title = "Second room", RoomCode = "OTHER078", HostId = 1, QuizSetId = 10, Status = "Waiting"
        });
        f.Ctx.RoomPlayers.Add(new RoomPlayer { RoomId = 78, UserId = 1, IsReady = true });
        await f.Ctx.SaveChangesAsync();

        await Assert.ThrowsAsync<ConflictException>(() => f.Service.StartMatchAsync(f.RoomId, 1));
        Assert.Empty(f.Ctx.RoomMatches);
    }
}
