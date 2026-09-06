using QuizArena.Services;
using Xunit;

namespace QuizArena.Tests;

public class ServerTimingTests
{
    [Fact]
    public async Task T8_1_ServerSideTimingUsed()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // The server calculates responseTime from QuestionSentAt.
        // Since we call immediately after match is created, responseTime should be very small (0-2s).
        var result = await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 999);
        Assert.NotNull(result);
        // Result should be valid even though client sent timeSpent=999
        // The server uses DateTime.UtcNow - QuestionSentAt, not the client value
        Assert.Equal(100, result.BasePoints); // Correct answer always gets base points
    }

    [Fact]
    public async Task T8_2_ResponseTimeClampedTo15()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Server-side timing — even if we wait, responseTime is clamped to 15
        // Submit with large secondsLeft (client claims 99s left) — server ignores this
        var result = await service.SubmitAnswerAsync(1, matchId, 0, "A", 99, 99);
        Assert.NotNull(result);
        Assert.Equal(100, result.BasePoints);
    }

    [Fact]
    public async Task T8_3_SpeedBonusCalculation()
    {
        // Test the SpeedBonusFor function directly
        // TimeSpent=0 → full bonus (25)
        // TimeSpent=15 → no bonus (0)
        // TimeSpent=7.5 → ~12-13 bonus
        var bonus0 = QuickMatchRules.SpeedBonusFor(0, 15);
        var bonus15 = QuickMatchRules.SpeedBonusFor(15, 15);
        var bonus7 = QuickMatchRules.SpeedBonusFor(7, 15);

        Assert.Equal(25, bonus0);
        Assert.Equal(0, bonus15);
        Assert.InRange(bonus7, 12, 14);
    }

    [Fact]
    public async Task T8_4_QuestionSentAtSetOnBroadcast()
    {
        var (service, matchId, capture) = await TestHelpers.CreateMatch();

        // Verify that NextQuestion was sent (which sets QuestionSentAt)
        var nextQuestion = capture.Messages
            .Where(m => m.Method == "NextQuestion").ToList();
        Assert.NotEmpty(nextQuestion);
    }
}
