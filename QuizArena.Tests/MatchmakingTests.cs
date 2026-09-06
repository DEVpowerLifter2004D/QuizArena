using QuizArena.Services;
using Xunit;

namespace QuizArena.Tests;

public class MatchmakingTests
{
    [Fact]
    public async Task T4_1_SameTopicCompatibleRating_CreatesMatch()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.AddRange(
            TestDataBuilders.CreateUser(1, "PlayerA", 1000),
            TestDataBuilders.CreateUser(2, "PlayerB", 1010));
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
    public async Task T4_2_DifferentTopics_NoMatch()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.AddRange(
            TestDataBuilders.CreateUser(1, "A"),
            TestDataBuilders.CreateUser(2, "B"));
        ctx.Categories.AddRange(
            TestDataBuilders.CreateCategory(1, "Science"),
            TestDataBuilders.CreateCategory(2, "History"));
        ctx.SaveChanges();
        TestDataBuilders.SeedStandardTestData(ctx, 1);
        TestDataBuilders.SeedExtraQuestions(ctx, 2, easy: 2, medium: 3, hard: 2);

        var mockHub = TestHelpers.CreateMockHub();
        var service = TestHelpers.CreateService(ctx, mockHub);

        await service.JoinQueueAsync(1, 1);
        await service.JoinQueueAsync(2, 2);
        await Task.Delay(2000);

        var matchFound = mockHub.capture.Messages
            .Where(m => m.Method == "MatchFound").ToList();
        Assert.Empty(matchFound);
    }

    [Fact]
    public async Task T4_3_SameTopicRatingOutsideWindow_NoMatch()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.AddRange(
            TestDataBuilders.CreateUser(1, "A", 1000),
            TestDataBuilders.CreateUser(2, "B", 1500));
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
        Assert.Empty(matchFound);
    }

    [Theory]
    [InlineData(0, 40)]
    [InlineData(3, 40)]
    [InlineData(5, 80)]
    [InlineData(10, 150)]
    [InlineData(20, 250)]
    [InlineData(30, 400)]
    [InlineData(60, 400)]
    public void T4_4_RatingWindowValues(int secondsWaited, int expectedWindow)
    {
        var window = QuickMatchRules.GetRatingWindow(TimeSpan.FromSeconds(secondsWaited));
        Assert.Equal(expectedWindow, window);
    }

    [Fact]
    public async Task T4_5_InactiveTopic_QueueRejected()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "A"));
        ctx.Categories.Add(TestDataBuilders.CreateCategory(1, "Science", isActive: false));
        ctx.SaveChanges();

        var mockHub = TestHelpers.CreateMockHub();
        var service = TestHelpers.CreateService(ctx, mockHub);

        await service.JoinQueueAsync(1, 1);
        await Task.Delay(1000);

        var matchFound = mockHub.capture.Messages
            .Where(m => m.Method == "MatchFound").ToList();
        Assert.Empty(matchFound);
    }

    [Fact]
    public async Task AlreadyInMatch_CannotQueueAgain()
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

        var matchFound = mockHub.capture.Messages
            .Where(m => m.Method == "MatchFound").ToList();
        Assert.Equal(2, matchFound.Count);

        ctx.Users.Add(TestDataBuilders.CreateUser(3, "C", 1005));
        ctx.SaveChanges();
        mockHub.capture.Messages.Clear();
        await service.JoinQueueAsync(1, 1);
        await Task.Delay(1000);

        var newMatchFound = mockHub.capture.Messages
            .Where(m => m.Method == "MatchFound").ToList();
        Assert.Empty(newMatchFound);
    }
}
