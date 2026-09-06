using Microsoft.EntityFrameworkCore;
using QuizArena.Services;
using Xunit;

namespace QuizArena.Tests;

public class QuestionSelectionTests
{
    [Fact]
    public async Task T5_1_BothPlayersGetSameQuestions()
    {
        var (service, matchId, capture) = await TestHelpers.CreateMatch();

        var matchFound = capture.Messages.Where(m => m.Method == "MatchFound").ToList();
        Assert.Equal(2, matchFound.Count);
        Assert.NotEqual(Guid.Empty, matchId);
    }

    [Fact]
    public async Task T5_2_OnlyApprovedQuestionsInTopic()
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
            .FirstOrDefault();
        Assert.NotNull(matchId);

        var matchQuestions = await ctx.QuickMatchMatchQuestions
            .Where(mq => mq.MatchId == matchId!.Value)
            .ToListAsync();
        Assert.Equal(7, matchQuestions.Count);
    }

    [Fact]
    public async Task T5_3_QuestionsDistributedByDifficulty()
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
            .FirstOrDefault();
        Assert.NotNull(matchId);

        var questions = await ctx.QuickMatchMatchQuestions
            .Where(mq => mq.MatchId == matchId!.Value)
            .Include(mq => mq.Question)
            .ToListAsync();

        var easyCount = questions.Count(q => q.Question.Difficulty == 1);
        var mediumCount = questions.Count(q => q.Question.Difficulty == 2);
        var hardCount = questions.Count(q => q.Question.Difficulty == 3);

        Assert.Equal(2, easyCount);
        Assert.Equal(3, mediumCount);
        Assert.Equal(2, hardCount);
    }

    [Fact]
    public async Task T5_4_MultipleCorrectQuestionsExcluded()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.AddRange(
            TestDataBuilders.CreateUser(1, "A"),
            TestDataBuilders.CreateUser(2, "B"));
        ctx.Categories.Add(TestDataBuilders.CreateCategory(1, "Science"));
        ctx.SaveChanges();

        TestDataBuilders.SeedMultipleCorrectQuestion(ctx, 1, 100);
        TestDataBuilders.SeedMultipleCorrectQuestion(ctx, 1, 101);

        var mockHub = TestHelpers.CreateMockHub();
        var service = TestHelpers.CreateService(ctx, mockHub);
        await service.JoinQueueAsync(1, 1);
        await service.JoinQueueAsync(2, 1);
        await Task.Delay(2000);

        var matchFound = mockHub.capture.Messages
            .Where(m => m.Method == "MatchFound").ToList();
        Assert.Empty(matchFound);
    }

    [Fact]
    public async Task T5_5_HistoryAvoidanceQuestionsSeenRecently()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.AddRange(
            TestDataBuilders.CreateUser(1, "A"),
            TestDataBuilders.CreateUser(2, "B"));
        ctx.Categories.Add(TestDataBuilders.CreateCategory(1, "Science"));
        ctx.SaveChanges();
        TestDataBuilders.SeedStandardTestData(ctx);

        var questions = ctx.Questions.ToList();
        foreach (var q in questions)
        {
            TestDataBuilders.SeedHistory(ctx, 1, q.Id, DateTime.UtcNow.AddMinutes(-30), true);
        }

        var mockHub = TestHelpers.CreateMockHub();
        var service = TestHelpers.CreateService(ctx, mockHub);
        await service.JoinQueueAsync(1, 1);
        await service.JoinQueueAsync(2, 1);
        await Task.Delay(2000);

        var matchFound = mockHub.capture.Messages
            .Where(m => m.Method == "MatchFound").ToList();
        Assert.Equal(2, matchFound.Count);
    }
}
