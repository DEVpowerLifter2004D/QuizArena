using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using QuizArena.Controllers;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Models;
using QuizArena.Services;

namespace QuizArena.Tests;

/// <summary>
/// Phase 2A — solo learning tracking (LEARN / TEST / EXAM → StudySessions/StudyAnswers).
/// Uses the EF InMemory provider via TestHelpers; no real database required.
/// </summary>
public class StudySessionTests
{
    private static QuizArena.Data.AppDbContext CreateSeededContext()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Learner"));
        ctx.Categories.Add(TestDataBuilders.CreateCategory(7, "Algebra"));
        ctx.QuizSets.Add(new QuizSet
        {
            Id = 12,
            CreatorId = 1,
            Title = "Algebra Basics",
            CategoryId = 7,
            IsPublic = true,
        });
        var q1 = TestDataBuilders.CreateQuestion(101, 7, 1, "Q1");
        q1.QuizSetId = 12;
        var q2 = TestDataBuilders.CreateQuestion(102, 7, 2, "Q2");
        q2.QuizSetId = 12;
        var qForeign = TestDataBuilders.CreateQuestion(103, 7, 1, "Foreign");
        qForeign.QuizSetId = 99; // belongs to another set (which does not exist here)
        ctx.Questions.AddRange(q1, q2, qForeign);
        ctx.SaveChanges();
        return ctx;
    }

    private static FinishStudySessionRequestDto Req(
        string mode, Guid key, int? quizSetId,
        params (int q, int attempt, string? chosen)[] answers) => new()
        {
            ClientKey = key,
            Mode = mode,
            QuizSetId = quizSetId,
            StartedAt = DateTime.UtcNow.AddMinutes(-10),
            Answers = answers.Select(a => new StudyAnswerInputDto
            {
                QuestionId = a.q,
                AttemptNo = a.attempt,
                ChosenOptionKey = a.chosen,
            }).ToList(),
        };

    private static StudySessionService CreateService(QuizArena.Data.AppDbContext ctx) => new(ctx);

    // 1. valid LEARN session persists
    [Fact]
    public async Task S01_ValidLearnSession_Persists()
    {
        using var ctx = CreateSeededContext();
        var svc = CreateService(ctx);

        var result = await svc.FinishSessionAsync(1, Req("LEARN", Guid.NewGuid(), 12,
            (101, 1, "A"), (102, 1, "B")));

        Assert.False(result.WasAlreadyRecorded);
        Assert.Equal("LEARN", result.Mode);
        Assert.Equal(2, result.TotalQuestions);
        Assert.Equal(1, result.CorrectCount);
        Assert.Equal(0.5f, result.Accuracy);

        var session = await ctx.StudySessions.SingleAsync();
        Assert.Equal(1, session.UserId);
        Assert.Equal(7, session.CategoryId); // server-resolved from QuizSet
        Assert.Equal(2, await ctx.StudyAnswers.CountAsync());
    }

    // 2. valid TEST session persists (lowercase mode is normalized)
    [Fact]
    public async Task S02_ValidTestSession_Persists()
    {
        using var ctx = CreateSeededContext();
        var svc = CreateService(ctx);

        var result = await svc.FinishSessionAsync(1, Req("test", Guid.NewGuid(), 12,
            (101, 1, "A"), (102, 1, "A")));

        Assert.Equal("TEST", result.Mode);
        Assert.Equal(2, result.TotalQuestions);
        Assert.Equal(2, result.CorrectCount);
        Assert.Equal(1f, result.Accuracy);
    }

    // 3. valid EXAM session persists
    [Fact]
    public async Task S03_ValidExamSession_Persists()
    {
        using var ctx = CreateSeededContext();
        var svc = CreateService(ctx);

        var result = await svc.FinishSessionAsync(1, Req("EXAM", Guid.NewGuid(), 12,
            (101, 1, "A")));

        Assert.Equal("EXAM", result.Mode);
        Assert.Equal(1, result.TotalQuestions);
        Assert.Equal(1, result.CorrectCount);
    }

    // 4. server calculates correctness (incl. unanswered → incorrect)
    [Fact]
    public async Task S04_ServerGradesCorrectness_UnansweredCountsIncorrect()
    {
        using var ctx = CreateSeededContext();
        var svc = CreateService(ctx);

        var result = await svc.FinishSessionAsync(1, Req("TEST", Guid.NewGuid(), 12,
            (101, 1, "B"), (102, 1, null)));

        Assert.Equal(0, result.CorrectCount);
        var rows = await ctx.StudyAnswers.OrderBy(a => a.QuestionId).ToListAsync();
        Assert.All(rows, r => Assert.False(r.IsCorrect));
        Assert.Null(rows[1].ChosenOptionKey);
    }

    // 5. client cannot spoof IsCorrect (no such field; wrong choice stays wrong)
    [Fact]
    public async Task S05_ClientCannotSpoofIsCorrect()
    {
        Assert.Null(typeof(StudyAnswerInputDto).GetProperty("IsCorrect"));
        Assert.Null(typeof(FinishStudySessionRequestDto).GetProperty("UserId"));
        Assert.Null(typeof(FinishStudySessionRequestDto).GetProperty("CategoryId"));

        using var ctx = CreateSeededContext();
        var svc = CreateService(ctx);
        await svc.FinishSessionAsync(1, Req("LEARN", Guid.NewGuid(), 12, (101, 1, "B")));

        var row = await ctx.StudyAnswers.SingleAsync();
        Assert.False(row.IsCorrect);
    }

    // 6. CategoryId is resolved server-side (+ null for custom sets)
    [Fact]
    public async Task S06_CategoryResolvedServerSide_NullForCustomSet()
    {
        using var ctx = CreateSeededContext();
        ctx.QuizSets.Add(new QuizSet { Id = 13, CreatorId = 1, Title = "Custom", CategoryId = null });
        var q = TestDataBuilders.CreateQuestion(104, 7, 1, "Custom Q");
        q.QuizSetId = 13;
        ctx.Questions.Add(q);
        ctx.SaveChanges();

        var svc = CreateService(ctx);
        await svc.FinishSessionAsync(1, Req("LEARN", Guid.NewGuid(), 13, (104, 1, "A")));

        var session = await ctx.StudySessions.SingleAsync(s => s.QuizSetId == 13);
        Assert.Null(session.CategoryId);
    }

    // 7. invalid QuizSet rejected
    [Fact]
    public async Task S07_InvalidQuizSet_Rejected()
    {
        using var ctx = CreateSeededContext();
        var svc = CreateService(ctx);

        await Assert.ThrowsAsync<NotFoundException>(() =>
            svc.FinishSessionAsync(1, Req("TEST", Guid.NewGuid(), 999, (101, 1, "A"))));
        Assert.Equal(0, await ctx.StudySessions.CountAsync());
    }

    // 8. question not belonging to QuizSet rejected
    [Fact]
    public async Task S08_ForeignQuestion_Rejected()
    {
        using var ctx = CreateSeededContext();
        var svc = CreateService(ctx);

        await Assert.ThrowsAsync<ValidException>(() =>
            svc.FinishSessionAsync(1, Req("TEST", Guid.NewGuid(), 12, (101, 1, "A"), (103, 1, "A"))));
        Assert.Equal(0, await ctx.StudySessions.CountAsync());
    }

    // 9. invalid mode rejected
    [Fact]
    public async Task S09_InvalidMode_Rejected()
    {
        using var ctx = CreateSeededContext();
        var svc = CreateService(ctx);

        await Assert.ThrowsAsync<ValidException>(() =>
            svc.FinishSessionAsync(1, Req("REVIEW", Guid.NewGuid(), 12, (101, 1, "A"))));
    }

    // 10. StartedAt in the future rejected
    [Fact]
    public async Task S10_FutureStartedAt_Rejected()
    {
        using var ctx = CreateSeededContext();
        var svc = CreateService(ctx);
        var req = Req("TEST", Guid.NewGuid(), 12, (101, 1, "A"));
        req.StartedAt = DateTime.UtcNow.AddHours(1);

        await Assert.ThrowsAsync<ValidException>(() => svc.FinishSessionAsync(1, req));
    }

    // 11. retry attempts are persisted
    [Fact]
    public async Task S11_RetryAttempts_Persisted()
    {
        using var ctx = CreateSeededContext();
        var svc = CreateService(ctx);

        await svc.FinishSessionAsync(1, Req("LEARN", Guid.NewGuid(), 12,
            (101, 1, "B"), (101, 2, "A")));

        var rows = await ctx.StudyAnswers.Where(a => a.QuestionId == 101).OrderBy(a => a.AttemptNo).ToListAsync();
        Assert.Equal(2, rows.Count);
        Assert.False(rows[0].IsCorrect);
        Assert.True(rows[1].IsCorrect);
    }

    // 12. AttemptNo=1 controls summary accuracy (retries don't inflate)
    [Fact]
    public async Task S12_AttemptOneControlsSummary()
    {
        using var ctx = CreateSeededContext();
        var svc = CreateService(ctx);

        var result = await svc.FinishSessionAsync(1, Req("LEARN", Guid.NewGuid(), 12,
            (101, 1, "B"), (101, 2, "A"), (102, 1, "A")));

        Assert.Equal(2, result.TotalQuestions); // not 3
        Assert.Equal(1, result.CorrectCount);   // retry correct does not count
        Assert.Equal(0.5f, result.Accuracy);
    }

    // 13. duplicate ClientKey is idempotent
    [Fact]
    public async Task S13_DuplicateClientKey_Idempotent()
    {
        using var ctx = CreateSeededContext();
        var svc = CreateService(ctx);
        var key = Guid.NewGuid();

        var request = Req("TEST", key, 12, (101, 1, "A"));
        var first = await svc.FinishSessionAsync(1, request);
        var second = await svc.FinishSessionAsync(1, request);
        var changed = Req("TEST", key, 12, (101, 1, "A"), (102, 1, "A"));
        changed.StartedAt = request.StartedAt;
        await Assert.ThrowsAsync<ConflictException>(() => svc.FinishSessionAsync(1, changed));

        Assert.False(first.WasAlreadyRecorded);
        Assert.True(second.WasAlreadyRecorded);
        Assert.Equal(first.SessionId, second.SessionId);
        Assert.Equal(1, await ctx.StudySessions.CountAsync());
        Assert.Equal(1, await ctx.StudyAnswers.CountAsync());
    }

    // 14. unauthenticated request rejected (endpoint requires authorization)
    [Fact]
    public void S14_FinishEndpoint_RequiresAuthorization()
    {
        var controllerAuth = typeof(StudySessionsController)
            .GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true);
        Assert.NotEmpty(controllerAuth);

        var finish = typeof(StudySessionsController).GetMethod("Finish");
        Assert.NotNull(finish);
        var post = finish.GetCustomAttributes(typeof(HttpPostAttribute), inherit: true);
        Assert.Contains(post, a => ((HttpPostAttribute)a).Template == "finish");
    }

    // Bonus: empty answers / duplicate attempt / missing question
    [Fact]
    public async Task S15_EmptyAnswers_Rejected()
    {
        using var ctx = CreateSeededContext();
        var svc = CreateService(ctx);
        var req = Req("TEST", Guid.NewGuid(), 12);
        req.Answers.Clear();

        await Assert.ThrowsAsync<ValidException>(() => svc.FinishSessionAsync(1, req));
    }

    [Fact]
    public async Task S16_DuplicateQuestionAttempt_Rejected()
    {
        using var ctx = CreateSeededContext();
        var svc = CreateService(ctx);

        await Assert.ThrowsAsync<ValidException>(() =>
            svc.FinishSessionAsync(1, Req("TEST", Guid.NewGuid(), 12, (101, 1, "A"), (101, 1, "B"))));
    }

    [Fact]
    public async Task S17_MissingQuestion_Rejected()
    {
        using var ctx = CreateSeededContext();
        var svc = CreateService(ctx);

        await Assert.ThrowsAsync<NotFoundException>(() =>
            svc.FinishSessionAsync(1, Req("TEST", Guid.NewGuid(), 12, (101, 1, "A"), (555, 1, "A"))));
    }
}
