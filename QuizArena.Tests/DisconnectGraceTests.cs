using QuizArena.Services;
using Xunit;

namespace QuizArena.Tests;

public class DisconnectGraceTests
{
    [Fact]
    public async Task T14_1_DisconnectStartsGracePeriod()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Player 1 disconnects — should start grace period, not immediate abort
        await service.HandleDisconnectAsync(1);

        // Match should still be active (within grace period)
        // Player 1 can still recover
        var recovery = await service.RecoverMatchAsync(1);
        Assert.NotNull(recovery);
        Assert.Equal(matchId, recovery!.MatchId);
    }

    [Fact]
    public async Task T14_2_ReconnectCancelsDisconnectGrace()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Player 1 disconnects
        await service.HandleDisconnectAsync(1);

        // Player 1 recovers (reconnects)
        var recovery = await service.RecoverMatchAsync(1);
        Assert.NotNull(recovery);

        // Grace period should be cancelled
        // Match should still be playable
        var result = await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);
        Assert.NotNull(result);
    }

    [Fact]
    public async Task T14_3_MatchFinishCleansUpPendingDisconnects()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Player 1 disconnects
        await service.HandleDisconnectAsync(1);

        // Player 1 reconnects (cancels grace period) and plays normally
        await service.RecoverMatchAsync(1);

        // Play all 7 questions quickly — both answer
        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId, i, "B", 15, 0);
        }
        await Task.Delay(100);

        // Match should be finished
        var profile = await service.GetProfileAsync(1);
        Assert.Equal(1, profile.MatchesPlayed);

        // Recovery should return null (match finished)
        var recovery = await service.RecoverMatchAsync(1);
        Assert.Null(recovery);
    }

    [Fact]
    public async Task T14_4_MultipleDisconnectsReplaceGrace()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Player 1 disconnects twice
        await service.HandleDisconnectAsync(1);
        await service.HandleDisconnectAsync(1);

        // Should still be able to recover (grace period replaced, not stacked)
        var recovery = await service.RecoverMatchAsync(1);
        Assert.NotNull(recovery);
    }

    [Fact]
    public async Task T14_5_LeaveMatchNotifiesOpponent()
    {
        var (service, matchId, capture) = await TestHelpers.CreateMatch();

        capture.Messages.Clear();
        await service.LeaveMatchAsync(1, matchId);

        var opponentLeft = capture.Messages
            .Where(m => m.Method == "OpponentLeft").ToList();
        Assert.NotEmpty(opponentLeft);
    }

    [Fact]
    public async Task T14_6_NoRecoveryAfterMatchFinished()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Play full match
        for (int i = 0; i < 7; i++)
        {
            await service.SubmitAnswerAsync(1, matchId, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId, i, "B", 15, 0);
        }
        await Task.Delay(100);

        // Recovery should return null (match finished)
        var recovery = await service.RecoverMatchAsync(1);
        Assert.Null(recovery);
    }
}
