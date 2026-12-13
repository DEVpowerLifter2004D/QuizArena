using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Data.SqlClient;
using QuizArena.Models;

namespace QuizArena.Tests;

[Collection("Hardening SQL")]
public class HardeningMigrationTests : HardeningSqlDatabase
{
    protected override bool CreateSchema => false;
    private const string SrsBaseline = "20261212000000_AddSrsIdempotencyTable";
    private const string DiagnosisBaseline = "20261212174340_AddMisconceptionDiagnosis";

    [HardeningSqlFact]
    public async Task EmptyDatabase_FullEfMigrationChain_CreatesAllTablesAndHistory()
    {
        await Context.Database.MigrateAsync();
        Assert.Empty(await Context.Database.GetPendingMigrationsAsync());
        Assert.Equal(Context.Database.GetMigrations().Count(), (await Context.Database.GetAppliedMigrationsAsync()).Count());
        await MisconceptionTests.SeedAsync(Context);
        await MisconceptionTests.ActivateAsync(Context);
        Assert.Equal(MisconceptionStatuses.Active, (await Context.UserMisconceptions.SingleAsync()).Status);
    }

    private async Task<string> InspectAsync()
    {
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "InspectMigrationBaseline.sql"));
        await using var reader = await command.ExecuteReaderAsync();
        Assert.True(await reader.ReadAsync());
        return reader.GetString(reader.GetOrdinal("BaselineCode"));
    }

    [HardeningSqlFact]
    public async Task ReadOnlyInspector_RecognizesAnEmptyDatabase()
    {
        await Context.GetService<IRelationalDatabaseCreator>().CreateAsync();
        Assert.Equal("A", await InspectAsync());
    }

    private async Task<(int UserId, int QuestionId, int SessionId, string Response)> SeedSrsBaselineAsync(string target = SrsBaseline)
    {
        await Context.GetService<IMigrator>().MigrateAsync(target);
        await MisconceptionTests.SeedAsync(Context);
        var userId = await Context.Users.Select(x => x.Id).FirstAsync();
        var questionId = await Context.Questions.OrderBy(x => x.Id).Select(x => x.Id).FirstAsync();
        var now = DateTime.UtcNow;
        var session = new StudySession { ClientKey = Guid.NewGuid(), UserId = userId, Mode = "REVIEW", StartedAt = now, FinishedAt = now, TotalQuestions = 1, CorrectCount = 1 };
        await Context.Database.ExecuteSqlInterpolatedAsync($"INSERT StudySessions(ClientKey,UserId,Mode,StartedAt,FinishedAt,DurationSeconds,TotalQuestions,CorrectCount) VALUES({session.ClientKey},{userId},N'REVIEW',{now},{now},0,1,1)");
        session.Id = await Context.StudySessions.Select(s => s.Id).SingleAsync();
        Context.UserReviewStates.Add(new UserReviewState
        {
            UserId = userId, QuestionId = questionId, RepetitionCount = 1, IntervalDays = 1,
            EaseFactor = 2.6m, LastReviewedAt = now, NextReviewAt = now.AddDays(1), CreatedAt = now, UpdatedAt = now,
        });
        const string response = "{\"success\":true,\"message\":\"baseline response preserved\",\"data\":null}";
        await Context.SaveChangesAsync();
        await Context.Database.ExecuteSqlInterpolatedAsync($"INSERT SrsIdempotencyRecords(UserId,Endpoint,[Key],PayloadHash,ResponseJson,CreatedAt) VALUES({userId},N'POST /api/srs/review',N'baseline-key',{new string('a',64)},{response},{now})");
        await Context.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO LearningEvents (UserId,QuestionId,Mode,AttemptNo,Outcome,IsCorrect,AnsweredAt,DifficultySnapshot,SessionId,CreatedAt,ReviewMethod,ReviewRating)
            VALUES ({userId},{questionId},N'REVIEW',1,N'CORRECT',1,{now},1,{session.Id},{now},N'SM2',N'GOOD')
            """);
        Context.ChangeTracker.Clear();
        return (userId,questionId,session.Id,response);
    }

    [HardeningSqlFact]
    public async Task TrackedSrsBaseline_UpgradesWithReviewEventsAndIdempotencyDataPreserved()
    {
        var seed = await SeedSrsBaselineAsync();
        Assert.Equal("B", await InspectAsync());
        await Context.Database.MigrateAsync();
        Assert.Equal(seed.Response, await Context.SrsIdempotencyRecords.Select(x => x.ResponseJson).SingleAsync());
        var source = await Context.LearningEvents.SingleAsync();
        Assert.Equal(1, source.AttemptNo);
        Assert.Equal(seed.SessionId, source.SessionId);
        Assert.Null(source.DiagnosisProcessedAt); // No historical diagnosis backfill.
        Assert.Null(source.SrsProcessedAt);
        Assert.Null(source.SessionSequence);
        Assert.Null(source.SrsResult);
        Assert.Equal(1, (await Context.UserReviewStates.SingleAsync()).RepetitionCount);
        Context.ChangeTracker.Clear();
        await new QuizArena.Services.SrsService(new QuizArena.Repositories.SrsRepository(Context))
            .ProcessReviewAsync(new() { QuestionId = seed.QuestionId, Rating = "GOOD" }, seed.UserId, "post-upgrade-key");
        Assert.Equal(new[] { 1, 2 }, await Context.LearningEvents.OrderBy(x => x.AttemptNo).Select(x => x.AttemptNo).ToListAsync());
        Assert.Empty(await Context.Database.GetPendingMigrationsAsync());
        Assert.Equal("B", await InspectAsync());
    }

    [HardeningSqlFact]
    public async Task SrsTableWithoutHistory_IsDetected_AndIsNeverSilentlyBaselined()
    {
        var seed = await SeedSrsBaselineAsync();
        // Deliberately simulate an untracked manual installation in this generated test database only.
        await Context.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM __EFMigrationsHistory WHERE MigrationId={SrsBaseline}");
        Assert.Equal("C", await InspectAsync());
        var error = await Assert.ThrowsAsync<SqlException>(() => Context.Database.MigrateAsync());
        Assert.Equal(2714, error.Number);
        Assert.Equal(seed.Response, await Context.SrsIdempotencyRecords.Select(x => x.ResponseJson).SingleAsync());
        Assert.DoesNotContain(SrsBaseline, await Context.Database.GetAppliedMigrationsAsync());
    }

    [HardeningSqlFact]
    public async Task SrsFoundationWithoutHistory_IsDetectedBeforeTheIdempotencyTableExists()
    {
        const string foundation = "20261211163014_AddSrsReviewFoundation";
        await Context.GetService<IMigrator>().MigrateAsync(foundation);
        await MisconceptionTests.SeedAsync(Context);
        var userId = await Context.Users.Select(x => x.Id).FirstAsync();
        var questionId = await Context.Questions.Select(x => x.Id).FirstAsync();
        var now = DateTime.UtcNow;
        Context.UserReviewStates.Add(new UserReviewState
        {
            UserId = userId, QuestionId = questionId, RepetitionCount = 2, IntervalDays = 6,
            EaseFactor = 2.5m, LastReviewedAt = now, NextReviewAt = now.AddDays(6), CreatedAt = now, UpdatedAt = now,
        });
        await Context.SaveChangesAsync();
        await Context.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM __EFMigrationsHistory WHERE MigrationId={foundation}");
        Assert.Equal("C", await InspectAsync());
        var error = await Assert.ThrowsAsync<SqlException>(() => Context.Database.MigrateAsync());
        Assert.Contains(error.Number, new[] { 2705, 2714 }); // Existing SRS column/table; never force a history row.
        Assert.Equal(2, (await Context.UserReviewStates.SingleAsync()).RepetitionCount);
        Assert.DoesNotContain(foundation, await Context.Database.GetAppliedMigrationsAsync());
    }

    [HardeningSqlFact]
    public async Task EnsureCreatedSchema_IsDetectedAsUntracked_AndCannotMasqueradeAsMigrated()
    {
        await Context.Database.EnsureCreatedAsync();
        Assert.Equal("D", await InspectAsync());
        var error = await Assert.ThrowsAsync<SqlException>(() => Context.Database.MigrateAsync());
        Assert.Equal(2714, error.Number);
        Assert.Empty(await Context.Database.GetAppliedMigrationsAsync());
    }

    [HardeningSqlFact]
    public async Task OrphanReviewState_IsDetected_AndUpgradeRollsBackWithoutDeletingLearningData()
    {
        var seed = await SeedSrsBaselineAsync();
        await Context.Database.ExecuteSqlInterpolatedAsync($"UPDATE UserReviewStates SET QuestionId={int.MaxValue} WHERE UserId={seed.UserId}");
        Assert.Equal("E", await InspectAsync());
        var error = await Assert.ThrowsAsync<SqlException>(() => Context.Database.MigrateAsync());
        Assert.Equal(547, error.Number);
        Assert.Equal(seed.Response, await Context.SrsIdempotencyRecords.Select(x => x.ResponseJson).SingleAsync());
        Assert.DoesNotContain(DiagnosisBaseline, await Context.Database.GetAppliedMigrationsAsync());
    }

    [HardeningSqlFact]
    public async Task MismatchedSrsSchema_IsDetectedBeforeAnyUpgradeIsAttempted()
    {
        await SeedSrsBaselineAsync();
        await Context.Database.ExecuteSqlRawAsync("""
            DROP INDEX IX_SrsIdempotencyRecords_UserId_Endpoint_Key ON SrsIdempotencyRecords;
            ALTER TABLE SrsIdempotencyRecords ALTER COLUMN [Key] nvarchar(50) NOT NULL;
            """);
        Assert.Equal("E", await InspectAsync());
        Assert.Equal(SrsBaseline, (await Context.Database.GetAppliedMigrationsAsync()).Last());
        Assert.Single(await Context.SrsIdempotencyRecords.Select(x => x.Key).ToListAsync());
    }

    private async Task SeedLegacyDiagnosisAsync(bool wrongUser)
    {
        var seed = await SeedSrsBaselineAsync(DiagnosisBaseline);
        var sourceUser = seed.UserId;
        if (wrongUser)
        {
            var other = TestDataBuilders.CreateUser(0,"LegacyForeignUser");
            Context.Users.Add(other);
            await Context.SaveChangesAsync();
            sourceUser=other.Id;
        }
        var conceptId = await Context.Concepts.Select(x => x.Id).FirstAsync();
        var at=DateTime.UtcNow;
        await Context.Database.ExecuteSqlInterpolatedAsync($"""
            DECLARE @event int=(SELECT TOP(1) Id FROM LearningEvents ORDER BY Id);
            DECLARE @at datetime2={at};
            UPDATE LearningEvents SET UserId={sourceUser},Mode=N'TEST',Outcome=N'INCORRECT',IsCorrect=0,
                AnsweredAt=@at,CreatedAt=@at,ReviewMethod=NULL,ReviewRating=NULL,DiagnosisProcessedAt=@at WHERE Id=@event;
            INSERT UserMisconceptions(UserId,ConceptId,Status,FirstDetectedAt,LastDetectedAt,CreatedAt,UpdatedAt)
                VALUES({seed.UserId},{conceptId},N'PENDING',@at,@at,@at,@at);
            DECLARE @parent int=CAST(SCOPE_IDENTITY() AS int);
            INSERT MisconceptionCycles(UserMisconceptionId,CycleNumber,Status,StatusAtStart,StartedAt)
                VALUES(@parent,1,N'PENDING',N'PENDING',@at);
            DECLARE @cycle int=CAST(SCOPE_IDENTITY() AS int);
            INSERT MisconceptionEvidence(UserMisconceptionId,MisconceptionCycleId,QuestionId,LearningEventId,Type,DetectedAt,Reason,
                MappingIdSnapshot,MappingSourceSnapshot,MappingCreatedAtSnapshot,ConceptNameSnapshot,QuestionTextSnapshot,QuestionApprovedSnapshot,OutcomeSnapshot)
                VALUES(@parent,@cycle,{seed.QuestionId},@event,N'SUPPORTING',@at,N'Legacy evidence',1,N'MANUAL',@at,N'Legacy concept',N'Legacy question',1,N'INCORRECT');
            """);
        Context.ChangeTracker.Clear();
    }

    [HardeningSqlFact]
    public async Task ExistingDiagnosisHistory_GetsIdentityBridgesAndWatermarkWithoutReprocessingEvents()
    {
        await SeedLegacyDiagnosisAsync(false);
        await Context.Database.MigrateAsync();
        var parent = await Context.UserMisconceptions.SingleAsync();
        var evidence = await Context.MisconceptionEvidence.SingleAsync();
        var source = await Context.LearningEvents.SingleAsync();
        Assert.Equal(parent.UserId,evidence.UserId);
        Assert.Equal(source.AnsweredAt,parent.LastEvidenceAnsweredAt);
        Assert.Equal(source.Id,parent.LastEvidenceLearningEventId);
        Assert.Equal("Legacy evidence",evidence.Reason);
        Assert.Equal(MisconceptionStatuses.Pending,parent.Status);
        Assert.Null(source.DiagnosisResult); // Existing receipt semantics preserved.
    }

    [HardeningSqlFact]
    public async Task InvalidHistoricalEvidence_StopsNewMigrationBeforeChangingSchemaOrHistory()
    {
        await SeedLegacyDiagnosisAsync(true);
        Assert.Equal("E",await InspectAsync());
        var error=await Assert.ThrowsAsync<SqlException>(()=>Context.Database.MigrateAsync());
        Assert.Equal(51000,error.Number);
        Assert.Equal(DiagnosisBaseline,(await Context.Database.GetAppliedMigrationsAsync()).Last());
        // Query only legacy columns because the rejected upgrade must not add UserId.
        Assert.Equal(1,await Context.Database.SqlQueryRaw<int>("SELECT COUNT(*) AS Value FROM MisconceptionEvidence").SingleAsync());
    }

    [HardeningSqlFact]
    public async Task ExistingFailedCycleHistory_GetsARealSourceBoundary_WithoutRewritingItsLifecycle()
    {
        await SeedLegacyDiagnosisAsync(false);
        var user=await Context.Users.Select(x=>x.Id).FirstAsync();
        var session=await Context.StudySessions.Select(x=>x.Id).FirstAsync();
        var questions=await Context.Questions.OrderBy(x=>x.Id).Skip(1).Take(3).Select(x=>x.Id).ToListAsync();
        await Context.Database.ExecuteSqlInterpolatedAsync($"""
            DECLARE @parent int=(SELECT Id FROM UserMisconceptions);
            DECLARE @old int=(SELECT Id FROM MisconceptionCycles);
            DECLARE @base datetime2=DATEADD(second,-1,SYSUTCDATETIME());
            UPDATE LearningEvents SET AnsweredAt=@base,CreatedAt=@base,DiagnosisProcessedAt=@base;
            UPDATE MisconceptionEvidence SET DetectedAt=@base;
            UPDATE MisconceptionCycles SET StartedAt=@base,EndedAt=DATEADD(millisecond,3,@base),Status=N'FAILED',EndReason=N'VERIFY_FAILED';
            INSERT LearningEvents(UserId,QuestionId,Mode,AttemptNo,Outcome,IsCorrect,AnsweredAt,DifficultySnapshot,SessionId,CreatedAt,DiagnosisProcessedAt)
            VALUES ({user},{questions[0]},N'TEST',1,N'INCORRECT',0,DATEADD(millisecond,1,@base),1,{session},DATEADD(millisecond,1,@base),DATEADD(millisecond,1,@base)),
                   ({user},{questions[1]},N'TEST',1,N'CORRECT',1,DATEADD(millisecond,2,@base),1,{session},DATEADD(millisecond,2,@base),DATEADD(millisecond,2,@base)),
                   ({user},{questions[2]},N'TEST',1,N'INCORRECT',0,DATEADD(millisecond,3,@base),1,{session},DATEADD(millisecond,3,@base),DATEADD(millisecond,3,@base));
            INSERT MisconceptionCycles(UserMisconceptionId,CycleNumber,Status,StatusAtStart,StartedAt)
                VALUES(@parent,2,N'ACTIVE',N'ACTIVE',DATEADD(millisecond,3,@base));
            DECLARE @next int=CAST(SCOPE_IDENTITY() AS int);
            INSERT MisconceptionEvidence(UserMisconceptionId,MisconceptionCycleId,QuestionId,LearningEventId,Type,DetectedAt,Reason,
                MappingIdSnapshot,MappingSourceSnapshot,MappingCreatedAtSnapshot,ConceptNameSnapshot,QuestionTextSnapshot,QuestionApprovedSnapshot,OutcomeSnapshot)
            SELECT @parent,IIF(l.QuestionId={questions[2]},@next,@old),l.QuestionId,l.Id,IIF(l.IsCorrect=1,N'RECOVERY',N'SUPPORTING'),
                l.AnsweredAt,N'Legacy cycle history',1,N'MANUAL',@base,N'Legacy concept',N'Legacy question',1,l.Outcome
            FROM LearningEvents l WHERE l.QuestionId IN ({questions[0]},{questions[1]},{questions[2]});
            INSERT MisconceptionStateTransitions(UserMisconceptionId,MisconceptionCycleId,LearningEventId,FromState,ToState,Reason,CreatedAt)
            SELECT @parent,IIF(l.QuestionId={questions[2]},@next,@old),l.Id,
                CASE l.QuestionId WHEN {questions[0]} THEN N'PENDING' WHEN {questions[1]} THEN N'ACTIVE' ELSE N'VERIFYING' END,
                IIF(l.QuestionId={questions[1]},N'VERIFYING',N'ACTIVE'),N'Legacy transition',l.AnsweredAt
            FROM LearningEvents l WHERE l.QuestionId IN ({questions[0]},{questions[1]},{questions[2]});
            UPDATE UserMisconceptions SET Status=N'ACTIVE',FirstDetectedAt=@base,
                LastDetectedAt=DATEADD(millisecond,3,@base),UpdatedAt=DATEADD(millisecond,3,@base);
            """);
        await Context.Database.MigrateAsync();
        var cycle=await Context.MisconceptionCycles.SingleAsync(x=>x.CycleNumber==2);
        var trigger=await Context.LearningEvents.SingleAsync(x=>x.QuestionId==questions[2]);
        Assert.Equal(trigger.Id,cycle.EvidenceBoundaryEventId);
        Assert.Equal(trigger.AnsweredAt,cycle.EvidenceNotBefore);
        Assert.Equal(cycle.StartedAt,cycle.EvidenceNotBefore);
        Assert.Equal(4,await Context.MisconceptionEvidence.CountAsync());
        Assert.Equal(3,await Context.MisconceptionStateTransitions.CountAsync());
        Assert.Equal(MisconceptionCycleStatuses.Failed,(await Context.MisconceptionCycles.SingleAsync(x=>x.CycleNumber==1)).Status);
        Context.ChangeTracker.Clear();
        var late=await MisconceptionTests.AddEventAsync(Context,6,true);
        (await Context.LearningEvents.SingleAsync(x=>x.Id==late.Id)).AnsweredAt=trigger.AnsweredAt.AddTicks(-1);
        await Context.SaveChangesAsync();
        Context.ChangeTracker.Clear();
        await MisconceptionTests.Diagnosis(Context).ProcessAsync(late.Id);
        Assert.Equal(DiagnosisReceiptResults.IgnoredLate,(await Context.LearningEvents.SingleAsync(x=>x.Id==late.Id)).DiagnosisResult);
        Assert.Equal(4,await Context.MisconceptionEvidence.CountAsync());
        Assert.Equal(MisconceptionStatuses.Active,(await Context.UserMisconceptions.SingleAsync()).Status);
    }
}
