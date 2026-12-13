using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Migrations;
using QuizArena.Models;
using QuizArena.Services;

namespace QuizArena.Tests;

public sealed class DiagnosisSqlServerFactAttribute : FactAttribute
{
    public DiagnosisSqlServerFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("QUIZARENA_TEST_SQLSERVER")))
            Skip = "Set QUIZARENA_TEST_SQLSERVER to a SQL Server where disposable test databases may be created.";
    }
}

/// <summary>Each test creates and removes its own database. Never uses application connection settings.</summary>
[Collection("Hardening SQL")]
public class MisconceptionSqlServerTests : IAsyncLifetime
{
    private string? _connectionString;
    private AppDbContext _context = null!;

    public async Task InitializeAsync()
    {
        var server = Environment.GetEnvironmentVariable("QUIZARENA_TEST_SQLSERVER");
        if (string.IsNullOrWhiteSpace(server)) return;
        var connection = new SqlConnectionStringBuilder(server)
        {
            InitialCatalog = "QuizArena_MisconceptionTests_" + Guid.NewGuid().ToString("N"),
        };
        if (!connection.DataSource.Equals(@"(localdb)\QuizArenaHardeningTests", StringComparison.OrdinalIgnoreCase) || !connection.IntegratedSecurity)
            throw new InvalidOperationException("Destructive diagnosis fixtures require the dedicated QuizArenaHardeningTests LocalDB instance.");
        _connectionString = connection.ConnectionString;
        _context = CreateContext();
        await _context.Database.EnsureCreatedAsync();
        await MisconceptionTests.SeedAsync(_context);
    }

    public async Task DisposeAsync()
    {
        if (_connectionString == null) return;
        await _context.DisposeAsync();
        var name = new SqlConnectionStringBuilder(_connectionString).InitialCatalog;
        if (!new SqlConnectionStringBuilder(_connectionString).DataSource.Equals(@"(localdb)\QuizArenaHardeningTests", StringComparison.OrdinalIgnoreCase) ||
            !name.StartsWith("QuizArena_MisconceptionTests_", StringComparison.Ordinal))
            throw new InvalidOperationException("Refusing to remove a non-test database.");
        await using var cleanup = CreateContext();
        await cleanup.Database.EnsureDeletedAsync();
    }

    private AppDbContext CreateContext(params IInterceptor[] interceptors)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(_connectionString)
            .AddInterceptors(interceptors).Options;
        return new AppDbContext(options);
    }

    [DiagnosisSqlServerFact]
    public async Task Lifecycle_FailureAndReopen_PreserveCycleIsolationOnSqlServer()
    {
        await MisconceptionTests.ActivateAsync(_context);
        await MisconceptionTests.AnswerAsync(_context, 3, true);
        await MisconceptionTests.AnswerAsync(_context, 4, false);
        Assert.Equal(MisconceptionCycleStatuses.Failed,
            (await _context.MisconceptionCycles.OrderBy(x => x.CycleNumber).FirstAsync()).Status);
        await MisconceptionTests.AnswerAsync(_context, 5, true);
        Assert.Equal(MisconceptionStatuses.Verifying, (await _context.UserMisconceptions.SingleAsync()).Status);
        await MisconceptionTests.AnswerAsync(_context, 6, true);
        await MisconceptionTests.AnswerAsync(_context, 1, false);
        await MisconceptionTests.AnswerAsync(_context, 1, false);
        Assert.Equal(MisconceptionStatuses.Resolved, (await _context.UserMisconceptions.SingleAsync()).Status);
        await MisconceptionTests.AnswerAsync(_context, 2, false);
        Assert.Equal(MisconceptionStatuses.Active, (await _context.UserMisconceptions.SingleAsync()).Status);
        Assert.Equal(3, await _context.MisconceptionCycles.CountAsync());
        Assert.Equal(1, await _context.MisconceptionCycles.CountAsync(x => x.EndedAt == null));
        Assert.False(await _context.MisconceptionStateTransitions.AnyAsync(x => x.FromState == x.ToState));
    }

    [DiagnosisSqlServerFact]
    public async Task ConcurrentFirstEvents_CreateOneParentOneCycleAndOneActivation()
    {
        var first = await MisconceptionTests.AddEventAsync(_context, 1, false);
        var second = await MisconceptionTests.AddEventAsync(_context, 2, false);
        await ConcurrentProcessAsync(first.Id, second.Id);
        Assert.Equal(MisconceptionStatuses.Active, (await _context.UserMisconceptions.SingleAsync()).Status);
        Assert.Equal(2, await _context.MisconceptionEvidence.CountAsync());
        Assert.Single(await _context.MisconceptionCycles.ToListAsync());
        Assert.Single(await _context.MisconceptionStateTransitions.ToListAsync());
    }

    [DiagnosisSqlServerFact]
    public async Task ConcurrentThresholdEvents_ReloadRowVersionAndDoNotLoseEvidence()
    {
        await MisconceptionTests.AnswerAsync(_context, 1, false);
        var first = await MisconceptionTests.AddEventAsync(_context, 2, false);
        var second = await MisconceptionTests.AddEventAsync(_context, 3, false);
        await ConcurrentProcessAsync(first.Id, second.Id);
        var parent = await _context.UserMisconceptions.SingleAsync();
        Assert.Equal(8, parent.RowVersion.Length);
        Assert.Equal(MisconceptionStatuses.Active, parent.Status);
        Assert.Equal(3, await _context.MisconceptionEvidence.CountAsync());
        Assert.Single(await _context.MisconceptionStateTransitions.ToListAsync());
    }

    [DiagnosisSqlServerFact]
    public async Task ConcurrentDuplicateEvent_CommitsExactlyOneReceiptAndEvidence()
    {
        var learningEvent = await MisconceptionTests.AddEventAsync(_context, 1, false);
        await ConcurrentProcessAsync(learningEvent.Id, learningEvent.Id);
        Assert.Single(await _context.UserMisconceptions.ToListAsync());
        Assert.Single(await _context.MisconceptionCycles.ToListAsync());
        Assert.Single(await _context.MisconceptionEvidence.ToListAsync());
        Assert.Empty(await _context.MisconceptionStateTransitions.ToListAsync());
    }

    private async Task ConcurrentProcessAsync(int first, int second)
    {
        var barrier = new CommitBarrier();
        await using var left = CreateContext(barrier);
        await using var right = CreateContext(barrier);
        await Task.WhenAll(MisconceptionTests.Diagnosis(left).ProcessAsync(first), MisconceptionTests.Diagnosis(right).ProcessAsync(second));
        _context.ChangeTracker.Clear();
    }

    [DiagnosisSqlServerFact]
    public async Task ConcurrentStudyFinishes_RetryTheEntireAtomicLearningUnit()
    {
        await MisconceptionTests.AnswerAsync(_context, 1, false);
        var barrier = new CommitBarrier();
        await using var left = CreateContext(barrier);
        await using var right = CreateContext(barrier);
        var userId = await _context.Users.Select(x => x.Id).FirstAsync();
        var questions = await _context.Questions.OrderBy(x => x.Id).Skip(1).Take(2).Select(x => x.Id).ToListAsync();
        FinishStudySessionRequestDto Request(int questionId, string mode) => new()
        {
            ClientKey = Guid.NewGuid(), Mode = mode, StartedAt = DateTime.UtcNow.AddMinutes(-1),
            Answers = new() { new StudyAnswerInputDto { QuestionId = questionId, AttemptNo = 1, ChosenOptionKey = "B" } },
        };
        // Different objective modes exercise the DB concurrency boundary independently of the existing per-mode local gate.
        await Task.WhenAll(
            new StudySessionService(left, diagnosisService: MisconceptionTests.Diagnosis(left)).FinishSessionAsync(userId, Request(questions[0], "TEST")),
            new StudySessionService(right, diagnosisService: MisconceptionTests.Diagnosis(right)).FinishSessionAsync(userId, Request(questions[1], "LEARN")));
        _context.ChangeTracker.Clear();
        Assert.Equal(3, await _context.LearningEvents.CountAsync());
        Assert.Equal(3, await _context.StudySessions.CountAsync());
        Assert.Equal(2, await _context.StudyAnswers.CountAsync());
        Assert.Equal(3, await _context.MisconceptionEvidence.CountAsync());
        Assert.Equal(MisconceptionStatuses.Active, (await _context.UserMisconceptions.SingleAsync()).Status);
        Assert.Single(await _context.MisconceptionStateTransitions.ToListAsync());
    }

    [DiagnosisSqlServerFact]
    public async Task ConcurrentRecoveryEvents_ResolveOnceWithoutDuplicatingTransitions()
    {
        await MisconceptionTests.ActivateAsync(_context);
        var first = await MisconceptionTests.AddEventAsync(_context, 3, true);
        var second = await MisconceptionTests.AddEventAsync(_context, 4, true);
        await ConcurrentProcessAsync(first.Id, second.Id);
        Assert.Equal(MisconceptionStatuses.Resolved, (await _context.UserMisconceptions.SingleAsync()).Status);
        Assert.Equal(3, await _context.MisconceptionStateTransitions.CountAsync());
        Assert.Equal(4, await _context.MisconceptionEvidence.CountAsync());
        Assert.Single(await _context.MisconceptionCycles.ToListAsync());
    }

    [DiagnosisSqlServerFact]
    public async Task StudyFinish_DatabaseFailureRollsBackLearningAndDiagnosisTogether()
    {
        var fault = new InvalidEvidenceInterceptor();
        await using var writer = CreateContext(fault);
        var userId = await writer.Users.Select(x => x.Id).FirstAsync();
        var questionId = await writer.Questions.Select(x => x.Id).FirstAsync();
        var service = new StudySessionService(writer, diagnosisService: MisconceptionTests.Diagnosis(writer));
        var request = new FinishStudySessionRequestDto
        {
            ClientKey = Guid.NewGuid(), Mode = "TEST", StartedAt = DateTime.UtcNow.AddMinutes(-1),
            Answers = new() { new StudyAnswerInputDto { QuestionId = questionId, AttemptNo = 1, ChosenOptionKey = "B" } },
        };
        await Assert.ThrowsAsync<DbUpdateException>(() => service.FinishSessionAsync(userId, request));
        Assert.Empty(await _context.StudySessions.ToListAsync());
        Assert.Empty(await _context.StudyAnswers.ToListAsync());
        Assert.Empty(await _context.LearningEvents.ToListAsync());
        Assert.Empty(await _context.UserMisconceptions.ToListAsync());
        Assert.Empty(await _context.MisconceptionCycles.ToListAsync());
        Assert.Empty(await _context.MisconceptionEvidence.ToListAsync());
        Assert.Empty(await _context.MisconceptionStateTransitions.ToListAsync());
    }

    [DiagnosisSqlServerFact]
    public async Task StandaloneFailure_RollsBackReceiptAndCanBeRetried()
    {
        var learningEvent = await MisconceptionTests.AddEventAsync(_context, 1, false);
        await using (var writer = CreateContext(new InvalidEvidenceInterceptor()))
            await Assert.ThrowsAsync<DbUpdateException>(() => MisconceptionTests.Diagnosis(writer).ProcessAsync(learningEvent.Id));
        Assert.Null((await _context.LearningEvents.SingleAsync()).DiagnosisProcessedAt);
        Assert.Empty(await _context.UserMisconceptions.ToListAsync());
        _context.ChangeTracker.Clear();
        await MisconceptionTests.Diagnosis(_context).ProcessAsync(learningEvent.Id);
        Assert.Single(await _context.MisconceptionEvidence.ToListAsync());
    }

    [DiagnosisSqlServerFact]
    public async Task Constraints_RejectDuplicateOpenCyclesAndDeletingEvidenceSources()
    {
        await MisconceptionTests.AnswerAsync(_context, 1, false);
        var parent = await _context.UserMisconceptions.SingleAsync();
        _context.MisconceptionCycles.Add(new MisconceptionCycle
        {
            UserMisconceptionId = parent.Id, CycleNumber = 2, StartedAt = DateTime.UtcNow,
        });
        await Assert.ThrowsAsync<DbUpdateException>(() => _context.SaveChangesAsync());
        _context.ChangeTracker.Clear();
        var learningEvent = await _context.LearningEvents.SingleAsync();
        _context.LearningEvents.Remove(learningEvent);
        await Assert.ThrowsAsync<DbUpdateException>(() => _context.SaveChangesAsync());
        _context.ChangeTracker.Clear();
        Assert.Single(await _context.MisconceptionEvidence.ToListAsync());
    }

    [DiagnosisSqlServerFact]
    public async Task SnapshotSurvivesMappingDeletion_AndQueriesTranslateToSql()
    {
        await MisconceptionTests.ActivateAsync(_context);
        await _context.QuestionConcepts.ExecuteDeleteAsync();
        var userId = await _context.Users.Select(x => x.Id).FirstAsync();
        var service = MisconceptionTests.Read(_context);
        var list = await service.GetListAsync(userId, new() { Status = MisconceptionStatuses.Active });
        var parent = Assert.Single(list.Items);
        var evidence = await service.GetEvidenceAsync(userId, parent.Id, new() { Type = MisconceptionEvidenceTypes.Supporting });
        Assert.Equal(2, evidence.TotalCount);
        Assert.All(evidence.Items, x => Assert.Equal(ConceptMappingSources.Manual, x.MappingSource));
        Assert.Equal(2, (await service.GetDetailAsync(userId, parent.Id)).EvidenceSummary.DistinctSupportingQuestions);
        Assert.Single((await service.GetTransitionsAsync(userId, parent.Id, new())).Items);
    }

    [DiagnosisSqlServerFact]
    public async Task Migration_UpAndDownExecute_AndSnapshotMatchesRuntimeModel()
    {
        var migration = new AddMisconceptionDiagnosis();
        var srsHardening = new HardenSrsLearningFlow();
        var hardening = new HardenMisconceptionPhaseOne();
        var boundary = new AddMisconceptionCycleEvidenceBoundary();
        Assert.Contains("20261212000000_AddSrsIdempotencyTable", _context.GetService<IMigrationsAssembly>().Migrations.Keys);
        var generator = _context.GetService<IMigrationsSqlGenerator>();
        // EnsureCreated supplied only a disposable schema. Exercise the actual migration
        // in both directions, then verify the module works against the migrated tables.
        foreach (var command in generator.Generate(srsHardening.DownOperations))
            await _context.Database.ExecuteSqlRawAsync(command.CommandText);
        foreach (var command in generator.Generate(boundary.DownOperations))
            await _context.Database.ExecuteSqlRawAsync(command.CommandText);
        foreach (var command in generator.Generate(hardening.DownOperations))
            await _context.Database.ExecuteSqlRawAsync(command.CommandText);
        foreach (var command in generator.Generate(migration.DownOperations))
            await _context.Database.ExecuteSqlRawAsync(command.CommandText);
        // The previously handwritten SRS migration is now discoverable through its
        // added Designer. It must create its table once before the diagnosis upgrade.
        var srsBaseline = new AddSrsIdempotencyTable();
        foreach (var command in generator.Generate(srsBaseline.DownOperations))
            await _context.Database.ExecuteSqlRawAsync(command.CommandText);
        foreach (var command in generator.Generate(srsBaseline.UpOperations))
            await _context.Database.ExecuteSqlRawAsync(command.CommandText);
        foreach (var command in generator.Generate(migration.UpOperations))
            await _context.Database.ExecuteSqlRawAsync(command.CommandText);
        foreach (var command in generator.Generate(hardening.UpOperations))
            await _context.Database.ExecuteSqlRawAsync(command.CommandText);
        foreach (var command in generator.Generate(boundary.UpOperations))
            await _context.Database.ExecuteSqlRawAsync(command.CommandText);
        foreach (var command in generator.Generate(srsHardening.UpOperations))
            await _context.Database.ExecuteSqlRawAsync(command.CommandText);
        Assert.False(_context.Database.HasPendingModelChanges());
        await MisconceptionTests.ActivateAsync(_context);
        Assert.Equal(MisconceptionStatuses.Active, (await _context.UserMisconceptions.SingleAsync()).Status);
    }

    private sealed class CommitBarrier : SaveChangesInterceptor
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

    private sealed class InvalidEvidenceInterceptor : SaveChangesInterceptor
    {
        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData eventData,
            InterceptionResult<int> result, CancellationToken cancellationToken = default)
        {
            var context = eventData.Context!;
            context.ChangeTracker.DetectChanges();
            foreach (var evidence in context.ChangeTracker.Entries<MisconceptionEvidence>().Where(x => x.State == EntityState.Added))
                evidence.Entity.Type = "INVALID"; // Deliberate SQL CHECK violation after earlier inserts in the same save.
            return ValueTask.FromResult(result);
        }
    }
}
