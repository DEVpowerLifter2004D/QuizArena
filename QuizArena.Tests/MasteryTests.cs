using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using QuizArena.Controllers;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Models;
using QuizArena.Repositories;
using QuizArena.Services;

namespace QuizArena.Tests;

/// <summary>
/// Phase 2B — Knowledge Structure + Mastery Foundation tests.
/// Isolated EF InMemory databases; taxonomy/mastery only, no production rows.
/// </summary>
public class MasteryTests
{
    private static TaxonomyService Taxonomy(AppDbContext ctx) =>
        new(new TaxonomyRepository(ctx));

    private static UserConceptMasteryService Mastery(AppDbContext ctx) =>
        new(ctx, new TaxonomyRepository(ctx));

    private static async Task<(int subTopicId, int conceptId)> SeedTaxonomy(
        AppDbContext ctx, int categoryId = 7,
        string sub = "Algebra", string concept = "Linear equations")
    {
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Learner"));
        ctx.Categories.Add(TestDataBuilders.CreateCategory(categoryId, "Science"));
        await ctx.SaveChangesAsync();
        var tax = Taxonomy(ctx);
        var s = await tax.CreateSubTopicAsync(new CreateSubTopicDto
            { CategoryId = categoryId, Name = sub });
        var c = await tax.CreateConceptAsync(new CreateConceptDto
            { SubTopicId = s.Id, Name = concept });
        return (s.Id, c.Id);
    }

    private static async Task<int> SeedQuestion(
        AppDbContext ctx, int questionId, int setId = 12, int categoryId = 7, int difficulty = 2)
    {
        if (!ctx.QuizSets.Any(q => q.Id == setId))
            ctx.QuizSets.Add(new QuizSet
                { Id = setId, CreatorId = 1, Title = "Set", CategoryId = categoryId, IsPublic = true });
        var q = TestDataBuilders.CreateQuestion(questionId, categoryId, difficulty,
            $"What is mastery test question number {questionId} content?");
        q.QuizSetId = setId;
        ctx.Questions.Add(q);
        await ctx.SaveChangesAsync();
        return questionId;
    }

    private static FinishStudySessionRequestDto Payload(
        string mode, int setId, Guid key, params StudyAnswerInputDto[] answers) => new()
    {
        ClientKey = key,
        Mode = mode,
        QuizSetId = setId,
        StartedAt = DateTime.UtcNow.AddMinutes(-5),
        Answers = answers.ToList(),
    };

    private static StudyAnswerInputDto Ans(int questionId, string? key, int attempt = 1) => new()
    {
        QuestionId = questionId, AttemptNo = attempt,
        ChosenOptionKey = key, TimeSpentSeconds = null,
    };

    private static StudyAnswerInputDto Flash(int questionId, string outcome) => new()
    {
        QuestionId = questionId, AttemptNo = 1,
        ChosenOptionKey = null, TimeSpentSeconds = null, Outcome = outcome,
    };

    // ── Taxonomy ────────────────────────────────────────────────

    [Fact]
    public async Task CreateSubTopic_Valid_Persists()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "U"));
        ctx.Categories.Add(TestDataBuilders.CreateCategory(7, "Science"));
        await ctx.SaveChangesAsync();

        var dto = await Taxonomy(ctx).CreateSubTopicAsync(new CreateSubTopicDto
            { CategoryId = 7, Name = "  Algebra  ", Description = "Equations" });

        Assert.True(dto.Id > 0);
        Assert.Equal("Algebra", dto.Name); // trimmed
        Assert.True(dto.IsActive);
    }

    [Fact]
    public async Task CreateSubTopic_InvalidCategory_ThrowsNotFound()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        await Assert.ThrowsAsync<NotFoundException>(() => Taxonomy(ctx).CreateSubTopicAsync(
            new CreateSubTopicDto { CategoryId = 999, Name = "Algebra" }));
    }

    [Fact]
    public async Task CreateSubTopic_DuplicateName_ThrowsConflict()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        await SeedTaxonomy(ctx);
        await Assert.ThrowsAsync<ConflictException>(() => Taxonomy(ctx).CreateSubTopicAsync(
            new CreateSubTopicDto { CategoryId = 7, Name = "Algebra" }));
    }

    [Fact]
    public async Task CreateConcept_Valid_Persists()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (subId, _) = await SeedTaxonomy(ctx);
        var dto = await Taxonomy(ctx).CreateConceptAsync(new CreateConceptDto
            { SubTopicId = subId, Name = "Quadratic equations" });
        Assert.True(dto.Id > 0);
        Assert.Equal(subId, dto.SubTopicId);
    }

    [Fact]
    public async Task CreateConcept_InvalidSubTopic_ThrowsNotFound()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        await Assert.ThrowsAsync<NotFoundException>(() => Taxonomy(ctx).CreateConceptAsync(
            new CreateConceptDto { SubTopicId = 999, Name = "X" }));
    }

    [Fact]
    public async Task CreateConcept_DuplicateName_ThrowsConflict()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (subId, _) = await SeedTaxonomy(ctx);
        await Assert.ThrowsAsync<ConflictException>(() => Taxonomy(ctx).CreateConceptAsync(
            new CreateConceptDto { SubTopicId = subId, Name = "Linear equations" }));
    }

    [Fact]
    public async Task CreateKnowledgePoint_Valid_Persists()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        var dto = await Taxonomy(ctx).CreateKnowledgePointAsync(new CreateKnowledgePointDto
            { ConceptId = conceptId, Name = "Slope-intercept form" });
        Assert.True(dto.Id > 0);
    }

    [Fact]
    public async Task CreateKnowledgePoint_InvalidConcept_ThrowsNotFound()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        await Assert.ThrowsAsync<NotFoundException>(() => Taxonomy(ctx).CreateKnowledgePointAsync(
            new CreateKnowledgePointDto { ConceptId = 999, Name = "X" }));
    }

    [Fact]
    public async Task CreateKnowledgePoint_DuplicateName_ThrowsConflict()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await Taxonomy(ctx).CreateKnowledgePointAsync(new CreateKnowledgePointDto
            { ConceptId = conceptId, Name = "Slope" });
        await Assert.ThrowsAsync<ConflictException>(() => Taxonomy(ctx).CreateKnowledgePointAsync(
            new CreateKnowledgePointDto { ConceptId = conceptId, Name = "Slope" }));
    }

    [Fact]
    public async Task TaxonomyReads_ReturnActiveOnly_OrderedByName()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (subId, conceptId) = await SeedTaxonomy(ctx);
        var tax = Taxonomy(ctx);
        await tax.CreateConceptAsync(new CreateConceptDto { SubTopicId = subId, Name = "AAA concept" });
        ctx.Concepts.Single(c => c.Name == "AAA concept").IsActive = false;
        await ctx.SaveChangesAsync();

        var concepts = await tax.GetConceptsAsync(subId);
        Assert.DoesNotContain(concepts, c => c.Name == "AAA concept");
        Assert.Contains(concepts, c => c.Name == "Linear equations");
        var subs = await tax.GetSubTopicsAsync(7);
        Assert.Single(subs);
        await Assert.ThrowsAsync<NotFoundException>(() => tax.GetSubTopicsAsync(999));
    }

    // ── QuestionConcept ─────────────────────────────────────────

    [Fact]
    public async Task AssignMapping_ValidManual_Persists()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101);
        var dto = await Taxonomy(ctx).AssignQuestionConceptAsync(101,
            new AssignQuestionConceptDto { ConceptId = conceptId });
        Assert.Equal(ConceptMappingSources.Manual, dto.Source); // default
        Assert.Null(dto.Confidence);
    }

    [Fact]
    public async Task AssignMapping_AllSourcesAccepted_ButOnlyAuthoritativeCount()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        var tax = Taxonomy(ctx);
        var sources = new[] { "MANUAL", "RULE", "AI", "IMPORTED" };
        for (var i = 0; i < sources.Length; i++)
        {
            await SeedQuestion(ctx, 101 + i);
            var dto = await tax.AssignQuestionConceptAsync(101 + i,
                new AssignQuestionConceptDto { ConceptId = conceptId, Source = sources[i], Confidence = 80 });
            Assert.Equal(sources[i], dto.Source);
            Assert.Equal(80, dto.Confidence);
        }
        // All four stored (transparent), but only MANUAL/RULE feed mastery.
        Assert.Equal(4, ctx.QuestionConcepts.Count());
        var svc = FinishWithMastery(ctx);
        await svc.FinishSessionAsync(1, Payload("LEARN", 12, Guid.NewGuid(),
            Ans(101, "A"), Ans(102, "A"), Ans(103, "A"), Ans(104, "A")));
        var m = await Mastery(ctx).GetUserMasteryForConceptAsync(1, conceptId);
        Assert.NotNull(m);
        Assert.Equal(2, m!.SeenCount); // only the MANUAL + RULE questions
        Assert.Equal(0.755, m.MasteryScore!.Value, 9); // 0.65 then 0.65+0.3*0.35
    }

    [Fact]
    public async Task AssignMapping_Duplicate_ThrowsConflict()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101);
        var tax = Taxonomy(ctx);
        await tax.AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = conceptId });
        await Assert.ThrowsAsync<ConflictException>(() => tax.AssignQuestionConceptAsync(101,
            new AssignQuestionConceptDto { ConceptId = conceptId, Source = "AI" }));
    }

    [Fact]
    public async Task AssignMapping_InvalidQuestionOrConcept_ThrowsNotFound()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101);
        var tax = Taxonomy(ctx);
        await Assert.ThrowsAsync<NotFoundException>(() => tax.AssignQuestionConceptAsync(999,
            new AssignQuestionConceptDto { ConceptId = conceptId }));
        await Assert.ThrowsAsync<NotFoundException>(() => tax.AssignQuestionConceptAsync(101,
            new AssignQuestionConceptDto { ConceptId = 999 }));
    }

    [Fact]
    public async Task AssignMapping_InvalidSourceOrConfidence_Rejected()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101);
        var tax = Taxonomy(ctx);
        await Assert.ThrowsAsync<ValidException>(() => tax.AssignQuestionConceptAsync(101,
            new AssignQuestionConceptDto { ConceptId = conceptId, Source = "GUESS" }));
        await Assert.ThrowsAsync<ValidException>(() => tax.AssignQuestionConceptAsync(101,
            new AssignQuestionConceptDto { ConceptId = conceptId, Confidence = 101 }));
        await Assert.ThrowsAsync<ValidException>(() => tax.AssignQuestionConceptAsync(101,
            new AssignQuestionConceptDto { ConceptId = conceptId, Confidence = -1 }));
    }

    [Fact]
    public async Task UnassignMapping_IsIdempotent()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101);
        var tax = Taxonomy(ctx);
        await tax.AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = conceptId });
        await tax.UnassignQuestionConceptAsync(101, conceptId);
        await tax.UnassignQuestionConceptAsync(101, conceptId); // absent → still success
        Assert.Empty(await tax.GetQuestionConceptsAsync(101));
        await Assert.ThrowsAsync<NotFoundException>(() => tax.UnassignQuestionConceptAsync(999, conceptId));
    }

    // ── Mastery: objective evidence ─────────────────────────────

    private static StudySessionService FinishWithMastery(AppDbContext ctx) =>
        new(ctx, new UserConceptMasteryService(ctx, new TaxonomyRepository(ctx)));

    [Fact]
    public async Task Mastery_FirstCorrect_Is065()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101);
        await Taxonomy(ctx).AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = conceptId });
        var svc = FinishWithMastery(ctx);
        await svc.FinishSessionAsync(1, Payload("LEARN", 12, Guid.NewGuid(), Ans(101, "A")));

        var m = await Mastery(ctx).GetUserMasteryForConceptAsync(1, conceptId);
        Assert.NotNull(m);
        Assert.Equal(0.65, m!.MasteryScore!.Value, 9);
        Assert.Equal(1, m.SeenCount);
        Assert.Equal(1, m.CorrectCount);
        Assert.Equal(0, m.WrongCount);
        Assert.NotNull(m.LastCorrectAt);
        Assert.Null(m.LastWrongAt);
    }

    [Fact]
    public async Task Mastery_FirstWrong_Is035()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101);
        await Taxonomy(ctx).AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = conceptId });
        var svc = FinishWithMastery(ctx);
        await svc.FinishSessionAsync(1, Payload("LEARN", 12, Guid.NewGuid(), Ans(101, "B")));

        var m = await Mastery(ctx).GetUserMasteryForConceptAsync(1, conceptId);
        Assert.Equal(0.35, m!.MasteryScore!.Value, 9);
        Assert.Equal(1, m.WrongCount);
    }

    [Fact]
    public async Task Mastery_CorrectThenWrong_FollowsEma()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101);
        await Taxonomy(ctx).AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = conceptId });
        var svc = FinishWithMastery(ctx);
        await svc.FinishSessionAsync(1, Payload("LEARN", 12, Guid.NewGuid(), Ans(101, "A")));
        await svc.FinishSessionAsync(1, Payload("SMART_PRACTICE", 12, Guid.NewGuid(), Ans(101, "B")));

        var m = await Mastery(ctx).GetUserMasteryForConceptAsync(1, conceptId);
        // 0.65 then 0.65 + 0.3 * (0 - 0.65) = 0.455
        Assert.Equal(0.455, m!.MasteryScore!.Value, 9);
        Assert.Equal(2, m.SeenCount);
    }

    [Fact]
    public async Task Mastery_RebuildTwice_IsDeterministic()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101);
        await SeedQuestion(ctx, 102);
        await Taxonomy(ctx).AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = conceptId });
        await Taxonomy(ctx).AssignQuestionConceptAsync(102, new AssignQuestionConceptDto { ConceptId = conceptId });
        var svc = FinishWithMastery(ctx);
        await svc.FinishSessionAsync(1, Payload("LEARN", 12, Guid.NewGuid(), Ans(101, "A"), Ans(102, "B")));
        await svc.FinishSessionAsync(1, Payload("TEST", 12, Guid.NewGuid(), Ans(101, "B")));

        var first = await Mastery(ctx).RebuildUserAsync(1);
        var second = await Mastery(ctx).RebuildUserAsync(1);
        Assert.Equal(first.Single().MasteryScore, second.Single().MasteryScore);
        Assert.InRange(first.Single().MasteryScore!.Value, 0.0, 1.0);
    }

    [Fact]
    public async Task Mastery_UnmappedConcept_HasNoRow()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (subId, _) = await SeedTaxonomy(ctx);
        var lonely = await Taxonomy(ctx).CreateConceptAsync(new CreateConceptDto
            { SubTopicId = subId, Name = "Unmapped concept" });
        await SeedQuestion(ctx, 101); // no mapping assigned
        var svc = FinishWithMastery(ctx);
        await svc.FinishSessionAsync(1, Payload("LEARN", 12, Guid.NewGuid(), Ans(101, "A")));

        Assert.Null(await Mastery(ctx).GetUserMasteryForConceptAsync(1, lonely.Id));
        Assert.Empty(await Mastery(ctx).GetUserMasteryAsync(1));
    }

    [Fact]
    public async Task Mastery_AiMapping_DoesNotCount()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101);
        await Taxonomy(ctx).AssignQuestionConceptAsync(101,
            new AssignQuestionConceptDto { ConceptId = conceptId, Source = "AI", Confidence = 95 });
        var svc = FinishWithMastery(ctx);
        await svc.FinishSessionAsync(1, Payload("LEARN", 12, Guid.NewGuid(), Ans(101, "A")));

        Assert.Null(await Mastery(ctx).GetUserMasteryForConceptAsync(1, conceptId));
    }

    [Fact]
    public async Task Mastery_MultiConceptQuestion_AppliesToBoth()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (subId, c1) = await SeedTaxonomy(ctx);
        var c2 = await Taxonomy(ctx).CreateConceptAsync(new CreateConceptDto
            { SubTopicId = subId, Name = "Second concept" });
        await SeedQuestion(ctx, 101);
        var tax = Taxonomy(ctx);
        await tax.AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = c1 });
        await tax.AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = c2.Id });
        var svc = FinishWithMastery(ctx);
        await svc.FinishSessionAsync(1, Payload("LEARN", 12, Guid.NewGuid(), Ans(101, "A")));

        var list = await Mastery(ctx).GetUserMasteryAsync(1);
        Assert.Equal(2, list.Count);
        Assert.All(list, m => Assert.Equal(0.65, m.MasteryScore!.Value, 9));
    }

    // ── Mastery: flashcard evidence ─────────────────────────────

    [Fact]
    public async Task Mastery_SelfMastered_MovesSlowerThanObjective()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101);
        await Taxonomy(ctx).AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = conceptId });
        var svc = FinishWithMastery(ctx);
        await svc.FinishSessionAsync(1, Payload("FLASHCARD", 12, Guid.NewGuid(),
            Flash(101, LearningOutcomes.SelfMastered)));

        var m = await Mastery(ctx).GetUserMasteryForConceptAsync(1, conceptId);
        // 0.5 + 0.3 * 0.5 * (1 - 0.5) = 0.575 (vs 0.65 for objective correct)
        Assert.Equal(0.575, m!.MasteryScore!.Value, 9);
        Assert.Equal(1, m.CorrectCount);
        Assert.Equal(1, m.SeenCount);
    }

    [Fact]
    public async Task Mastery_SelfNotMastered_Is0425_AndIsCorrectNullRespected()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101);
        await Taxonomy(ctx).AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = conceptId });
        var svc = FinishWithMastery(ctx);
        await svc.FinishSessionAsync(1, Payload("FLASHCARD", 12, Guid.NewGuid(),
            Flash(101, LearningOutcomes.SelfNotMastered)));

        var m = await Mastery(ctx).GetUserMasteryForConceptAsync(1, conceptId);
        Assert.Equal(0.425, m!.MasteryScore!.Value, 9);
        Assert.Equal(1, m.WrongCount);
        Assert.All(ctx.LearningEvents, e => Assert.Null(e.IsCorrect));
    }

    // ── Hook: finish writes mastery ────────────────────────────

    [Fact]
    public async Task FinishSession_WithMasteryHook_WritesMasteryRows()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101);
        await Taxonomy(ctx).AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = conceptId });
        var svc = FinishWithMastery(ctx);

        Assert.Empty(ctx.UserConceptMasteries);
        await svc.FinishSessionAsync(1, Payload("SMART_PRACTICE", 12, Guid.NewGuid(), Ans(101, "A")));
        Assert.Single(ctx.UserConceptMasteries);
    }

    [Fact]
    public async Task FinishSession_DefaultComposition_WritesAtomicMasteryRows()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101);
        await Taxonomy(ctx).AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = conceptId });
        var svc = new StudySessionService(ctx); // default composition includes the atomic projection
        await svc.FinishSessionAsync(1, Payload("LEARN", 12, Guid.NewGuid(), Ans(101, "A")));

        Assert.Single(ctx.UserConceptMasteries);
        Assert.Equal(0.65, ctx.UserConceptMasteries.Single().MasteryScore!.Value, 9);
        Assert.Equal(1, ctx.UserConceptMasteries.Single().SeenCount);
        Assert.Equal(1, ctx.LearningEvents.Count()); // events still written (Phase 2A intact)
    }

    // ── Authorization ───────────────────────────────────────────

    [Fact]
    public async Task Mastery_UsersAreIsolated()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        ctx.Users.Add(TestDataBuilders.CreateUser(2, "Other"));
        await ctx.SaveChangesAsync();
        await SeedQuestion(ctx, 101);
        await Taxonomy(ctx).AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = conceptId });
        var svc = FinishWithMastery(ctx);
        await svc.FinishSessionAsync(1, Payload("LEARN", 12, Guid.NewGuid(), Ans(101, "A")));

        Assert.NotNull(await Mastery(ctx).GetUserMasteryForConceptAsync(1, conceptId));
        Assert.Null(await Mastery(ctx).GetUserMasteryForConceptAsync(2, conceptId));
        var rebuilt = await Mastery(ctx).RebuildUserAsync(2);
        Assert.Empty(rebuilt);
        Assert.NotNull(await Mastery(ctx).GetUserMasteryForConceptAsync(1, conceptId));
    }

    [Fact]
    public void Controllers_EnforceAuthorization()
    {
        var adminWrites = new[]
        {
            (typeof(TaxonomyController), nameof(TaxonomyController.CreateSubTopic)),
            (typeof(TaxonomyController), nameof(TaxonomyController.CreateConcept)),
            (typeof(TaxonomyController), nameof(TaxonomyController.CreateKnowledgePoint)),
            (typeof(TaxonomyController), nameof(TaxonomyController.AssignQuestionConcept)),
            (typeof(TaxonomyController), nameof(TaxonomyController.UnassignQuestionConcept)),
        };
        foreach (var (type, name) in adminWrites)
        {
            var roles = type.GetMethod(name)!
                .GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true)
                .Cast<AuthorizeAttribute>()
                .Select(a => a.Roles)
                .ToList();
            Assert.Contains("Admin", roles);
        }
        // Reads are authenticated users (class-level Authorize, no Roles).
        var subTopicRoles = typeof(TaxonomyController).GetMethod(nameof(TaxonomyController.GetSubTopics))!
            .GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true)
            .Cast<AuthorizeAttribute>().Select(a => a.Roles).ToList();
        Assert.DoesNotContain("Admin", subTopicRoles);
        var rebuildRoles = typeof(MasteryController).GetMethod(nameof(MasteryController.RebuildMyMastery))!
            .GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true)
            .Cast<AuthorizeAttribute>().Select(a => a.Roles).ToList();
        Assert.DoesNotContain("Admin", rebuildRoles);
    }

    [Fact]
    public void TaxonomyDtos_ExposeNoUserId()
    {
        foreach (var t in new[]
            { typeof(CreateSubTopicDto), typeof(CreateConceptDto), typeof(CreateKnowledgePointDto),
              typeof(AssignQuestionConceptDto) })
        {
            Assert.DoesNotContain("UserId", t.GetProperties().Select(p => p.Name));
        }
    }

    // ── Difficulty calibration ──────────────────────────────────

    [Fact]
    public async Task Calibration_InsufficientSample_StaysNull()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101, difficulty: 2);
        await Taxonomy(ctx).AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = conceptId });
        var svc = FinishWithMastery(ctx);
        await svc.FinishSessionAsync(1, Payload("LEARN", 12, Guid.NewGuid(), Ans(101, "A")));

        Assert.Null(ctx.Questions.Single(q => q.Id == 101).CalibratedDifficulty);
        Assert.Equal(2, ctx.Questions.Single(q => q.Id == 101).Difficulty); // declared untouched
    }

    [Fact]
    public async Task Calibration_HighCorrectRate_YieldsEasy()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101, difficulty: 3); // declared Hard...
        await Taxonomy(ctx).AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = conceptId });
        var svc = FinishWithMastery(ctx);
        // 5 objective events, all correct → rate 1.0 → calibrated 1, without touching declared 3.
        await svc.FinishSessionAsync(1, Payload("LEARN", 12, Guid.NewGuid(),
            Ans(101, "A", 1), Ans(101, "A", 2), Ans(101, "A", 3), Ans(101, "A", 4), Ans(101, "A", 5)));
        Assert.Equal(1, ctx.Questions.Single(q => q.Id == 101).CalibratedDifficulty);
        Assert.Equal(3, ctx.Questions.Single(q => q.Id == 101).Difficulty);
    }

    [Fact]
    public async Task Calibration_LowCorrectRate_YieldsHard()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101, difficulty: 1); // declared Easy...
        await Taxonomy(ctx).AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = conceptId });
        var svc = FinishWithMastery(ctx);
        // 2/6 correct → rate 0.33 → calibrated 3.
        await svc.FinishSessionAsync(1, Payload("TEST", 12, Guid.NewGuid(),
            Ans(101, "A", 1), Ans(101, "B", 2), Ans(101, "B", 3),
            Ans(101, "A", 4), Ans(101, "B", 5), Ans(101, "B", 6)));

        Assert.Equal(3, ctx.Questions.Single(q => q.Id == 101).CalibratedDifficulty);
        Assert.Equal(1, ctx.Questions.Single(q => q.Id == 101).Difficulty);
    }

    [Fact]
    public async Task Calibration_DoesNotMutateSnapshots()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (_, conceptId) = await SeedTaxonomy(ctx);
        await SeedQuestion(ctx, 101, difficulty: 2);
        await Taxonomy(ctx).AssignQuestionConceptAsync(101, new AssignQuestionConceptDto { ConceptId = conceptId });
        var svc = FinishWithMastery(ctx);
        await svc.FinishSessionAsync(1, Payload("LEARN", 12, Guid.NewGuid(),
            Ans(101, "A", 1), Ans(101, "A", 2), Ans(101, "A", 3), Ans(101, "A", 4), Ans(101, "A", 5)));

        Assert.All(ctx.LearningEvents, e => Assert.Equal(2, e.DifficultySnapshot));
    }
}
