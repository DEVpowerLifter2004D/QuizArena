using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Interfaces;
using QuizArena.Models;
using System.Data;
using Microsoft.EntityFrameworkCore.Storage;

namespace QuizArena.Repositories;

public class MisconceptionRepository : IMisconceptionRepository
{
    private readonly AppDbContext _context;
    public MisconceptionRepository(AppDbContext context) => _context = context;

    public Task<LearningEvent?> GetLearningEventAsync(int id, CancellationToken cancellationToken = default) =>
        _context.LearningEvents.SingleOrDefaultAsync(x => x.Id == id, cancellationToken);

    public Task<List<QuestionConcept>> GetAuthoritativeMappingsAsync(int questionId, CancellationToken cancellationToken = default) =>
        GetAuthoritativeMappingsAsync(new[] { questionId }, cancellationToken);

    public Task<List<QuestionConcept>> GetAuthoritativeMappingsAsync(IReadOnlyCollection<int> questionIds, CancellationToken cancellationToken = default) =>
        _context.QuestionConcepts.AsNoTracking().Include(x => x.Question).Include(x => x.Concept)
            .Where(x => questionIds.Contains(x.QuestionId) && x.Question.IsApproved && x.Concept.IsActive &&
                (x.Source == ConceptMappingSources.Manual || x.Source == ConceptMappingSources.Rule))
            .OrderBy(x => x.ConceptId).ToListAsync(cancellationToken);

    public async Task<UserMisconception?> GetForDiagnosisAsync(int userId, int conceptId, CancellationToken cancellationToken = default)
    {
        // Local includes aggregates staged for earlier answers in the same session.
        var local = _context.UserMisconceptions.Local
            .SingleOrDefault(x => x.UserId == userId && x.ConceptId == conceptId);
        if (local != null) return local;
        return await _context.UserMisconceptions
            .Include(x => x.LastEvidenceLearningEvent)
            .Include(x => x.Cycles.Where(c => c.EndedAt == null))
                .ThenInclude(c => c.Evidences.OrderBy(e => e.LearningEvent.SessionSequence.HasValue ? 1 : 0)
                    .ThenBy(e => e.LearningEvent.SessionSequence.HasValue ? e.LearningEvent.AnsweredAt : DateTime.MinValue)
                    .ThenBy(e => e.LearningEvent.SessionSequence ?? e.Id).ThenBy(e => e.Id).Take(1))
                    .ThenInclude(e => e.LearningEvent)
            .Include(x => x.Cycles.Where(c => c.EndedAt == null)).ThenInclude(c => c.EvidenceBoundaryEvent)
            .SingleOrDefaultAsync(x => x.UserId == userId && x.ConceptId == conceptId, cancellationToken);
    }

    public void Add(UserMisconception misconception) => _context.UserMisconceptions.Add(misconception);

    public void Touch(UserMisconception misconception, DateTime now)
    {
        misconception.UpdatedAt = now;
        // Every evidence write participates in the aggregate's rowversion check,
        // even if two events have identical timestamps or leave Status unchanged.
        if (_context.Entry(misconception).State != EntityState.Added)
            _context.Entry(misconception).Property(x => x.UpdatedAt).IsModified = true;
    }

    public async Task<int> GetNextCycleNumberAsync(UserMisconception misconception, CancellationToken cancellationToken = default)
    {
        var stored = misconception.Id == 0 ? 0 : await _context.MisconceptionCycles
            .Where(x => x.UserMisconceptionId == misconception.Id)
            .Select(x => (int?)x.CycleNumber).MaxAsync(cancellationToken) ?? 0;
        return Math.Max(stored, misconception.Cycles.Select(x => x.CycleNumber).DefaultIfEmpty().Max()) + 1;
    }

    public async Task<int> CountDistinctQuestionsUpToAsync(MisconceptionCycle cycle, string type, int limit, CancellationToken cancellationToken = default)
    {
        var ids = cycle.Id == 0 ? new List<int>() : await _context.MisconceptionEvidence
            .Where(x => x.MisconceptionCycleId == cycle.Id && x.Type == type)
            .Select(x => x.QuestionId).Distinct().Take(limit).ToListAsync(cancellationToken);
        return ids.Concat(cycle.Evidences.Where(x => x.Type == type).Select(x => x.QuestionId)).Distinct().Take(limit).Count();
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) => _context.SaveChangesAsync(cancellationToken);
    public void ClearTracking() => _context.ChangeTracker.Clear();

    public async Task<(List<UserMisconception> Items, int Total)> GetListAsync(int userId, MisconceptionQuery query, CancellationToken cancellationToken = default)
    {
        var rows = _context.UserMisconceptions.AsNoTracking().Include(x => x.Concept).Where(x => x.UserId == userId);
        if (query.Status != null) rows = rows.Where(x => x.Status == query.Status);
        if (query.ConceptId.HasValue) rows = rows.Where(x => x.ConceptId == query.ConceptId);
        return (await rows.OrderByDescending(x => x.UpdatedAt).ThenByDescending(x => x.Id)
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize).ToListAsync(cancellationToken), await rows.CountAsync(cancellationToken));
    }

    public Task<UserMisconception?> GetOwnedAsync(int userId, int id, CancellationToken cancellationToken = default) =>
        _context.UserMisconceptions.AsNoTracking().Include(x => x.Concept)
            .SingleOrDefaultAsync(x => x.Id == id && x.UserId == userId, cancellationToken);

    public async Task<MisconceptionDetailDto?> GetDetailAsync(int userId, int id, CancellationToken cancellationToken = default)
    {
        // One projection; no database-wide RCSI/SNAPSHOT setting is assumed. Keep
        // serializable read locks only for this short aggregate read, preventing
        // parent/cycle/count phantoms even on SQL Server locking READ COMMITTED.
        if (_context.Database.IsRelational() && _context.Database.CurrentTransaction is { } existing &&
            existing.GetDbTransaction().IsolationLevel is not (IsolationLevel.Serializable or IsolationLevel.Snapshot))
            throw new InvalidOperationException("Diagnosis detail requires a consistent read transaction.");
        await using var transaction = _context.Database.IsRelational() && _context.Database.CurrentTransaction == null
            ? await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken) : null;
        var result = await _context.UserMisconceptions.AsNoTracking()
            .Where(m => m.Id == id && m.UserId == userId)
            .Select(m => new MisconceptionDetailDto
            {
                Id = m.Id, ConceptId = m.ConceptId, ConceptName = m.Concept.Name,
                SubTopicId = m.Concept.SubTopicId, Status = m.Status,
                FirstDetectedAt = m.FirstDetectedAt, LastDetectedAt = m.LastDetectedAt,
                ResolvedAt = m.ResolvedAt, UpdatedAt = m.UpdatedAt,
                CurrentCycle = m.Cycles.OrderByDescending(c => c.CycleNumber).Select(c => new MisconceptionCycleDto
                {
                    Id = c.Id, CycleNumber = c.CycleNumber, Status = c.Status, StatusAtStart = c.StatusAtStart,
                    StartedAt = c.StartedAt, EndedAt = c.EndedAt, EndReason = c.EndReason,
                }).FirstOrDefault(),
                EvidenceSummary = m.Cycles.OrderByDescending(c => c.CycleNumber).Select(c => new MisconceptionEvidenceSummaryDto
                {
                    SupportingCount = c.Evidences.Count(e => e.Type == MisconceptionEvidenceTypes.Supporting),
                    RecoveryCount = c.Evidences.Count(e => e.Type == MisconceptionEvidenceTypes.Recovery),
                    DistinctSupportingQuestions = c.Evidences.Where(e => e.Type == MisconceptionEvidenceTypes.Supporting)
                        .Select(e => e.QuestionId).Distinct().Count(),
                    DistinctRecoveryQuestions = c.Evidences.Where(e => e.Type == MisconceptionEvidenceTypes.Recovery)
                        .Select(e => e.QuestionId).Distinct().Count(),
                }).FirstOrDefault() ?? new MisconceptionEvidenceSummaryDto(),
            }).SingleOrDefaultAsync(cancellationToken);
        if (transaction != null) await transaction.CommitAsync(cancellationToken);
        return result;
    }

    public Task<MisconceptionCycle?> GetLatestCycleAsync(int misconceptionId, CancellationToken cancellationToken = default) =>
        _context.MisconceptionCycles.AsNoTracking().Where(x => x.UserMisconceptionId == misconceptionId)
            .OrderByDescending(x => x.CycleNumber).FirstOrDefaultAsync(cancellationToken);

    public async Task<MisconceptionEvidenceSummaryDto> GetSummaryAsync(int cycleId, CancellationToken cancellationToken = default)
    {
        var rows = _context.MisconceptionEvidence.AsNoTracking().Where(x => x.MisconceptionCycleId == cycleId);
        return new MisconceptionEvidenceSummaryDto
        {
            SupportingCount = await rows.CountAsync(x => x.Type == MisconceptionEvidenceTypes.Supporting, cancellationToken),
            RecoveryCount = await rows.CountAsync(x => x.Type == MisconceptionEvidenceTypes.Recovery, cancellationToken),
            DistinctSupportingQuestions = await rows.Where(x => x.Type == MisconceptionEvidenceTypes.Supporting)
                .Select(x => x.QuestionId).Distinct().CountAsync(cancellationToken),
            DistinctRecoveryQuestions = await rows.Where(x => x.Type == MisconceptionEvidenceTypes.Recovery)
                .Select(x => x.QuestionId).Distinct().CountAsync(cancellationToken),
        };
    }

    public async Task<(List<MisconceptionEvidence> Items, int Total)> GetEvidenceAsync(int userId, int id, MisconceptionEvidenceQuery query, CancellationToken cancellationToken = default)
    {
        var rows = _context.MisconceptionEvidence.AsNoTracking().Include(x => x.Cycle)
            .Where(x => x.UserMisconceptionId == id && x.UserMisconception.UserId == userId);
        if (query.CycleId.HasValue) rows = rows.Where(x => x.MisconceptionCycleId == query.CycleId);
        if (query.Type != null) rows = rows.Where(x => x.Type == query.Type);
        return (await rows.OrderByDescending(x => x.Id).Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize).ToListAsync(cancellationToken), await rows.CountAsync(cancellationToken));
    }

    public async Task<(List<MisconceptionStateTransition> Items, int Total)> GetTransitionsAsync(int userId, int id, MisconceptionPageQuery query, CancellationToken cancellationToken = default)
    {
        var rows = _context.MisconceptionStateTransitions.AsNoTracking().Include(x => x.Cycle)
            .Where(x => x.UserMisconceptionId == id && x.UserMisconception.UserId == userId);
        return (await rows.OrderByDescending(x => x.Id).Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize).ToListAsync(cancellationToken), await rows.CountAsync(cancellationToken));
    }
}
