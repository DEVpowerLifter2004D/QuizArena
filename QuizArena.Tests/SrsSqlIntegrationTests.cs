using System.Data.Common;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Moq;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;
using QuizArena.Repositories;
using QuizArena.Services;

namespace QuizArena.Tests;

[Collection("Hardening SQL")]
public class SrsSqlIntegrationTests : HardeningSqlDatabase
{
    private async Task<(int User, int[] Questions)> IdentityAsync() =>
        (await Context.Users.Select(u => u.Id).FirstAsync(), await Context.Questions.OrderBy(q => q.Id).Take(3).Select(q => q.Id).ToArrayAsync());

    private async Task ConcurrentReviewsAsync(bool existing)
    {
        var (user, questions) = await IdentityAsync();
        if (existing) await new SrsService(new SrsRepository(Context)).ProcessReviewAsync(new() { QuestionId = questions[2], Rating = "GOOD" }, user, "seed");
        Context.ChangeTracker.Clear();
        var barrier = new SqlCommitBarrier();
        await using var left = NewContext(barrier); await using var right = NewContext(barrier);
        await Task.WhenAll(
            new SrsService(new SrsRepository(left)).ProcessReviewAsync(new() { QuestionId = questions[0], Rating = "GOOD" }, user, "left"),
            new SrsService(new SrsRepository(right)).ProcessReviewAsync(new() { QuestionId = questions[1], Rating = "AGAIN" }, user, "right"));
        var count = existing ? 3 : 2;
        Assert.Equal(count, await Context.LearningEvents.CountAsync());
        Assert.Equal(count, await Context.SrsIdempotencyRecords.CountAsync());
        Assert.Equal(count, (await Context.UserConceptMasteries.SingleAsync()).SeenCount);
        var expected = MasteryCalculator.Calculate(user, await Context.LearningEvents.AsNoTracking().ToListAsync(),
            await new MasteryRepository(Context).GetProjectionMappingsAsync(questions));
        Assert.Equal(expected.Single().Value.MasteryScore, (await Context.UserConceptMasteries.AsNoTracking().SingleAsync()).MasteryScore);
        var rebuilt = (await SrsLearningIntegrationTests.Mastery(Context).RebuildUserAsync(user)).Single();
        Assert.Equal(count, rebuilt.SeenCount); Assert.Equal(expected.Single().Value.MasteryScore, rebuilt.MasteryScore);
        Assert.Single(await Context.Set<UserLearningProgress>().ToListAsync());
    }

    [HardeningSqlFact] public Task ExistingMastery_ConcurrentDifferentQuestions_LoseNoEvents() => ConcurrentReviewsAsync(true);
    [HardeningSqlFact] public Task FirstMastery_ConcurrentDifferentQuestions_CreateOneAggregate() => ConcurrentReviewsAsync(false);

    [HardeningSqlFact]
    public async Task VersionConflict_ActuallyRejectsStaleProjection_ThenReloadRebuildIncludesBothEvents()
    {
        var (user, questions) = await IdentityAsync();
        await new SrsService(new SrsRepository(Context)).ProcessReviewAsync(new() { QuestionId = questions[0], Rating = "GOOD" }, user, "seed");
        await using var stale = NewContext();
        var projection = SrsLearningIntegrationTests.Mastery(stale);
        await projection.StageRebuildAsync(user);
        await using (var rival = NewContext()) await new SrsService(new SrsRepository(rival)).ProcessReviewAsync(new() { QuestionId = questions[1], Rating = "GOOD" }, user, "rival");
        await Assert.ThrowsAsync<DbUpdateConcurrencyException>(() => stale.SaveChangesAsync());
        stale.ChangeTracker.Clear();
        Assert.Equal(2, (await projection.RebuildUserAsync(user)).Single().SeenCount);
        Assert.Equal(2, await Context.LearningEvents.CountAsync());
    }

    [HardeningSqlFact]
    public async Task ConcurrentQuizFinishes_SameKey_CommitOneSessionAndOneSchedulingUpdate()
    {
        var (user, questions) = await IdentityAsync();
        var request = HardeningTests.Request(Guid.NewGuid(), (questions[0], 1, true), (questions[1], 1, false));
        var sameKey = HardeningTests.Request(request.ClientKey, (questions[0], 1, true), (questions[1], 1, false));
        sameKey.Mode = "LEARN"; // Different local gates force a REAL SQL ClientKey race; first owner result wins.
        var barrier = new SqlCommitBarrier();
        await using var left = NewContext(barrier); await using var right = NewContext(barrier);
        var responses = await Task.WhenAll(SrsLearningIntegrationTests.Finish(left).FinishSessionAsync(user, request), SrsLearningIntegrationTests.Finish(right).FinishSessionAsync(user, sameKey));
        Assert.Equal(responses[0].SessionId, responses[1].SessionId);
        Assert.Single(await Context.StudySessions.ToListAsync()); Assert.Equal(2, await Context.StudyAnswers.CountAsync());
        Assert.Equal(2, await Context.LearningEvents.CountAsync()); Assert.Equal(2, (await Context.UserConceptMasteries.SingleAsync()).SeenCount);
        Assert.Equal(1, (await Context.UserReviewStates.SingleAsync(s => s.QuestionId == questions[0])).RepetitionCount);
        Assert.Single(await Context.MisconceptionEvidence.ToListAsync());
    }

    [HardeningSqlFact]
    public async Task ConcurrentDifferentModeQuizFinishes_ReuseEventsAndRetryWholeProjection()
    {
        var (user, questions) = await IdentityAsync();
        var barrier = new SqlCommitBarrier();
        await using var left = NewContext(barrier); await using var right = NewContext(barrier);
        var first = HardeningTests.Request(Guid.NewGuid(), (questions[0], 1, false));
        var second = HardeningTests.Request(Guid.NewGuid(), (questions[1], 1, true)); second.Mode = "LEARN";
        await Task.WhenAll(SrsLearningIntegrationTests.Finish(left).FinishSessionAsync(user, first), SrsLearningIntegrationTests.Finish(right).FinishSessionAsync(user, second));
        Assert.Equal(2, await Context.LearningEvents.CountAsync()); Assert.Equal(2, await Context.StudySessions.CountAsync());
        Assert.Equal(2, (await Context.UserConceptMasteries.SingleAsync()).SeenCount);
        Assert.Equal(2, await Context.LearningEvents.CountAsync(e => e.SrsProcessedAt != null && e.DiagnosisProcessedAt != null));
    }

    private async Task AssertRollbackAsync(string component)
    {
        var (user, questions) = await IdentityAsync();
        var check = component switch
        {
            "srs" => "ALTER TABLE UserReviewStates ADD CONSTRAINT CK_SrsFailure CHECK (RepetitionCount=0)",
            "mastery" => "ALTER TABLE UserConceptMasteries ADD CONSTRAINT CK_MasteryFailure CHECK (SeenCount=0)",
            _ => "ALTER TABLE MisconceptionEvidence ADD CONSTRAINT CK_DiagnosisFailure CHECK (Type='RECOVERY')",
        };
        await Context.Database.ExecuteSqlRawAsync(check);
        await using var writer = NewContext();
        var correct = component == "srs";
        var error = await Assert.ThrowsAsync<DbUpdateException>(() => SrsLearningIntegrationTests.Finish(writer)
            .FinishSessionAsync(user, HardeningTests.Request(Guid.NewGuid(), (questions[0], 1, correct))));
        Assert.Equal(547, ((SqlException)error.InnerException!).Number);
        Assert.Empty(await Context.StudySessions.ToListAsync()); Assert.Empty(await Context.StudyAnswers.ToListAsync());
        Assert.Empty(await Context.LearningEvents.ToListAsync()); Assert.Empty(await Context.UserReviewStates.ToListAsync());
        Assert.Empty(await Context.UserConceptMasteries.ToListAsync()); Assert.Empty(await Context.UserMisconceptions.ToListAsync());
        Assert.Empty(await Context.Set<UserLearningProgress>().ToListAsync());
    }
    [HardeningSqlFact] public Task SrsFailure_RollsBackTheCompleteQuiz() => AssertRollbackAsync("srs");
    [HardeningSqlFact] public Task MasteryFailure_RollsBackTheCompleteQuiz() => AssertRollbackAsync("mastery");
    [HardeningSqlFact] public Task DiagnosisFailure_RollsBackTheCompleteQuiz() => AssertRollbackAsync("diagnosis");

    [HardeningSqlFact]
    public async Task DueAndHistory_UseStableSqlPagination_StatisticsUseOneSelect()
    {
        var (user, questions) = await IdentityAsync();
        foreach (var q in questions) await new SrsService(new SrsRepository(Context)).ProcessReviewAsync(new() { QuestionId = q, Rating = "GOOD" }, user, "q" + q);
        var same = DateTime.UtcNow.AddMinutes(-2);
        await Context.UserReviewStates.ExecuteUpdateAsync(s => s.SetProperty(x => x.NextReviewAt, same));
        await Context.LearningEvents.ExecuteUpdateAsync(s => s.SetProperty(x => x.AnsweredAt, same));
        var counter = new SqlCommandCounter(); await using var reader = NewContext(counter);
        var service = new SrsService(new SrsRepository(reader));
        var first = await service.GetDueReviewsAsync(user, 1, 1); var second = await service.GetDueReviewsAsync(user, 2, 1);
        Assert.NotEqual(first.Items.Single().QuestionId, second.Items.Single().QuestionId);
        Assert.Equal(DateTimeKind.Utc, first.Items.Single().NextReviewAt.Kind);
        Assert.Contains(counter.Commands, sql => sql.Contains("OFFSET") && sql.Contains("FETCH NEXT"));
        var history = await service.GetReviewHistoryAsync(user, null, null, null, null, 1, 1);
        var next = await service.GetReviewHistoryAsync(user, null, null, null, null, 2, 1);
        Assert.Equal(questions[2], history.Items.Single().QuestionId); Assert.Equal(questions[1], next.Items.Single().QuestionId);
        Assert.Equal(DateTimeKind.Utc, history.Items.Single().AnsweredAt.Kind);
        Assert.Equal(DateTimeKind.Utc, (await service.GetReviewStateAsync(user, questions[0]))!.NextReviewAt!.Value.Kind);
        counter.Commands.Clear(); var stats = await service.GetStatisticsAsync(user);
        Assert.Equal(3, stats.TotalReviewed); Assert.Equal(3, stats.TotalOverdue); Assert.Null(stats.TotalMastered);
        Assert.Single(counter.Commands.Where(c => c.TrimStart().StartsWith("SELECT")));
    }

    [HardeningSqlFact]
    public async Task ReceiptScope_IsUserAndEndpoint_AndSameKeyAcrossUsersCommitsIndependently()
    {
        var (user, questions) = await IdentityAsync();
        var other = TestDataBuilders.CreateUser(0, "SrsOtherUser"); Context.Users.Add(other); await Context.SaveChangesAsync();
        Context.SrsIdempotencyRecords.Add(new() { UserId = user, Endpoint = "OTHER endpoint", Key = "shared", PayloadHash = new string('a', 64), ResponseJson = "{}" });
        await Context.SaveChangesAsync();
        await new SrsService(new SrsRepository(Context)).ProcessReviewAsync(new() { QuestionId = questions[0], Rating = "GOOD" }, user, "shared");
        await using var writer = NewContext();
        await new SrsService(new SrsRepository(writer)).ProcessReviewAsync(new() { QuestionId = questions[0], Rating = "GOOD" }, other.Id, "shared");
        Assert.Equal(3, await Context.SrsIdempotencyRecords.CountAsync()); Assert.Equal(2, await Context.LearningEvents.CountAsync());
    }

    [HardeningSqlFact]
    public async Task LargeDueList_IsProjectedWithoutTracking_AndOnlyTheRequestedPageIsReturned()
    {
        var (user, _) = await IdentityAsync(); var at = DateTime.UtcNow.AddDays(-1);
        for (var i = 0; i < 250; i++)
        {
            var q = new Question { CreatorId = user, QuestionText = "Due " + i, IsApproved = true };
            Context.UserReviewStates.Add(new() { UserId = user, Question = q, NextReviewAt = at, CreatedAt = at, UpdatedAt = at });
        }
        await Context.SaveChangesAsync();
        var counter = new SqlCommandCounter(); await using var reader = NewContext(counter);
        var result = await new SrsService(new SrsRepository(reader)).GetDueReviewsAsync(user, 10, 20);
        Assert.Equal(250, result.TotalCount); Assert.Equal(20, result.Items.Count);
        Assert.Empty(reader.ChangeTracker.Entries());
        Assert.Contains(counter.Commands, c => c.Contains("OFFSET") && c.Contains("FETCH NEXT"));
    }

    [HardeningSqlFact]
    public async Task StatisticsReadDuringReview_ReturnsOneConsistentVersion()
    {
        var (user, questions) = await IdentityAsync();
        await new SrsService(new SrsRepository(Context)).ProcessReviewAsync(new() { QuestionId = questions[0], Rating = "GOOD" }, user, "one");
        var gate = new SrsStatisticsReadGate(); var signal = new SaveSignal();
        await using var reader = NewContext(gate); await using var writer = NewContext(signal);
        var read = new SrsService(new SrsRepository(reader)).GetStatisticsAsync(user);
        await gate.Started.Task.WaitAsync(TimeSpan.FromSeconds(15));
        var write = new SrsService(new SrsRepository(writer)).ProcessReviewAsync(new() { QuestionId = questions[1], Rating = "AGAIN" }, user, "two");
        try { await signal.Started.Task.WaitAsync(TimeSpan.FromSeconds(15)); Assert.False(write.IsCompleted); }
        finally { gate.Release.TrySetResult(); }
        var during = await read; await write;
        Assert.Equal(1, during.TotalReviewed); Assert.Equal(1.0, during.SuccessRate);
        var after = await new SrsService(new SrsRepository(Context)).GetStatisticsAsync(user);
        Assert.Equal(2, after.TotalReviewed); Assert.Equal(0.5, after.SuccessRate);
        Assert.Equal(2, after.ReviewsByRating.Values.Sum());
    }
}

internal sealed class SrsStatisticsReadGate : DbCommandInterceptor
{
    public TaskCompletionSource Started { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public override async ValueTask<DbDataReader> ReaderExecutedAsync(DbCommand command, CommandExecutedEventData eventData,
        DbDataReader result, CancellationToken cancellationToken = default)
    {
        if (command.CommandText.Contains("FROM [Users] AS [u]"))
        { Started.TrySetResult(); await Release.Task.WaitAsync(TimeSpan.FromSeconds(20), cancellationToken); }
        return result;
    }
}

[Collection("Hardening SQL")]
public class SrsMigrationTests : HardeningSqlDatabase
{
    protected override bool CreateSchema => false;
    private const string Baseline = "20261212231434_AddMisconceptionCycleEvidenceBoundary";

    [HardeningSqlFact]
    public async Task FullMigrate_AndUpgrade_PreserveOldEventsReceiptsAndScheduling()
    {
        await Context.GetService<IMigrator>().MigrateAsync(Baseline);
        await MisconceptionTests.SeedAsync(Context);
        var user = await Context.Users.Select(u => u.Id).FirstAsync(); var q = await Context.Questions.Select(q => q.Id).FirstAsync();
        var now = DateTime.UtcNow;
        Context.UserReviewStates.Add(new() { UserId = user, QuestionId = q, RepetitionCount = 1, IntervalDays = 1, EaseFactor = 2.5m, NextReviewAt = now.AddDays(1), CreatedAt = now, UpdatedAt = now });
        await Context.SaveChangesAsync();
        await Context.Database.ExecuteSqlInterpolatedAsync($"INSERT SrsIdempotencyRecords(UserId,Endpoint,[Key],PayloadHash,ResponseJson,CreatedAt) VALUES({user},N'POST /api/srs/review',N'old', {new string('a',64)}, N'{{}}', {now})");
        await Context.Database.MigrateAsync();
        Assert.Empty(await Context.Database.GetPendingMigrationsAsync());
        Assert.Equal(0, (await Context.SrsIdempotencyRecords.SingleAsync()).HashVersion);
        Assert.Equal(1, (await Context.UserReviewStates.SingleAsync()).RepetitionCount);
        Assert.Empty(await Context.Set<UserLearningProgress>().ToListAsync());
        await new SrsService(new SrsRepository(Context)).ProcessReviewAsync(new() { QuestionId = q, Rating = "GOOD" }, user, "new");
        Assert.Equal(2, (await Context.UserReviewStates.SingleAsync()).RepetitionCount);
        Assert.NotNull((await Context.LearningEvents.SingleAsync()).SrsProcessedAt);
    }

    [HardeningSqlFact]
    public async Task OrphanUser_PreflightStopsUpgrade_WithoutDeletingOrRewritingData()
    {
        await Context.GetService<IMigrator>().MigrateAsync(Baseline); await MisconceptionTests.SeedAsync(Context);
        var q = await Context.Questions.Select(q => q.Id).FirstAsync(); var now = DateTime.UtcNow;
        await Context.Database.ExecuteSqlInterpolatedAsync($"INSERT UserReviewStates(UserId,QuestionId,RepetitionCount,IntervalDays,EaseFactor,LapseCount,NextReviewAt,CreatedAt,UpdatedAt) VALUES(2147483647,{q},0,0,2.5,0,{now},{now},{now})");
        var error = await Assert.ThrowsAsync<SqlException>(() => Context.Database.MigrateAsync());
        Assert.Equal(51000, error.Number); Assert.Equal(Baseline, (await Context.Database.GetAppliedMigrationsAsync()).Last());
        Assert.Equal(2147483647, (await Context.UserReviewStates.AsNoTracking().SingleAsync()).UserId);
    }

    [HardeningSqlFact]
    public async Task InvalidScheduling_PreflightStopsUpgrade_WithoutClampingHistoricalData()
    {
        await Context.GetService<IMigrator>().MigrateAsync(Baseline); await MisconceptionTests.SeedAsync(Context);
        var user = await Context.Users.Select(u => u.Id).FirstAsync(); var q = await Context.Questions.Select(q => q.Id).FirstAsync();
        Context.UserReviewStates.Add(new() { UserId = user, QuestionId = q, EaseFactor = 1.0m, NextReviewAt = DateTime.UtcNow });
        await Context.SaveChangesAsync();
        var error = await Assert.ThrowsAsync<SqlException>(() => Context.Database.MigrateAsync());
        Assert.Equal(51000, error.Number); Assert.Equal(Baseline, (await Context.Database.GetAppliedMigrationsAsync()).Last());
        Assert.Equal(1.0m, (await Context.UserReviewStates.SingleAsync()).EaseFactor);
    }

    [HardeningSqlFact]
    public async Task LatestSchema_RejectsInvalidSchedulingAndOrphanUsersAtTheDatabase()
    {
        await Context.Database.MigrateAsync(); await MisconceptionTests.SeedAsync(Context);
        var user = await Context.Users.Select(u => u.Id).FirstAsync(); var q = await Context.Questions.Select(q => q.Id).FirstAsync();
        var now = DateTime.UtcNow;
        var invalid = await Assert.ThrowsAsync<SqlException>(() => Context.Database.ExecuteSqlInterpolatedAsync($"INSERT UserReviewStates(UserId,QuestionId,RepetitionCount,IntervalDays,EaseFactor,LapseCount,NextReviewAt,CreatedAt,UpdatedAt) VALUES({user},{q},1,0,2.5,0,{now},{now},{now})"));
        Assert.Equal(547, invalid.Number);
        var orphan = await Assert.ThrowsAsync<SqlException>(() => Context.Database.ExecuteSqlInterpolatedAsync($"INSERT UserReviewStates(UserId,QuestionId,RepetitionCount,IntervalDays,EaseFactor,LapseCount,NextReviewAt,CreatedAt,UpdatedAt) VALUES(2147483647,{q},0,0,2.5,0,{now},{now},{now})"));
        Assert.Equal(547, orphan.Number); Assert.Empty(await Context.UserReviewStates.ToListAsync());
    }
}
