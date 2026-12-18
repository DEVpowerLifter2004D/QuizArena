using AutoMapper;
using Microsoft.AspNetCore.SignalR;
using Moq;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Hubs;
using QuizArena.Interfaces;
using QuizArena.Mappers;
using QuizArena.Models;
using QuizArena.Repositories;
using QuizArena.Services;
using Xunit;

namespace QuizArena.Tests;

/// <summary>
/// Phase 7.1 Room Battle lobby policy: host readiness, host transfer, waiting-room
/// quiz changes and match-scoped answer review. Uses isolated EF InMemory databases.
/// </summary>
public class RoomLifecycleTests
{
    private static IMapper CreateMapper() =>
        new MapperConfiguration(c => c.AddProfile<UserProfile>()).CreateMapper();

    private static RoomService CreateService(
        AppDbContext ctx,
        IHubContext<GameHub>? hub = null,
        IRoomGameService? gameService = null) =>
        new(new RoomRepository(ctx), new QuestionRepository(ctx),
            new PlayerAnswerRepository(ctx), new RoomMatchRepository(ctx),
            new QuizSetRepository(ctx),
            gameService ?? new Mock<IRoomGameService>().Object,
            CreateMapper(), hub ?? new Mock<IHubContext<GameHub>>().Object,
            new ActiveRoomGuard(ctx));

    private static void SeedLobbyRoom(AppDbContext ctx, int roomId = 71, int hostId = 1, int quizSetId = 10)
    {
        ctx.Users.AddRange(
            TestDataBuilders.CreateUser(1, "Host"),
            TestDataBuilders.CreateUser(2, "ReadyPlayer"),
            TestDataBuilders.CreateUser(3, "IdlePlayer"),
            TestDataBuilders.CreateUser(4, "Outsider"));
        ctx.QuizSets.Add(new QuizSet { Id = 10, CreatorId = 1, Title = "Host private set", IsPublic = false });
        ctx.QuizSets.Add(new QuizSet { Id = 11, CreatorId = 2, Title = "Other private set", IsPublic = false });
        ctx.QuizSets.Add(new QuizSet { Id = 12, CreatorId = 2, Title = "Public set", IsPublic = true });

        AddApprovedQuestions(ctx, quizSetId, 6);
        AddApprovedQuestions(ctx, 12, 6);

        ctx.Rooms.Add(new Room
        {
            Id = roomId,
            Title = "Test room",
            RoomCode = "ROOM71",
            HostId = hostId,
            QuizSetId = quizSetId,
            Status = "Waiting",
            QuestionCount = 5,
            TimePerQuestion = 30,
            MaxPlayers = 8,
            IsPublic = true
        });
        ctx.RoomPlayers.AddRange(
            new RoomPlayer { Id = 1, RoomId = roomId, UserId = 1, IsReady = true, JoinedAt = DateTime.UtcNow.AddMinutes(-3) },
            new RoomPlayer { Id = 2, RoomId = roomId, UserId = 2, IsReady = true, JoinedAt = DateTime.UtcNow.AddMinutes(-2) },
            new RoomPlayer { Id = 3, RoomId = roomId, UserId = 3, IsReady = false, JoinedAt = DateTime.UtcNow.AddMinutes(-1) });
        ctx.SaveChanges();
    }

    private static void AddApprovedQuestions(AppDbContext ctx, int quizSetId, int count)
    {
        var startId = ctx.Questions.Any() ? ctx.Questions.Max(q => q.Id) + 1 : 2000 + quizSetId * 100;
        for (var i = 0; i < count; i++)
        {
            var question = TestDataBuilders.CreateQuestion(startId + i, 1, 1, $"Approved {quizSetId}-{i}");
            question.QuizSetId = quizSetId;
            question.IsApproved = true;
            ctx.Questions.Add(question);
        }
        ctx.SaveChanges();
    }

    [Fact]
    public async Task GetRoomById_IncludesQuizSetTitle()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        SeedLobbyRoom(ctx);

        var room = await CreateService(ctx).GetRoomAsync(71);

        Assert.Equal(10, room.QuizSetId);
        Assert.Equal("Host private set", room.QuizSetTitle);
    }

    [Fact]
    public async Task TransferHost_SetsNewHostReady_FormerHostNotReady_OthersPreserved()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        SeedLobbyRoom(ctx);
        var (hub, capture) = TestHelpers.CreateMockGameHub();
        var service = CreateService(ctx, hub.Object);

        var dto = await service.TransferHostAsync(71, 1, 2);

        Assert.Equal(2, dto.HostId);
        var players = ctx.RoomPlayers.Where(p => p.RoomId == 71).OrderBy(p => p.Id).ToList();
        Assert.False(players.Single(p => p.UserId == 1).IsReady);
        Assert.True(players.Single(p => p.UserId == 2).IsReady);
        Assert.False(players.Single(p => p.UserId == 3).IsReady);
        Assert.Contains(capture.Messages, m => m.Method == "RoomUpdated");
        Assert.Contains(capture.Messages, m => m.Method == "HostChanged");
    }

    [Fact]
    public async Task ToggleReady_HostCannotUnready_ButOrdinaryPlayerCanToggle()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        SeedLobbyRoom(ctx);
        var (hub, _) = TestHelpers.CreateMockGameHub();
        var service = CreateService(ctx, hub.Object);

        await Assert.ThrowsAsync<ValidException>(() => service.ToggleReadyAsync(71, 1, false));

        await service.ToggleReadyAsync(71, 3, true);
        Assert.True(ctx.RoomPlayers.Single(p => p.RoomId == 71 && p.UserId == 3).IsReady);

        await service.ToggleReadyAsync(71, 3, false);
        Assert.False(ctx.RoomPlayers.Single(p => p.RoomId == 71 && p.UserId == 3).IsReady);

        // Host calls with isReady=true still end in Ready.
        await service.ToggleReadyAsync(71, 1, true);
        Assert.True(ctx.RoomPlayers.Single(p => p.RoomId == 71 && p.UserId == 1).IsReady);
    }

    [Fact]
    public async Task UpdateSettings_RejectsQuizNotOwnedByHost_AndPreservesSettings()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        SeedLobbyRoom(ctx);
        var service = CreateService(ctx);

        await Assert.ThrowsAsync<UnauthorizedException>(() =>
            service.UpdateRoomSettingsAsync(71, 1, new UpdateRoomSettingsDto { QuizSetId = 11 }));

        var room = ctx.Rooms.Single(r => r.Id == 71);
        Assert.Equal(10, room.QuizSetId);
        Assert.True(ctx.RoomPlayers.Single(p => p.RoomId == 71 && p.UserId == 2).IsReady);
    }

    [Fact]
    public async Task UpdateSettings_RejectsApprovedPoolShortfall_AndPreservesSettings()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        SeedLobbyRoom(ctx);
        ctx.QuizSets.Add(new QuizSet { Id = 13, CreatorId = 1, Title = "Tiny private set", IsPublic = false });
        AddApprovedQuestions(ctx, 13, 2);
        var service = CreateService(ctx);

        await Assert.ThrowsAsync<ValidException>(() =>
            service.UpdateRoomSettingsAsync(71, 1, new UpdateRoomSettingsDto
            {
                QuizSetId = 13,
                QuestionCount = 10,
                TimePerQuestion = 30
            }));

        var room = ctx.Rooms.Single(r => r.Id == 71);
        Assert.Equal(10, room.QuizSetId);
        Assert.Equal(5, room.QuestionCount);
        Assert.True(ctx.RoomPlayers.Single(p => p.RoomId == 71 && p.UserId == 2).IsReady);
    }

    [Fact]
    public async Task UpdateSettings_MeaningfulChange_ResetsOrdinaryReadiness_AndBroadcasts()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        SeedLobbyRoom(ctx);
        var (hub, capture) = TestHelpers.CreateMockGameHub();
        var service = CreateService(ctx, hub.Object);

        var dto = await service.UpdateRoomSettingsAsync(71, 1, new UpdateRoomSettingsDto
        {
            QuizSetId = 12,
            QuestionCount = 6,
            TimePerQuestion = 20
        });

        Assert.Equal(12, dto.QuizSetId);
        Assert.Equal("Public set", dto.QuizSetTitle);
        Assert.Equal(6, dto.QuestionCount);
        Assert.Equal(20, dto.TimePerQuestion);

        Assert.True(ctx.RoomPlayers.Single(p => p.RoomId == 71 && p.UserId == 1).IsReady);
        Assert.False(ctx.RoomPlayers.Single(p => p.RoomId == 71 && p.UserId == 2).IsReady);
        Assert.False(ctx.RoomPlayers.Single(p => p.RoomId == 71 && p.UserId == 3).IsReady);

        var broadcast = capture.Messages.Single(m => m.Method == "RoomUpdated");
        var payload = Assert.IsType<RoomDto>(broadcast.Arg);
        Assert.Equal(12, payload.QuizSetId);
        Assert.Equal("Public set", payload.QuizSetTitle);
    }

    [Fact]
    public async Task UpdateSettings_NoOp_DoesNotResetReadiness_OrBroadcast()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        SeedLobbyRoom(ctx);
        var (hub, capture) = TestHelpers.CreateMockGameHub();
        var service = CreateService(ctx, hub.Object);

        await service.UpdateRoomSettingsAsync(71, 1, new UpdateRoomSettingsDto
        {
            QuizSetId = 10,
            QuestionCount = 5,
            TimePerQuestion = 30
        });

        Assert.True(ctx.RoomPlayers.Single(p => p.RoomId == 71 && p.UserId == 2).IsReady);
        Assert.DoesNotContain(capture.Messages, m => m.Method == "RoomUpdated");
    }

    [Fact]
    public async Task StartGame_RequiresOrdinaryPlayersReady_ButNeverTheHostRow()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.AddRange(
            TestDataBuilders.CreateUser(1, "Host"),
            TestDataBuilders.CreateUser(2, "Player"));
        ctx.QuizSets.Add(new QuizSet { Id = 10, CreatorId = 1, Title = "Host private set", IsPublic = false });
        AddApprovedQuestions(ctx, 10, 5);
        ctx.Rooms.Add(new Room
        {
            Id = 72, Title = "Start room", RoomCode = "ROOM72", HostId = 1, QuizSetId = 10,
            Status = "Waiting", QuestionCount = 5, TimePerQuestion = 30
        });
        // Deliberately inconsistent host row: host not ready, player ready.
        ctx.RoomPlayers.AddRange(
            new RoomPlayer { Id = 1, RoomId = 72, UserId = 1, IsReady = false },
            new RoomPlayer { Id = 2, RoomId = 72, UserId = 2, IsReady = true });
        await ctx.SaveChangesAsync();

        var game = new Mock<IRoomGameService>();
        game.Setup(g => g.StartMatchAsync(It.IsAny<int>(), It.IsAny<int>()))
            .ReturnsAsync(new MatchStartResultDto { RoomId = 72, MatchId = Guid.NewGuid() });
        var service = CreateService(ctx, gameService: game.Object);

        await service.StartGameAsync(72, 1);

        game.Verify(g => g.StartMatchAsync(72, 1), Times.Once);
        Assert.True(ctx.RoomPlayers.Single(p => p.RoomId == 72 && p.UserId == 1).IsReady);
    }

    [Fact]
    public async Task StartGame_BlocksWhenOrdinaryPlayerNotReady()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        SeedLobbyRoom(ctx);
        var game = new Mock<IRoomGameService>();
        var service = CreateService(ctx, gameService: game.Object);

        await Assert.ThrowsAsync<ValidException>(() => service.StartGameAsync(71, 1));
        game.Verify(g => g.StartMatchAsync(It.IsAny<int>(), It.IsAny<int>()), Times.Never);
    }

    [Fact]
    public async Task GetMyAnswers_IsScopedToTheRequestedCompletedMatch()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        SeedLobbyRoom(ctx);
        var service = CreateService(ctx);

        var olderMatch = new RoomMatch
        {
            Id = Guid.NewGuid(), RoomId = 71, QuizSetId = 10, Status = "Finished",
            StartedAt = DateTime.UtcNow.AddMinutes(-20), EndedAt = DateTime.UtcNow.AddMinutes(-18),
            QuestionCount = 1, TimePerQuestion = 30
        };
        var newerMatch = new RoomMatch
        {
            Id = Guid.NewGuid(), RoomId = 71, QuizSetId = 10, Status = "Finished",
            StartedAt = DateTime.UtcNow.AddMinutes(-10), EndedAt = DateTime.UtcNow.AddMinutes(-8),
            QuestionCount = 1, TimePerQuestion = 30
        };
        ctx.RoomMatches.AddRange(olderMatch, newerMatch);
        ctx.RoomQuestions.AddRange(
            BuildFrozenQuestion(olderMatch.Id, 100, "Older question?"),
            BuildFrozenQuestion(newerMatch.Id, 101, "Newer question?"));
        ctx.PlayerAnswers.AddRange(
            new PlayerAnswer
            {
                Id = 1, RoomId = 71, MatchId = olderMatch.Id, UserId = 1, QuestionId = 100,
                QuestionIndex = 0, ChosenOptionKey = "B", ChosenOptionKeys = "B",
                IsCorrect = false, AnswerStatus = "Answered", PointsAwarded = 0
            },
            new PlayerAnswer
            {
                Id = 2, RoomId = 71, MatchId = newerMatch.Id, UserId = 1, QuestionId = 101,
                QuestionIndex = 0, ChosenOptionKey = "A", ChosenOptionKeys = "A",
                IsCorrect = true, AnswerStatus = "Answered", PointsAwarded = 120
            },
            // Another player's answer in the same older match must never leak.
            new PlayerAnswer
            {
                Id = 3, RoomId = 71, MatchId = olderMatch.Id, UserId = 2, QuestionId = 100,
                QuestionIndex = 0, ChosenOptionKey = "A", ChosenOptionKeys = "A",
                IsCorrect = true, AnswerStatus = "Answered", PointsAwarded = 150
            });
        await ctx.SaveChangesAsync();

        var older = await service.GetMyAnswersAsync(71, 1, olderMatch.Id);
        var only = Assert.Single(older);
        Assert.Equal(100, only.QuestionId);
        Assert.Equal("Older question?", only.QuestionText);
        Assert.Equal(new[] { "B" }, only.ChosenOptionKeys);
        Assert.Equal(new[] { "A" }, only.CorrectOptionKeys);
        Assert.False(only.IsCorrect);
        Assert.Equal(0, only.PointsAwarded);
        Assert.Equal(4, only.AllOptions.Count);

        var newer = await service.GetMyAnswersAsync(71, 1, newerMatch.Id);
        var newerOnly = Assert.Single(newer);
        Assert.Equal(101, newerOnly.QuestionId);
        Assert.Equal(120, newerOnly.PointsAwarded);

        // No matchId means latest completed match.
        var latest = await service.GetMyAnswersAsync(71, 1);
        Assert.Equal(101, Assert.Single(latest).QuestionId);
    }

    [Fact]
    public async Task GetMyAnswers_AllowsHistoricalParticipant_ButRejectsNonParticipant()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        SeedLobbyRoom(ctx);
        var service = CreateService(ctx);

        var match = new RoomMatch
        {
            Id = Guid.NewGuid(), RoomId = 71, QuizSetId = 10, Status = "Finished",
            StartedAt = DateTime.UtcNow.AddMinutes(-20), EndedAt = DateTime.UtcNow.AddMinutes(-18),
            QuestionCount = 1, TimePerQuestion = 30
        };
        ctx.RoomMatches.Add(match);
        ctx.RoomQuestions.Add(BuildFrozenQuestion(match.Id, 100, "Older question?"));
        // User 4 answered this match but is not a current room member.
        ctx.PlayerAnswers.Add(new PlayerAnswer
        {
            Id = 1, RoomId = 71, MatchId = match.Id, UserId = 4, QuestionId = 100,
            QuestionIndex = 0, ChosenOptionKey = "A", ChosenOptionKeys = "A",
            IsCorrect = true, AnswerStatus = "Answered", PointsAwarded = 150
        });
        await ctx.SaveChangesAsync();

        var historical = await service.GetMyAnswersAsync(71, 4, match.Id);
        Assert.Equal(150, Assert.Single(historical).PointsAwarded);

        // User 5 is neither a room member nor a participant in this match.
        ctx.Users.Add(TestDataBuilders.CreateUser(5, "Stranger"));
        await ctx.SaveChangesAsync();

        await Assert.ThrowsAsync<UnauthorizedException>(() =>
            service.GetMyAnswersAsync(71, 5, match.Id));
    }

    [Fact]
    public async Task GetMyAnswers_RejectsActiveMatch_AndUnknownMatch()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        SeedLobbyRoom(ctx);
        var service = CreateService(ctx);

        var active = new RoomMatch
        {
            Id = Guid.NewGuid(), RoomId = 71, QuizSetId = 10, Status = "Active",
            StartedAt = DateTime.UtcNow.AddMinutes(-1), QuestionCount = 1, TimePerQuestion = 30
        };
        ctx.RoomMatches.Add(active);
        ctx.RoomQuestions.Add(BuildFrozenQuestion(active.Id, 100, "Live question?"));
        await ctx.SaveChangesAsync();

        await Assert.ThrowsAsync<ValidException>(() => service.GetMyAnswersAsync(71, 1, active.Id));
        await Assert.ThrowsAsync<NotFoundException>(() => service.GetMyAnswersAsync(71, 1, Guid.NewGuid()));
    }

    private static RoomQuestion BuildFrozenQuestion(Guid matchId, int questionId, string text) => new()
    {
        MatchId = matchId,
        QuestionId = questionId,
        QuestionIndex = 0,
        QuestionText = text,
        ExplanationText = "Because A is correct.",
        QuestionType = "MultipleChoice",
        OptionsJson = RoomQuestionSnapshot.Serialize(new List<QuestionOption>
        {
            new() { Id = questionId * 10 + 1, Key = "A", Text = "Alpha", IsCorrect = true, DisplayOrder = 0 },
            new() { Id = questionId * 10 + 2, Key = "B", Text = "Beta", IsCorrect = false, DisplayOrder = 1 },
            new() { Id = questionId * 10 + 3, Key = "C", Text = "Gamma", IsCorrect = false, DisplayOrder = 2 },
            new() { Id = questionId * 10 + 4, Key = "D", Text = "Delta", IsCorrect = false, DisplayOrder = 3 }
        })
    };
}
