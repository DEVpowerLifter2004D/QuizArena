using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;
using QuizArena.Repositories;

namespace QuizArena.Services;

/// <summary>Single weighted EMA. Staging never saves; the learning writer owns commit/retry.</summary>
public class UserConceptMasteryService : IUserConceptMasteryService
{
    public const double Alpha = 0.3;
    public const double SelfAssessmentWeight = 0.5;
    public const double NeutralPrior = 0.5;
    public const int MinCalibrationSample = 5;
    private readonly IMasteryRepository _repository;
    public UserConceptMasteryService(IMasteryRepository repository) => _repository = repository;
    public UserConceptMasteryService(AppDbContext context, ITaxonomyRepository taxonomy,
        ILogger<UserConceptMasteryService>? logger = null) : this(new MasteryRepository(context)) { }

    public async Task StageRebuildAsync(int userId, CancellationToken cancellationToken = default)
    {
        // The fence is read BEFORE history. Any rival learning commit invalidates this projection.
        await _repository.TouchLearningVersionAsync(userId, cancellationToken);
        var events = await _repository.GetProjectionEventsAsync(userId, cancellationToken);
        var mappings = await _repository.GetProjectionMappingsAsync(events.Select(e => e.QuestionId).Distinct().ToArray(), cancellationToken);
        var calculated = MasteryCalculator.Calculate(userId, events, mappings, cancellationToken);
        var previous = await _repository.GetProjectionRowsAsync(userId, cancellationToken);
        _repository.RemoveProjectionRows(previous.Where(m => !calculated.ContainsKey(m.ConceptId)));
        var now = DateTime.UtcNow;
        foreach (var pair in calculated)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var row = previous.SingleOrDefault(m => m.ConceptId == pair.Key);
            if (row == null) { row = pair.Value; _repository.AddProjectionRow(row); }
            else
            {
                var value = pair.Value;
                row.MasteryScore = value.MasteryScore; row.SeenCount = value.SeenCount;
                row.CorrectCount = value.CorrectCount; row.WrongCount = value.WrongCount;
                row.LastSeenAt = value.LastSeenAt; row.LastCorrectAt = value.LastCorrectAt; row.LastWrongAt = value.LastWrongAt;
            }
            row.UpdatedAt = now;
        }
        await _repository.RecalibrateAsync(events, cancellationToken);
    }

    public Task<List<MasteryDto>> RebuildUserAsync(int userId) => RebuildUserAsync(userId, CancellationToken.None);
    public async Task<List<MasteryDto>> RebuildUserAsync(int userId, CancellationToken cancellationToken)
    {
        for (var attempt = 1; ; attempt++)
        {
            try
            {
                await StageRebuildAsync(userId, cancellationToken);
                await _repository.SaveChangesAsync(cancellationToken);
                return await GetUserMasteryAsync(userId, cancellationToken);
            }
            catch (DbUpdateException ex) when (IsProjectionConflict(ex))
            {
                _repository.ClearTracking();
                if (attempt >= SqlServerWriteConflicts.MaxCommitAttempts)
                    throw new ConflictException("Concurrent mastery update could not be committed. Please retry.");
            }
        }
    }

    public static bool IsProjectionConflict(DbUpdateException ex) => ex is DbUpdateConcurrencyException ||
        SqlServerWriteConflicts.IsUniqueViolation(ex, "PK_UserLearningProgress", "IX_UserConceptMasteries_UserId_ConceptId");
    public Task<List<MasteryDto>> GetUserMasteryAsync(int userId) => GetUserMasteryAsync(userId, CancellationToken.None);
    public Task<List<MasteryDto>> GetUserMasteryAsync(int userId, CancellationToken cancellationToken) =>
        _repository.ReadMasteryAsync(userId, null, cancellationToken);
    public Task<MasteryDto?> GetUserMasteryForConceptAsync(int userId, int conceptId) =>
        GetUserMasteryForConceptAsync(userId, conceptId, CancellationToken.None);
    public async Task<MasteryDto?> GetUserMasteryForConceptAsync(int userId, int conceptId, CancellationToken cancellationToken) =>
        (await _repository.ReadMasteryAsync(userId, conceptId, cancellationToken)).SingleOrDefault();
}
