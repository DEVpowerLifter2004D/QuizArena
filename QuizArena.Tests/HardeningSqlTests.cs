using System.Data.Common;
using System.Text.Json;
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
public class HardeningSqlTests : HardeningSqlDatabase
{
    private async Task<(int UserId, int QuestionId)> IdentityAsync() =>
        (await Context.Users.Select(x => x.Id).FirstAsync(), await Context.Questions.OrderBy(x => x.Id).Select(x => x.Id).FirstAsync());

    [HardeningSqlFact]
    public async Task SrsRepeatedAndConcurrentDistinctKeys_KeepContiguousDurableAttempts()
    {
        var (userId, questionId) = await IdentityAsync();
        var service = new SrsService(new SrsRepository(Context), MisconceptionTests.Diagnosis(Context));
        for (var i = 1; i <= 3; i++)
            await service.ProcessReviewAsync(new() { QuestionId = questionId, Rating = "GOOD" }, userId, "sequential-" + i);
        Context.ChangeTracker.Clear();
        var barrier = new SqlCommitBarrier();
        await using var left = NewContext(barrier);
        await using var right = NewContext(barrier);
        await Task.WhenAll(
            new SrsService(new SrsRepository(left), MisconceptionTests.Diagnosis(left)).ProcessReviewAsync(new() { QuestionId = questionId, Rating = "GOOD" }, userId, "concurrent-left"),
            new SrsService(new SrsRepository(right), MisconceptionTests.Diagnosis(right)).ProcessReviewAsync(new() { QuestionId = questionId, Rating = "GOOD" }, userId, "concurrent-right"));
        Assert.Equal(Enumerable.Range(1, 5), await Context.LearningEvents.OrderBy(x => x.AttemptNo).Select(x => x.AttemptNo).ToListAsync());
        Assert.Equal(1, (await Context.UserReviewStates.SingleAsync()).RepetitionCount);
        Assert.Equal(5, await Context.SrsIdempotencyRecords.CountAsync());
        Assert.Equal(5, await Context.LearningEvents.CountAsync(x => x.DiagnosisProcessedAt != null));
        Assert.Empty(await Context.MisconceptionEvidence.ToListAsync());
    }

    [HardeningSqlFact]
    public async Task ConcurrentSameSrsKey_ReplaysValidatedResponse_WithoutDuplicateRows()
    {
        var (userId, questionId) = await IdentityAsync();
        var barrier = new SqlCommitBarrier();
        await using var left = NewContext(barrier);
        await using var right = NewContext(barrier);
        var request = new SubmitSrsReviewRequest { QuestionId = questionId, Rating = "GOOD" };
        var responses = await Task.WhenAll(
            new SrsService(new SrsRepository(left)).ProcessReviewAsync(request, userId, "same-key"),
            new SrsService(new SrsRepository(right)).ProcessReviewAsync(request, userId, "same-key"));
        Assert.Equal(JsonSerializer.Serialize(responses[0]), JsonSerializer.Serialize(responses[1]));
        Assert.Single(await Context.LearningEvents.ToListAsync());
        Assert.Single(await Context.SrsIdempotencyRecords.ToListAsync());
        Assert.Single(await Context.StudySessions.ToListAsync());
        Assert.Equal(1, (await Context.UserReviewStates.SingleAsync()).RepetitionCount);
    }

    [HardeningSqlFact]
    public async Task ConcurrentFirstStudyFinishes_PreserveBothValidSupportingEvents()
    {
        var (userId,questionId)=await IdentityAsync();
        var q2=await Context.Questions.OrderBy(x=>x.Id).Skip(1).Select(x=>x.Id).FirstAsync();
        var barrier=new SqlCommitBarrier();
        await using var left=NewContext(barrier);
        await using var right=NewContext(barrier);
        var first=HardeningTests.Request(Guid.NewGuid(),(questionId,1,false));
        var second=HardeningTests.Request(Guid.NewGuid(),(q2,1,false));
        second.Mode="LEARN";
        await Task.WhenAll(
            new StudySessionService(left,diagnosisService:MisconceptionTests.Diagnosis(left)).FinishSessionAsync(userId,first),
            new StudySessionService(right,diagnosisService:MisconceptionTests.Diagnosis(right)).FinishSessionAsync(userId,second));
        Assert.Equal(2,await Context.MisconceptionEvidence.CountAsync());
        Assert.Equal(2,await Context.LearningEvents.CountAsync());
        Assert.Equal(MisconceptionStatuses.Active,(await Context.UserMisconceptions.SingleAsync()).Status);
        Assert.Single(await Context.MisconceptionCycles.ToListAsync());
    }

    [HardeningSqlFact]
    public async Task ConcurrentReopenSupports_UsePreviousClosureBoundary_WithoutDroppingSameWindowEvidence()
    {
        await MisconceptionTests.ResolveAsync(Context);
        var first=await MisconceptionTests.AddEventAsync(Context,5,false);
        var second=await MisconceptionTests.AddEventAsync(Context,6,false);
        var barrier=new SqlCommitBarrier();
        await using var left=NewContext(barrier);
        await using var right=NewContext(barrier);
        await Task.WhenAll(MisconceptionTests.Diagnosis(left).ProcessAsync(first.Id),MisconceptionTests.Diagnosis(right).ProcessAsync(second.Id));
        Assert.Equal(MisconceptionStatuses.Active,(await Context.UserMisconceptions.SingleAsync()).Status);
        var cycle=await Context.MisconceptionCycles.SingleAsync(x=>x.EndedAt==null);
        Assert.Equal(2,await Context.MisconceptionEvidence.CountAsync(x=>x.MisconceptionCycleId==cycle.Id));
        Assert.NotNull(cycle.EvidenceBoundaryEventId);
    }

    [HardeningSqlFact]
    public async Task CrossUserClientKeyRace_ConflictWinnerNeverLeaksAnotherOwnersResult()
    {
        var (userId, questionId) = await IdentityAsync();
        var secondUser = TestDataBuilders.CreateUser(0, "OtherOwner");
        Context.Users.Add(secondUser);
        await Context.SaveChangesAsync();
        var barrier = new SqlCommitBarrier();
        await using var left = NewContext(barrier);
        await using var right = NewContext(barrier);
        var key = Guid.NewGuid();
        async Task<(StudySessionResultDto? Result, Exception? Error)> Finish(AppDbContext context, int owner)
        {
            try
            {
                return (await new StudySessionService(context, diagnosisService: MisconceptionTests.Diagnosis(context))
                    .FinishSessionAsync(owner, HardeningTests.Request(key, (questionId, 1, owner == userId))), null);
            }
            catch (NotFoundException error) { return (null, error); }
        }
        var results = await Task.WhenAll(Finish(left, userId), Finish(right, secondUser.Id));
        var winner = Assert.Single(results.Where(x => x.Result != null)).Result!;
        var loser = Assert.Single(results.Where(x => x.Error != null));
        Assert.IsType<NotFoundException>(loser.Error);
        Assert.Null(loser.Result);
        Assert.DoesNotContain(key.ToString(), loser.Error!.Message);
        var stored = await Context.StudySessions.SingleAsync();
        Assert.Equal(stored.Id, winner.SessionId);
        Assert.Equal(stored.CorrectCount, winner.CorrectCount);
        Assert.Single(await Context.LearningEvents.ToListAsync());
        Assert.Equal(stored.CorrectCount == 0 ? 1 : 0, await Context.MisconceptionCycles.CountAsync());
    }

    [HardeningSqlFact]
    public async Task SrsCheckViolation_RollsBackEveryReviewRow_AndPropagatesAsPersistenceFailure()
    {
        var (userId, questionId) = await IdentityAsync();
        await Context.Database.ExecuteSqlRawAsync("ALTER TABLE UserReviewStates ADD CONSTRAINT CK_Test_SrsRepetition CHECK (RepetitionCount=0)");
        await using var writer = NewContext();
        var error = await Assert.ThrowsAsync<DbUpdateException>(() => new SrsService(new SrsRepository(writer), MisconceptionTests.Diagnosis(writer))
            .ProcessReviewAsync(new() { QuestionId = questionId, Rating = "GOOD" }, userId, "rollback-key"));
        Assert.Equal(547, Assert.IsType<SqlException>(error.InnerException).Number);
        Assert.False(SqlServerWriteConflicts.IsUniqueViolation(error, "IX_UserReviewStates_UserId_QuestionId"));
        Assert.Empty(await Context.UserReviewStates.ToListAsync());
        Assert.Empty(await Context.LearningEvents.ToListAsync());
        Assert.Empty(await Context.StudySessions.ToListAsync());
        Assert.Empty(await Context.SrsIdempotencyRecords.ToListAsync());
        Assert.Empty(await Context.UserConceptMasteries.ToListAsync());
    }

    [HardeningSqlFact]
    public async Task SrsForeignKeyViolation_IsNotRetriedOrConvertedToConflict()
    {
        var (_, questionId) = await IdentityAsync();
        await using var writer = NewContext();
        var error = await Assert.ThrowsAsync<DbUpdateException>(() => new SrsService(new SrsRepository(writer))
            .ProcessReviewAsync(new() { QuestionId = questionId, Rating = "GOOD" }, int.MaxValue, "invalid-user"));
        Assert.Equal(547, Assert.IsType<SqlException>(error.InnerException).Number);
        Assert.False(SqlServerWriteConflicts.IsUniqueViolation(error, "IX_SrsIdempotencyRecords_UserId_Endpoint_Key"));
        Assert.Empty(await Context.LearningEvents.ToListAsync());
        Assert.Empty(await Context.UserReviewStates.ToListAsync());
    }

    private static MisconceptionEvidence Evidence(UserMisconception parent, MisconceptionCycle cycle, LearningEvent source, int? questionId = null) => new()
    {
        UserId = parent.UserId, UserMisconceptionId = parent.Id, MisconceptionCycleId = cycle.Id,
        LearningEventId = source.Id, QuestionId = questionId ?? source.QuestionId,
        Type = MisconceptionEvidenceTypes.Supporting, DetectedAt = DateTime.UtcNow,
    };

    [HardeningSqlFact]
    public async Task EvidenceSourceUserAndQuestion_AreProtectedByDatabaseCompositeForeignKeys()
    {
        await MisconceptionTests.AnswerAsync(Context, 1, false);
        var parent = await Context.UserMisconceptions.AsNoTracking().SingleAsync();
        var cycle = await Context.MisconceptionCycles.AsNoTracking().SingleAsync();
        // An unused source avoids the evidence uniqueness index masking the FK under test.
        var first = await MisconceptionTests.AddEventAsync(Context, 1, false);
        var q2 = await Context.Questions.OrderBy(x => x.Id).Skip(1).Select(x => x.Id).FirstAsync();
        await using (var invalidQuestion = NewContext())
        {
            invalidQuestion.MisconceptionEvidence.Add(Evidence(parent, cycle, first, q2));
            var error = await Assert.ThrowsAsync<DbUpdateException>(() => invalidQuestion.SaveChangesAsync());
            Assert.Equal(547, Assert.IsType<SqlException>(error.InnerException).Number);
        }
        var other = TestDataBuilders.CreateUser(0, "ForeignEventOwner");
        Context.Users.Add(other);
        await Context.SaveChangesAsync();
        var foreign = new LearningEvent
        {
            UserId = other.Id, QuestionId = first.QuestionId, Mode = "TEST", AttemptNo = 1,
            IsCorrect = false, Outcome = LearningOutcomes.Incorrect,
            Session = new StudySession { UserId = other.Id, Mode = "TEST", ClientKey = Guid.NewGuid() },
        };
        Context.LearningEvents.Add(foreign);
        await Context.SaveChangesAsync();
        await using var invalidUser = NewContext();
        invalidUser.MisconceptionEvidence.Add(Evidence(parent, cycle, foreign));
        var foreignError = await Assert.ThrowsAsync<DbUpdateException>(() => invalidUser.SaveChangesAsync());
        Assert.Equal(547, Assert.IsType<SqlException>(foreignError.InnerException).Number);
        await using (var invalidParent = NewContext())
        {
            var bridged = Evidence(parent, cycle, foreign);
            bridged.UserId = other.Id; // Source identity now matches, but the parent identity must reject it.
            invalidParent.MisconceptionEvidence.Add(bridged);
            var parentError = await Assert.ThrowsAsync<DbUpdateException>(() => invalidParent.SaveChangesAsync());
            Assert.Equal(547, Assert.IsType<SqlException>(parentError.InnerException).Number);
        }
        await using (var invalidTransition = NewContext())
        {
            invalidTransition.MisconceptionStateTransitions.Add(new MisconceptionStateTransition
            {
                UserId = parent.UserId, UserMisconceptionId = parent.Id, MisconceptionCycleId = cycle.Id,
                LearningEventId = foreign.Id, FromState = MisconceptionStatuses.Pending, ToState = MisconceptionStatuses.Active,
            });
            var transitionError = await Assert.ThrowsAsync<DbUpdateException>(() => invalidTransition.SaveChangesAsync());
            Assert.Equal(547, Assert.IsType<SqlException>(transitionError.InnerException).Number);
        }
        Assert.Single(await Context.MisconceptionEvidence.ToListAsync());
    }

    [HardeningSqlFact]
    public async Task EvidenceAndTransition_CannotReferenceAnotherParentsCycle()
    {
        await MisconceptionTests.AnswerAsync(Context, 1, false);
        var parent = await Context.UserMisconceptions.AsNoTracking().SingleAsync();
        var source = await MisconceptionTests.AddEventAsync(Context, 1, false);
        var concept = await Context.Concepts.FirstAsync();
        var second = new UserMisconception
        {
            UserId = parent.UserId, Concept = new Concept { Name = "Other integrity concept", SubTopicId = concept.SubTopicId },
            Cycles = new() { new MisconceptionCycle { CycleNumber = 1, StartedAt = DateTime.UtcNow } },
        };
        Context.UserMisconceptions.Add(second);
        await Context.SaveChangesAsync();
        var foreignCycle = second.Cycles.Single();
        await using (var evidenceWriter = NewContext())
        {
            evidenceWriter.MisconceptionEvidence.Add(Evidence(parent, foreignCycle, source));
            var error = await Assert.ThrowsAsync<DbUpdateException>(() => evidenceWriter.SaveChangesAsync());
            Assert.Equal(547, Assert.IsType<SqlException>(error.InnerException).Number);
        }
        await using var transitionWriter = NewContext();
        transitionWriter.MisconceptionStateTransitions.Add(new MisconceptionStateTransition
        {
            UserId = parent.UserId, UserMisconceptionId = parent.Id, MisconceptionCycleId = foreignCycle.Id,
            LearningEventId = source.Id, FromState = MisconceptionStatuses.Pending, ToState = MisconceptionStatuses.Active,
        });
        var transitionError = await Assert.ThrowsAsync<DbUpdateException>(() => transitionWriter.SaveChangesAsync());
        Assert.Equal(547, Assert.IsType<SqlException>(transitionError.InnerException).Number);
    }

    [HardeningSqlFact]
    public async Task KnownUniqueConstraints_AreIdentifiedWithoutTreatingEveryDuplicateAsReplay()
    {
        await MisconceptionTests.AnswerAsync(Context, 1, false);
        var parent = await Context.UserMisconceptions.AsNoTracking().SingleAsync();
        var cycle = await Context.MisconceptionCycles.AsNoTracking().SingleAsync();
        var source = await Context.LearningEvents.AsNoTracking().SingleAsync();
        await using (var duplicate = NewContext())
        {
            duplicate.MisconceptionEvidence.Add(Evidence(parent, cycle, source));
            var error = await Assert.ThrowsAsync<DbUpdateException>(() => duplicate.SaveChangesAsync());
            Assert.True(SqlServerWriteConflicts.IsUniqueViolation(error, "IX_MisconceptionEvidence_LearningEventId_UserMisconceptionId"));
            Assert.False(SqlServerWriteConflicts.IsUniqueViolation(error, "IX_SrsIdempotencyRecords_UserId_Endpoint_Key"));
        }
        await using var openCycle = NewContext();
        openCycle.MisconceptionCycles.Add(new MisconceptionCycle { UserMisconceptionId = parent.Id, CycleNumber = 2, StartedAt = DateTime.UtcNow });
        var cycleError = await Assert.ThrowsAsync<DbUpdateException>(() => openCycle.SaveChangesAsync());
        Assert.True(SqlServerWriteConflicts.IsUniqueViolation(cycleError, "IX_MisconceptionCycles_UserMisconceptionId"));
    }

    [HardeningSqlFact]
    public async Task MixedSameTimestampBatch_FailsAndResolvesCyclesOnSqlServer()
    {
        await MisconceptionTests.ActivateAsync(Context);
        var (userId, _) = await IdentityAsync();
        var q = await Context.Questions.OrderBy(x => x.Id).Skip(2).Take(4).Select(x => x.Id).ToListAsync();
        await new StudySessionService(Context, diagnosisService: MisconceptionTests.Diagnosis(Context))
            .FinishSessionAsync(userId, HardeningTests.Request(Guid.NewGuid(), (q[0], 1, true), (q[1], 1, false), (q[2], 1, true), (q[3], 1, true)));
        Context.ChangeTracker.Clear();
        var parent = await Context.UserMisconceptions.SingleAsync();
        var detail = await MisconceptionTests.Read(Context).GetDetailAsync(userId, parent.Id);
        Assert.Equal(MisconceptionStatuses.Resolved, detail.Status);
        Assert.Equal(detail.Status, detail.CurrentCycle!.Status);
        Assert.Equal(detail.ResolvedAt, detail.CurrentCycle.EndedAt);
        Assert.Equal(2, detail.EvidenceSummary.DistinctRecoveryQuestions);
        Assert.Equal(2, await Context.MisconceptionCycles.CountAsync());
    }

    [HardeningSqlFact]
    public async Task ConcurrentSupportingAndRecovery_ProduceAValidSerializedLifecycle()
    {
        await MisconceptionTests.ActivateAsync(Context);
        var timestamp = DateTime.UtcNow;
        var supporting = await MisconceptionTests.AddEventAsync(Context, 3, false);
        var recovery = await MisconceptionTests.AddEventAsync(Context, 4, true);
        // Same server timestamp: processing order is valid either way; no stale earlier timestamp is introduced by this test.
        await Context.LearningEvents.Where(x => x.Id == supporting.Id || x.Id == recovery.Id)
            .ExecuteUpdateAsync(x => x.SetProperty(e => e.AnsweredAt, timestamp));
        Context.ChangeTracker.Clear();
        var barrier = new SqlCommitBarrier();
        await using var left = NewContext(barrier);
        await using var right = NewContext(barrier);
        await Task.WhenAll(MisconceptionTests.Diagnosis(left).ProcessAsync(supporting.Id), MisconceptionTests.Diagnosis(right).ProcessAsync(recovery.Id));
        var parent = await Context.UserMisconceptions.SingleAsync();
        Assert.Equal(MisconceptionStatuses.Verifying, parent.Status);
        Assert.Equal(1, await Context.MisconceptionCycles.CountAsync(x => x.EndedAt == null));
        Assert.False(await Context.MisconceptionStateTransitions.AnyAsync(x => x.FromState == x.ToState));
        Assert.Equal(2, await Context.LearningEvents.CountAsync(x => (x.Id == supporting.Id || x.Id == recovery.Id) && x.DiagnosisProcessedAt != null));
        var detail = await MisconceptionTests.Read(Context).GetDetailAsync(parent.UserId, parent.Id);
        Assert.Equal(detail.Status, detail.CurrentCycle!.Status);
    }

    [HardeningSqlFact]
    public Task DetailDuringResolve_ReturnsOneConsistentVersion() => AssertConcurrentDetailAsync("resolve");

    [HardeningSqlFact]
    public Task DetailDuringVerificationFailure_ReturnsOneConsistentVersion() => AssertConcurrentDetailAsync("failure");

    [HardeningSqlFact]
    public Task DetailDuringReopen_ReturnsOneConsistentVersion() => AssertConcurrentDetailAsync("reopen");

    [HardeningSqlFact]
    public async Task DetailRefusesAWeakerOuterTransaction_InsteadOfReturningAnInconsistentSnapshot()
    {
        await MisconceptionTests.ActivateAsync(Context);
        var parent=await Context.UserMisconceptions.AsNoTracking().SingleAsync();
        await using var reader=NewContext();
        await using var transaction=await reader.Database.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted);
        await Assert.ThrowsAsync<InvalidOperationException>(()=>MisconceptionTests.Read(reader).GetDetailAsync(parent.UserId,parent.Id));
        await transaction.RollbackAsync();
    }

    private async Task AssertConcurrentDetailAsync(string scenario)
    {
        await MisconceptionTests.ActivateAsync(Context);
        await MisconceptionTests.AnswerAsync(Context, 3, true);
        if (scenario == "reopen")
        {
            await MisconceptionTests.AnswerAsync(Context, 4, true);
            await MisconceptionTests.AnswerAsync(Context, 5, false);
        }
        var source = await MisconceptionTests.AddEventAsync(Context, scenario == "reopen" ? 6 : 4, scenario == "resolve");
        var parent = await Context.UserMisconceptions.AsNoTracking().SingleAsync();
        var before = await MisconceptionTests.Read(Context).GetDetailAsync(parent.UserId, parent.Id);
        var readGate = new DetailReadGate();
        var writeSignal = new SaveSignal();
        await using var reader = NewContext(readGate);
        await using var writer = NewContext(writeSignal);
        var read = MisconceptionTests.Read(reader).GetDetailAsync(parent.UserId, parent.Id);
        await readGate.Started.Task.WaitAsync(TimeSpan.FromSeconds(15));
        var write = MisconceptionTests.Diagnosis(writer).ProcessAsync(source.Id);
        try
        {
            await writeSignal.Started.Task.WaitAsync(TimeSpan.FromSeconds(15));
            Assert.False(write.IsCompleted); // A competing commit cannot pass the aggregate's read locks.
        }
        finally { readGate.Release.TrySetResult(); }
        var during = await read;
        await write;
        Assert.Equal(JsonSerializer.Serialize(before), JsonSerializer.Serialize(during));
        var after = await MisconceptionTests.Read(Context).GetDetailAsync(parent.UserId, parent.Id);
        Assert.NotEqual(JsonSerializer.Serialize(before), JsonSerializer.Serialize(after));
        Assert.Equal(scenario == "resolve" ? MisconceptionStatuses.Resolved : MisconceptionStatuses.Active, after.Status);
        Assert.Equal(after.Status, after.CurrentCycle!.Status);
        if (after.Status == MisconceptionStatuses.Resolved) Assert.Equal(after.ResolvedAt, after.CurrentCycle.EndedAt);
    }

    [HardeningSqlFact]
    public async Task BatchOf1000Answers_LoadsEachProjectionsMappingsOnce_AndDetailUsesOneSelect()
    {
        var (userId, questionId) = await IdentityAsync();
        var q2 = await Context.Questions.OrderBy(x => x.Id).Skip(1).Select(x => x.Id).FirstAsync();
        var counter = new SqlCommandCounter();
        await using var writer = NewContext(counter);
        var answers = Enumerable.Range(1, 500).SelectMany(attempt => new[]
            { (questionId, attempt, false), (q2, attempt, false) }).ToArray();
        await new StudySessionService(writer, diagnosisService: MisconceptionTests.Diagnosis(writer))
            .FinishSessionAsync(userId, HardeningTests.Request(Guid.NewGuid(), answers));
        Assert.Equal(1, counter.Commands.Count(x => x.Contains("FROM [QuestionConcepts]", StringComparison.Ordinal) && x.Contains("JOIN [Concepts]", StringComparison.Ordinal)));
        Assert.Equal(2, counter.Commands.Count(x => x.Contains("FROM [QuestionConcepts]", StringComparison.Ordinal))); // One mastery batch + one diagnosis batch.
        Assert.Equal(1000, await Context.MisconceptionEvidence.CountAsync());
        var parent = await Context.UserMisconceptions.SingleAsync();
        counter.Commands.Clear();
        var detail = await MisconceptionTests.Read(writer).GetDetailAsync(userId, parent.Id);
        Assert.Equal(1000, detail.EvidenceSummary.SupportingCount);
        Assert.Single(counter.Commands.Where(x => x.TrimStart().StartsWith("SELECT", StringComparison.Ordinal)));
    }

    [HardeningSqlFact]
    public async Task ConcurrentSameKeyWithDifferentPayload_IsConflict_NotFalseReplay()
    {
        var (userId, questionId) = await IdentityAsync();
        var barrier = new SqlCommitBarrier();
        await using var left = NewContext(barrier);
        await using var right = NewContext(barrier);
        async Task<(SubmitSrsReviewResponse? Result, ConflictException? Error)> Submit(AppDbContext writer, string rating)
        {
            try { return (await new SrsService(new SrsRepository(writer)).ProcessReviewAsync(new() { QuestionId = questionId, Rating = rating }, userId, "payload-race"),null); }
            catch (ConflictException error) { return (null,error); }
        }
        var results=await Task.WhenAll(Submit(left,"GOOD"),Submit(right,"AGAIN"));
        var winner=Assert.Single(results.Where(x=>x.Result!=null)).Result!;
        Assert.Single(results.Where(x=>x.Error!=null));
        Assert.Equal(winner.Data!.Rating,(await Context.LearningEvents.SingleAsync()).ReviewRating);
        Assert.Single(await Context.SrsIdempotencyRecords.ToListAsync());
        Assert.Single(await Context.StudySessions.ToListAsync());
    }

    [HardeningSqlFact]
    public async Task SqlServerDeadlockError_IsNotMisclassifiedAsUnique_AndIsNotAutomaticallyRetried()
    {
        await Context.Database.ExecuteSqlRawAsync("CREATE TABLE HardeningDeadlock (Id int PRIMARY KEY, Value int NOT NULL); INSERT HardeningDeadlock VALUES(1,0),(2,0)");
        await using var left = new SqlConnection(ConnectionString);
        await using var right = new SqlConnection(ConnectionString);
        await left.OpenAsync();
        await right.OpenAsync();
        await using var leftTransaction = (SqlTransaction)await left.BeginTransactionAsync();
        await using var rightTransaction = (SqlTransaction)await right.BeginTransactionAsync();
        async Task Update(SqlConnection connection, SqlTransaction transaction, int id)
        {
            await using var command = connection.CreateCommand();
            command.Transaction = transaction;
            command.CommandTimeout = 20;
            command.CommandText = "UPDATE HardeningDeadlock SET Value=Value+1 WHERE Id=@id";
            command.Parameters.AddWithValue("@id", id);
            await command.ExecuteNonQueryAsync();
        }
        await Update(left,leftTransaction,1);
        await Update(right,rightTransaction,2);
        async Task<SqlException?> Complete(SqlConnection connection,SqlTransaction transaction,int id)
        {
            try { await Update(connection,transaction,id); await transaction.CommitAsync(); return null; }
            catch(SqlException error) when(error.Number==1205) { return error; }
        }
        var deadlock = await Task.WhenAll(Complete(left,leftTransaction,2),Complete(right,rightTransaction,1));
        var sql=Assert.Single(deadlock.Where(x=>x!=null))!;
        Assert.Equal(1205,sql.Number);
        var persistence = new DbUpdateException("Deadlock",sql);
        Assert.False(MisconceptionDiagnosisService.IsRetryableConflict(persistence));
        var (userId,questionId)=await IdentityAsync();
        var fault=new SaveFailure(persistence);
        await using var writer=NewContext(fault);
        await Assert.ThrowsAsync<DbUpdateException>(()=>new SrsService(new SrsRepository(writer))
            .ProcessReviewAsync(new() { QuestionId=questionId,Rating="GOOD" },userId,"deadlock-key"));
        Assert.Equal(1,fault.Attempts);
        Assert.Empty(await Context.LearningEvents.ToListAsync());
    }
}

internal sealed class SaveFailure(Exception error) : SaveChangesInterceptor
{
    public int Attempts { get; private set; }
    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData eventData,
        InterceptionResult<int> result,CancellationToken cancellationToken=default)
    {
        Attempts++;
        return ValueTask.FromException<InterceptionResult<int>>(error);
    }
}

internal sealed class DetailReadGate : DbCommandInterceptor
{
    public TaskCompletionSource Started { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public override async ValueTask<DbDataReader> ReaderExecutedAsync(DbCommand command, CommandExecutedEventData eventData,
        DbDataReader result, CancellationToken cancellationToken = default)
    {
        if (command.CommandText.Contains("FROM [UserMisconceptions]", StringComparison.Ordinal))
        {
            Started.TrySetResult();
            await Release.Task.WaitAsync(TimeSpan.FromSeconds(20), cancellationToken);
        }
        return result;
    }
}

internal sealed class SaveSignal : SaveChangesInterceptor
{
    public TaskCompletionSource Started { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData eventData,
        InterceptionResult<int> result, CancellationToken cancellationToken = default)
    {
        Started.TrySetResult();
        return ValueTask.FromResult(result);
    }
}

internal sealed class SqlCommitBarrier : SaveChangesInterceptor
{
    private readonly TaskCompletionSource _ready = new(TaskCreationOptions.RunContinuationsAsynchronously);
    private int _arrivals;
    public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData eventData,
        InterceptionResult<int> result, CancellationToken cancellationToken = default)
    {
        if (Interlocked.Increment(ref _arrivals) == 2) _ready.TrySetResult();
        await _ready.Task.WaitAsync(TimeSpan.FromSeconds(20), cancellationToken);
        return result;
    }
}

internal sealed class SqlCommandCounter : DbCommandInterceptor
{
    public List<string> Commands { get; } = new();
    public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(DbCommand command, CommandEventData eventData,
        InterceptionResult<DbDataReader> result, CancellationToken cancellationToken = default)
    {
        Commands.Add(command.CommandText);
        return ValueTask.FromResult(result);
    }
}
