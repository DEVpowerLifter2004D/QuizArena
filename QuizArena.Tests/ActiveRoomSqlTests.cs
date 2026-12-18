using Microsoft.EntityFrameworkCore;
using QuizArena.Exceptions;
using QuizArena.Models;
using QuizArena.Repositories;
using Xunit;

namespace QuizArena.Tests;

/// <summary>
/// Phase 7.2 database-level proof: the SQL Server row lock on Users serializes
/// two separate DbContexts (two browsers / two backend processes), so only one
/// active participation can be committed. Runs only against the dedicated
/// disposable LocalDB used by the existing SQL hardening suite.
/// </summary>
[Collection("Hardening SQL")]
public class ActiveRoomSqlTests : HardeningSqlDatabase
{
    [HardeningSqlFact]
    public async Task ConcurrentEnter_OnlyOneParticipationWins()
    {
        Context.Users.Add(TestDataBuilders.CreateUser(1, "Racer"));
        Context.QuizSets.Add(new QuizSet { Id = 10, CreatorId = 1, Title = "Race set" });
        await Context.SaveChangesAsync();

        var first = Task.Run(async () =>
        {
            using var ctx = NewContext();
            var guard = new ActiveRoomGuard(ctx);

            await using var userLock = await guard.LockUsersAsync(new[] { 1 });
            await guard.EnsureCanEnterRoomAsync(1, null);

            var room = new Room
            {
                Title = "Race room",
                RoomCode = "RACE0001",
                HostId = 1,
                QuizSetId = 10,
                Status = "Waiting"
            };
            ctx.Rooms.Add(room);
            ctx.RoomPlayers.Add(new RoomPlayer { Room = room, UserId = 1, IsReady = true });
            await ctx.SaveChangesAsync();

            // Keep the transaction (and the user row lock) open so the second
            // request must wait instead of racing the check.
            await Task.Delay(500);
            await userLock.CommitAsync();
        });

        await Task.Delay(150);

        await Assert.ThrowsAsync<ActiveRoomConflictException>(async () =>
        {
            using var ctx = NewContext();
            var guard = new ActiveRoomGuard(ctx);

            await using var userLock = await guard.LockUsersAsync(new[] { 1 });
            await guard.EnsureCanEnterRoomAsync(1, null);
            await userLock.CommitAsync();
        });

        await first;

        Context.ChangeTracker.Clear();
        Assert.Equal(1, await Context.Rooms.CountAsync(r => r.HostId == 1));
        Assert.Equal(1, await Context.RoomPlayers.CountAsync(p => p.UserId == 1));
    }
}
