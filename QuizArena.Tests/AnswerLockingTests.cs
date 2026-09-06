using Microsoft.EntityFrameworkCore;
using QuizArena.Services;
using Xunit;

namespace QuizArena.Tests;

public class AnswerLockingTests
{
    [Fact]
    public async Task T7_1_SecondAnswerSameQuestionReturnsNull()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        var result1 = await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);
        Assert.NotNull(result1);

        var result2 = await service.SubmitAnswerAsync(1, matchId, 0, "B", 10, 5);
        Assert.Null(result2); // Already answered
    }

    [Fact]
    public async Task T7_2_WrongQuestionIndexReturnsNull()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Question 0 hasn't been sent yet (only question 0 is active)
        // Actually question 0 IS the current question, but question 1 is not
        var result = await service.SubmitAnswerAsync(1, matchId, 1, "A", 15, 0);
        Assert.Null(result); // Wrong question index (not current)
    }

    [Fact]
    public async Task T7_3_CrossUserAnswerRejected()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // User 999 is not in this match
        var result = await service.SubmitAnswerAsync(999, matchId, 0, "A", 15, 0);
        Assert.Null(result);
    }

    [Fact]
    public async Task T7_4_TimedOutAnswerIsTimeout()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Submit with empty option key = timeout
        var result = await service.SubmitAnswerAsync(1, matchId, 0, "", 0, 15);
        Assert.NotNull(result);
        Assert.False(result!.IsCorrect);
        Assert.Equal(0, result.Gained);
    }

    [Fact]
    public async Task T7_5_FinishedMatchAnswerRejected()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Play through all 7 questions to finish the match
        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId, i, "B", 15, 0);
        }
        await Task.Delay(100);

        // Match is now finished, further answers should be rejected
        var result = await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);
        Assert.Null(result);
    }
}
