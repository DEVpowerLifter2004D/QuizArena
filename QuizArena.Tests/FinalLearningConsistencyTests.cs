using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Moq;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;
using QuizArena.Repositories;
using QuizArena.Services;

namespace QuizArena.Tests;

/// <summary>Test source only. InMemory cases verify contracts/business rules, not SQL atomicity.</summary>
public class FinalLearningConsistencyTests
{
    private static readonly DateTime Now = new(2026, 12, 13, 12, 0, 0, DateTimeKind.Utc);
    private static UserReviewState Successful(DateTime due) => new()
    { RepetitionCount = 2, IntervalDays = 6, EaseFactor = 2.5m, LastReviewedAt = due.AddDays(-6), NextReviewAt = due };

    [Fact]
    public void PreviousEaseVariant_IsDistinguishableFromUpdatedEase()
    {
        var result = SM2Scheduler.Compute(Successful(Now), 5, Now);
        Assert.Equal(15, result.IntervalDays); // ceil(6*2.5), not ceil(6*2.6)=16.
        Assert.Equal(2.6m, result.EaseFactor);
        Assert.Equal(3, result.RepetitionCount);
    }

    [Theory]
    [InlineData(-1, false, 2, 6)] [InlineData(0, true, 3, 15)] [InlineData(1, true, 3, 15)]
    public void DueBoundary_IsInclusive(int offsetSeconds, bool applied, int repetitions, int days)
    {
        var decision = SrsSchedulingPolicy.Evaluate(Successful(Now), 4, Now.AddSeconds(offsetSeconds));
        Assert.Equal(applied, decision.Applied); Assert.Equal(repetitions, decision.Schedule.RepetitionCount);
        Assert.Equal(days, decision.Schedule.IntervalDays);
    }

    [Fact]
    public void EightSuccessesOnOneDay_DoNotInflateOrMoveTheSchedule()
    {
        var state = new UserReviewState();
        SrsSchedulingPolicy.Apply(state, SrsSchedulingPolicy.Evaluate(null, 4, Now), Now);
        var due = state.NextReviewAt; var last = state.LastReviewedAt; var updated = state.UpdatedAt;
        for (var i = 1; i <= 8; i++)
        {
            var d = SrsSchedulingPolicy.Evaluate(state, 5, Now.AddMinutes(i));
            Assert.False(d.Applied); Assert.Equal(SrsSchedulingPolicy.EarlySuccess, d.Outcome);
            SrsSchedulingPolicy.Apply(state, d, Now.AddMinutes(i));
        }
        Assert.Equal(1, state.RepetitionCount); Assert.Equal(1, state.IntervalDays); Assert.Equal(2.5m, state.EaseFactor);
        Assert.Equal(due, state.NextReviewAt); Assert.Equal(last, state.LastReviewedAt); Assert.Equal(updated, state.UpdatedAt);
    }

    [Fact]
    public void EarlyFailure_LapsesOnce_AndDueFailureLapsesAgain()
    {
        var state = Successful(Now.AddDays(5));
        var initial = SrsSchedulingPolicy.Evaluate(state, 0, Now);
        Assert.True(initial.Applied); SrsSchedulingPolicy.Apply(state, initial, Now);
        Assert.Equal(0, state.RepetitionCount); Assert.Equal(1, state.LapseCount);
        var ease = state.EaseFactor; var due = state.NextReviewAt;
        for (var i = 1; i < 9; i++)
        {
            var next = SrsSchedulingPolicy.Evaluate(state, 0, Now.AddMinutes(i));
            Assert.Equal(SrsSchedulingPolicy.EarlyLapse, next.Outcome);
            SrsSchedulingPolicy.Apply(state, next, Now.AddMinutes(i));
        }
        Assert.Equal(1, state.LapseCount); Assert.Equal(ease, state.EaseFactor); Assert.Equal(due, state.NextReviewAt);
        Assert.Equal(2, SrsSchedulingPolicy.Evaluate(state, 0, due).Schedule.LapseCount);
    }

    [Fact]
    public void NewSequenceAndLegacyFallback_AreDeterministicWithoutTemporaryIds()
    {
        var a = new LearningEvent { UserId = 1, QuestionId = 2, AttemptNo = 1, Mode = "TEST", AnsweredAt = Now, Outcome = "CORRECT", SessionSequence = 1 };
        var b = new LearningEvent { UserId = 1, QuestionId = 1, AttemptNo = 1, Mode = "TEST", AnsweredAt = Now, Outcome = "INCORRECT", SessionSequence = 2 };
        var mappings = new Dictionary<int, List<int>> { [1] = new() { 7 }, [2] = new() { 7 } };
        var live = MasteryCalculator.Calculate(1, new[] { b, a, a }, mappings)[7];
        a.Id = 999; b.Id = 1;
        Assert.Equal(live.MasteryScore, MasteryCalculator.Calculate(1, new[] { a, b }, mappings)[7].MasteryScore);
        Assert.Equal(0.455, live.MasteryScore!.Value, 9); Assert.Equal(2, live.SeenCount);
        a.SessionSequence = b.SessionSequence = null;
        Assert.Equal(0.545, MasteryCalculator.Calculate(1, new[] { a, b }, mappings)[7].MasteryScore!.Value, 9);
    }

    [Theory]
    [InlineData(2, 3)] [InlineData(1, 3)] [InlineData(1, 1)]
    public async Task InvalidSessionAttempts_AreRejectedBeforePersistence(int first, int second)
    {
        using var db = TestHelpers.CreateInMemoryContext();
        var request = HardeningTests.Request(Guid.NewGuid(), (1, first, true), (1, second, true));
        await Assert.ThrowsAsync<ValidException>(() => SrsLearningIntegrationTests.Finish(db).FinishSessionAsync(1, request));
        Assert.Empty(db.ChangeTracker.Entries());
    }

    [Fact]
    public void NormalizedPayload_PreservesMeaningfulSequenceAndEquivalentSets()
    {
        var a = HardeningTests.Request(Guid.NewGuid(), (1, 1, true), (2, 1, false));
        a.StartedAt = Now.AddMinutes(-1);
        a.Answers[0].ChosenOptionKeys = new() { " c ", "A", "a" };
        var b = HardeningTests.Request(a.ClientKey, (2, 1, false), (1, 1, true));
        b.StartedAt = a.StartedAt; b.Answers[1].ChosenOptionKeys = new() { "A", "C" };
        string Hash(FinishStudySessionRequestDto x) => StudySessionInput.Hash(StudySessionInput.Normalize(x, Now));
        Assert.Equal(Hash(a), Hash(b));
        b.Answers[0].Sequence = 1; b.Answers[1].Sequence = 2;
        Assert.NotEqual(Hash(a), Hash(b));
        b.Answers[0].TimeSpentSeconds = 2;
        Assert.NotEqual(Hash(a), Hash(b));
    }

    [Fact]
    public async Task CompleteMultipleCorrectSelection_AndPayloadReplayAreDurable()
    {
        using var db = TestHelpers.CreateInMemoryContext(); await MisconceptionTests.SeedAsync(db);
        var user = await db.Users.Select(u => u.Id).FirstAsync();
        var q = await db.Questions.Include(q => q.Options).FirstAsync();
        q.QuestionType = "MultipleCorrect"; q.Options.Single(o => o.Key == "B").IsCorrect = true;
        q.Options.Add(new QuestionOption { Key = "C", Text = "Third correct option", IsCorrect = true });
        await db.SaveChangesAsync();
        var request = HardeningTests.Request(Guid.NewGuid(), (q.Id, 1, true));
        request.Answers[0].ChosenOptionKeys = new() { "C", "a", "B", "A" };
        var service = SrsLearningIntegrationTests.Finish(db);
        var first = await service.FinishSessionAsync(user, request);
        var answer = await db.StudyAnswers.SingleAsync();
        Assert.Equal(new[] { "A", "B", "C" }, JsonSerializer.Deserialize<string[]>(answer.ChosenOptionKeysJson!));
        Assert.Equal("A", answer.ChosenOptionKey); Assert.True(answer.IsCorrect); Assert.Equal(1, answer.SessionSequence);
        request.Answers[0].ChosenOptionKeys = new() { "B", "C", "A" };
        Assert.Equal(first.SessionId, (await service.FinishSessionAsync(user, request)).SessionId);
        request.Answers[0].ChosenOptionKeys = new() { "A" };
        await Assert.ThrowsAsync<ConflictException>(() => service.FinishSessionAsync(user, request));
        Assert.Single(await db.StudySessions.ToListAsync()); Assert.Single(await db.LearningEvents.ToListAsync());
    }

    [Theory]
    [InlineData("invalid")] [InlineData("multiple")] [InlineData("no-correct")]
    public async Task InvalidObjectiveSelections_AreRejected(string kind)
    {
        using var db = TestHelpers.CreateInMemoryContext(); await MisconceptionTests.SeedAsync(db);
        var user = await db.Users.Select(u => u.Id).FirstAsync(); var q = await db.Questions.Include(q => q.Options).FirstAsync();
        var request = HardeningTests.Request(Guid.NewGuid(), (q.Id, 1, true));
        if (kind == "invalid") request.Answers[0].ChosenOptionKey = "Z";
        if (kind == "multiple") request.Answers[0].ChosenOptionKeys = new() { "A", "B" };
        if (kind == "no-correct") { q.Options.ForEach(o => o.IsCorrect = false); await db.SaveChangesAsync(); request.Answers[0].ChosenOptionKey = null; }
        await Assert.ThrowsAsync<ValidException>(() => SrsLearningIntegrationTests.Finish(db).FinishSessionAsync(user, request));
        Assert.Empty(await db.LearningEvents.ToListAsync());
    }

    [Fact]
    public async Task FlashcardAccuracy_IsUnavailable_AndLegacySessionsReplayOnlyForTheirOwner()
    {
        using var db = TestHelpers.CreateInMemoryContext(); await MisconceptionTests.SeedAsync(db);
        var user = await db.Users.Select(u => u.Id).FirstAsync(); var q = await db.Questions.FirstAsync();
        var request = HardeningTests.Request(Guid.NewGuid(), (q.Id, 1, true));
        request.Mode = "FLASHCARD"; request.Answers[0].ChosenOptionKey = null; request.Answers[0].Outcome = "SELF_MASTERED";
        var service = SrsLearningIntegrationTests.Finish(db); var result = await service.FinishSessionAsync(user, request);
        Assert.False(result.HasObjectiveAccuracy); Assert.Null(result.ObjectiveAccuracy); Assert.Equal(1, result.SelfMasteredCount);
        Assert.Null((await db.LearningEvents.SingleAsync()).IsCorrect); Assert.Empty(await db.MisconceptionEvidence.ToListAsync());
        var session = await db.StudySessions.SingleAsync(); session.PayloadHash = null; session.PayloadHashVersion = null;
        await db.SaveChangesAsync(); request.Answers[0].Outcome = "SELF_NOT_MASTERED";
        Assert.True((await service.FinishSessionAsync(user, request)).WasAlreadyRecorded);
        await Assert.ThrowsAsync<NotFoundException>(() => service.FinishSessionAsync(user + 1, request));
    }

    [Fact]
    public async Task EarlyQuizAndStandalone_ReceiptEveryAttempt_AndNeverReplayHistoricalEvents()
    {
        using var db = TestHelpers.CreateInMemoryContext(); await MisconceptionTests.SeedAsync(db);
        var user = await db.Users.Select(u => u.Id).FirstAsync(); var q = await db.Questions.Select(q => q.Id).FirstAsync();
        var srs = new SrsService(new SrsRepository(db));
        var first = (await srs.ProcessReviewAsync(new() { QuestionId = q, Rating = "GOOD" }, user, "first")).Data!;
        var early = (await srs.ProcessReviewAsync(new() { QuestionId = q, Rating = "EASY" }, user, "early")).Data!;
        Assert.False(early.SchedulingApplied); Assert.Equal(first.NextReviewAt, early.NextReviewAt);
        await SrsLearningIntegrationTests.Finish(db).FinishSessionAsync(user, HardeningTests.Request(Guid.NewGuid(), (q, 1, true)));
        Assert.Equal(1, (await db.UserReviewStates.SingleAsync()).RepetitionCount);
        Assert.Equal(3, (await db.UserConceptMasteries.SingleAsync()).SeenCount);
        Assert.All(await db.LearningEvents.ToListAsync(), e => Assert.NotNull(e.SrsProcessedAt));
        var state = await db.UserReviewStates.SingleAsync(); state.NextReviewAt = DateTime.UtcNow.AddDays(-1); await db.SaveChangesAsync();
        var receipted = await db.LearningEvents.ToListAsync(); await new QuizReviewService(new SrsRepository(db)).StageAsync(receipted);
        Assert.Equal(1, state.RepetitionCount);
        var historical = await MisconceptionTests.AddEventAsync(db, 2, true);
        await new QuizReviewService(new SrsRepository(db)).StageAsync(new[] { await db.LearningEvents.SingleAsync(e => e.Id == historical.Id) });
        Assert.Null((await db.LearningEvents.SingleAsync(e => e.Id == historical.Id)).SrsProcessedAt);
        Assert.Equal(1, await db.UserReviewStates.CountAsync());
    }

    [Fact]
    public async Task ActualSessionSequence_ProducesTheSameLiveAndRebuiltMastery_AndStableDiagnosisBoundaries()
    {
        using var db = TestHelpers.CreateInMemoryContext(); await MisconceptionTests.SeedAsync(db);
        var user = await db.Users.Select(u => u.Id).FirstAsync(); var q = await db.Questions.OrderBy(q => q.Id).Take(2).Select(q => q.Id).ToArrayAsync();
        var request = HardeningTests.Request(Guid.NewGuid(), (q[1],1,false),(q[0],1,false),(q[1],2,true),
            (q[0],2,false),(q[1],3,true),(q[0],3,true));
        for (var i = 0; i < request.Answers.Count; i++) request.Answers[i].Sequence = i + 1;
        request.Answers.Reverse(); // Transport array order is irrelevant when validated actual sequence is provided.
        var service = SrsLearningIntegrationTests.Finish(db); await service.FinishSessionAsync(user, request);
        var before = await db.UserConceptMasteries.AsNoTracking().SingleAsync();
        var rebuilt = (await SrsLearningIntegrationTests.Mastery(db).RebuildUserAsync(user)).Single();
        Assert.Equal(before.MasteryScore, rebuilt.MasteryScore); Assert.Equal(6, rebuilt.SeenCount);
        Assert.Equal(Enumerable.Range(1,6), await db.LearningEvents.OrderBy(e => e.SessionSequence).Select(e => e.SessionSequence!.Value).ToListAsync());
        Assert.Equal(MisconceptionStatuses.Resolved, (await db.UserMisconceptions.SingleAsync()).Status);
        Assert.Equal(2, await db.MisconceptionCycles.CountAsync()); Assert.Equal(6, await db.MisconceptionEvidence.CountAsync());
        Assert.Equal(5, await db.MisconceptionStateTransitions.CountAsync());
        await service.FinishSessionAsync(user, request);
        Assert.Equal(6, await db.MisconceptionEvidence.CountAsync()); Assert.Equal(5, await db.MisconceptionStateTransitions.CountAsync());
    }

    [Fact]
    public async Task PublicMasteryRebuild_ExhaustsBoundedRetriesAndClearsTracking()
    {
        var repo = new Mock<IMasteryRepository>();
        repo.Setup(r => r.GetProjectionEventsAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(new List<LearningEvent>());
        repo.Setup(r => r.GetProjectionMappingsAsync(It.IsAny<int[]>(), It.IsAny<CancellationToken>())).ReturnsAsync(new Dictionary<int, List<int>>());
        repo.Setup(r => r.GetProjectionRowsAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(new List<UserConceptMastery>());
        repo.Setup(r => r.SaveChangesAsync(It.IsAny<CancellationToken>())).ThrowsAsync(new DbUpdateConcurrencyException());
        await Assert.ThrowsAsync<ConflictException>(() => new UserConceptMasteryService(repo.Object).RebuildUserAsync(1));
        repo.Verify(r => r.TouchLearningVersionAsync(1, It.IsAny<CancellationToken>()), Times.Exactly(3));
        repo.Verify(r => r.ClearTracking(), Times.Exactly(3));
    }
}
