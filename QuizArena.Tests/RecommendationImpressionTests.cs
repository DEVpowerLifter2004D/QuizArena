using AutoMapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Moq;
using QuizArena.Controllers;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Interfaces;
using QuizArena.Mappers;
using QuizArena.Models;
using QuizArena.Repositories;
using QuizArena.Services;
using System.Text.Json;

namespace QuizArena.Tests;

/// <summary>
/// Phase 2D — recommendation telemetry tests (impression creation, append-only,
/// security, failure isolation, 72h attribution). Isolated EF InMemory
/// databases; no production rows touched.
/// </summary>
public class RecommendationImpressionTests
{
    private static IMapper CreateMapper() =>
        new MapperConfiguration(c => c.AddProfile<UserProfile>()).CreateMapper();

    private static RecommendationService CreateService(
        AppDbContext ctx,
        Mock<IQuizSetService>? quizSets = null,
        ILogger<RecommendationService>? logger = null)
    {
        var questionRepo = new QuestionRepository(ctx);
        var mastery = new UserConceptMasteryService(ctx, new TaxonomyRepository(ctx));
        return new RecommendationService(
            ctx, mastery, questionRepo,
            (quizSets ?? new Mock<IQuizSetService>()).Object, CreateMapper(), logger);
    }

    private static void SeedUser(AppDbContext ctx, int userId = 1)
    {
        ctx.Users.Add(TestDataBuilders.CreateUser(userId, $"Learner{userId}"));
        ctx.SaveChanges();
    }

    private static void SeedWeakSetup(AppDbContext ctx, int userId = 1, int conceptId = 1)
    {
        SeedUser(ctx, userId);
        if (!ctx.Categories.Any(c => c.Id == 1))
            ctx.Categories.Add(TestDataBuilders.CreateCategory(1, "Science"));
        if (!ctx.SubTopics.Any(s => s.Id == 1))
            ctx.SubTopics.Add(new SubTopic { Id = 1, CategoryId = 1, Name = "Sub1" });
        if (!ctx.Concepts.Any(c => c.Id == conceptId))
            ctx.Concepts.Add(new Concept { Id = conceptId, SubTopicId = 1, Name = $"Concept{conceptId}" });
        ctx.SaveChanges();
    }

    private static int SeedMappedQuestion(
        AppDbContext ctx, int id, int conceptId, string source = "MANUAL",
        bool approved = true, int difficulty = 2, int? calibrated = null, int? quizSetId = null)
    {
        var q = TestDataBuilders.CreateQuestion(id, 1, difficulty, $"Telemetry question {id} content here?");
        q.IsApproved = approved;
        q.QuizSetId = quizSetId;
        q.CalibratedDifficulty = calibrated;
        ctx.Questions.Add(q);
        ctx.QuestionConcepts.Add(new QuestionConcept
        {
            QuestionId = id, ConceptId = conceptId, Source = source,
        });
        ctx.SaveChanges();
        return id;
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

    private static List<double> ParseScores(string json) =>
        JsonSerializer.Deserialize<List<double>>(json) ?? new List<double>();

    private static List<int> ParseIds(string json) =>
        JsonSerializer.Deserialize<List<int>>(json) ?? new List<int>();

    // ── Impression creation (cases 1-8) ─────────────────────────

    [Fact] // 1. Successful GET → exactly 1 impression.
    public async Task SuccessfulGet_CreatesExactlyOneImpression()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedWeakSetup(ctx);
        SeedMappedQuestion(ctx, 101, 1);
        SeedMastery(ctx, 1, 1, 0.32, 5);

        var result = await CreateService(ctx).GetRecommendedQuestionsAsync(1);

        Assert.Single(result);
        Assert.Equal(1, ctx.RecommendationImpressions.Count());
    }

    [Fact] // 2. Two successful GETs → exactly 2 impressions.
    public async Task TwoGets_CreateTwoImpressions()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedWeakSetup(ctx);
        SeedMappedQuestion(ctx, 101, 1);
        SeedMastery(ctx, 1, 1, 0.32, 5);
        var svc = CreateService(ctx);

        await svc.GetRecommendedQuestionsAsync(1);
        await svc.GetRecommendedQuestionsAsync(1);

        Assert.Equal(2, ctx.RecommendationImpressions.Count());
    }

    [Fact] // 3+4+5. IDs and scores equal the returned response, in order.
    public async Task ImpressionContent_MatchesReturnedResponse()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedWeakSetup(ctx);
        SeedMappedQuestion(ctx, 101, 1, difficulty: 2);
        SeedMappedQuestion(ctx, 102, 1, difficulty: 1);
        SeedMastery(ctx, 1, 1, 0.32, 5);

        var result = await CreateService(ctx).GetRecommendedQuestionsAsync(1);
        var impression = Assert.Single(ctx.RecommendationImpressions);

        Assert.Equal(
            result.Select(r => r.Question.Id).ToList(),
            ParseIds(impression.QuestionIdsJson));
        Assert.Equal(
            result.Select(r => r.ConceptId).ToList(),
            ParseIds(impression.ConceptIdsJson));
        // Scores are internal; verify count, order-alignment and finiteness.
        var scores = ParseScores(impression.ScoresJson);
        Assert.Equal(result.Count, scores.Count);
        Assert.All(scores, s => Assert.True(double.IsFinite(s)));
        // Final response order is score DESC.
        Assert.Equal(scores.OrderByDescending(s => s).ToList(), scores);
    }

    [Fact] // 5b. Hand-computed score pins the formula end-to-end.
    public async Task ImpressionScore_MatchesHandComputedValue()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedWeakSetup(ctx);
        SeedMappedQuestion(ctx, 101, 1, difficulty: 2);
        SeedMastery(ctx, 1, 1, 0.32, 5);

        await CreateService(ctx).GetRecommendedQuestionsAsync(1);
        var scores = ParseScores(ctx.RecommendationImpressions.Single().ScoresJson);

        // mastery 0.32 → target 2; diff 2 → fit full; never seen → novelty full:
        // 0.5*(0.5-0.32) + 0.3*1 + 0.2 = 0.59
        Assert.Single(scores);
        Assert.Equal(0.59, scores[0], 9);
    }

    [Fact] // 6. AlgorithmVersion is the single constant.
    public async Task Impression_UsesSingleAlgorithmVersionConstant()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedWeakSetup(ctx);
        SeedMappedQuestion(ctx, 101, 1);
        SeedMastery(ctx, 1, 1, 0.32, 5);

        await CreateService(ctx).GetRecommendedQuestionsAsync(1);

        Assert.Equal(RecommendationService.AlgorithmVersion,
            ctx.RecommendationImpressions.Single().AlgorithmVersion);
        Assert.Equal("v1-deterministic",
            ctx.RecommendationImpressions.Single().AlgorithmVersion);
    }

    [Fact] // 7. CreatedAt comes from the server clock.
    public async Task Impression_CreatedAt_IsServerTime()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedWeakSetup(ctx);
        SeedMappedQuestion(ctx, 101, 1);
        SeedMastery(ctx, 1, 1, 0.32, 5);

        var before = DateTime.UtcNow.AddSeconds(-5);
        await CreateService(ctx).GetRecommendedQuestionsAsync(1);
        var after = DateTime.UtcNow.AddSeconds(5);

        var createdAt = ctx.RecommendationImpressions.Single().CreatedAt;
        Assert.InRange(createdAt, before, after);
    }

    [Fact] // 8. Empty recommendation → impression with empty arrays.
    public async Task EmptyResult_StillCreatesImpressionWithEmptyArrays()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedWeakSetup(ctx);
        SeedMastery(ctx, 1, 1, 0.32, 5);
        // No mappings → no candidates → [].

        var result = await CreateService(ctx).GetRecommendedQuestionsAsync(1);
        var impression = Assert.Single(ctx.RecommendationImpressions);

        Assert.Empty(result);
        Assert.Equal("[]", impression.QuestionIdsJson);
        Assert.Equal("[]", impression.ConceptIdsJson);
        Assert.Equal("[]", impression.ScoresJson);
        Assert.Equal(1, impression.UserId);
    }

    // ── Append-only (cases 9-10) ─────────────────────────────────

    [Fact] // 9+10. Previous impression unchanged; second GET is a new row.
    public async Task Impressions_AreAppendOnly()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedWeakSetup(ctx);
        SeedMappedQuestion(ctx, 101, 1);
        SeedMastery(ctx, 1, 1, 0.32, 5);
        var svc = CreateService(ctx);

        await svc.GetRecommendedQuestionsAsync(1);
        var first = ctx.RecommendationImpressions.AsNoTracking().Single();
        await svc.GetRecommendedQuestionsAsync(1);

        var rows = ctx.RecommendationImpressions.AsNoTracking().OrderBy(i => i.Id).ToList();
        Assert.Equal(2, rows.Count);
        Assert.NotEqual(rows[0].Id, rows[1].Id);
        Assert.Equal(first.QuestionIdsJson, rows[0].QuestionIdsJson);
        Assert.Equal(first.ConceptIdsJson, rows[0].ConceptIdsJson);
        Assert.Equal(first.ScoresJson, rows[0].ScoresJson);
        Assert.Equal(first.AlgorithmVersion, rows[0].AlgorithmVersion);
        Assert.Equal(first.CreatedAt, rows[0].CreatedAt);
    }

    // ── Security (cases 11-13) ───────────────────────────────────

    [Fact] // 11. Impressions always carry the calling user's id.
    public async Task Impressions_AlwaysAttributeCallingUser()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedWeakSetup(ctx, userId: 1);
        SeedWeakSetup(ctx, userId: 2);
        SeedMappedQuestion(ctx, 101, 1);
        SeedMastery(ctx, 2, 1, 0.2, 5);
        var svc = CreateService(ctx);

        await svc.GetRecommendedQuestionsAsync(1); // user 1: no weak concepts → []
        await svc.GetRecommendedQuestionsAsync(2); // user 2: one candidate

        var rows = ctx.RecommendationImpressions.OrderBy(i => i.Id).ToList();
        Assert.Equal(2, rows.Count);
        Assert.Equal(1, rows[0].UserId);
        Assert.Equal("[]", rows[0].QuestionIdsJson);
        Assert.Equal(2, rows[1].UserId);
        Assert.NotEqual("[]", rows[1].QuestionIdsJson);
    }

    [Fact] // 12. No client-supplied UserId channel exists.
    public async Task RecommendationDtos_ExposeNoUserId()
    {
        await Task.CompletedTask;
        foreach (var t in new[] { typeof(WeakConceptDto), typeof(RecommendedQuestionDto) })
        {
            Assert.DoesNotContain("UserId", t.GetProperties().Select(p => p.Name));
        }
        // Service takes userId as an explicit server-side parameter, never from DTOs.
        var param = typeof(IRecommendationService)
            .GetMethod(nameof(IRecommendationService.GetRecommendedQuestionsAsync))!
            .GetParameters();
        Assert.Equal("userId", param[0].Name);
    }

    [Fact] // 13. Existing authorization behavior unchanged ([Authorize] kept).
    public void RecommendationsController_StillRequiresAuthorization()
    {
        var authorize = typeof(RecommendationsController)
            .GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true);
        Assert.NotEmpty(authorize);
    }

    // ── Failure isolation (cases 14-16) ──────────────────────────

    private sealed class FailingImpressionContext : AppDbContext
    {
        public FailingImpressionContext(DbContextOptions<AppDbContext> options) : base(options) { }

        public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            if (ChangeTracker.Entries<RecommendationImpression>()
                    .Any(e => e.State == EntityState.Added))
                throw new InvalidOperationException("Simulated telemetry persistence failure.");
            return base.SaveChangesAsync(cancellationToken);
        }
    }

    private static FailingImpressionContext CreateFailingContext(string dbName)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(dbName)
            .Options;
        return new FailingImpressionContext(options);
    }

    [Fact] // 14+15. Telemetry failure → response still succeeds with correct items.
    public async Task TelemetryFailure_ResponseStillSucceeds()
    {
        var dbName = Guid.NewGuid().ToString();
        using var seedCtx = TestHelpers.CreateInMemoryContext(dbName);
        SeedWeakSetup(seedCtx);
        SeedMappedQuestion(seedCtx, 101, 1);
        SeedMastery(seedCtx, 1, 1, 0.32, 5);

        using var ctx = CreateFailingContext(dbName);
        var logger = new Mock<ILogger<RecommendationService>>();
        var svc = CreateService(ctx, logger: logger.Object);

        var result = await svc.GetRecommendedQuestionsAsync(1);

        var item = Assert.Single(result);
        Assert.Equal(101, item.Question.Id);
        Assert.Contains("Concept1", item.Reason, StringComparison.OrdinalIgnoreCase);
    }

    [Fact] // 16. Telemetry failure is logged (not silently swallowed).
    public async Task TelemetryFailure_IsLoggedAsError()
    {
        var dbName = Guid.NewGuid().ToString();
        using var seedCtx = TestHelpers.CreateInMemoryContext(dbName);
        SeedWeakSetup(seedCtx);
        SeedMappedQuestion(seedCtx, 101, 1);
        SeedMastery(seedCtx, 1, 1, 0.32, 5);

        using var ctx = CreateFailingContext(dbName);
        var logger = new Mock<ILogger<RecommendationService>>();
        await CreateService(ctx, logger: logger.Object).GetRecommendedQuestionsAsync(1);

        logger.Verify(
            x => x.Log(
                LogLevel.Error,
                It.IsAny<EventId>(),
                It.Is<It.IsAnyType>((v, t) => true),
                It.IsAny<Exception>(),
                It.IsAny<Func<It.IsAnyType, Exception?, string>>()),
            Times.Once);
    }

    // ── Attribution (cases 17-21) ────────────────────────────────

    private static DateTime T0 => new DateTime(2026, 9, 1, 12, 0, 0, DateTimeKind.Utc);

    private static Services.RecommendationAttribution.AttributionImpression Imp(
        int id, int userId, DateTime createdAt, params int[] questionIds) =>
        new(id, userId, questionIds.ToList(), createdAt);

    [Fact] // 17. Event inside 72h → attributed.
    public void Attribution_EventInsideWindow_IsAttributed()
    {
        var imp = Imp(1, 10, T0, 101, 102);

        var found = Services.RecommendationAttribution.FindAttributingImpression(
            new[] { imp }, 10, 101, T0.AddHours(71));

        Assert.NotNull(found);
        Assert.Equal(1, found!.Id);
    }

    [Fact] // 18. Event exactly at 72h → attributed (inclusive upper bound).
    public void Attribution_EventExactlyAt72h_IsAttributed()
    {
        var imp = Imp(1, 10, T0, 101);

        var found = Services.RecommendationAttribution.FindAttributingImpression(
            new[] { imp }, 10, 101, T0.AddHours(72));

        Assert.NotNull(found);
    }

    [Fact] // 19. Event after 72h → not attributed.
    public void Attribution_EventAfterWindow_IsNotAttributed()
    {
        var imp = Imp(1, 10, T0, 101);

        var found = Services.RecommendationAttribution.FindAttributingImpression(
            new[] { imp }, 10, 101, T0.AddHours(72).AddSeconds(1));

        Assert.Null(found);
    }

    [Fact] // 20. Event before impression → not attributed.
    public void Attribution_EventBeforeImpression_IsNotAttributed()
    {
        var imp = Imp(1, 10, T0, 101);

        var found = Services.RecommendationAttribution.FindAttributingImpression(
            new[] { imp }, 10, 101, T0.AddSeconds(-1));

        Assert.Null(found);
    }

    [Fact] // 21. Multiple impressions → nearest valid previous wins.
    public void Attribution_MultipleImpressions_NearestValidPreviousWins()
    {
        var older = Imp(1, 10, T0, 101);                 // expires at T0+72h
        var newer = Imp(2, 10, T0.AddHours(10), 101);    // expires at T0+82h

        // Both valid → newer wins.
        var both = Services.RecommendationAttribution.FindAttributingImpression(
            new[] { older, newer }, 10, 101, T0.AddHours(20));
        Assert.Equal(2, both!.Id);

        // Only newer still valid → newer wins.
        var onlyNewer = Services.RecommendationAttribution.FindAttributingImpression(
            new[] { older, newer }, 10, 101, T0.AddHours(80));
        Assert.Equal(2, onlyNewer!.Id);

        // Different user / different question → null.
        Assert.Null(Services.RecommendationAttribution.FindAttributingImpression(
            new[] { older, newer }, 99, 101, T0.AddHours(20)));
        Assert.Null(Services.RecommendationAttribution.FindAttributingImpression(
            new[] { older, newer }, 10, 999, T0.AddHours(20)));
    }

    [Fact] // Attribution helper: entity projection + malformed JSON safety.
    public void Attribution_FromEntity_ParsesAndDegradesSafely()
    {
        var entity = new RecommendationImpression
        {
            Id = 7, UserId = 10, CreatedAt = T0, AlgorithmVersion = "v1-deterministic",
            QuestionIdsJson = "[101,102]", ConceptIdsJson = "[1,1]", ScoresJson = "[0.5,0.4]",
        };

        var parsed = Services.RecommendationAttribution.FromEntity(entity);
        Assert.Equal(new[] { 101, 102 }, parsed.QuestionIds.ToArray());

        Assert.Empty(Services.RecommendationAttribution.ParseIds("not-json"));
        Assert.Empty(Services.RecommendationAttribution.ParseIds(""));
    }
}
