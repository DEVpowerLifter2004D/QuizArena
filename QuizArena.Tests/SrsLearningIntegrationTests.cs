using System.Text.Json;
using AutoMapper;
using Microsoft.EntityFrameworkCore;
using Moq;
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

public class SrsLearningIntegrationTests
{
    internal static UserConceptMasteryService Mastery(AppDbContext context) => new(new MasteryRepository(context));
    internal static StudySessionService Finish(AppDbContext context, IQuizReviewService? quiz = null,
        IUserConceptMasteryService? mastery = null, IMisconceptionDiagnosisService? diagnosis = null) =>
        new(context, mastery ?? Mastery(context), diagnosisService: diagnosis ?? MisconceptionTests.Diagnosis(context), quizReview: quiz);

    private static async Task<AppDbContext> SeedAsync()
    {
        var context = TestHelpers.CreateInMemoryContext();
        await MisconceptionTests.SeedAsync(context);
        return context;
    }

    [Fact]
    public void PureEma_UsesDurableOrder_AndDeduplicatesTheStreamKey()
    {
        var now = DateTime.UtcNow;
        var a = new LearningEvent { UserId = 1, QuestionId = 1, Mode = "TEST", AttemptNo = 1, AnsweredAt = now, Outcome = "CORRECT" };
        var b = new LearningEvent { UserId = 1, QuestionId = 2, Mode = "TEST", AttemptNo = 1, AnsweredAt = now, Outcome = "INCORRECT" };
        var map = new Dictionary<int, List<int>> { [1] = new() { 7 }, [2] = new() { 7 } };
        var forward = MasteryCalculator.Calculate(1, new[] { a, b }, map)[7];
        var reverse = MasteryCalculator.Calculate(1, new[] { b, a, a }, map)[7];
        Assert.Equal(0.455, forward.MasteryScore!.Value, 9);
        Assert.Equal(forward.MasteryScore, reverse.MasteryScore); Assert.Equal(2, reverse.SeenCount);
    }

    [Fact]
    public async Task QuizFinish_ReusesEveryEvent_AndReplayOrRebuildCannotAdvanceSchedulingAgain()
    {
        using var context = await SeedAsync();
        var user = await context.Users.Select(u => u.Id).FirstAsync();
        var questions = await context.Questions.OrderBy(q => q.Id).Take(2).Select(q => q.Id).ToArrayAsync();
        var request = HardeningTests.Request(Guid.NewGuid(), (questions[0], 1, false), (questions[1], 1, true), (questions[0], 2, true));
        var finish = Finish(context);
        var first = await finish.FinishSessionAsync(user, request);
        var before = await context.UserConceptMasteries.AsNoTracking().SingleAsync();
        var events = await context.LearningEvents.OrderBy(e => e.Id).ToListAsync();
        Assert.Equal(3, events.Count); Assert.Equal(3, await context.StudyAnswers.CountAsync());
        Assert.All(events, e => { Assert.NotNull(e.SrsProcessedAt); Assert.Equal("QUIZ", e.ReviewMethod); Assert.Null(e.ReviewRating); Assert.Null(e.TimeSpentSeconds); });
        Assert.Equal(new[] { 0, 4, 4 }, events.Select(e => e.QualityScore!.Value));
        Assert.Equal(0, (await context.UserReviewStates.SingleAsync(s => s.QuestionId == questions[0])).RepetitionCount);
        Assert.Equal(3, before.SeenCount); Assert.Single(await context.MisconceptionEvidence.ToListAsync());
        var replay = await finish.FinishSessionAsync(user, request);
        Assert.Equal(first.SessionId, replay.SessionId); Assert.True(replay.WasAlreadyRecorded);
        await new QuizReviewService(new SrsRepository(context)).StageAsync(events);
        await context.SaveChangesAsync();
        var rebuilt = (await Mastery(context).RebuildUserAsync(user)).Single();
        Assert.Equal(before.MasteryScore, rebuilt.MasteryScore); Assert.Equal(before.SeenCount, rebuilt.SeenCount);
        Assert.Single(await context.StudySessions.ToListAsync()); Assert.Equal(3, await context.LearningEvents.CountAsync());
        Assert.Equal(0, (await context.UserReviewStates.SingleAsync(s => s.QuestionId == questions[0])).RepetitionCount);
        Assert.Equal(3, (await new SrsService(new SrsRepository(context)).GetStatisticsAsync(user)).TotalReviewed);
    }

    [Fact]
    public async Task StandaloneProjection_EqualsRebuild_AndSubjectiveRatingNeverBecomesDiagnosisEvidence()
    {
        using var context = await SeedAsync();
        var user = await context.Users.Select(u => u.Id).FirstAsync();
        var q = await context.Questions.Select(q => q.Id).FirstAsync();
        var service = new SrsService(new SrsRepository(context), MisconceptionTests.Diagnosis(context));
        await service.ProcessReviewAsync(new() { QuestionId = q, Rating = "GOOD" }, user, "one");
        Assert.Equal(0.575, (await context.UserConceptMasteries.SingleAsync()).MasteryScore!.Value, 9);
        await service.ProcessReviewAsync(new() { QuestionId = q, Rating = "AGAIN" }, user, "two");
        var before = await context.UserConceptMasteries.AsNoTracking().SingleAsync();
        var after = (await Mastery(context).RebuildUserAsync(user)).Single();
        Assert.Equal(before.MasteryScore, after.MasteryScore); Assert.Equal(2, after.SeenCount);
        Assert.Empty(await context.MisconceptionEvidence.ToListAsync());
    }

    [Fact]
    public async Task Replay_NormalizesRating_AndBypassesChangedEligibility()
    {
        using var context = await SeedAsync();
        var user = await context.Users.Select(u => u.Id).FirstAsync();
        var q = await context.Questions.FirstAsync();
        var service = new SrsService(new SrsRepository(context));
        var first = await service.ProcessReviewAsync(new() { QuestionId = q.Id, Rating = "good" }, user, "replay");
        q.IsApproved = false; await context.SaveChangesAsync();
        var replay = await service.ProcessReviewAsync(new() { QuestionId = q.Id, Rating = " GOOD " }, user, "replay");
        Assert.Equal(JsonSerializer.Serialize(first), JsonSerializer.Serialize(replay));
        await Assert.ThrowsAsync<ConflictException>(() => service.ProcessReviewAsync(new() { QuestionId = q.Id + 1, Rating = "GOOD" }, user, "replay"));
        Assert.Single(await context.LearningEvents.ToListAsync());
        Assert.Equal(1, (await context.SrsIdempotencyRecords.SingleAsync()).HashVersion);
    }

    [Fact]
    public async Task LegacyReceipt_CanReplayNormalizedSemantics_WithoutChangingStoredReceipt()
    {
        using var context = await SeedAsync();
        var user = await context.Users.Select(u => u.Id).FirstAsync();
        var q = await context.Questions.Select(q => q.Id).FirstAsync();
        var response = new SubmitSrsReviewResponse { Success = true, Data = new() { QuestionId = q, Rating = "GOOD", RepetitionCount = 9 } };
        context.SrsIdempotencyRecords.Add(new() { UserId = user, Endpoint = "POST /api/srs/review", Key = "legacy", HashVersion = 0,
            PayloadHash = new string('a', 64), ResponseJson = JsonSerializer.Serialize(response) });
        await context.SaveChangesAsync();
        var replay = await new SrsService(new SrsRepository(context)).ProcessReviewAsync(new() { QuestionId = q, Rating = "good" }, user, "legacy");
        Assert.Equal(9, replay.Data!.RepetitionCount); Assert.Empty(await context.LearningEvents.ToListAsync());
        Assert.Equal(new string('a', 64), (await context.SrsIdempotencyRecords.SingleAsync()).PayloadHash);
    }

    [Theory]
    [InlineData("")] [InlineData(" ")] [InlineData("has space")] [InlineData("line\nbreak")]
    public void InvalidKeys_AreValidationErrors(string key) => Assert.Throws<ValidException>(() => SrsInput.Key(key));
    [Fact]
    public void LongKeys_AndInvalidInputs_AreRejectedBeforePersistence()
    {
        Assert.Throws<ValidException>(() => SrsInput.Key(new string('a', 201)));
        SrsInput.Key(new string('a', 200)); SrsInput.Key(null);
        Assert.Throws<ValidException>(() => SrsInput.Offset(int.MaxValue, 100));
        Assert.Throws<ValidException>(() => SrsInput.Offset(0, 20));
        Assert.Throws<ValidException>(() => SrsInput.Offset(1, 101));
        Assert.Throws<ValidException>(() => SrsInput.Utc(DateTime.SpecifyKind(DateTime.UtcNow, DateTimeKind.Unspecified)));
        Assert.True(new SubmitSrsReviewRequestValidator().Validate(new SubmitSrsReviewRequest { QuestionId = 1, Rating = " good " }).IsValid);
        new MapperConfiguration(c => c.AddProfile<SrsProfile>()).AssertConfigurationIsValid();
    }

    [Fact]
    public async Task DueHistoryStatistics_RespectEligibilityOrderingAndUtcContracts()
    {
        using var context = await SeedAsync();
        var user = await context.Users.Select(u => u.Id).FirstAsync();
        var questions = await context.Questions.OrderBy(q => q.Id).Take(3).ToListAsync();
        var service = new SrsService(new SrsRepository(context));
        var empty = await service.GetStatisticsAsync(user);
        Assert.Equal(0, empty.TotalReviewed); Assert.Null(empty.TotalMastered); Assert.Equal("NOT_DEFINED", empty.MasteryCriterion);
        foreach (var q in questions) await service.ProcessReviewAsync(new() { QuestionId = q.Id, Rating = "GOOD" }, user, "q" + q.Id);
        var same = DateTime.UtcNow.AddMinutes(-1);
        foreach (var e in context.LearningEvents) e.AnsweredAt = same;
        foreach (var state in context.UserReviewStates) state.NextReviewAt = same;
        questions[0].IsApproved = false; await context.SaveChangesAsync();
        var due = await service.GetDueReviewsAsync(user, 1, 1);
        var next = await service.GetDueReviewsAsync(user, 2, 1);
        Assert.Equal(2, due.TotalCount); Assert.Single(due.Items); Assert.Single(next.Items);
        Assert.True(due.Items[0].QuestionId < next.Items[0].QuestionId);
        Assert.True(due.Items[0].IsOverdue); Assert.True(due.Items[0].SecondsOverdue >= 60);
        var history = await service.GetReviewHistoryAsync(user, null, null, null, null, 1, 1);
        var historyNext = await service.GetReviewHistoryAsync(user, null, null, null, null, 2, 1);
        Assert.Equal(questions[2].Id, history.Items.Single().QuestionId);
        Assert.Equal(questions[1].Id, historyNext.Items.Single().QuestionId);
        var stats = await service.GetStatisticsAsync(user);
        Assert.Equal(2, stats.TotalDue); Assert.Equal(2, stats.TotalOverdue); Assert.Equal(2, stats.TotalTrackedQuestions);
        Assert.Equal(3, stats.TotalReviewed); Assert.Equal(0.0, stats.SuccessRate); Assert.Null(stats.TotalMastered);
        Assert.False(stats.HasObjectiveAccuracy); Assert.Null(stats.ObjectiveAccuracy);
        Assert.Empty((await service.GetDueReviewsAsync(user + 1, 1, 20)).Items);
        Assert.Empty((await service.GetReviewHistoryAsync(user + 1, null, null, null, null, 1, 20)).Items);
        await Assert.ThrowsAsync<ValidException>(() => service.GetReviewHistoryAsync(user, null, DateTime.UtcNow, DateTime.UtcNow.AddDays(-1), null, 1, 20));
        await Assert.ThrowsAsync<ValidException>(() => service.GetReviewHistoryAsync(user, null, null, null, "UNKNOWN", 1, 20));
    }

    [Fact]
    public async Task Cancellation_IsPropagated_AndNoReviewIsPersisted()
    {
        using var context = await SeedAsync();
        using var cancellation = new CancellationTokenSource(); cancellation.Cancel();
        var service = new SrsService(new SrsRepository(context));
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => service.ProcessReviewAsync(new() { QuestionId = 1, Rating = "GOOD" }, 1, "cancel", cancellation.Token));
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => Mastery(context).RebuildUserAsync(1, cancellation.Token));
        Assert.Empty(await context.LearningEvents.ToListAsync()); Assert.Empty(await context.SrsIdempotencyRecords.ToListAsync());
    }

    [Fact]
    public async Task ExhaustedAttemptCapacity_IsSafeConflict_WithoutCommittingPartialReview()
    {
        using var context = await SeedAsync(); var user = context.Users.Single().Id; var q = context.Questions.First().Id;
        var service = new SrsService(new SrsRepository(context));
        await service.ProcessReviewAsync(new() { QuestionId = q, Rating = "GOOD" }, user, "first");
        (await context.LearningEvents.SingleAsync()).AttemptNo = int.MaxValue; await context.SaveChangesAsync();
        await Assert.ThrowsAsync<ConflictException>(() => service.ProcessReviewAsync(new() { QuestionId = q, Rating = "GOOD" }, user, "capacity"));
        context.ChangeTracker.Clear();
        Assert.Equal(1, (await context.UserReviewStates.SingleAsync()).RepetitionCount);
        Assert.Single(await context.StudySessions.ToListAsync()); Assert.Single(await context.SrsIdempotencyRecords.ToListAsync());
        (await context.LearningEvents.SingleAsync()).Mode = "TEST"; await context.SaveChangesAsync();
        await Assert.ThrowsAsync<ConflictException>(() => Finish(context).FinishSessionAsync(user, HardeningTests.Request(Guid.NewGuid(), (q, 1, true))));
        context.ChangeTracker.Clear(); Assert.Single(await context.StudySessions.ToListAsync()); Assert.Single(await context.LearningEvents.ToListAsync());
    }

    [Fact]
    public async Task SubjectiveReviews_UpdateWeightedMastery_WithoutCalibratingObjectiveQuestionDifficulty()
    {
        using var context = await SeedAsync(); var user = context.Users.Single().Id; var q = context.Questions.First().Id;
        var service = new SrsService(new SrsRepository(context));
        for (var i = 0; i < 5; i++) await service.ProcessReviewAsync(new() { QuestionId = q, Rating = "GOOD" }, user, "rating-" + i);
        Assert.Equal(5, (await context.UserConceptMasteries.SingleAsync()).SeenCount);
        Assert.Null((await context.Questions.SingleAsync(question => question.Id == q)).CalibratedDifficulty);
        await Mastery(context).RebuildUserAsync(user);
        Assert.Null((await context.Questions.SingleAsync(question => question.Id == q)).CalibratedDifficulty);
    }
}
