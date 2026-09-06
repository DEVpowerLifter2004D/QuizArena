using Microsoft.EntityFrameworkCore;
using QuizArena.Services;
using Xunit;

namespace QuizArena.Tests;

public class FinalQuestionFinishTests
{
    [Fact]
    public async Task T15_1_MatchFinishesAfterAllQuestions()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId, i, "B", 15, 0);
        }
        await Task.Delay(100);

        var profile = await service.GetProfileAsync(1);
        Assert.Equal(1, profile.MatchesPlayed);
    }

    [Fact]
    public async Task T15_2_MatchResultSentToBothPlayers()
    {
        var (service, matchId, capture) = await TestHelpers.CreateMatch();

        capture.Messages.Clear();
        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId, i, "B", 15, 0);
        }
        await Task.Delay(200);

        var matchResults = capture.Messages
            .Where(m => m.Method == "MatchResult").ToList();
        Assert.Equal(2, matchResults.Count); // Both players get result
    }

    [Fact]
    public async Task T15_3_WinnerGetsWonTrue()
    {
        var (service, matchId, capture) = await TestHelpers.CreateMatch();

        capture.Messages.Clear();
        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId, i, "B", 15, 0);
        }
        await Task.Delay(200);

        var resultForP1 = capture.Messages
            .Where(m => m.Method == "MatchResult")
            .Select(m => m.Arg)
            .FirstOrDefault();

        Assert.NotNull(resultForP1);
        var wonProp = resultForP1!.GetType().GetProperty("Won");
        Assert.NotNull(wonProp);
        Assert.Equal(true, wonProp.GetValue(resultForP1));
    }

    [Fact]
    public async Task T15_4_DrawWhenSameScore()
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

        var matchId = mockHub.capture.Messages
            .Where(m => m.Method == "MatchFound")
            .Select(m => (Guid?)m.Arg!.GetType().GetProperty("MatchId")!.GetValue(m.Arg))
            .FirstOrDefault()!;

        // Both answer identically
        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId!.Value, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId.Value, i, "A", 15, 0);
        }
        await Task.Delay(200);

        var resultForP1 = mockHub.capture.Messages
            .Where(m => m.Method == "MatchResult")
            .Select(m => m.Arg)
            .FirstOrDefault();

        Assert.NotNull(resultForP1);
        var drawProp = resultForP1!.GetType().GetProperty("Draw");
        Assert.NotNull(drawProp);
        Assert.Equal(true, drawProp.GetValue(resultForP1));
    }

    [Fact]
    public async Task T15_5_RatingDeltaApplied()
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

        // Player 1 wins
        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId!.Value, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId.Value, i, "B", 15, 0);
        }
        await Task.Delay(100);

        var user1 = await ctx.Users.FindAsync(1);
        var user2 = await ctx.Users.FindAsync(2);
        Assert.True(user1!.Rating > 1000);
        Assert.True(user2!.Rating < 1000);
    }

    [Fact]
    public async Task T15_6_DrawRatingDeltaIsZero()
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

        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId!.Value, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId.Value, i, "A", 15, 0);
        }
        await Task.Delay(100);

        var user1 = await ctx.Users.FindAsync(1);
        Assert.Equal(1000, user1!.Rating);
    }

    [Fact]
    public async Task T15_7_RematchAllowedAfterFinish()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId, i, "B", 15, 0);
        }
        await Task.Delay(100);

        // Rematch should work after match finished
        await service.RequestRematchAsync(1, matchId);
        await service.RequestRematchAsync(2, matchId);
        await Task.Delay(2000);

        var profile = await service.GetProfileAsync(1);
        Assert.Equal(1, profile.MatchesPlayed);
    }
}
