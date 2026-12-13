using System.Collections.Concurrent;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Models;
using QuizArena.Repositories;
using QuizArena.Services;

namespace QuizArena.Tests;

[Collection("Hardening SQL")]
public class LearningConcurrencySqlTests : HardeningSqlDatabase
{
    private async Task<(int User, int[] Questions)> IdentityAsync() =>
        (await Context.Users.Select(u => u.Id).FirstAsync(), await Context.Questions.OrderBy(q => q.Id).Take(3).Select(q => q.Id).ToArrayAsync());

    private async Task AssertProjectionAsync(int user, int count)
    {
        Context.ChangeTracker.Clear();
        var before = await Context.UserConceptMasteries.AsNoTracking().SingleAsync(m => m.UserId == user);
        Assert.Equal(count, before.SeenCount);
        var rebuilt = (await SrsLearningIntegrationTests.Mastery(Context).RebuildUserAsync(user)).Single();
        Assert.Equal(count, rebuilt.SeenCount); Assert.Equal(before.MasteryScore, rebuilt.MasteryScore);
        Assert.Equal(count, await Context.LearningEvents.CountAsync(e => e.UserId == user));
    }

    [HardeningSqlFact]
    public async Task StandaloneAndQuizFinish_RetryWholeProjectionWithoutLosingEitherEvent()
    {
        var (user, q) = await IdentityAsync(); var barrier = new SqlCommitBarrier(); var conflicts = new ConflictObserver();
        await using var a = NewContext(barrier, conflicts); await using var b = NewContext(barrier, conflicts);
        await Task.WhenAll(new SrsService(new SrsRepository(a)).ProcessReviewAsync(new() { QuestionId = q[0], Rating = "GOOD" }, user, "standalone"),
            SrsLearningIntegrationTests.Finish(b).FinishSessionAsync(user, HardeningTests.Request(Guid.NewGuid(), (q[1], 1, false))));
        await AssertProjectionAsync(user, 2);
        Assert.Single(await Context.SrsIdempotencyRecords.ToListAsync()); Assert.Equal(2, await Context.StudySessions.CountAsync());
        Assert.Single(await Context.Set<UserLearningProgress>().ToListAsync()); Assert.NotEmpty(conflicts.Errors);
    }

    [HardeningSqlFact]
    public async Task PublicRebuildAndLearningWrite_ConflictAndAutomaticallyReloadCompleteHistory()
    {
        var (user, q) = await IdentityAsync();
        await new SrsService(new SrsRepository(Context)).ProcessReviewAsync(new() { QuestionId = q[0], Rating = "GOOD" }, user, "seed");
        Context.ChangeTracker.Clear(); var barrier = new SqlCommitBarrier(); var conflicts = new ConflictObserver();
        await using var a = NewContext(barrier, conflicts); await using var b = NewContext(barrier, conflicts);
        await Task.WhenAll(SrsLearningIntegrationTests.Mastery(a).RebuildUserAsync(user),
            SrsLearningIntegrationTests.Finish(b).FinishSessionAsync(user, HardeningTests.Request(Guid.NewGuid(), (q[1], 1, true))));
        Assert.Contains(conflicts.Errors, e => e is DbUpdateConcurrencyException);
        await AssertProjectionAsync(user, 2);
    }

    [HardeningSqlFact]
    public async Task FirstFenceCreation_ActuallyRetriesTheSqlPrimaryKeyViolation()
    {
        var (user, q) = await IdentityAsync();
        Context.QuestionConcepts.RemoveRange(await Context.QuestionConcepts.ToListAsync()); await Context.SaveChangesAsync();
        var barrier = new SqlCommitBarrier(); var conflicts = new ConflictObserver();
        await using var a = NewContext(barrier, conflicts); await using var b = NewContext(barrier, conflicts);
        await Task.WhenAll(new SrsService(new SrsRepository(a)).ProcessReviewAsync(new() { QuestionId = q[0], Rating = "GOOD" }, user, "a"),
            new SrsService(new SrsRepository(b)).ProcessReviewAsync(new() { QuestionId = q[1], Rating = "GOOD" }, user, "b"));
        Assert.Contains(conflicts.Errors, e => e is DbUpdateException db && SqlServerWriteConflicts.IsUniqueViolation(db, "PK_UserLearningProgress"));
        Assert.Single(await Context.Set<UserLearningProgress>().ToListAsync()); Assert.Equal(2, await Context.LearningEvents.CountAsync());
    }

    [HardeningSqlFact]
    public async Task MasteryUniqueViolation_ReloadsRatherThanReusingFailedTrackedProjection()
    {
        var (user, q) = await IdentityAsync(); var concept = await Context.Concepts.Select(c => c.Id).FirstAsync();
        Context.Add(new UserLearningProgress { UserId = user }); await Context.SaveChangesAsync();
        // A fixture insert deliberately creates this exact database conflict after projection reads.
        var once = new BeforeFirstCommit(async () =>
        {
            await using var rival = NewContext();
            rival.UserConceptMasteries.Add(new() { UserId = user, ConceptId = concept, SeenCount = 999, MasteryScore = .99 });
            await rival.SaveChangesAsync();
        });
        var conflicts = new ConflictObserver(); await using var writer = NewContext(once, conflicts);
        await new SrsService(new SrsRepository(writer)).ProcessReviewAsync(new() { QuestionId = q[0], Rating = "GOOD" }, user, "retry");
        Assert.Contains(conflicts.Errors, e => e is DbUpdateException db && SqlServerWriteConflicts.IsUniqueViolation(db, "IX_UserConceptMasteries_UserId_ConceptId"));
        await AssertProjectionAsync(user, 1);
    }

    [HardeningSqlFact]
    public async Task DifferentUsersSameQuestion_CalibrationIncludesBothCommitsEvenWhenCategoryIsUnchanged()
    {
        var (user, q) = await IdentityAsync();
        var other = TestDataBuilders.CreateUser(0, "CalibrationRival"); Context.Users.Add(other); await Context.SaveChangesAsync();
        for (var i = 0; i < 4; i++)
            await SrsLearningIntegrationTests.Finish(Context).FinishSessionAsync(user, HardeningTests.Request(Guid.NewGuid(), (q[0], 1, true)));
        Context.ChangeTracker.Clear(); var barrier = new SqlCommitBarrier(); var conflicts = new ConflictObserver();
        await using var a = NewContext(barrier, conflicts); await using var b = NewContext(barrier, conflicts);
        await Task.WhenAll(SrsLearningIntegrationTests.Finish(a).FinishSessionAsync(user, HardeningTests.Request(Guid.NewGuid(), (q[0], 1, true))),
            SrsLearningIntegrationTests.Finish(b).FinishSessionAsync(other.Id, HardeningTests.Request(Guid.NewGuid(), (q[0], 1, false))));
        Assert.Contains(conflicts.Errors, e => e is DbUpdateConcurrencyException);
        Assert.Equal(6, await Context.LearningEvents.CountAsync()); Assert.Equal(1, (await Context.Questions.SingleAsync(x => x.Id == q[0])).CalibratedDifficulty);
        Assert.Equal(5, (await Context.UserConceptMasteries.SingleAsync(x => x.UserId == user)).SeenCount);
        Assert.Equal(1, (await Context.UserConceptMasteries.SingleAsync(x => x.UserId == other.Id)).SeenCount);
    }

    [HardeningSqlFact]
    public async Task QuestionEditOverlappingCalibration_IsControlledConflict_AndCannotOverwriteCalibration()
    {
        var (user, q) = await IdentityAsync();
        await using var edit = NewContext(); var stale = await new QuestionRepository(edit).GetQuestionByIdAsync(q[0]);
        var once = new BeforeFirstCommit(async () =>
        {
            await using var learning = NewContext();
            await SrsLearningIntegrationTests.Finish(learning).FinishSessionAsync(user, HardeningTests.Request(Guid.NewGuid(), (q[0], 1, true)));
        });
        // Use a separate editor context with deterministic interception between read and commit.
        await using var editor = NewContext(once);
        var question = await new QuestionRepository(editor).GetQuestionByIdAsync(q[0]); question.QuestionText = "Edited";
        await Assert.ThrowsAsync<ConflictException>(() => new QuestionRepository(editor).UpdateQuestionAsync(question));
        Context.ChangeTracker.Clear(); var persisted = await Context.Questions.SingleAsync(x => x.Id == q[0]);
        Assert.NotEqual("Edited", persisted.QuestionText); Assert.NotEqual(stale.CalibrationVersion, persisted.CalibrationVersion);
        // A fresh ordinary edit preserves calibration and the calibration version.
        var version = persisted.CalibrationVersion; var difficulty = persisted.CalibratedDifficulty;
        persisted.QuestionText = "Fresh edit"; await new QuestionRepository(Context).UpdateQuestionAsync(persisted);
        Context.ChangeTracker.Clear(); persisted = await Context.Questions.SingleAsync(x => x.Id == q[0]);
        Assert.Equal(version, persisted.CalibrationVersion); Assert.Equal(difficulty, persisted.CalibratedDifficulty);
    }

    [HardeningSqlFact]
    public async Task SubjectiveReview_DoesNotTouchQuestionFenceOrObjectiveCalibration()
    {
        var (user, q) = await IdentityAsync(); var before = await Context.Questions.AsNoTracking().SingleAsync(x => x.Id == q[0]);
        var counter = new SqlCommandCounter(); await using var writer = NewContext(counter);
        await new SrsService(new SrsRepository(writer)).ProcessReviewAsync(new() { QuestionId = q[0], Rating = "GOOD" }, user, "subjective");
        var after = await Context.Questions.AsNoTracking().SingleAsync(x => x.Id == q[0]);
        Assert.Equal(before.CalibrationVersion, after.CalibrationVersion); Assert.Equal(before.CalibratedDifficulty, after.CalibratedDifficulty);
        Assert.DoesNotContain(counter.Commands, sql => sql.Contains("GROUP BY") && sql.Contains("LearningEvents"));
    }

    [HardeningSqlFact]
    public async Task ConcurrentClientKeyDifferentPayload_CommitsOneWinnerAndReturnsConflictToTheOther()
    {
        var (user, q) = await IdentityAsync(); var key = Guid.NewGuid();
        var a = HardeningTests.Request(key, (q[0], 1, true)); var b = HardeningTests.Request(key, (q[0], 1, false));
        b.Mode = "LEARN"; b.StartedAt = a.StartedAt; var barrier = new SqlCommitBarrier();
        await using var left = NewContext(barrier); await using var right = NewContext(barrier);
        async Task<Exception?> Submit(AppDbContext db, FinishStudySessionRequestDto request)
        { try { await SrsLearningIntegrationTests.Finish(db).FinishSessionAsync(user, request); return null; } catch (Exception e) { return e; } }
        var outcomes = await Task.WhenAll(Submit(left, a), Submit(right, b));
        Assert.Single(outcomes.Where(e => e == null)); Assert.IsType<ConflictException>(Assert.Single(outcomes.Where(e => e != null)));
        Assert.Single(await Context.StudySessions.ToListAsync()); Assert.Single(await Context.StudyAnswers.ToListAsync());
        Assert.Single(await Context.LearningEvents.ToListAsync());
    }

    [HardeningSqlFact]
    public async Task CalibrationConstraintFailure_RollsBackEveryLearningProjection()
    {
        var (user, q) = await IdentityAsync();
        await Context.Database.ExecuteSqlRawAsync("ALTER TABLE Questions WITH NOCHECK ADD CONSTRAINT CK_CalibrationFailure CHECK (CalibrationVersion='00000000-0000-0000-0000-000000000000')");
        // Added as an untrusted test-only CHECK, enforced for subsequent writes.
        await using var writer = NewContext();
        var failure = await Assert.ThrowsAsync<DbUpdateException>(() => SrsLearningIntegrationTests.Finish(writer)
            .FinishSessionAsync(user, HardeningTests.Request(Guid.NewGuid(), (q[0], 1, false))));
        Assert.Equal(547, ((SqlException)failure.InnerException!).Number);
        Assert.Empty(await Context.StudySessions.ToListAsync()); Assert.Empty(await Context.StudyAnswers.ToListAsync());
        Assert.Empty(await Context.LearningEvents.ToListAsync()); Assert.Empty(await Context.UserReviewStates.ToListAsync());
        Assert.Empty(await Context.UserConceptMasteries.ToListAsync()); Assert.Empty(await Context.Set<UserLearningProgress>().ToListAsync());
        Assert.Empty(await Context.MisconceptionEvidence.ToListAsync()); Assert.Empty(await Context.MisconceptionCycles.ToListAsync());
        Assert.Empty(await Context.MisconceptionStateTransitions.ToListAsync());
    }

    [HardeningSqlTheory]
    [InlineData(false)] [InlineData(true)]
    public async Task RealFenceConflicts_ExhaustThreeWholeOperationAttemptsWithoutPartialLearning(bool rebuild)
    {
        var (user, q) = await IdentityAsync();
        Context.Add(new UserLearningProgress { UserId = user }); await Context.SaveChangesAsync(); Context.ChangeTracker.Clear();
        var rivalWrites = new BeforeEveryCommit(async () =>
        {
            await using var rival = NewContext();
            await new MasteryRepository(rival).TouchLearningVersionAsync(user); await rival.SaveChangesAsync();
        });
        var observer = new ConflictObserver(); await using var writer = NewContext(rivalWrites, observer);
        if (rebuild) await Assert.ThrowsAsync<ConflictException>(() => SrsLearningIntegrationTests.Mastery(writer).RebuildUserAsync(user));
        else await Assert.ThrowsAsync<ConflictException>(() => new SrsService(new SrsRepository(writer))
            .ProcessReviewAsync(new() { QuestionId = q[0], Rating = "GOOD" }, user, "exhaust"));
        Assert.Equal(3, rivalWrites.Calls); Assert.Contains(observer.Errors, e => e is DbUpdateConcurrencyException);
        Assert.Empty(writer.ChangeTracker.Entries()); Assert.Empty(await Context.LearningEvents.ToListAsync());
        Assert.Empty(await Context.StudySessions.ToListAsync()); Assert.Empty(await Context.UserConceptMasteries.ToListAsync());
        Assert.Empty(await Context.UserReviewStates.ToListAsync()); Assert.Empty(await Context.SrsIdempotencyRecords.ToListAsync());
    }

    [HardeningSqlTheory]
    [InlineData(1000)] [InlineData(20000)]
    public async Task LargeHistory_RebuildUsesOneNarrowUserHistoryQuery_AndExactEma(int count)
    {
        var (user, q) = await IdentityAsync(); var at = DateTime.UtcNow;
        var session = new StudySession { UserId = user, ClientKey = Guid.NewGuid(), Mode = "TEST", StartedAt = at, FinishedAt = at };
        Context.LearningEvents.AddRange(Enumerable.Range(1, count).Select(n => new LearningEvent
        { UserId = user, QuestionId = q[0], Mode = "TEST", AttemptNo = n, Session = session, AnsweredAt = at,
          CreatedAt = at, Outcome = "CORRECT", IsCorrect = true, DifficultySnapshot = 1 }));
        await Context.SaveChangesAsync(); Context.ChangeTracker.Clear();
        var counter = new SqlCommandCounter(); await using var rebuild = NewContext(counter);
        var result = Assert.Single(await SrsLearningIntegrationTests.Mastery(rebuild).RebuildUserAsync(user));
        Assert.Equal(count, result.SeenCount); Assert.Equal(count, result.CorrectCount);
        Assert.Equal(1 - .5 * Math.Pow(.7, count), result.MasteryScore!.Value, 9);
        var query = Assert.Single(counter.Commands.Where(sql => sql.Contains("FROM [LearningEvents]")));
        Assert.Contains("[UserId] =", query); Assert.DoesNotContain("[TimeSpentSeconds]", query);
        Assert.DoesNotContain("JOIN", query); Assert.DoesNotContain(counter.Commands, sql => sql.Contains("GROUP BY") && sql.Contains("LearningEvents"));
    }
}

internal sealed class BeforeFirstCommit(Func<Task> action) : SaveChangesInterceptor
{
    private int _called;
    public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData data,
        InterceptionResult<int> result, CancellationToken cancellationToken = default)
    { if (Interlocked.Exchange(ref _called, 1) == 0) await action(); return result; }
}

internal sealed class BeforeEveryCommit(Func<Task> action) : SaveChangesInterceptor
{
    public int Calls { get; private set; }
    public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData data,
        InterceptionResult<int> result, CancellationToken cancellationToken = default)
    { Calls++; await action(); return result; }
}

internal sealed class ConflictObserver : SaveChangesInterceptor
{
    public ConcurrentBag<Exception> Errors { get; } = new();
    public override Task SaveChangesFailedAsync(DbContextErrorEventData data, CancellationToken cancellationToken = default)
    { Errors.Add(data.Exception); return Task.CompletedTask; }
    public override ValueTask<InterceptionResult> ThrowingConcurrencyExceptionAsync(ConcurrencyExceptionEventData data,
        InterceptionResult result, CancellationToken cancellationToken = default)
    { Errors.Add(data.Exception); return ValueTask.FromResult(result); }
}
