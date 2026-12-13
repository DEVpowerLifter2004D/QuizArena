using System.Text.Json;
using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Moq;
using QuizArena.Controllers;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;
using QuizArena.Repositories;
using QuizArena.Services;

namespace QuizArena.Tests;

public class HardeningTests
{
    private static async Task<AppDbContext> SeedAsync()
    {
        var context = TestHelpers.CreateInMemoryContext();
        await MisconceptionTests.SeedAsync(context);
        return context;
    }

    internal static FinishStudySessionRequestDto Request(Guid key, params (int QuestionId, int Attempt, bool Correct)[] answers) => new()
    {
        ClientKey = key, Mode = "TEST", StartedAt = DateTime.UtcNow.AddMinutes(-1),
        Answers = answers.Select(x => new StudyAnswerInputDto
        {
            QuestionId = x.QuestionId, AttemptNo = x.Attempt, ChosenOptionKey = x.Correct ? "A" : "B",
        }).ToList(),
    };

    [Fact]
    public async Task StudyReplay_ReturnsOwnersResult_AndNeverAnotherUsersMetrics()
    {
        using var context = await SeedAsync();
        var userId = await context.Users.Select(x => x.Id).FirstAsync();
        var q = await context.Questions.Select(x => x.Id).FirstAsync();
        var service = new StudySessionService(context, diagnosisService: MisconceptionTests.Diagnosis(context));
        var request = Request(Guid.NewGuid(), (q, 1, true));
        var original = await service.FinishSessionAsync(userId, request);
        var replay = await service.FinishSessionAsync(userId, request);
        Assert.Equal(original.SessionId, replay.SessionId);
        Assert.True(replay.WasAlreadyRecorded);
        var error = await Assert.ThrowsAsync<NotFoundException>(() => service.FinishSessionAsync(userId + 1, request));
        Assert.DoesNotContain(request.ClientKey.ToString(), error.Message);
        Assert.DoesNotContain(original.SessionId.ToString(), error.Message);
        Assert.Single(await context.StudySessions.ToListAsync());
        Assert.Single(await context.LearningEvents.ToListAsync());
    }

    [Fact]
    public async Task RepeatedSrsReviews_SequenceAttempts_AndReplayStoredResponse()
    {
        using var context = await SeedAsync();
        var userId = await context.Users.Select(x => x.Id).FirstAsync();
        var q = await context.Questions.Select(x => x.Id).FirstAsync();
        var service = new SrsService(new SrsRepository(context), MisconceptionTests.Diagnosis(context));
        SubmitSrsReviewResponse first = null!;
        for (var i = 1; i <= 5; i++)
        {
            var response = await service.ProcessReviewAsync(new() { QuestionId = q, Rating = "GOOD" }, userId, "key-" + i);
            if (i == 1) first = response;
        }
        var replay = await service.ProcessReviewAsync(new() { QuestionId = q, Rating = "GOOD" }, userId, "key-1");
        Assert.Equal(JsonSerializer.Serialize(first), JsonSerializer.Serialize(replay));
        Assert.Equal(Enumerable.Range(1, 5), await context.LearningEvents.OrderBy(x => x.AttemptNo).Select(x => x.AttemptNo).ToListAsync());
        Assert.Equal(5, (await context.UserReviewStates.SingleAsync()).RepetitionCount);
        Assert.Equal(5, await context.SrsIdempotencyRecords.CountAsync());
        Assert.Equal(5, await context.StudySessions.CountAsync());
        Assert.Empty(await context.MisconceptionEvidence.ToListAsync());
        await Assert.ThrowsAsync<ConflictException>(() => service.ProcessReviewAsync(new() { QuestionId = q, Rating = "AGAIN" }, userId, "key-1"));
    }

    private static Mock<ISrsRepository> SrsRepositoryMock()
    {
        var repository = new Mock<ISrsRepository>();
        repository.Setup(x => x.GetQuestionByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(new Question { Id = 1, IsApproved = true });
        repository.Setup(x => x.GetAuthoritativeConceptIdsForQuestionAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(new List<int>());
        repository.Setup(x => x.GetNextReviewAttemptAsync(1, 1, It.IsAny<CancellationToken>())).ReturnsAsync(1);
        repository.Setup(x => x.GetProjectionEventsAsync(It.IsAny<int>(), It.IsAny<CancellationToken>())).ReturnsAsync(new List<LearningEvent>());
        repository.Setup(x => x.GetProjectionMappingsAsync(It.IsAny<int[]>(), It.IsAny<CancellationToken>())).ReturnsAsync(new Dictionary<int, List<int>>());
        repository.Setup(x => x.GetProjectionRowsAsync(It.IsAny<int>(), It.IsAny<CancellationToken>())).ReturnsAsync(new List<UserConceptMastery>());
        return repository;
    }

    [Fact]
    public async Task SrsConcurrencyRetry_RecomputesSchedulerFromReloadedState()
    {
        var repository = SrsRepositoryMock();
        repository.SetupSequence(x => x.GetByUserAndQuestionAsync(1, 1, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserReviewState?)null)
            .ReturnsAsync(new UserReviewState { UserId = 1, QuestionId = 1, RepetitionCount = 1, IntervalDays = 1, EaseFactor = 2.6m });
        repository.SetupSequence(x => x.SaveChangesAsync(It.IsAny<CancellationToken>()))
            .ThrowsAsync(new DbUpdateConcurrencyException()).Returns(Task.CompletedTask);
        var result = await new SrsService(repository.Object).ProcessReviewAsync(new() { QuestionId = 1, Rating = "GOOD" }, 1, null);
        Assert.NotNull(result.Data);
        Assert.Equal(2, result.Data.RepetitionCount);
        Assert.Equal(6, result.Data.Interval);
        repository.Verify(x => x.ClearTracking(), Times.Once);
        repository.Verify(x => x.GetByUserAndQuestionAsync(1, 1, It.IsAny<CancellationToken>()), Times.Exactly(2));
    }

    [Fact]
    public async Task SrsConcurrency_StopsAfterThreeCommitAttempts()
    {
        var repository = SrsRepositoryMock();
        repository.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ThrowsAsync(new DbUpdateConcurrencyException());
        await Assert.ThrowsAsync<ConflictException>(() => new SrsService(repository.Object)
            .ProcessReviewAsync(new() { QuestionId = 1, Rating = "GOOD" }, 1, null));
        repository.Verify(x => x.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Exactly(3));
        repository.Verify(x => x.ClearTracking(), Times.Exactly(3));
    }

    [Fact]
    public async Task SrsUnexpectedPersistenceFailure_IsNotRetriedOrConvertedToConflict()
    {
        var repository = SrsRepositoryMock();
        repository.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ThrowsAsync(new DbUpdateException("Storage unavailable"));
        await Assert.ThrowsAsync<DbUpdateException>(() => new SrsService(repository.Object)
            .ProcessReviewAsync(new() { QuestionId = 1, Rating = "GOOD" }, 1, null));
        repository.Verify(x => x.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
        repository.Verify(x => x.ClearTracking(), Times.Never);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task SessionBatch_IsCanonicalAcrossClientArrayPermutations(bool reverse)
    {
        using var context = await SeedAsync();
        var userId = await context.Users.Select(x => x.Id).FirstAsync();
        var q = await context.Questions.OrderBy(x => x.Id).Take(2).Select(x => x.Id).ToListAsync();
        var answers = new[] { (q[0], 1, false), (q[1], 1, false), (q[0], 2, true), (q[1], 2, true) };
        if (reverse) Array.Reverse(answers);
        await new StudySessionService(context, diagnosisService: MisconceptionTests.Diagnosis(context))
            .FinishSessionAsync(userId, Request(Guid.NewGuid(), answers));
        Assert.Equal(MisconceptionStatuses.Resolved, (await context.UserMisconceptions.SingleAsync()).Status);
        Assert.Single(await context.MisconceptionCycles.ToListAsync());
        Assert.Equal(4, await context.MisconceptionEvidence.CountAsync());
        Assert.Equal(3, await context.MisconceptionStateTransitions.CountAsync());
        Assert.Single(await context.LearningEvents.Select(x => x.AnsweredAt).Distinct().ToListAsync());
    }

    [Fact]
    public async Task OneSession_CanFailVerificationAndResolveNewCycle_WithOneAtomicSave()
    {
        using var context = await SeedAsync();
        await MisconceptionTests.ActivateAsync(context);
        var userId = await context.Users.Select(x => x.Id).FirstAsync();
        var q = await context.Questions.OrderBy(x => x.Id).Skip(2).Take(4).Select(x => x.Id).ToListAsync();
        var request = Request(Guid.NewGuid(), (q[3], 1, true), (q[1], 1, false), (q[2], 1, true), (q[0], 1, true));
        await new StudySessionService(context, diagnosisService: MisconceptionTests.Diagnosis(context)).FinishSessionAsync(userId, request);
        var cycles = await context.MisconceptionCycles.OrderBy(x => x.CycleNumber).ToListAsync();
        Assert.Equal(2, cycles.Count);
        Assert.Equal(MisconceptionCycleStatuses.Failed, cycles[0].Status);
        Assert.Equal(MisconceptionStatuses.Resolved, cycles[1].Status);
        Assert.Equal(3, await context.MisconceptionEvidence.CountAsync(x => x.MisconceptionCycleId == cycles[1].Id));
        Assert.Equal(5, await context.MisconceptionStateTransitions.CountAsync());
        Assert.False(await context.MisconceptionStateTransitions.AnyAsync(x => x.FromState == x.ToState));
    }

    [Theory]
    [InlineData(false, "ACTIVE")]
    [InlineData(false, "VERIFYING")]
    [InlineData(false, "RESOLVED")]
    [InlineData(true, "ACTIVE")]
    public async Task LateUnprocessedEvent_IsReceiptedWithoutChangingCurrentLifecycle(bool correct, string status)
    {
        using var context = await SeedAsync();
        var old = await MisconceptionTests.AddEventAsync(context, 6, correct);
        var stored = await context.LearningEvents.SingleAsync();
        stored.AnsweredAt = DateTime.UtcNow.AddHours(-1);
        await context.SaveChangesAsync();
        context.ChangeTracker.Clear();
        await MisconceptionTests.ActivateAsync(context);
        if (status is "VERIFYING" or "RESOLVED") await MisconceptionTests.AnswerAsync(context, 3, true);
        if (status == "RESOLVED") await MisconceptionTests.AnswerAsync(context, 4, true);
        var beforeEvidence = await context.MisconceptionEvidence.CountAsync();
        var beforeCycles = await context.MisconceptionCycles.CountAsync();
        await MisconceptionTests.Diagnosis(context).ProcessAsync(old.Id);
        context.ChangeTracker.Clear();
        var receipt = await context.LearningEvents.SingleAsync(x => x.Id == old.Id);
        Assert.Equal(DiagnosisReceiptResults.IgnoredLate, receipt.DiagnosisResult);
        var receiptTime = receipt.DiagnosisProcessedAt;
        await MisconceptionTests.Diagnosis(context).ProcessAsync(old.Id);
        Assert.Equal(receiptTime, receipt.DiagnosisProcessedAt);
        Assert.Equal(status, (await context.UserMisconceptions.SingleAsync()).Status);
        Assert.Equal(beforeEvidence, await context.MisconceptionEvidence.CountAsync());
        Assert.Equal(beforeCycles, await context.MisconceptionCycles.CountAsync());
    }

    [Fact]
    public async Task EqualTimestamp_LowerDurableIdentityCannotRecoverANewerCycle()
    {
        using var context = await SeedAsync();
        var time = DateTime.UtcNow.AddMinutes(-1);
        var old = await MisconceptionTests.AddEventAsync(context, 3, true);
        (await context.LearningEvents.SingleAsync()).AnsweredAt = time;
        await context.SaveChangesAsync();
        context.ChangeTracker.Clear();
        foreach (var question in new[] { 1, 2 })
        {
            var e = await MisconceptionTests.AddEventAsync(context, question, false);
            (await context.LearningEvents.SingleAsync(x => x.Id == e.Id)).AnsweredAt = time;
            await context.SaveChangesAsync();
            context.ChangeTracker.Clear();
            await MisconceptionTests.Diagnosis(context).ProcessAsync(e.Id);
            context.ChangeTracker.Clear();
        }
        await MisconceptionTests.Diagnosis(context).ProcessAsync(old.Id);
        Assert.Equal(MisconceptionStatuses.Active, (await context.UserMisconceptions.SingleAsync()).Status);
        Assert.Equal(DiagnosisReceiptResults.IgnoredLate, (await context.LearningEvents.SingleAsync(x => x.Id == old.Id)).DiagnosisResult);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task UnprocessedEventFromFailedCycle_CannotAffectItsSuccessor(bool correct)
    {
        using var context = await SeedAsync();
        await MisconceptionTests.ActivateAsync(context);
        var old=await MisconceptionTests.AddEventAsync(context,6,correct);
        await MisconceptionTests.AnswerAsync(context,3,true);
        await MisconceptionTests.AnswerAsync(context,4,false);
        await MisconceptionTests.Diagnosis(context).ProcessAsync(old.Id);
        Assert.Equal(DiagnosisReceiptResults.IgnoredLate,(await context.LearningEvents.SingleAsync(x=>x.Id==old.Id)).DiagnosisResult);
        Assert.Equal(MisconceptionStatuses.Active,(await context.UserMisconceptions.SingleAsync()).Status);
        Assert.Equal(2,await context.MisconceptionCycles.CountAsync());
        var current=await context.MisconceptionCycles.SingleAsync(x=>x.EndedAt==null);
        Assert.Single(await context.MisconceptionEvidence.Where(x=>x.MisconceptionCycleId==current.Id).ToListAsync());
    }

    [Fact]
    public async Task ReceiptRejectsUnverifiedTimestamp_AndClosedLatestCycleContractIsPreserved()
    {
        using var context = await SeedAsync();
        var e = await MisconceptionTests.AddEventAsync(context, 6, false);
        (await context.LearningEvents.SingleAsync()).AnsweredAt = DateTime.UtcNow.AddDays(1);
        await context.SaveChangesAsync();
        context.ChangeTracker.Clear();
        await MisconceptionTests.Diagnosis(context).ProcessAsync(e.Id);
        Assert.Equal(DiagnosisReceiptResults.IgnoredTimestamp, (await context.LearningEvents.SingleAsync()).DiagnosisResult);
        Assert.Empty(await context.UserMisconceptions.ToListAsync());
        context.ChangeTracker.Clear();
        await MisconceptionTests.ResolveAsync(context);
        var parent = await context.UserMisconceptions.SingleAsync();
        var detail = await MisconceptionTests.Read(context).GetDetailAsync(parent.UserId, parent.Id);
        Assert.Equal(MisconceptionStatuses.Resolved, detail.CurrentCycle!.Status);
        Assert.NotNull(detail.CurrentCycle.EndedAt);
    }

    private sealed class ErrorController : ApiBaseController
    {
        public Task<ActionResult<object>> Generic(Exception error) => HandleActionWithErrorLoggingAsync<object>(() => Task.FromException<ActionResult<object>>(error));
        public Task<ActionResult> NonGeneric(Exception error) => HandleActionWithErrorLoggingAsync(() => Task.FromException<IActionResult>(error));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task UnexpectedExceptions_NeverExposeRawDetails_EvenWithLegacyMessageHeuristics(bool generic)
    {
        const string secret = "SQL FK_Secret dbo.Internal connection password=hidden already in use do not match";
        var controller = new ErrorController { ControllerContext = new() { HttpContext = new DefaultHttpContext { TraceIdentifier = "hardening-trace" } } };
        var response = generic ? (await controller.Generic(new Exception(secret))).Result : await controller.NonGeneric(new Exception(secret));
        var result = Assert.IsType<ObjectResult>(response);
        Assert.Equal(500, result.StatusCode);
        var json = JsonSerializer.Serialize(result.Value);
        Assert.DoesNotContain("FK_Secret", json);
        Assert.DoesNotContain("password", json);
        Assert.Contains("hardening-trace", json);
    }

    [Theory]
    [InlineData("validation", 400)]
    [InlineData("notfound", 404)]
    [InlineData("unauthorized", 401)]
    [InlineData("conflict", 409)]
    public async Task KnownBusinessExceptions_PreserveStatusAndSafeMessage(string kind, int expectedStatus)
    {
        Exception error = kind switch
        {
            "validation" => new ValidException("Safe validation message"),
            "notfound" => new NotFoundException("requested", "Question"),
            "unauthorized" => new UnauthorizedException("Safe authorization message"),
            _ => new ConflictException("Safe conflict message"),
        };
        var controller = new ErrorController { ControllerContext = new() { HttpContext = new DefaultHttpContext() } };
        var result = Assert.IsAssignableFrom<ObjectResult>((await controller.Generic(error)).Result);
        Assert.Equal(expectedStatus, result.StatusCode);
        using var body = JsonDocument.Parse(JsonSerializer.Serialize(result.Value));
        Assert.Equal(error.Message, body.RootElement.GetProperty("error").GetString());
    }

    [Fact]
    public async Task ExistingControllers_KeepBusinessStatus_AndHideUnexpectedPersistenceDetails()
    {
        var srs = new Mock<ISrsService>();
        srs.Setup(x=>x.ProcessReviewAsync(It.IsAny<SubmitSrsReviewRequest>(),1,It.IsAny<string?>(),It.IsAny<CancellationToken>()))
            .ThrowsAsync(new DbUpdateException("SQL FK_Secret internal connection details"));
        var context=new DefaultHttpContext { TraceIdentifier="existing-controller-trace",
            User=new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim(ClaimTypes.NameIdentifier,"1") },"test")) };
        var srsController=new SrsController(srs.Object) { ControllerContext=new() { HttpContext=context } };
        var response=Assert.IsType<ObjectResult>((await srsController.Review(new() { QuestionId=1,Rating="GOOD" })).Result);
        Assert.Equal(500,response.StatusCode);
        Assert.DoesNotContain("FK_Secret",JsonSerializer.Serialize(response.Value));
        var study=new Mock<IStudySessionService>();
        study.Setup(x=>x.FinishSessionAsync(1,It.IsAny<FinishStudySessionRequestDto>(),It.IsAny<CancellationToken>())).ThrowsAsync(new ConflictException("Safe retry message"));
        var studyController=new StudySessionsController(study.Object) { ControllerContext=new() { HttpContext=context } };
        var conflict=Assert.IsType<ObjectResult>((await studyController.Finish(Request(Guid.NewGuid(),(1,1,false)))).Result);
        Assert.Equal(409,conflict.StatusCode);
        using var body=JsonDocument.Parse(JsonSerializer.Serialize(conflict.Value));
        Assert.Equal("Safe retry message",body.RootElement.GetProperty("error").GetString());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ProviderConcurrencyAndFluentValidation_HaveSafeExplicitStatuses(bool generic)
    {
        var controller=new ErrorController { ControllerContext=new() { HttpContext=new DefaultHttpContext() } };
        var failures=new (Exception Error,int Status)[]
        {
            (new DbUpdateConcurrencyException("SQL rowversion dbo.Secret"),409),
            (new FluentValidation.ValidationException("Internal details must not leak"),400),
        };
        foreach(var failure in failures)
        {
            var action=generic ? (await controller.Generic(failure.Error)).Result : await controller.NonGeneric(failure.Error);
            var result=Assert.IsAssignableFrom<ObjectResult>(action);
            Assert.Equal(failure.Status,result.StatusCode);
            var json=JsonSerializer.Serialize(result.Value);
            Assert.DoesNotContain("dbo.Secret",json);
            Assert.DoesNotContain("Internal details",json);
        }
    }
}
