using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Models;
using QuizArena.Services;

namespace QuizArena.Tests;

/// <summary>
/// Phase 2A — Learning Data Foundation tests (LearningEvent stream, Smart
/// Practice + Flashcard persistence, snapshots, idempotency, security).
/// Isolated EF InMemory databases; no production rows touched.
/// </summary>
public class LearningEventTests
{
    private static void SeedSet(AppDbContext ctx, int setId = 12, int? categoryId = 7)
    {
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Learner"));
        if (categoryId.HasValue)
            ctx.Categories.Add(TestDataBuilders.CreateCategory(categoryId.Value, "Science"));
        ctx.QuizSets.Add(new QuizSet
        {
            Id = setId, CreatorId = 1, Title = "Set", CategoryId = categoryId, IsPublic = true,
        });
        var q101 = TestDataBuilders.CreateQuestion(101, categoryId ?? 0, 2, "What is the first test question content?");
        q101.QuizSetId = setId;
        var q102 = TestDataBuilders.CreateQuestion(102, categoryId ?? 0, 1, "What is the second test question content?");
        q102.QuizSetId = setId;
        ctx.Questions.AddRange(q101, q102);
        ctx.SaveChanges();
    }

    private static StudyAnswerInputDto Objective(int questionId, string? key, int attempt = 1) => new()
    {
        QuestionId = questionId,
        AttemptNo = attempt,
        ChosenOptionKey = key,
        TimeSpentSeconds = null,
    };

    private static StudyAnswerInputDto Flash(int questionId, string outcome) => new()
    {
        QuestionId = questionId,
        AttemptNo = 1,
        ChosenOptionKey = null,
        TimeSpentSeconds = null,
        Outcome = outcome,
    };

    private static FinishStudySessionRequestDto Payload(
        string mode, int setId, Guid key, params StudyAnswerInputDto[] answers) => new()
    {
        ClientKey = key,
        Mode = mode,
        QuizSetId = setId,
        StartedAt = DateTime.UtcNow.AddMinutes(-5),
        Answers = answers.ToList(),
    };

    // ── Concurrency (Phase 2A final audit) ──────────────────────

    [Fact]
    public async Task ConcurrentFinishes_SameUserQuestionMode_AttemptsStayUniqueAndContiguous()
    {
        // Shared InMemory store (same db name), one context+service per task:
        // DbContext instances are NOT thread-safe, the store is.
        var storeName = $"race-{Guid.NewGuid()}";
        using (var seedCtx = TestHelpers.CreateInMemoryContext(storeName))
            SeedSet(seedCtx);

        const int parallel = 12;
        var tasks = Enumerable.Range(0, parallel).Select(_ => Task.Run(async () =>
        {
            using var ctx = TestHelpers.CreateInMemoryContext(storeName);
            var svc = new StudySessionService(ctx);
            return await svc.FinishSessionAsync(1,
                Payload("SMART_PRACTICE", 12, Guid.NewGuid(), Objective(101, "A")));
        })).ToArray();

        var results = await Task.WhenAll(tasks);
        Assert.All(results, r => Assert.False(r.WasAlreadyRecorded));

        using var verifyCtx = TestHelpers.CreateInMemoryContext(storeName);
        var attempts = verifyCtx.LearningEvents
            .Where(e => e.UserId == 1 && e.QuestionId == 101 && e.Mode == "SMART_PRACTICE")
            .Select(e => e.AttemptNo)
            .OrderBy(n => n)
            .ToList();
        Assert.Equal(parallel, attempts.Count);
        Assert.Equal(Enumerable.Range(1, parallel).ToList(), attempts);
        Assert.Equal(parallel, verifyCtx.StudySessions.Count());
    }

    // ── Smart Practice ──────────────────────────────────────────

    [Fact]
    public async Task SmartPractice_Persist_CreatesSessionAnswersAndEvents()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedSet(ctx);
        var svc = new StudySessionService(ctx);

        var result = await svc.FinishSessionAsync(1, Payload("SMART_PRACTICE", 12, Guid.NewGuid(),
            Objective(101, "A"), Objective(102, "B")));

        Assert.Equal("SMART_PRACTICE", result.Mode);
        Assert.Equal(2, result.TotalQuestions);
        Assert.Equal(1, result.CorrectCount);
        Assert.Equal(2, ctx.StudyAnswers.Count());
        Assert.Equal(2, ctx.LearningEvents.Count());

        var events = ctx.LearningEvents.OrderBy(e => e.QuestionId).ToList();
        Assert.All(events, e =>
        {
            Assert.Equal(1, e.UserId);
            Assert.Equal("SMART_PRACTICE", e.Mode);
            Assert.Equal(1, e.AttemptNo);
            Assert.Equal(7, e.CategoryIdSnapshot);
            Assert.Equal(12, e.QuizSetId);
            Assert.Equal(result.SessionId, e.SessionId);
            Assert.Equal(ctx.StudySessions.Single().FinishedAt, e.AnsweredAt);
        });
        Assert.Equal(2, events[0].DifficultySnapshot); // Q101 has difficulty 2
        Assert.Equal(1, events[1].DifficultySnapshot); // Q102 has difficulty 1
        Assert.Equal(LearningOutcomes.Correct, events[0].Outcome);
        Assert.True(events[0].IsCorrect);
        Assert.Equal(LearningOutcomes.Incorrect, events[1].Outcome);
        Assert.False(events[1].IsCorrect);
    }

    [Fact]
    public async Task SmartPractice_RetrySecondSession_SequencesEventAttempts()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedSet(ctx);
        var svc = new StudySessionService(ctx);

        await svc.FinishSessionAsync(1, Payload("SMART_PRACTICE", 12, Guid.NewGuid(), Objective(101, "B")));
        await svc.FinishSessionAsync(1, Payload("SMART_PRACTICE", 12, Guid.NewGuid(), Objective(101, "A")));

        var attempts = ctx.LearningEvents
            .Where(e => e.UserId == 1 && e.QuestionId == 101 && e.Mode == "SMART_PRACTICE")
            .OrderBy(e => e.AttemptNo)
            .ToList();
        Assert.Equal(new[] { 1, 2 }, attempts.Select(e => e.AttemptNo).ToArray());
        Assert.Equal(LearningOutcomes.Incorrect, attempts[0].Outcome);
        Assert.Equal(LearningOutcomes.Correct, attempts[1].Outcome);
        // Session-scoped numbering restarts (existing StudyAnswer semantics preserved).
        Assert.All(ctx.StudyAnswers.Where(a => a.QuestionId == 101), a => Assert.Equal(1, a.AttemptNo));
    }

    [Fact]
    public async Task SmartPractice_IdempotentReplay_WritesSingleSessionAndEvents()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedSet(ctx);
        var svc = new StudySessionService(ctx);
        var key = Guid.NewGuid();
        var request = Payload("SMART_PRACTICE", 12, key, Objective(101, "A"));
        Func<Task<StudySessionResultDto>> send = () => svc.FinishSessionAsync(1, request);

        var first = await send();
        var second = await send();

        Assert.False(first.WasAlreadyRecorded);
        Assert.True(second.WasAlreadyRecorded);
        Assert.Equal(first.SessionId, second.SessionId);
        Assert.Equal(1, ctx.StudySessions.Count());
        Assert.Equal(1, ctx.StudyAnswers.Count());
        Assert.Equal(1, ctx.LearningEvents.Count());
    }

    [Fact]
    public async Task SmartPractice_DuplicateAnswerInPayload_Rejected()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedSet(ctx);
        var svc = new StudySessionService(ctx);

        await Assert.ThrowsAsync<ValidException>(() => svc.FinishSessionAsync(1,
            Payload("SMART_PRACTICE", 12, Guid.NewGuid(), Objective(101, "A"), Objective(101, "B"))));
        Assert.Equal(0, ctx.StudySessions.Count());
        Assert.Equal(0, ctx.LearningEvents.Count());
    }

    [Fact]
    public async Task SmartPractice_UnapprovedQuestion_Rejected()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedSet(ctx);
        ctx.Questions.Single(q => q.Id == 101).IsApproved = false;
        await ctx.SaveChangesAsync();
        var svc = new StudySessionService(ctx);

        await Assert.ThrowsAsync<ValidException>(() => svc.FinishSessionAsync(1,
            Payload("SMART_PRACTICE", 12, Guid.NewGuid(), Objective(101, "A"))));
    }

    [Fact]
    public async Task SmartPractice_ClientOutcome_Rejected()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedSet(ctx);
        var svc = new StudySessionService(ctx);
        var input = Objective(101, "A");
        input.Outcome = LearningOutcomes.Correct;

        await Assert.ThrowsAsync<ValidException>(() => svc.FinishSessionAsync(1,
            Payload("SMART_PRACTICE", 12, Guid.NewGuid(), input)));
    }

    // ── Flashcard ───────────────────────────────────────────────

    [Fact]
    public async Task Flashcard_PersistSelfAssessment_DistinguishableFromCorrectness()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedSet(ctx);
        var svc = new StudySessionService(ctx);

        var result = await svc.FinishSessionAsync(1, Payload("FLASHCARD", 12, Guid.NewGuid(),
            Flash(101, LearningOutcomes.SelfMastered),
            Flash(102, LearningOutcomes.SelfNotMastered)));

        Assert.Equal("FLASHCARD", result.Mode);
        Assert.Equal(2, result.TotalQuestions);
        Assert.Equal(0, result.CorrectCount); // self-assessment never inflates correctness
        Assert.All(ctx.StudyAnswers, a => Assert.Null(a.IsCorrect));
        Assert.Equal(
            new[] { LearningOutcomes.SelfMastered, LearningOutcomes.SelfNotMastered },
            ctx.StudyAnswers.OrderBy(a => a.QuestionId).Select(a => a.Outcome).ToArray());

        var events = ctx.LearningEvents.OrderBy(e => e.QuestionId).ToList();
        Assert.Equal(2, events.Count);
        Assert.All(events, e =>
        {
            Assert.Null(e.IsCorrect);
            Assert.Equal("FLASHCARD", e.Mode);
            Assert.Equal(1, e.AttemptNo);
        });
        Assert.Equal(LearningOutcomes.SelfMastered, events[0].Outcome);
        Assert.Equal(LearningOutcomes.SelfNotMastered, events[1].Outcome);
    }

    [Fact]
    public async Task Flashcard_InvalidOutcome_Rejected()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedSet(ctx);
        var svc = new StudySessionService(ctx);

        await Assert.ThrowsAsync<ValidException>(() => svc.FinishSessionAsync(1,
            Payload("FLASHCARD", 12, Guid.NewGuid(), Flash(101, "CORRECT"))));
        Assert.Equal(0, ctx.StudySessions.Count());
    }

    [Fact]
    public async Task Flashcard_ChosenOptions_Rejected()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedSet(ctx);
        var svc = new StudySessionService(ctx);
        var input = Flash(101, LearningOutcomes.SelfMastered);
        input.ChosenOptionKey = "A";

        await Assert.ThrowsAsync<ValidException>(() => svc.FinishSessionAsync(1,
            Payload("FLASHCARD", 12, Guid.NewGuid(), input)));
    }

    // ── Snapshots ───────────────────────────────────────────────

    [Fact]
    public async Task LearningEvent_SnapshotsFrozen_AgainstLaterEdits()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedSet(ctx);
        ctx.Categories.Add(TestDataBuilders.CreateCategory(8, "Other"));
        await ctx.SaveChangesAsync();
        var svc = new StudySessionService(ctx);

        await svc.FinishSessionAsync(1, Payload("SMART_PRACTICE", 12, Guid.NewGuid(), Objective(101, "A")));

        ctx.Questions.Single(q => q.Id == 101).Difficulty = 3;
        ctx.Questions.Single(q => q.Id == 101).CategoryId = 8;
        await ctx.SaveChangesAsync();

        var e = ctx.LearningEvents.Single();
        Assert.Equal(2, e.DifficultySnapshot);
        Assert.Equal(7, e.CategoryIdSnapshot);
    }

    [Fact]
    public async Task LearningEvent_NullCategorySnapshot_ForCustomSet()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedSet(ctx, setId: 13, categoryId: null);
        ctx.Questions.Single(q => q.Id == 101).QuizSetId = 13;
        ctx.Questions.Single(q => q.Id == 101).CategoryId = null;
        ctx.Questions.Single(q => q.Id == 102).QuizSetId = 13;
        ctx.Questions.Single(q => q.Id == 102).CategoryId = null;
        await ctx.SaveChangesAsync();
        var svc = new StudySessionService(ctx);

        await svc.FinishSessionAsync(1, Payload("SMART_PRACTICE", 13, Guid.NewGuid(), Objective(101, "A")));

        Assert.Null(ctx.LearningEvents.Single().CategoryIdSnapshot);
    }

    // ── Security / trust boundary ───────────────────────────────

    [Fact]
    public void StudyDtos_ExposeNoServerDerivedFields()
    {
        var sessionProps = typeof(FinishStudySessionRequestDto).GetProperties().Select(p => p.Name).ToHashSet();
        var answerProps = typeof(StudyAnswerInputDto).GetProperties().Select(p => p.Name).ToHashSet();
        foreach (var forbidden in new[] { "UserId", "IsCorrect", "DifficultySnapshot", "CategoryIdSnapshot", "CategoryId" })
            Assert.DoesNotContain(forbidden, sessionProps.Union(answerProps).ToHashSet());
        // Outcome exists but only for flashcard self-assessment (validated server-side).
        Assert.Contains("Outcome", answerProps);
    }

    [Fact]
    public async Task SmartPractice_WrongChoice_GradedIncorrect_ServerSide()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedSet(ctx);
        var svc = new StudySessionService(ctx);

        await svc.FinishSessionAsync(1, Payload("SMART_PRACTICE", 12, Guid.NewGuid(), Objective(101, "B")));

        var e = ctx.LearningEvents.Single();
        Assert.False(e.IsCorrect);
        Assert.Equal(LearningOutcomes.Incorrect, e.Outcome);
    }

    [Fact]
    public async Task LearningEvents_AttributedToAuthenticatedCaller()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedSet(ctx);
        ctx.Users.Add(TestDataBuilders.CreateUser(2, "Other"));
        await ctx.SaveChangesAsync();
        var svc = new StudySessionService(ctx);

        await svc.FinishSessionAsync(2, Payload("SMART_PRACTICE", 12, Guid.NewGuid(), Objective(101, "A")));

        Assert.All(ctx.LearningEvents, e => Assert.Equal(2, e.UserId));
        Assert.All(ctx.StudySessions, s => Assert.Equal(2, s.UserId));
    }

    // ── Existing modes also feed the stream ─────────────────────

    [Fact]
    public async Task Learn_AlsoWritesLearningEvents_WithDerivedOutcomes()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedSet(ctx);
        var svc = new StudySessionService(ctx);

        await svc.FinishSessionAsync(1, Payload("LEARN", 12, Guid.NewGuid(),
            Objective(101, "A"), Objective(102, null)));

        var events = ctx.LearningEvents.OrderBy(e => e.QuestionId).ToList();
        Assert.Equal(2, events.Count);
        Assert.Equal(LearningOutcomes.Correct, events[0].Outcome);
        Assert.Equal(LearningOutcomes.Incorrect, events[1].Outcome);
    }

    // ── Analytics compatibility ─────────────────────────────────

    [Fact]
    public async Task Analytics_FlashcardRows_DoNotAffectAccuracy()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedSet(ctx);
        var study = new StudySessionService(ctx);
        await study.FinishSessionAsync(1, Payload("LEARN", 12, Guid.NewGuid(), Objective(101, "A")));
        await study.FinishSessionAsync(1, Payload("FLASHCARD", 12, Guid.NewGuid(),
            Flash(101, LearningOutcomes.SelfMastered),
            Flash(102, LearningOutcomes.SelfNotMastered)));

        var analytics = new AnalyticsService(ctx);
        var result = await analytics.GetAnalyticsAsync(1, "30d", "ALL");

        Assert.Equal(1, result.Overview.QuestionsAnswered);
        Assert.Equal(100, result.Overview.Accuracy);
    }
}
