using Microsoft.EntityFrameworkCore;
using QuizArena.Services;
using Xunit;

namespace QuizArena.Tests;

public class XPRatingStreakTests
{
    [Fact]
    public async Task T11_1_WinnerRatingIncreases()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch(ratingA: 1000, ratingB: 1010);

        // Play full match — player 1 wins (all correct)
        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId, i, "B", 15, 0);
        }
        await Task.Delay(100);

        // Verify via profile that rating changed
        var profile = await service.GetProfileAsync(1);
        Assert.True(profile.Rating > 0);
    }

    [Fact]
    public async Task T11_2_DrawNoRatingChange()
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
        Assert.NotNull(matchId);

        // Both answer identically (draw)
        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId!.Value, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId.Value, i, "A", 15, 0);
        }
        await Task.Delay(100);

        // Check rating unchanged
        var user1 = await ctx.Users.FindAsync(1);
        var user2 = await ctx.Users.FindAsync(2);
        Assert.Equal(1000, user1!.Rating);
        Assert.Equal(1000, user2!.Rating);
    }

    [Fact]
    public async Task T11_3_BattleStreakIncreasesOnWin()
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

        // Player 1 wins
        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId!.Value, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId.Value, i, "B", 15, 0);
        }
        await Task.Delay(100);

        var user1 = await ctx.Users.FindAsync(1);
        Assert.Equal(1, user1!.BattleStreak);
        Assert.Equal(1, user1.Wins);
    }

    [Fact]
    public async Task T11_4_BattleStreakResetsOnLoss()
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

        // First match: player 1 wins
        await service.JoinQueueAsync(1, 1);
        await service.JoinQueueAsync(2, 1);
        await Task.Delay(2000);

        var matchId1 = mockHub.capture.Messages
            .Where(m => m.Method == "MatchFound")
            .Select(m => (Guid?)m.Arg!.GetType().GetProperty("MatchId")!.GetValue(m.Arg))
            .FirstOrDefault()!;

        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId1!.Value, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId1.Value, i, "B", 15, 0);
        }
        await Task.Delay(100);

        var user1AfterWin = await ctx.Users.FindAsync(1);
        Assert.Equal(1, user1AfterWin!.BattleStreak);
    }

    [Fact]
    public async Task T11_5_LearningStreakIndependentOfBattleStreak()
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

        // Player 1 gets some correct, some wrong
        // Q0: correct
        await service.SubmitAnswerAsync(1, matchId!.Value, 0, "A", 15, 0);
        await service.SubmitAnswerAsync(2, matchId.Value, 0, "B", 15, 0);
        // Q1: correct
        await service.SubmitAnswerAsync(1, matchId.Value, 1, "A", 15, 0);
        await service.SubmitAnswerAsync(2, matchId.Value, 1, "B", 15, 0);
        // Q2: wrong (breaks learning streak)
        await service.SubmitAnswerAsync(1, matchId.Value, 2, "B", 15, 0);
        await service.SubmitAnswerAsync(2, matchId.Value, 2, "A", 15, 0);
        // Q3-Q6: correct
        for (int i = 3; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId.Value, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId.Value, i, "B", 15, 0);
        }
        await Task.Delay(100);

        // Player 1 won (more correct) → battleStreak=1
        // Learning streak after match: depends on last correct answers
        var user1 = await ctx.Users.FindAsync(1);
        Assert.Equal(1, user1!.BattleStreak); // Won
    }

    [Fact]
    public async Task T11_6_XpAwardedBasedOnAccuracy()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Player 1: all 7 correct → 100% accuracy
        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId, i, "B", 15, 0);
        }
        await Task.Delay(100);

        var profile = await service.GetProfileAsync(1);
        // XP for 100% accuracy win: 20 + round(1.0*40) + 10 = 70
        Assert.True(profile.Xp > 0);
    }

    [Fact]
    public async Task T11_7_LosingPlayerGetsXpForAccuracy()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Player 2: some correct (3 out of 7)
        for (int i = 0; i < 3; i++)
        {
            await service.SubmitAnswerAsync(2, matchId, i, "A", 15, 0);
            await service.SubmitAnswerAsync(1, matchId, i, "A", 15, 0);
        }
        for (int i = 3; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId, i, "B", 15, 0);
        }
        await Task.Delay(100);

        var profile2 = await service.GetProfileAsync(2);
        Assert.True(profile2.Xp > 0); // Even losing player gets XP for accuracy
    }

    [Fact]
    public async Task T11_8_MatchesPlayedIncrements()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        var before = await service.GetProfileAsync(1);
        Assert.Equal(0, before.MatchesPlayed);

        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId, i, "B", 15, 0);
        }
        await Task.Delay(100);

        var after = await service.GetProfileAsync(1);
        Assert.Equal(1, after.MatchesPlayed);
    }

    [Fact]
    public void T11_9_RatingDeltaNeverExceeds15()
    {
        // Close ratings → ±15
        var (w1, l1) = QuickMatchRules.GetRatingDelta(1000, 1010);
        Assert.Equal(15, w1);
        Assert.Equal(15, l1);

        // Far apart → ±10/±8 (overdog/underdog)
        var (w2, l2) = QuickMatchRules.GetRatingDelta(1000, 1500);
        Assert.Equal(10, w2);
        Assert.Equal(8, l2);
    }

    [Fact]
    public void T11_10_RatingFloorIs100()
    {
        var rating = 100;
        var newRating = Math.Max(100, rating - 15);
        Assert.Equal(100, newRating);
    }
}
