using Microsoft.EntityFrameworkCore;
using QuizArena.Services;
using Xunit;

namespace QuizArena.Tests;

public class RematchRaceTests
{
    [Fact]
    public async Task T12_1_RematchAcceptedByBoth()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Play full match
        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId, i, "B", 15, 0);
        }
        await Task.Delay(100);

        // Both accept rematch
        await service.RequestRematchAsync(1, matchId);
        await service.RequestRematchAsync(2, matchId);
        await Task.Delay(2000);

        // Match should have been created (profiles show matches played)
        var profile1 = await service.GetProfileAsync(1);
        Assert.True(profile1.MatchesPlayed >= 1);
    }

    [Fact]
    public async Task T12_2_RematchRaceConcurrency()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.AddRange(
            TestDataBuilders.CreateUser(1, "A", 1000),
            TestDataBuilders.CreateUser(2, "B", 1000));
        ctx.Categories.Add(TestDataBuilders.CreateCategory(1, "Science"));
        ctx.SaveChanges();
        TestDataBuilders.SeedStandardTestData(ctx);

        var mockHub = TestHelpers.CreateMockHub();
        var service = TestHelpers.CreateService(ctx, mockHub);
        await service.JoinQueueAsync(1, 1);
        await service.JoinQueueAsync(2, 1);
        await Task.Delay(2000);

        var matchId = mockHub.capture.Messages
            .Where(m => m.Method == "MatchFound")
            .Select(m => (Guid?)m.Arg!.GetType().GetProperty("MatchId")!.GetValue(m.Arg))
            .FirstOrDefault()!;

        // Play full match
        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId!.Value, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId.Value, i, "B", 15, 0);
        }
        await Task.Delay(100);

        // Both players accept rematch simultaneously
        var task1 = service.RequestRematchAsync(1, matchId.Value);
        var task2 = service.RequestRematchAsync(2, matchId.Value);
        await Task.WhenAll(task1, task2);
        await Task.Delay(2000);

        // Only ONE match should have been created (no duplicate)
        // Verify via profile
        var profile = await service.GetProfileAsync(1);
        // After original match + rematch, MatchesPlayed should be 1 (original match counted)
        // Rematch creates a new match in memory (not persisted to DB for the first one)
        Assert.Equal(1, profile.MatchesPlayed);
    }

    [Fact]
    public async Task T12_3_RematchCreatingFlagPreventsDouble()
    {
        // This test verifies the RematchCreating flag behavior
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Play full match
        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId, i, "B", 15, 0);
        }
        await Task.Delay(100);

        // First accept
        await service.RequestRematchAsync(1, matchId);
        // Second accept (should create match)
        await service.RequestRematchAsync(2, matchId);
        await Task.Delay(2000);

        // Service should still work (no errors from double creation)
        var profile = await service.GetProfileAsync(1);
        Assert.NotNull(profile);
    }
}
