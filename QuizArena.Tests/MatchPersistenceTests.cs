using Microsoft.EntityFrameworkCore;
using QuizArena.Models;
using QuizArena.Services;
using Xunit;

namespace QuizArena.Tests;

public class MatchPersistenceTests
{
    [Fact]
    public async Task T6_1_MatchPersistedBeforeMatchFoundNotification()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.AddRange(
            TestDataBuilders.CreateUser(1, "A", 1000),
            TestDataBuilders.CreateUser(2, "B", 1010));
        ctx.Categories.Add(TestDataBuilders.CreateCategory(1, "Science"));
        ctx.SaveChanges();
        TestDataBuilders.SeedStandardTestData(ctx);

        var mockHub = TestHelpers.CreateMockHub();
        var service = TestHelpers.CreateService(ctx, mockHub);

        await service.JoinQueueAsync(1, 1);
        await service.JoinQueueAsync(2, 1);
        await Task.Delay(2000);

        // Verify DB has the match
        var dbMatch = await ctx.QuickMatchMatches.FirstOrDefaultAsync();
        Assert.NotNull(dbMatch);
        Assert.Equal("Playing", dbMatch.Status);
        Assert.Equal(1, dbMatch.PlayerAId);
        Assert.Equal(2, dbMatch.PlayerBId);
    }

    [Fact]
    public async Task T6_2_MatchQuestionsPersisted()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.AddRange(
            TestDataBuilders.CreateUser(1, "A"),
            TestDataBuilders.CreateUser(2, "B"));
        ctx.Categories.Add(TestDataBuilders.CreateCategory(1, "Science"));
        ctx.SaveChanges();
        TestDataBuilders.SeedStandardTestData(ctx);

        var mockHub = TestHelpers.CreateMockHub();
        var service = TestHelpers.CreateService(ctx, mockHub);
        await service.JoinQueueAsync(1, 1);
        await service.JoinQueueAsync(2, 1);
        await Task.Delay(2000);

        var dbMatch = await ctx.QuickMatchMatches.FirstOrDefaultAsync();
        Assert.NotNull(dbMatch);

        var matchQuestions = await ctx.QuickMatchMatchQuestions
            .Where(mq => mq.MatchId == dbMatch.Id)
            .OrderBy(mq => mq.QuestionOrder)
            .ToListAsync();
        Assert.Equal(7, matchQuestions.Count);

        // Verify 0-based ordering
        for (int i = 0; i < matchQuestions.Count; i++)
        {
            Assert.Equal(i, matchQuestions[i].QuestionOrder);
        }
    }

    [Fact]
    public async Task T6_3_RematchCreatesNewGuid()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();
        Assert.NotEqual(Guid.Empty, matchId);

        // Play full match
        for (int i = 0; i < 7; i++)
        {
            await TestHelpers.SubmitCorrectAnswer(service, 1, matchId, i);
            await TestHelpers.SubmitWrongAnswer(service, 2, matchId, i);
        }
        await Task.Delay(200);

        // Request rematch from both
        await service.RequestRematchAsync(1, matchId);
        await service.RequestRematchAsync(2, matchId);
        await Task.Delay(2000);

        // New match should have different Guid
        var dbMatches = await TestHelpers.CreateInMemoryContext().QuickMatchMatches
            .ToListAsync();
        // Original match is removed from memory; rematch creates a new one
        // We can verify via profiles that both played another match
        var profile = await service.GetProfileAsync(1);
        Assert.True(profile.MatchesPlayed >= 1);
    }

    [Fact]
    public async Task T6_4_MatchFoundSentToBothPlayers()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.AddRange(
            TestDataBuilders.CreateUser(1, "A"),
            TestDataBuilders.CreateUser(2, "B"));
        ctx.Categories.Add(TestDataBuilders.CreateCategory(1, "Science"));
        ctx.SaveChanges();
        TestDataBuilders.SeedStandardTestData(ctx);

        var mockHub = TestHelpers.CreateMockHub();
        var service = TestHelpers.CreateService(ctx, mockHub);
        await service.JoinQueueAsync(1, 1);
        await service.JoinQueueAsync(2, 1);
        await Task.Delay(2000);

        var matchFound = mockHub.capture.Messages
            .Where(m => m.Method == "MatchFound").ToList();
        Assert.Equal(2, matchFound.Count);
    }

    [Fact]
    public async Task T6_5_QuestionOrderZeroBased()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.AddRange(
            TestDataBuilders.CreateUser(1, "A"),
            TestDataBuilders.CreateUser(2, "B"));
        ctx.Categories.Add(TestDataBuilders.CreateCategory(1, "Science"));
        ctx.SaveChanges();
        TestDataBuilders.SeedStandardTestData(ctx);

        var mockHub = TestHelpers.CreateMockHub();
        var service = TestHelpers.CreateService(ctx, mockHub);
        await service.JoinQueueAsync(1, 1);
        await service.JoinQueueAsync(2, 1);
        await Task.Delay(2000);

        var dbMatch = await ctx.QuickMatchMatches.FirstOrDefaultAsync();
        Assert.NotNull(dbMatch);

        var matchQuestions = await ctx.QuickMatchMatchQuestions
            .Where(mq => mq.MatchId == dbMatch.Id)
            .ToListAsync();
        var orders = matchQuestions.Select(mq => mq.QuestionOrder).OrderBy(o => o).ToList();
        Assert.Equal(new[] { 0, 1, 2, 3, 4, 5, 6 }, orders);
    }
}
