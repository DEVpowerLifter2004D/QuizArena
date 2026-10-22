using AutoMapper;
using Microsoft.AspNetCore.Authorization;
using Moq;
using Moq;
using QuizArena.Controllers;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Mappers;
using QuizArena.Models;
using QuizArena.Repositories;
using QuizArena.Services;

namespace QuizArena.Tests;

/// <summary>
/// Phase 2C — deterministic recommendation tests (weak concepts, governance,
/// recency, difficulty, multi-concept, determinism, security, empty states).
/// Isolated EF InMemory databases; no production rows touched.
/// </summary>
public class RecommendationTests
{
    private static IMapper CreateMapper() =>
        new MapperConfiguration(c => c.AddProfile<UserProfile>()).CreateMapper();

    private static RecommendationService CreateService(
        AppDbContext ctx, Mock<IQuizSetService>? quizSets = null)
    {
        var questionRepo = new QuestionRepository(ctx);
        var mastery = new UserConceptMasteryService(ctx, new TaxonomyRepository(ctx));
        return new RecommendationService(
            ctx, mastery, questionRepo,
            (quizSets ?? new Mock<IQuizSetService>()).Object, CreateMapper());
    }

    private static void SeedUser(AppDbContext ctx, int userId = 1)
    {
        ctx.Users.Add(TestDataBuilders.CreateUser(userId, $"Learner{userId}"));
        ctx.SaveChanges();
    }

    private static int SeedConcept(AppDbContext ctx, int conceptId, string name, int subTopicId = 1)
    {
        if (!ctx.Categories.Any(c => c.Id == 1))
            ctx.Categories.Add(TestDataBuilders.CreateCategory(1, "Science"));
        if (!ctx.SubTopics.Any(s => s.Id == subTopicId))
            ctx.SubTopics.Add(new SubTopic { Id = subTopicId, CategoryId = 1, Name = $"Sub{subTopicId}" });
        ctx.Concepts.Add(new Concept { Id = conceptId, SubTopicId = subTopicId, Name = name });
        ctx.SaveChanges();
        return conceptId;
    }

    private static int SeedQuestion(
        AppDbContext ctx, int id, int? quizSetId = null,
        bool approved = true, int difficulty = 2, int? calibrated = null)
    {
        var q = TestDataBuilders.CreateQuestion(id, 1, difficulty, $"Recommendation question {id} content here?");
        q.IsApproved = approved;
        q.QuizSetId = quizSetId;
        q.CalibratedDifficulty = calibrated;
        ctx.Questions.Add(q);
        ctx.SaveChanges();
        return id;
    }

    private static void SeedMapping(AppDbContext ctx, int questionId, int conceptId, string source = "MANUAL")
    {
        ctx.QuestionConcepts.Add(new QuestionConcept
        {
            QuestionId = questionId, ConceptId = conceptId, Source = source,
        });
        ctx.SaveChanges();
    }

    private static void SeedMastery(AppDbContext ctx, int userId, int conceptId, double score, int seen)
    {
        ctx.UserConceptMasteries.Add(new UserConceptMastery
        {
            UserId = userId, ConceptId = conceptId, MasteryScore = score,
            SeenCount = seen, CorrectCount = 0, WrongCount = seen,
            UpdatedAt = DateTime.UtcNow,
        });
        ctx.SaveChanges();
    }

    private static void SeedSession(AppDbContext ctx, int sessionId, int userId, string mode = "LEARN")
    {
        ctx.StudySessions.Add(new StudySession
        {
            Id = sessionId, ClientKey = Guid.NewGuid(), UserId = userId, Mode = mode,
            StartedAt = DateTime.UtcNow.AddHours(-1), FinishedAt = DateTime.UtcNow.AddHours(-1),
        });
        ctx.SaveChanges();
    }

    private static void SeedEvent(
        AppDbContext ctx, int userId, int questionId, DateTime answeredAt,
        string mode = "LEARN", string outcome = "INCORRECT", int attemptNo = 1, int sessionId = 1)
    {
        ctx.LearningEvents.Add(new LearningEvent
        {
            UserId = userId, QuestionId = questionId, Mode = mode, AttemptNo = attemptNo,
            Outcome = outcome, IsCorrect = outcome == "CORRECT",
            AnsweredAt = answeredAt, DifficultySnapshot = 2, SessionId = sessionId,
        });
        ctx.SaveChanges();
    }

    // ── Weak concepts (cases 1-5) ───────────────────────────────

    [Fact] // 1. mastery < 0.5 + seen >= 3 → included
    public async Task WeakConcepts_IncludesBelowThresholdWithEnoughEvidence()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx);
        SeedConcept(ctx, 1, "Routing");
        SeedMastery(ctx, 1, 1, 0.32, 5);

        var result = await CreateService(ctx).GetWeakConceptsAsync(1);

        var single = Assert.Single(result);
        Assert.Equal(1, single.ConceptId);
        Assert.Equal("Routing", single.ConceptName);
        Assert.Equal(0.32, single.MasteryScore);
        Assert.Equal(5, single.SeenCount);
    }

    [Fact] // 2. mastery >= 0.5 → excluded (0.5 boundary is NOT weak)
    public async Task WeakConcepts_ExcludesAtOrAboveThreshold()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx);
        SeedConcept(ctx, 1, "A");
        SeedConcept(ctx, 2, "B");
        SeedMastery(ctx, 1, 1, 0.5, 5);
        SeedMastery(ctx, 1, 2, 0.7, 5);

        var result = await CreateService(ctx).GetWeakConceptsAsync(1);

        Assert.Empty(result);
    }

    [Fact] // 3. seen < 3 → excluded
    public async Task WeakConcepts_ExcludesInsufficientEvidence()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx);
        SeedConcept(ctx, 1, "A");
        SeedMastery(ctx, 1, 1, 0.1, 2);

        Assert.Empty(await CreateService(ctx).GetWeakConceptsAsync(1));
    }

    [Fact] // 4. no mastery row → excluded (never guessed as 0)
    public async Task WeakConcepts_ExcludesConceptsWithoutRows()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx);
        SeedConcept(ctx, 1, "Weak");
        SeedConcept(ctx, 2, "Unknown");
        SeedMastery(ctx, 1, 1, 0.2, 4);

        var result = await CreateService(ctx).GetWeakConceptsAsync(1);

        var single = Assert.Single(result);
        Assert.Equal(1, single.ConceptId);
    }

    [Fact] // 5. sorted mastery ASC, tie-break ConceptId ASC
    public async Task WeakConcepts_SortedAscendingWithDeterministicTieBreak()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx);
        SeedConcept(ctx, 5, "E");
        SeedConcept(ctx, 3, "C");
        SeedConcept(ctx, 4, "D");
        SeedMastery(ctx, 1, 5, 0.4, 3);
        SeedMastery(ctx, 1, 3, 0.1, 3);
        SeedMastery(ctx, 1, 4, 0.1, 3);

        var result = await CreateService(ctx).GetWeakConceptsAsync(1);

        Assert.Equal(new[] { 3, 4, 5 }, result.Select(w => w.ConceptId).ToArray());
    }

    // ── Governance (cases 6-10) ─────────────────────────────────

    private static async Task SeedGovernanceMatrix(AppDbContext ctx)
    {
        SeedUser(ctx);
        SeedConcept(ctx, 1, "Weak");
        SeedMastery(ctx, 1, 1, 0.2, 5);
        SeedQuestion(ctx, 101, approved: true);   // MANUAL → candidate
        SeedQuestion(ctx, 102, approved: false);  // unapproved → excluded
        SeedQuestion(ctx, 103, approved: true);   // AI → excluded
        SeedQuestion(ctx, 104, approved: true);   // IMPORTED → excluded
        SeedQuestion(ctx, 105, approved: true);   // RULE → candidate
        SeedMapping(ctx, 101, 1, "MANUAL");
        SeedMapping(ctx, 102, 1, "MANUAL");
        SeedMapping(ctx, 103, 1, "AI");
        SeedMapping(ctx, 104, 1, "IMPORTED");
        SeedMapping(ctx, 105, 1, "RULE");
        await Task.CompletedTask;
    }

    [Fact] // 6+7+8+9+10. governance matrix
    public async Task Questions_OnlyApprovedManualOrRuleMappings()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        await SeedGovernanceMatrix(ctx);

        var result = await CreateService(ctx).GetRecommendedQuestionsAsync(1, count: 10);

        Assert.Equal(new[] { 101, 105 }, result.Select(r => r.Question.Id).OrderBy(id => id).ToArray());
        Assert.All(result, r => Assert.Equal(1, r.ConceptId));
    }

    // ── Recency (cases 11-15) ───────────────────────────────────

    private static async Task SeedRecencyMatrix(AppDbContext ctx, DateTime now)
    {
        SeedUser(ctx);
        SeedConcept(ctx, 1, "Weak");
        SeedMastery(ctx, 1, 1, 0.2, 5);
        SeedSession(ctx, 1, 1);
        foreach (var id in new[] { 111, 112, 113, 114 })
        {
            SeedQuestion(ctx, id);
            SeedMapping(ctx, id, 1, "MANUAL");
        }
        // 111 seen now, 112 seen 2 days ago, 113 exactly 3 days ago, 114 seen 10 days ago.
        SeedEvent(ctx, 1, 111, now, sessionId: 1);
        SeedEvent(ctx, 1, 112, now.AddDays(-2), sessionId: 1);
        SeedEvent(ctx, 1, 113, now.AddDays(-3), sessionId: 1);
        SeedEvent(ctx, 1, 114, now.AddDays(-10), sessionId: 1);
        await Task.CompletedTask;
    }

    [Fact] // 11+12. seen today / 2 days ago → excluded
    public async Task Questions_ExcludesRecentlySeen()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        await SeedRecencyMatrix(ctx, DateTime.UtcNow);

        var result = await CreateService(ctx).GetRecommendedQuestionsAsync(1, count: 10);

        Assert.DoesNotContain(result, r => r.Question.Id == 111);
        Assert.DoesNotContain(result, r => r.Question.Id == 112);
    }

    [Fact] // 13. exactly 3 days ago → boundary is inclusive → candidate
    public async Task Questions_ExactlyThreeDaysAgo_IsCandidate()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        await SeedRecencyMatrix(ctx, DateTime.UtcNow);

        var result = await CreateService(ctx).GetRecommendedQuestionsAsync(1, count: 10);

        Assert.Contains(result, r => r.Question.Id == 113);
    }

    [Fact] // 14. seen > 3 days → candidate with floored days
    public async Task Questions_OldAttempt_HasFlooredDaysSince()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        await SeedRecencyMatrix(ctx, DateTime.UtcNow);

        var result = await CreateService(ctx).GetRecommendedQuestionsAsync(1, count: 10);

        var item = Assert.Single(result, r => r.Question.Id == 114);
        Assert.Equal(10, item.DaysSinceLastAttempt);
        Assert.Contains("10 ngày", item.Reason);
    }

    [Fact] // 15. never seen → candidate, DaysSince null, full novelty
    public async Task Questions_NeverSeen_IsCandidateWithNullDays()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx);
        SeedConcept(ctx, 1, "Weak");
        SeedMastery(ctx, 1, 1, 0.2, 5);
        SeedQuestion(ctx, 121);
        SeedMapping(ctx, 121, 1, "MANUAL");

        var result = await CreateService(ctx).GetRecommendedQuestionsAsync(1, count: 10);

        var item = Assert.Single(result);
        Assert.Equal(121, item.Question.Id);
        Assert.Null(item.DaysSinceLastAttempt);
        Assert.Contains("phù hợp với mức độ hiện tại", item.Reason);
    }

    // ── Difficulty (cases 16-19) ─────────────────────────────────

    [Fact] // 16. CalibratedDifficulty preferred over declared
    public async Task Questions_PrefersCalibratedDifficulty()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx);
        SeedConcept(ctx, 1, "Weak");
        SeedMastery(ctx, 1, 1, 0.2, 5);
        SeedQuestion(ctx, 131, difficulty: 3, calibrated: 2);
        SeedMapping(ctx, 131, 1, "MANUAL");

        var result = await CreateService(ctx).GetRecommendedQuestionsAsync(1, count: 10);

        Assert.Equal(2, Assert.Single(result).DifficultyUsed);
    }

    [Fact] // 17. fallback to declared Difficulty when uncalibrated
    public async Task Questions_FallsBackToDeclaredDifficulty()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx);
        SeedConcept(ctx, 1, "Weak");
        SeedMastery(ctx, 1, 1, 0.2, 5);
        SeedQuestion(ctx, 132, difficulty: 3, calibrated: null);
        SeedMapping(ctx, 132, 1, "MANUAL");

        var result = await CreateService(ctx).GetRecommendedQuestionsAsync(1, count: 10);

        Assert.Equal(3, Assert.Single(result).DifficultyUsed);
    }

    [Fact] // 18. mastery < 0.30 → target 1 ranks easy first
    public async Task Questions_LowMastery_PrefersEasyQuestions()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx);
        SeedConcept(ctx, 1, "Weak");
        SeedMastery(ctx, 1, 1, 0.2, 5);
        SeedQuestion(ctx, 133, difficulty: 3);
        SeedQuestion(ctx, 134, difficulty: 1);
        SeedMapping(ctx, 133, 1, "MANUAL");
        SeedMapping(ctx, 134, 1, "MANUAL");

        var result = await CreateService(ctx).GetRecommendedQuestionsAsync(1, count: 10);

        Assert.Equal(new[] { 134, 133 }, result.Select(r => r.Question.Id).ToArray());
    }

    [Fact] // 19. mastery 0.30–<0.50 → target 2 ranks medium first
    public async Task Questions_MidMastery_PrefersMediumQuestions()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx);
        SeedConcept(ctx, 1, "Weak");
        SeedMastery(ctx, 1, 1, 0.4, 5);
        SeedQuestion(ctx, 135, difficulty: 1);
        SeedQuestion(ctx, 136, difficulty: 2);
        SeedMapping(ctx, 135, 1, "MANUAL");
        SeedMapping(ctx, 136, 1, "MANUAL");

        var result = await CreateService(ctx).GetRecommendedQuestionsAsync(1, count: 10);

        Assert.Equal(new[] { 136, 135 }, result.Select(r => r.Question.Id).ToArray());
    }

    // ── Multiple concepts (cases 20-21) ─────────────────────────

    [Fact] // 20+21. one appearance, lowest-mastery context
    public async Task Questions_MultiConcept_AppearsOnceWithLowestMastery()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx);
        SeedConcept(ctx, 1, "Weaker");
        SeedConcept(ctx, 2, "Weak");
        SeedMastery(ctx, 1, 1, 0.1, 5);
        SeedMastery(ctx, 1, 2, 0.3, 5);
        SeedQuestion(ctx, 141);
        SeedMapping(ctx, 141, 1, "MANUAL");
        SeedMapping(ctx, 141, 2, "RULE");

        var result = await CreateService(ctx).GetRecommendedQuestionsAsync(1, count: 10);

        var item = Assert.Single(result);
        Assert.Equal(141, item.Question.Id);
        Assert.Equal(1, item.ConceptId);
        Assert.Equal(0.1, item.MasteryScore);
    }

    // ── Determinism (case 22) ────────────────────────────────────

    [Fact] // 22. same DB state → identical ordering twice
    public async Task Questions_SameQueryTwice_IdenticalOrdering()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        await SeedGovernanceMatrix(ctx);
        var svc = CreateService(ctx);

        var first = await svc.GetRecommendedQuestionsAsync(1, count: 10);
        var second = await svc.GetRecommendedQuestionsAsync(1, count: 10);

        Assert.Equal(
            first.Select(r => r.Question.Id).ToArray(),
            second.Select(r => r.Question.Id).ToArray());
        Assert.Equal(
            first.Select(r => r.Reason).ToArray(),
            second.Select(r => r.Reason).ToArray());
    }

    // ── Security (cases 23-25) ──────────────────────────────────

    [Fact] // 23. anonymous → 401 (controller requires Authorize)
    public void RecommendationsController_RequiresAuthorization()
    {
        var authorize = typeof(RecommendationsController)
            .GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true);
        Assert.NotEmpty(authorize);
    }

    [Fact] // 24. User A cannot query User B mastery
    public async Task Questions_UserIsolation()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx, 1);
        SeedUser(ctx, 2);
        SeedConcept(ctx, 1, "Weak");
        SeedMastery(ctx, 2, 1, 0.2, 5);
        SeedQuestion(ctx, 151);
        SeedMapping(ctx, 151, 1, "MANUAL");

        Assert.Empty(await CreateService(ctx).GetWeakConceptsAsync(1));
        Assert.Empty(await CreateService(ctx).GetRecommendedQuestionsAsync(1, count: 10));
        Assert.Single(await CreateService(ctx).GetRecommendedQuestionsAsync(2, count: 10));
    }

    [Fact] // 25. invalid quizSetId → 404 via NotFoundException
    public async Task Questions_InvalidQuizSetId_ThrowsNotFound()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx);
        SeedConcept(ctx, 1, "Weak");
        SeedMastery(ctx, 1, 1, 0.2, 5);
        var quizSets = new Mock<IQuizSetService>();
        quizSets.Setup(s => s.QuizSetExistsAsync(999)).ReturnsAsync(false);

        await Assert.ThrowsAsync<NotFoundException>(() =>
            CreateService(ctx, quizSets).GetRecommendedQuestionsAsync(1, count: 10, quizSetId: 999));
    }

    [Fact] // count bounds + quizSet scoping
    public async Task Questions_CountBoundsAndQuizSetScope()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        await SeedGovernanceMatrix(ctx);
        var svc = CreateService(ctx);

        await Assert.ThrowsAsync<ValidException>(() => svc.GetRecommendedQuestionsAsync(1, count: 0));
        await Assert.ThrowsAsync<ValidException>(() => svc.GetRecommendedQuestionsAsync(1, count: 51));

        ctx.QuizSets.Add(new QuizSet { Id = 7, CreatorId = 1, Title = "Set", CategoryId = 1 });
        ctx.SaveChanges();
        var q = ctx.Questions.Single(x => x.Id == 101);
        q.QuizSetId = 7;
        await ctx.SaveChangesAsync();
        var quizSets = new Mock<IQuizSetService>();
        quizSets.Setup(s => s.QuizSetExistsAsync(7)).ReturnsAsync(true);

        var scoped = await CreateService(ctx, quizSets)
            .GetRecommendedQuestionsAsync(1, count: 10, quizSetId: 7);
        Assert.Equal(new[] { 101 }, scoped.Select(r => r.Question.Id).ToArray());
    }

    // ── Empty states (cases 26-28) ───────────────────────────────

    [Fact] // 26. no weak concepts → []
    public async Task Questions_NoWeakConcepts_ReturnsEmpty()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx);
        Assert.Empty(await CreateService(ctx).GetRecommendedQuestionsAsync(1, count: 10));
    }

    [Fact] // 27. no valid candidates → []
    public async Task Questions_NoCandidates_ReturnsEmpty()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx);
        SeedConcept(ctx, 1, "Weak");
        SeedMastery(ctx, 1, 1, 0.2, 5);
        // mapped but unapproved
        SeedQuestion(ctx, 161, approved: false);
        SeedMapping(ctx, 161, 1, "MANUAL");

        Assert.Empty(await CreateService(ctx).GetRecommendedQuestionsAsync(1, count: 10));
    }

    [Fact] // 28. all candidates recently seen → []
    public async Task Questions_AllRecentlySeen_ReturnsEmpty()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx);
        SeedConcept(ctx, 1, "Weak");
        SeedMastery(ctx, 1, 1, 0.2, 5);
        SeedSession(ctx, 1, 1);
        SeedQuestion(ctx, 162);
        SeedMapping(ctx, 162, 1, "MANUAL");
        SeedEvent(ctx, 1, 162, DateTime.UtcNow.AddHours(-1), sessionId: 1);

        Assert.Empty(await CreateService(ctx).GetRecommendedQuestionsAsync(1, count: 10));
    }

    // ── Cap per concept ─────────────────────────────────────────

    [Fact]
    public async Task Questions_CappedAtThreePerConcept()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedUser(ctx);
        SeedConcept(ctx, 1, "Weak");
        SeedMastery(ctx, 1, 1, 0.2, 5);
        for (var id = 171; id <= 175; id++)
        {
            SeedQuestion(ctx, id, difficulty: 1);
            SeedMapping(ctx, id, 1, "MANUAL");
        }

        var result = await CreateService(ctx).GetRecommendedQuestionsAsync(1, count: 10);

        Assert.Equal(3, result.Count);
    }
}
