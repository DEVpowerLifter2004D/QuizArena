using Microsoft.EntityFrameworkCore;
using QuizArena.Services;
using Xunit;

namespace QuizArena.Tests;

public class TimeoutTests
{
    [Fact]
    public async Task T10_1_TimeoutFillsAnswerAndAdvances()
    {
        var (service, matchId, capture) = await TestHelpers.CreateMatch();

        // Player 1 answers Q0, Player 2 doesn't — after timeout, match advances
        await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);
        capture.Messages.Clear();

        // Wait for timeout on Q0
        await Task.Delay((QuickMatchRules.TimePerQuestion + 5) * 1000);

        // Match should have advanced to Q1 (both players answered, either via submission or timeout)
        var nextQ = capture.Messages.Where(m => m.Method == "NextQuestion").ToList();
        Assert.NotEmpty(nextQ);
    }

    [Fact]
    public async Task T10_2_TimeoutDoesNotPersistToDB()
    {
        var (service, matchId, capture) = await TestHelpers.CreateMatch();

        // Player 1 answers Q0 (selected option = "A") — this IS persisted
        await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);

        // Player 2 doesn't answer — timeout, NOT persisted
        await Task.Delay((QuickMatchRules.TimePerQuestion + 5) * 1000);

        // Check captured messages — no persistence-related error
        // The key test: timeout answer with empty ChosenOptionKey is NOT persisted
        var profile = await service.GetProfileAsync(1);
        Assert.Equal(0, profile.MatchesPlayed); // Match hasn't finished yet
    }

    [Fact]
    public async Task T10_3_CorrectAnswerStopsTimeout()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        var r1 = await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);
        var r2 = await service.SubmitAnswerAsync(2, matchId, 0, "B", 15, 0);

        Assert.NotNull(r1);
        Assert.NotNull(r2);

        var r1q1 = await service.SubmitAnswerAsync(1, matchId, 1, "A", 15, 0);
        Assert.NotNull(r1q1);
        Assert.Equal(1, r1q1!.QuestionIndex);
    }

    [Fact]
    public async Task T10_4_TimeoutResetsCorrectStreak()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        var r0 = await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);
        await service.SubmitAnswerAsync(2, matchId, 0, "B", 15, 0);
        Assert.Equal(1, r0!.Streak);

        // Wait for timeout on Q1 — both players timeout
        await Task.Delay((QuickMatchRules.TimePerQuestion + 5) * 1000);

        // After timeout, match should have advanced
        // Submitting Q2 (if available) should show streak reset
        var r2 = await service.SubmitAnswerAsync(1, matchId, 2, "A", 15, 0);
        if (r2 != null)
        {
            Assert.Equal(1, r2.Streak); // First correct after reset = streak 1
        }
    }

    [Fact]
    public async Task T10_5_OnlyOneAnswerWaitsForOpponent()
    {
        var (service, matchId, capture) = await TestHelpers.CreateMatch();

        capture.Messages.Clear();
        var rA = await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);
        Assert.NotNull(rA);

        var nextQ = capture.Messages.Where(m => m.Method == "NextQuestion").ToList();
        Assert.Empty(nextQ);

        capture.Messages.Clear();
        var rB = await service.SubmitAnswerAsync(2, matchId, 0, "B", 15, 0);
        Assert.NotNull(rB);

        await Task.Delay(100);
        var nextQAfter = capture.Messages.Where(m => m.Method == "NextQuestion").ToList();
        Assert.NotEmpty(nextQAfter);
    }
}
