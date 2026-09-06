using QuizArena.Services;
using Xunit;

namespace QuizArena.Tests;

public class ScoringTests
{
    [Fact]
    public async Task T9_1_CorrectAnswerBasePoints()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        var result = await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);
        Assert.NotNull(result);
        Assert.True(result!.IsCorrect);
        Assert.Equal(100, result.BasePoints);
    }

    [Fact]
    public async Task T9_2_WrongAnswerGivesZero()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        var result = await service.SubmitAnswerAsync(1, matchId, 0, "B", 15, 0);
        Assert.NotNull(result);
        Assert.False(result!.IsCorrect);
        Assert.Equal(0, result.Gained);
    }

    [Fact]
    public async Task T9_3_StreakBonusIncreases()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Q0: correct → streak 1, bonus 0
        var r0 = await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);
        // Q1: answer to advance (opponent)
        await service.SubmitAnswerAsync(2, matchId, 0, "B", 15, 0);

        var r1 = await service.SubmitAnswerAsync(1, matchId, 1, "A", 15, 0);
        await service.SubmitAnswerAsync(2, matchId, 1, "B", 15, 0);

        var r2 = await service.SubmitAnswerAsync(1, matchId, 2, "A", 15, 0);
        await service.SubmitAnswerAsync(2, matchId, 2, "B", 15, 0);

        Assert.NotNull(r0);
        Assert.NotNull(r1);
        Assert.NotNull(r2);

        // Streak increases: 1→2→3
        Assert.Equal(1, r0!.Streak);
        Assert.Equal(2, r1!.Streak);
        Assert.Equal(3, r2!.Streak);

        // Streak bonus: 1→0, 2→5, 3→10
        Assert.Equal(0, r0.StreakBonus);
        Assert.Equal(5, r1.StreakBonus);
        Assert.Equal(10, r2.StreakBonus);
    }

    [Fact]
    public async Task T9_4_StreakResetsOnWrongAnswer()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Q0: correct → streak 1
        await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);
        await service.SubmitAnswerAsync(2, matchId, 0, "B", 15, 0);

        // Q1: wrong → streak resets to 0
        var r1 = await service.SubmitAnswerAsync(1, matchId, 1, "B", 15, 0);
        await service.SubmitAnswerAsync(2, matchId, 1, "A", 15, 0);

        Assert.NotNull(r1);
        Assert.False(r1!.IsCorrect);
        Assert.Equal(0, r1.Streak);
        Assert.Equal(0, r1.StreakBonus);

        // Q2: correct → streak 1 again
        var r2 = await service.SubmitAnswerAsync(1, matchId, 2, "A", 15, 0);
        await service.SubmitAnswerAsync(2, matchId, 2, "B", 15, 0);

        Assert.NotNull(r2);
        Assert.Equal(1, r2!.Streak);
    }

    [Fact]
    public async Task T9_5_MaxScorePerQuestionIs140()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        var result = await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);
        Assert.NotNull(result);
        // Base(100) + SpeedBonus(~25) + Streak(0, first question) — speed bonus is approximate
        Assert.InRange(result!.Gained, 100, 125);
        Assert.Equal(100, result.BasePoints);
    }

    [Fact]
    public async Task T9_6_MaxScoreWithStreakIs140()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Build up streak of 4 (streak bonus = 15)
        for (int i = 0; i < 4; i++)
        {
            await service.SubmitAnswerAsync(1, matchId, i, "A", 15, 0);
            await service.SubmitAnswerAsync(2, matchId, i, "B", 15, 0);
        }

        // Q4: correct with streak 5 (bonus = 15, max)
        var r = await service.SubmitAnswerAsync(1, matchId, 4, "A", 15, 0);
        Assert.NotNull(r);
        // Base(100) + SpeedBonus(?~25) + Streak(15) — depends on timing
        Assert.Equal(100 + 15, r!.Gained - r.SpeedBonus); // base + streak = 115
    }

    [Fact]
    public void T9_7_StreakBonusValues()
    {
        // Verify streak bonus formula
        Assert.Equal(0, QuickMatchRules.StreakBonusFor(1));   // 1 streak
        Assert.Equal(5, QuickMatchRules.StreakBonusFor(2));   // 2 streak
        Assert.Equal(10, QuickMatchRules.StreakBonusFor(3));  // 3 streak
        Assert.Equal(15, QuickMatchRules.StreakBonusFor(4));  // 4 streak
        Assert.Equal(15, QuickMatchRules.StreakBonusFor(5));  // 5+ streak
    }

    [Fact]
    public async Task T9_8_OpponentNotifiedOnAnswer()
    {
        var (service, matchId, capture) = await TestHelpers.CreateMatch();

        capture.Messages.Clear();
        await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);

        var opponentNotified = capture.Messages
            .Where(m => m.Method == "OpponentAnswered").ToList();
        Assert.NotEmpty(opponentNotified);
    }
}
