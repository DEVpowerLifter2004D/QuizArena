using Microsoft.EntityFrameworkCore;
using QuizArena.Services;
using Xunit;

namespace QuizArena.Tests;

public class RecoveryTests
{
    [Fact]
    public async Task T13_1_InMemoryRecoveryReturnsState()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Player 1 answers Q0
        await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);
        await service.SubmitAnswerAsync(2, matchId, 0, "B", 15, 0);
        await Task.Delay(100);

        // Player 1 tries to recover (server still running)
        var recovery = await service.RecoverMatchAsync(1);
        Assert.NotNull(recovery);
        Assert.Equal(matchId, recovery!.MatchId);
    }

    [Fact]
    public async Task T13_2_RecoveryReturnsCorrectScore()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Player 1 answers Q0 correct
        var r1 = await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);
        await service.SubmitAnswerAsync(2, matchId, 0, "B", 15, 0);
        await Task.Delay(100);

        var recovery = await service.RecoverMatchAsync(1);
        Assert.NotNull(recovery);
        Assert.Equal(r1!.Gained, recovery!.YourScore);
    }

    [Fact]
    public async Task T13_3_RecoveryReturnsAnsweredQuestions()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);
        await service.SubmitAnswerAsync(2, matchId, 0, "B", 15, 0);
        await Task.Delay(100);

        var recovery = await service.RecoverMatchAsync(1);
        Assert.NotNull(recovery);
        Assert.Single(recovery!.AnsweredQuestions);
        Assert.Equal(0, recovery.AnsweredQuestions[0].QuestionIndex);
        Assert.Equal("A", recovery.AnsweredQuestions[0].ChosenOptionKey);
    }

    [Fact]
    public async Task T13_4_RecoveryDoesNotLeakCorrectAnswers()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);
        await service.SubmitAnswerAsync(2, matchId, 0, "B", 15, 0);
        await Task.Delay(100);

        var recovery = await service.RecoverMatchAsync(1);
        Assert.NotNull(recovery);

        // CurrentQuestion should NOT have IsCorrect on options
        if (recovery!.CurrentQuestion != null)
        {
            foreach (var opt in recovery.CurrentQuestion.Options)
            {
                // OptionForGameDto doesn't have IsCorrect property — verify this
                Assert.False(opt.GetType().GetProperty("IsCorrect")?.GetValue(opt) as bool? ?? false,
                    "IsCorrect should not be exposed to client");
            }
        }
    }

    [Fact]
    public async Task T13_5_RecoveryReturnsTimeLeft()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        // Don't answer yet — should have time left
        var recovery = await service.RecoverMatchAsync(1);
        Assert.NotNull(recovery);
        Assert.True(recovery!.SecondsLeft > 0);
    }

    [Fact]
    public async Task T13_6_RecoveryReturnsOpponentInfo()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        var recovery = await service.RecoverMatchAsync(1);
        Assert.NotNull(recovery);
        Assert.Equal(2, recovery!.Opponent.UserId);
        Assert.Equal("PlayerB", recovery.Opponent.Username);
    }

    [Fact]
    public async Task T13_7_RecoveryReturnsCurrentQuestionIndex()
    {
        var (service, matchId, _) = await TestHelpers.CreateMatch();

        await service.SubmitAnswerAsync(1, matchId, 0, "A", 15, 0);
        await service.SubmitAnswerAsync(2, matchId, 0, "B", 15, 0);
        await Task.Delay(100);

        var recovery = await service.RecoverMatchAsync(1);
        Assert.NotNull(recovery);
        Assert.Equal(1, recovery!.CurrentQuestionIndex);
    }

    [Fact]
    public async Task T13_8_NoMatchForUser_ReturnsNull()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "A"));
        ctx.SaveChanges();

        var service = TestHelpers.CreateService(ctx);
        var recovery = await service.RecoverMatchAsync(1);
        Assert.Null(recovery);
    }
}
