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
/// Phase 7.2: ONE USER — ONE ACTIVE ROOM — ONE ACTIVE MATCH.
/// InMemory covers the business rules and lifecycle; the SQL Server row-lock
/// test lives in ActiveRoomSqlTests and only runs on the dedicated LocalDB.
/// </summary>
public class RoomExclusivityTests
{
    private static IMapper CreateMapper() =>
        new MapperConfiguration(c => c.AddProfile<UserProfile>()).CreateMapper();

    private sealed record Lobby(AppDbContext Ctx, RoomService Service, SignalRCapture Capture);

    private static async Task<Lobby> CreateLobbyAsync()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Categories.Add(TestDataBuilders.CreateCategory(1, "Science"));
        ctx.Users.AddRange(
            TestDataBuilders.CreateUser(1, "UserA"),
            TestDataBuilders.CreateUser(2, "UserB"),
            TestDataBuilders.CreateUser(3, "UserC"));
        ctx.QuizSets.AddRange(
            new QuizSet { Id = 10, CreatorId = 1, Title = "A private set", IsPublic = false },
            new QuizSet { Id = 11, CreatorId = 2, Title = "B private set", IsPublic = false },
            new QuizSet { Id = 12, CreatorId = 2, Title = "Public set", IsPublic = true });

        var id = 1000;
        foreach (var quizSetId in new[] { 10, 11, 12 })
        {
            for (var i = 0; i < 6; i++)
            {
                var question = TestDataBuilders.CreateQuestion(id++, 1, 1, $"Approved {quizSetId}-{i}");
                question.QuizSetId = quizSetId;
                question.IsApproved = true;
                ctx.Questions.Add(question);
            }
        }

        await ctx.SaveChangesAsync();

        var (hub, capture) = TestHelpers.CreateMockGameHub();
        var service = new RoomService(
            new RoomRepository(ctx), new QuestionRepository(ctx),
            new PlayerAnswerRepository(ctx), new RoomMatchRepository(ctx),
            new QuizSetRepository(ctx),
            new Mock<IRoomGameService>().Object, CreateMapper(), hub.Object,
            new ActiveRoomGuard(ctx));

        return new Lobby(ctx, service, capture);
    }

    private static CreateRoomRequestDto RoomRequest(string title, int quizSetId = 10) => new()
    {
        Title = title,
        QuizSetId = quizSetId,
        QuestionCount = 5,
        TimePerQuestion = 30,
        MaxPlayers = 8,
        IsPublic = true,
        GameMode = "Casual"
    };

    // Scenario A + E (sequential invariant): a second room is rejected and
    // no orphan room row is left behind.
    [Fact]
    public async Task DuplicateCreate_IsRejected_AndLeavesNoOrphanRoom()
    {
        var lobby = await CreateLobbyAsync();
        var first = await lobby.Service.CreateRoomAsync(RoomRequest("Room X"), 1);

        await Assert.ThrowsAsync<ActiveRoomConflictException>(() =>
            lobby.Service.CreateRoomAsync(RoomRequest("Room Y"), 1));

        Assert.Equal(1, lobby.Ctx.Rooms.Count());
        Assert.Equal(1, lobby.Ctx.RoomPlayers.Count(p => p.UserId == 1));
        Assert.Equal(first.Id, lobby.Ctx.Rooms.Single().Id);
    }

    // Scenario B: joining another room while active is rejected and the
    // existing membership is untouched.
    [Fact]
    public async Task JoinAnotherRoom_IsRejected_MembershipUnchanged()
    {
        var lobby = await CreateLobbyAsync();
        var roomX = await lobby.Service.CreateRoomAsync(RoomRequest("Room X"), 1);
        var roomY = await lobby.Service.CreateRoomAsync(RoomRequest("Room Y", 11), 2);

        await Assert.ThrowsAsync<ActiveRoomConflictException>(() =>
            lobby.Service.JoinRoomAsync(roomY.RoomCode, 1));

        var membership = lobby.Ctx.RoomPlayers.Single(p => p.UserId == 1);
        Assert.Equal(roomX.Id, membership.RoomId);
    }

    // Scenario D: same room from another browser recovers the same identity.
    [Fact]
    public async Task RejoinSameRoom_RecoversPlayer_WithoutDuplicateOrExtraPowerUps()
    {
        var lobby = await CreateLobbyAsync();
        var room = await lobby.Service.CreateRoomAsync(RoomRequest("Room X"), 1);
        var player = lobby.Ctx.RoomPlayers.Single(p => p.UserId == 1);
        player.Score = 420;
        player.FiftyFiftyUsed = true;
        await lobby.Ctx.SaveChangesAsync();

        var recovered = await lobby.Service.JoinRoomAsync(room.RoomCode, 1);

        Assert.Equal(room.Id, recovered.Id);
        Assert.Single(lobby.Ctx.RoomPlayers.Where(p => p.UserId == 1));
        var reloaded = lobby.Ctx.RoomPlayers.Single(p => p.UserId == 1);
        Assert.Equal(420, reloaded.Score);
        Assert.True(reloaded.FiftyFiftyUsed);
    }

    // Scenario F: a completed match releases participation; history stays.
    [Fact]
    public async Task FinishedMatch_ReleasesUser_ForANewRoom_WithoutLosingHistory()
    {
        var lobby = await CreateLobbyAsync();
        var oldRoom = await lobby.Service.CreateRoomAsync(RoomRequest("Finished room"), 1);
        var dbRoom = lobby.Ctx.Rooms.Single(r => r.Id == oldRoom.Id);
        dbRoom.Status = "Finished";
        dbRoom.EndedAt = DateTime.UtcNow;
        await lobby.Ctx.SaveChangesAsync();

        var newRoom = await lobby.Service.CreateRoomAsync(RoomRequest("New room"), 1);

        Assert.NotEqual(oldRoom.Id, newRoom.Id);
        // Historical membership and results endpoints remain available.
        var results = await lobby.Service.GetResultsAsync(oldRoom.Id, 1);
        Assert.NotNull(results);
        var review = await lobby.Service.GetMyAnswersAsync(oldRoom.Id, 1);
        Assert.Empty(review);
    }

    // Scenario G: explicit leave releases; temporary disconnect does not.
    [Fact]
    public async Task LeaveWaitingRoom_Releases_ButDisconnectDuringMatchDoesNot()
    {
        var lobby = await CreateLobbyAsync();
        var roomX = await lobby.Service.CreateRoomAsync(RoomRequest("Room X"), 1);
        await lobby.Service.LeaveRoomAsync(roomX.Id, 1);

        // X had no other players and is now closed; A may create again.
        var roomY = await lobby.Service.CreateRoomAsync(RoomRequest("Room Y"), 1);
        Assert.NotEqual(roomX.Id, roomY.Id);

        // A is now in Y; simulate a live match where A is merely disconnected.
        var dbRoom = lobby.Ctx.Rooms.Single(r => r.Id == roomY.Id);
        dbRoom.Status = "Playing";
        var player = lobby.Ctx.RoomPlayers.Single(p => p.UserId == 1);
        player.ConnectionStatus = "Reconnecting";
        await lobby.Ctx.SaveChangesAsync();

        var roomZ = new Room
        {
            Id = 999, Title = "Room Z", RoomCode = "ROOMZ999", HostId = 2, QuizSetId = 11, Status = "Waiting"
        };
        lobby.Ctx.Rooms.Add(roomZ);
        await lobby.Ctx.SaveChangesAsync();

        await Assert.ThrowsAsync<ActiveRoomConflictException>(() =>
            lobby.Service.JoinRoomAsync(roomZ.RoomCode, 1));

        // Once the match reaches a terminal state the claim is released.
        dbRoom.Status = "Finished";
        await lobby.Ctx.SaveChangesAsync();
        var joined = await lobby.Service.JoinRoomAsync(roomZ.RoomCode, 1);
        Assert.Equal(roomZ.Id, joined.Id);
    }

    // Scenario H: resetting an old room never reactivates a user who moved on.
    [Fact]
    public async Task Reset_IsRejected_WhenMemberJoinedAnotherRoom_ThenKickAllowsReplay()
    {
        var lobby = await CreateLobbyAsync();
        var roomX = await lobby.Service.CreateRoomAsync(RoomRequest("Room X"), 1);
        await lobby.Service.JoinRoomAsync(roomX.RoomCode, 2);
        var dbRoom = lobby.Ctx.Rooms.Single(r => r.Id == roomX.Id);
        dbRoom.Status = "Finished";
        await lobby.Ctx.SaveChangesAsync();

        var roomY = await lobby.Service.CreateRoomAsync(RoomRequest("Room Y", 11), 2);

        var error = await Assert.ThrowsAsync<ConflictException>(() => lobby.Service.ResetRoomAsync(roomX.Id, 1));
        Assert.Contains("UserB", error.Message);
        Assert.Equal("Finished", lobby.Ctx.Rooms.Single(r => r.Id == roomX.Id).Status);

        // The host removes the player who moved on, then replays safely.
        await lobby.Service.KickPlayerAsync(roomX.Id, 1, 2);
        var reset = await lobby.Service.ResetRoomAsync(roomX.Id, 1);
        Assert.Equal("Waiting", reset.Status);
        Assert.Equal(roomY.Id, lobby.Ctx.RoomPlayers.Single(p => p.UserId == 2).RoomId);
    }

    // Scenario C/I at the guard level: every participant is checked.
    [Fact]
    public async Task FindUsersActiveElsewhere_CoversAllParticipants_NotOnlyHost()
    {
        var lobby = await CreateLobbyAsync();
        var roomX = await lobby.Service.CreateRoomAsync(RoomRequest("Room X"), 1);
        await lobby.Service.JoinRoomAsync(roomX.RoomCode, 2);
        var roomY = await lobby.Service.CreateRoomAsync(RoomRequest("Room Y", 12), 3);

        var guard = new ActiveRoomGuard(lobby.Ctx);
        var conflicting = await guard.FindUsersActiveElsewhereAsync(
            roomX.Id, new[] { 1, 2, 3 });

        Assert.Equal(new[] { 3 }, conflicting);
        Assert.NotEqual(roomY.Id, roomX.Id);
    }

    [Fact]
    public async Task ActiveRoom_ReportsLiveRoomFirst_AndFlagsLegacyConflicts()
    {
        var lobby = await CreateLobbyAsync();
        var waiting = await lobby.Service.CreateRoomAsync(RoomRequest("Waiting room"), 1);

        // Legacy inconsistent data: the same user is also attached to a second
        // active room. It is reported, never silently terminated.
        var legacy = new Room
        {
            Id = 500, Title = "Legacy room", RoomCode = "LEGACY50", HostId = 2, QuizSetId = 11, Status = "Playing"
        };
        lobby.Ctx.Rooms.Add(legacy);
        lobby.Ctx.RoomPlayers.Add(new RoomPlayer { RoomId = 500, UserId = 1, IsReady = true });
        await lobby.Ctx.SaveChangesAsync();

        var active = await lobby.Service.GetMyActiveRoomAsync(1);
        Assert.True(active.HasActiveRoom);
        Assert.Equal(500, active.RoomId);
        Assert.Equal("Playing", active.RoomStatus);
        Assert.Equal($"/battle/rooms/500/play", active.ResumePath);
        Assert.Contains(waiting.Id, active.ConflictingRoomIds);
    }

    [Fact]
    public async Task NoActiveRoom_ReturnsExplicitEmptyState()
    {
        var lobby = await CreateLobbyAsync();
        var active = await lobby.Service.GetMyActiveRoomAsync(3);
        Assert.False(active.HasActiveRoom);
        Assert.Null(active.RoomId);
    }
}
