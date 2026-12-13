using System.Security.Claims;
using AutoMapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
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
using QuizArena.Validation;

namespace QuizArena.Tests;

/// <summary>Real service/repository tests; SQL Server coverage is in MisconceptionSqlServerTests.</summary>
public class MisconceptionTests
{
    internal static async Task SeedAsync(AppDbContext context)
    {
        var user = TestDataBuilders.CreateUser(0, "DiagnosisLearner");
        var category = new Category { Name = "Diagnosis category" };
        var subtopic = new SubTopic { Name = "Diagnosis subtopic", Category = category };
        var concept = new Concept { Name = "Diagnosis concept", SubTopic = subtopic };
        context.Users.Add(user);
        // Legacy migration fixtures cannot insert new mapped columns before the additive migration exists.
        if (context.Database.IsRelational() && await context.Database.SqlQueryRaw<int>(
            "SELECT CASE WHEN COL_LENGTH('Questions','CalibrationVersion') IS NULL THEN 0 ELSE 1 END AS Value").SingleAsync() == 0)
        {
            context.Concepts.Add(concept);
            await context.SaveChangesAsync();
            for (var i = 1; i <= 6; i++)
            {
                var text = $"Diagnosis question {i}";
                var now = DateTime.UtcNow;
                await context.Database.ExecuteSqlInterpolatedAsync($"INSERT Questions(QuestionText,CreatorId,CategoryId,IsApproved,Difficulty,QuestionType,CreatedAt) VALUES({text},{user.Id},{category.Id},1,1,N'MultipleChoice',{now})");
                var id = await context.Questions.Where(q => q.QuestionText == text).Select(q => q.Id).SingleAsync();
                await context.Database.ExecuteSqlInterpolatedAsync($"INSERT QuestionOption(QuestionId,[Key],[Text],IsCorrect,DisplayOrder) VALUES({id},N'A',N'Correct option',1,0),({id},N'B',N'Wrong option',0,1)");
                context.QuestionConcepts.Add(new QuestionConcept { QuestionId = id, ConceptId = concept.Id });
            }
            await context.SaveChangesAsync(); context.ChangeTracker.Clear(); return;
        }
        for (var i = 1; i <= 6; i++)
        {
            var question = new Question
            {
                QuestionText = $"Diagnosis question {i}", Creator = user, Category = category, IsApproved = true,
                Options = new()
                {
                    new() { Key = "A", Text = "Correct option", IsCorrect = true },
                    new() { Key = "B", Text = "Wrong option" },
                },
            };
            context.QuestionConcepts.Add(new QuestionConcept { Question = question, Concept = concept });
        }
        await context.SaveChangesAsync();
        context.ChangeTracker.Clear();
    }

    internal static MisconceptionDiagnosisService Diagnosis(AppDbContext context) => new(new MisconceptionRepository(context));
    internal static IMapper Mapper() => new MapperConfiguration(x => x.AddProfile<MisconceptionProfile>()).CreateMapper();
    internal static MisconceptionService Read(AppDbContext context) => new(new MisconceptionRepository(context), Mapper());

    internal static async Task<LearningEvent> AddEventAsync(AppDbContext context, int questionNumber, bool correct, string mode = "TEST")
    {
        var question = await context.Questions.OrderBy(x => x.Id).Skip(questionNumber - 1).FirstAsync();
        var userId = await context.Users.Select(x => x.Id).FirstAsync();
        var attempt = (await context.LearningEvents.Where(x => x.UserId == userId && x.QuestionId == question.Id && x.Mode == mode)
            .Select(x => (int?)x.AttemptNo).MaxAsync() ?? 0) + 1;
        var now = DateTime.UtcNow;
        var learningEvent = new LearningEvent
        {
            UserId = userId, QuestionId = question.Id, Mode = mode, AttemptNo = attempt,
            Outcome = correct ? LearningOutcomes.Correct : LearningOutcomes.Incorrect, IsCorrect = correct,
            AnsweredAt = now,
            Session = new StudySession { UserId = userId, ClientKey = Guid.NewGuid(), Mode = mode, StartedAt = now, FinishedAt = now },
        };
        context.LearningEvents.Add(learningEvent);
        await context.SaveChangesAsync();
        context.ChangeTracker.Clear();
        return learningEvent;
    }

    internal static async Task AnswerAsync(AppDbContext context, int questionNumber, bool correct)
    {
        var learningEvent = await AddEventAsync(context, questionNumber, correct);
        await Diagnosis(context).ProcessAsync(learningEvent.Id);
        context.ChangeTracker.Clear();
    }

    private static async Task<AppDbContext> CreateAsync()
    {
        var context = TestHelpers.CreateInMemoryContext();
        await SeedAsync(context);
        return context;
    }

    internal static async Task ActivateAsync(AppDbContext context)
    {
        await AnswerAsync(context, 1, false);
        await AnswerAsync(context, 2, false);
    }

    internal static async Task ResolveAsync(AppDbContext context)
    {
        await ActivateAsync(context);
        await AnswerAsync(context, 3, true);
        await AnswerAsync(context, 4, true);
    }

    [Fact]
    public async Task Detection_RequiresTwoDistinctSupportingQuestions()
    {
        using var context = await CreateAsync();
        await AnswerAsync(context, 1, false);
        Assert.Equal(MisconceptionStatuses.Pending, (await context.UserMisconceptions.SingleAsync()).Status);
        await AnswerAsync(context, 1, false);
        Assert.Equal(MisconceptionStatuses.Pending, (await context.UserMisconceptions.SingleAsync()).Status);
        await AnswerAsync(context, 2, false);
        Assert.Equal(MisconceptionStatuses.Active, (await context.UserMisconceptions.SingleAsync()).Status);
        Assert.Equal(3, await context.MisconceptionEvidence.CountAsync());
        Assert.Single(await context.MisconceptionCycles.ToListAsync());
        Assert.Single(await context.MisconceptionStateTransitions.ToListAsync());
    }

    [Fact]
    public async Task CorrectOrNonAuthoritativeAnswer_DoesNotCountAsSupporting()
    {
        using var context = await CreateAsync();
        await AnswerAsync(context, 1, false);
        await AnswerAsync(context, 2, true);
        var thirdQuestion = await context.Questions.OrderBy(x => x.Id).Skip(2).FirstAsync();
        (await context.QuestionConcepts.SingleAsync(x => x.QuestionId == thirdQuestion.Id)).Source = ConceptMappingSources.Ai;
        await context.SaveChangesAsync();
        context.ChangeTracker.Clear();
        await AnswerAsync(context, 3, false);
        Assert.Equal(MisconceptionStatuses.Pending, (await context.UserMisconceptions.SingleAsync()).Status);
        Assert.Single(await context.MisconceptionEvidence.ToListAsync());
    }

    [Fact]
    public async Task TwoAuthoritativeWrongQuestions_ActivateDespiteInterveningCorrectAnswer()
    {
        using var context = await CreateAsync();
        await AnswerAsync(context, 1, false);
        await AnswerAsync(context, 2, true);
        await AnswerAsync(context, 3, false);
        Assert.Equal(MisconceptionStatuses.Active, (await context.UserMisconceptions.SingleAsync()).Status);
    }

    [Fact]
    public async Task ActiveSupportingEvidence_StaysInSameCycle()
    {
        using var context = await CreateAsync();
        await ActivateAsync(context);
        await AnswerAsync(context, 3, false);
        await AnswerAsync(context, 4, false);
        Assert.Equal(MisconceptionStatuses.Active, (await context.UserMisconceptions.SingleAsync()).Status);
        Assert.Single(await context.MisconceptionCycles.ToListAsync());
        Assert.Equal(4, await context.MisconceptionEvidence.CountAsync());
        Assert.Single(await context.MisconceptionStateTransitions.ToListAsync());
    }

    [Fact]
    public async Task Recovery_RequiresTwoDistinctCorrectQuestionsInCurrentCycle()
    {
        using var context = await CreateAsync();
        await ActivateAsync(context);
        await AnswerAsync(context, 3, true);
        Assert.Equal(MisconceptionStatuses.Verifying, (await context.UserMisconceptions.SingleAsync()).Status);
        await AnswerAsync(context, 3, true);
        Assert.Equal(MisconceptionStatuses.Verifying, (await context.UserMisconceptions.SingleAsync()).Status);
        await AnswerAsync(context, 4, true);
        var parent = await context.UserMisconceptions.SingleAsync();
        Assert.Equal(MisconceptionStatuses.Resolved, parent.Status);
        Assert.NotNull(parent.ResolvedAt);
        var cycle = await context.MisconceptionCycles.SingleAsync();
        Assert.Equal(MisconceptionStatuses.Resolved, cycle.Status);
        Assert.NotNull(cycle.EndedAt);
        Assert.Equal(3, await context.MisconceptionStateTransitions.CountAsync());
    }

    [Fact]
    public async Task VerificationFailure_ClosesOldCycleAndPutsTriggerInNewCycle()
    {
        using var context = await CreateAsync();
        await ActivateAsync(context);
        await AnswerAsync(context, 3, true);
        await AnswerAsync(context, 4, false);
        var cycles = await context.MisconceptionCycles.OrderBy(x => x.CycleNumber).ToListAsync();
        Assert.Equal(2, cycles.Count);
        Assert.Equal(MisconceptionCycleStatuses.Failed, cycles[0].Status);
        Assert.NotNull(cycles[0].EndedAt);
        Assert.Equal(MisconceptionStatuses.Active, cycles[1].Status);
        Assert.Equal(3, await context.MisconceptionEvidence.CountAsync(x => x.MisconceptionCycleId == cycles[0].Id));
        Assert.Single(await context.MisconceptionEvidence.Where(x => x.MisconceptionCycleId == cycles[1].Id).ToListAsync());
        // Old recovery must not resolve the new cycle.
        await AnswerAsync(context, 5, true);
        Assert.Equal(MisconceptionStatuses.Verifying, (await context.UserMisconceptions.SingleAsync()).Status);
        Assert.DoesNotContain(await context.MisconceptionStateTransitions.ToListAsync(), x => x.FromState == x.ToState);
    }

    [Fact]
    public async Task Reopen_KeepsResolvedUntilTwoNewDistinctSupportingQuestions()
    {
        using var context = await CreateAsync();
        await ResolveAsync(context);
        await AnswerAsync(context, 1, false);
        Assert.Equal(MisconceptionStatuses.Resolved, (await context.UserMisconceptions.SingleAsync()).Status);
        Assert.Equal(MisconceptionCycleStatuses.ReopenPending, (await context.MisconceptionCycles.OrderByDescending(x => x.CycleNumber).FirstAsync()).Status);
        await AnswerAsync(context, 1, false);
        await AnswerAsync(context, 6, true); // Correct during reopen-pending is not recovery.
        Assert.Equal(MisconceptionStatuses.Resolved, (await context.UserMisconceptions.SingleAsync()).Status);
        await AnswerAsync(context, 2, false);
        var parent = await context.UserMisconceptions.SingleAsync();
        Assert.Equal(MisconceptionStatuses.Active, parent.Status);
        Assert.Null(parent.ResolvedAt);
        Assert.Equal(2, await context.MisconceptionCycles.CountAsync());
        Assert.Equal(4, await context.MisconceptionStateTransitions.CountAsync());
        var latest = await context.MisconceptionCycles.OrderByDescending(x => x.CycleNumber).FirstAsync();
        Assert.Equal(3, await context.MisconceptionEvidence.CountAsync(x => x.MisconceptionCycleId == latest.Id));
    }

    [Theory]
    [InlineData(ConceptMappingSources.Ai, true)]
    [InlineData(ConceptMappingSources.Imported, true)]
    [InlineData(ConceptMappingSources.Manual, false)]
    public async Task NonAuthoritativeOrUnapprovedMapping_CannotCreateDiagnosis(string source, bool approved)
    {
        using var context = await CreateAsync();
        var mapping = await context.QuestionConcepts.Include(x => x.Question).OrderBy(x => x.QuestionId).FirstAsync();
        mapping.Source = source;
        mapping.Question.IsApproved = approved;
        await context.SaveChangesAsync();
        context.ChangeTracker.Clear();
        await AnswerAsync(context, 1, false);
        Assert.Empty(await context.UserMisconceptions.ToListAsync());
    }

    [Fact]
    public async Task RuleMapping_IsAuthoritative()
    {
        using var context = await CreateAsync();
        foreach (var mapping in await context.QuestionConcepts.ToListAsync()) mapping.Source = ConceptMappingSources.Rule;
        await context.SaveChangesAsync();
        context.ChangeTracker.Clear();
        await ActivateAsync(context);
        Assert.Equal(MisconceptionStatuses.Active, (await context.UserMisconceptions.SingleAsync()).Status);
    }

    [Fact]
    public async Task DuplicateEvent_AfterMappingChangesDoesNotAddEvidenceOrCycles()
    {
        using var context = await CreateAsync();
        var learningEvent = await AddEventAsync(context, 1, false);
        await Diagnosis(context).ProcessAsync(learningEvent.Id);
        context.ChangeTracker.Clear();
        var mapping = await context.QuestionConcepts.Include(x => x.Concept).OrderBy(x => x.QuestionId).FirstAsync();
        var originalConcept = mapping.Concept.Name;
        mapping.Source = ConceptMappingSources.Ai;
        mapping.Concept.Name = "Changed concept";
        await context.SaveChangesAsync();
        context.ChangeTracker.Clear();
        await Diagnosis(context).ProcessAsync(learningEvent.Id);
        var evidence = await context.MisconceptionEvidence.SingleAsync();
        Assert.Equal(originalConcept, evidence.ConceptNameSnapshot);
        Assert.Equal(ConceptMappingSources.Manual, evidence.MappingSourceSnapshot);
        Assert.Single(await context.MisconceptionCycles.ToListAsync());
        Assert.Empty(await context.MisconceptionStateTransitions.ToListAsync());
    }

    [Fact]
    public async Task OneEventWithMultipleConcepts_ProducesOneEvidencePerConceptAndReplaysOnce()
    {
        using var context = await CreateAsync();
        var question = await context.Questions.OrderBy(x => x.Id).FirstAsync();
        var concept = await context.Concepts.FirstAsync();
        context.QuestionConcepts.Add(new QuestionConcept
        {
            QuestionId = question.Id,
            Concept = new Concept { Name = "Another concept", SubTopicId = concept.SubTopicId },
        });
        await context.SaveChangesAsync();
        context.ChangeTracker.Clear();
        var learningEvent = await AddEventAsync(context, 1, false);
        await Diagnosis(context).ProcessAsync(learningEvent.Id);
        context.ChangeTracker.Clear();
        await Diagnosis(context).ProcessAsync(learningEvent.Id);
        Assert.Equal(2, await context.UserMisconceptions.CountAsync());
        Assert.Equal(2, await context.MisconceptionEvidence.CountAsync());
    }

    [Theory]
    [InlineData("REVIEW")]
    [InlineData("FLASHCARD")]
    public async Task SubjectiveModes_NeverCreateEvidenceEvenIfLegacyIsCorrectIsSet(string mode)
    {
        using var context = await CreateAsync();
        var learningEvent = await AddEventAsync(context, 1, false, mode);
        await Diagnosis(context).ProcessAsync(learningEvent.Id);
        Assert.Empty(await context.MisconceptionEvidence.ToListAsync());
        Assert.NotNull((await context.LearningEvents.SingleAsync()).DiagnosisProcessedAt);
    }

    [Fact]
    public async Task NonAuthoritativeRecovery_CannotStartOrFinishVerification()
    {
        using var context = await CreateAsync();
        await ActivateAsync(context);
        var q3 = await context.Questions.OrderBy(x => x.Id).Skip(2).FirstAsync();
        (await context.QuestionConcepts.SingleAsync(x => x.QuestionId == q3.Id)).Source = ConceptMappingSources.Imported;
        await context.SaveChangesAsync();
        context.ChangeTracker.Clear();
        await AnswerAsync(context, 3, true);
        Assert.Equal(MisconceptionStatuses.Active, (await context.UserMisconceptions.SingleAsync()).Status);
        await AnswerAsync(context, 4, true);
        await AnswerAsync(context, 3, true);
        Assert.Equal(MisconceptionStatuses.Verifying, (await context.UserMisconceptions.SingleAsync()).Status);
    }

    [Fact]
    public async Task AllReads_AreOwnerScoped_AndPaginated()
    {
        using var context = await CreateAsync();
        await ActivateAsync(context);
        var parent = await context.UserMisconceptions.SingleAsync();
        var service = Read(context);
        Assert.Empty((await service.GetListAsync(parent.UserId + 1, new())).Items);
        await Assert.ThrowsAsync<NotFoundException>(() => service.GetDetailAsync(parent.UserId + 1, parent.Id));
        await Assert.ThrowsAsync<NotFoundException>(() => service.GetEvidenceAsync(parent.UserId + 1, parent.Id, new()));
        await Assert.ThrowsAsync<NotFoundException>(() => service.GetTransitionsAsync(parent.UserId + 1, parent.Id, new()));
        var page = await service.GetEvidenceAsync(parent.UserId, parent.Id, new() { PageSize = 1 });
        Assert.Single(page.Items);
        Assert.Equal(2, page.TotalCount);
        Assert.Equal(2, page.TotalPages);
        var detail = await service.GetDetailAsync(parent.UserId, parent.Id);
        Assert.Equal(2, detail.EvidenceSummary.DistinctSupportingQuestions);
    }

    [Fact]
    public async Task Controller_UsesClaimsAndExistingErrorHandler()
    {
        using var context = await CreateAsync();
        await ActivateAsync(context);
        var parent = await context.UserMisconceptions.SingleAsync();
        var controller = new MisconceptionsController(Read(context))
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() },
        };
        var unauthenticated = await controller.GetDetail(parent.Id);
        Assert.IsType<UnauthorizedObjectResult>(unauthenticated.Result);
        controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity(new[]
            { new Claim(ClaimTypes.NameIdentifier, (parent.UserId + 1).ToString()) }, "test"));
        Assert.IsType<NotFoundObjectResult>((await controller.GetDetail(parent.Id)).Result);
        Assert.NotEmpty(typeof(MisconceptionsController).GetCustomAttributes(typeof(AuthorizeAttribute), true));
        Assert.DoesNotContain(typeof(MisconceptionsController).GetMethods(), m => m.GetCustomAttributes(typeof(HttpPostAttribute), true).Length > 0);
    }

    [Fact]
    public async Task StudyFinish_StagesAllEventsInOneCommitAndReplaysWithoutDuplicates()
    {
        using var context = await CreateAsync();
        var userId = await context.Users.Select(x => x.Id).FirstAsync();
        var questions = await context.Questions.OrderBy(x => x.Id).Take(2).Select(x => x.Id).ToListAsync();
        var request = new FinishStudySessionRequestDto
        {
            ClientKey = Guid.NewGuid(), Mode = "TEST", StartedAt = DateTime.UtcNow.AddMinutes(-1),
            Answers = questions.Select(id => new StudyAnswerInputDto { QuestionId = id, AttemptNo = 1, ChosenOptionKey = "B" }).ToList(),
        };
        var service = new StudySessionService(context, diagnosisService: Diagnosis(context));
        await service.FinishSessionAsync(userId, request);
        Assert.True((await service.FinishSessionAsync(userId, request)).WasAlreadyRecorded);
        Assert.Equal(MisconceptionStatuses.Active, (await context.UserMisconceptions.SingleAsync()).Status);
        Assert.Equal(2, await context.MisconceptionEvidence.CountAsync());
        Assert.Equal(2, await context.LearningEvents.CountAsync(x => x.DiagnosisProcessedAt != null));
    }

    [Theory]
    [InlineData("AGAIN")]
    [InlineData("HARD")]
    [InlineData("GOOD")]
    [InlineData("EASY")]
    public async Task SrsIntegration_RatingIsNeverObjectiveEvidence(string rating)
    {
        using var context = await CreateAsync();
        var userId = await context.Users.Select(x => x.Id).FirstAsync();
        var questionId = await context.Questions.Select(x => x.Id).FirstAsync();
        var service = new SrsService(new SrsRepository(context), Diagnosis(context));
        await service.ProcessReviewAsync(new() { QuestionId = questionId, Rating = rating }, userId, "test-key");
        Assert.Empty(await context.UserMisconceptions.ToListAsync());
        Assert.NotNull((await context.LearningEvents.SingleAsync()).DiagnosisProcessedAt);
        await service.ProcessReviewAsync(new() { QuestionId = questionId, Rating = rating }, userId, "test-key");
        Assert.Single(await context.LearningEvents.ToListAsync());
    }

    [Fact]
    public async Task ConcurrencyFailure_ReloadsAndRetriesAtMostThreeTimes()
    {
        var repository = new Mock<IMisconceptionRepository>();
        repository.Setup(x => x.GetLearningEventAsync(7, It.IsAny<CancellationToken>())).ReturnsAsync(new LearningEvent { Id = 7, Mode = "FLASHCARD" });
        repository.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ThrowsAsync(new DbUpdateConcurrencyException());
        await Assert.ThrowsAsync<ConflictException>(() => new MisconceptionDiagnosisService(repository.Object).ProcessAsync(7));
        repository.Verify(x => x.ClearTracking(), Times.Exactly(3));
        repository.Verify(x => x.GetLearningEventAsync(7, It.IsAny<CancellationToken>()), Times.Exactly(3));
    }

    [Fact]
    public async Task PersistenceFailure_IsNotSwallowedOrMisclassifiedAsConcurrency()
    {
        var repository = new Mock<IMisconceptionRepository>();
        repository.Setup(x => x.GetLearningEventAsync(7, It.IsAny<CancellationToken>())).ReturnsAsync(new LearningEvent { Id = 7, Mode = "FLASHCARD" });
        repository.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ThrowsAsync(new DbUpdateException("Storage unavailable"));
        await Assert.ThrowsAsync<DbUpdateException>(() => new MisconceptionDiagnosisService(repository.Object).ProcessAsync(7));
        repository.Verify(x => x.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public void MappingAndQueryValidators_AreValid()
    {
        new MapperConfiguration(x => x.AddProfile<MisconceptionProfile>()).AssertConfigurationIsValid();
        Assert.True(new MisconceptionQueryValidator().Validate(new MisconceptionQuery()).IsValid);
        Assert.False(new MisconceptionQueryValidator().Validate(new MisconceptionQuery { Page = 0, PageSize = 101, Status = "FAILED", ConceptId = -1 }).IsValid);
        Assert.False(new MisconceptionEvidenceQueryValidator().Validate(new MisconceptionEvidenceQuery { Type = "AI", CycleId = -1 }).IsValid);
        Assert.False(new MisconceptionPageQueryValidator().Validate(new MisconceptionPageQuery { Page = int.MaxValue }).IsValid);
    }
}
