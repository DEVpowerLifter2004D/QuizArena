using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Interfaces;
using QuizArena.Models;
using QuizArena.Services;

namespace QuizArena.Repositories;

public class MasteryRepository : IMasteryRepository
{
    protected readonly AppDbContext _context;
    public MasteryRepository(AppDbContext context) => _context = context;

    public async Task TouchLearningVersionAsync(int userId, CancellationToken cancellationToken = default)
    {
        var fence = _context.Set<UserLearningProgress>().Local.SingleOrDefault(x => x.UserId == userId)
            ?? await _context.Set<UserLearningProgress>().SingleOrDefaultAsync(x => x.UserId == userId, cancellationToken);
        if (fence == null) _context.Add(new UserLearningProgress { UserId = userId });
        else fence.Version = Guid.NewGuid();
    }

    public async Task<List<LearningEvent>> GetProjectionEventsAsync(int userId, CancellationToken cancellationToken = default)
    {
        var stored = await _context.LearningEvents.AsNoTracking().Where(e => e.UserId == userId)
            .Select(e => new LearningEvent
            {
                UserId = e.UserId, QuestionId = e.QuestionId, Mode = e.Mode, AttemptNo = e.AttemptNo,
                Outcome = e.Outcome, AnsweredAt = e.AnsweredAt, SessionSequence = e.SessionSequence,
            }).ToListAsync(cancellationToken);
        return stored.Concat(_context.ChangeTracker.Entries<LearningEvent>()
            .Where(e => e.State == EntityState.Added && e.Entity.UserId == userId).Select(e => e.Entity)).ToList();
    }

    public async Task<Dictionary<int, List<int>>> GetProjectionMappingsAsync(int[] questionIds, CancellationToken cancellationToken = default)
    {
        var rows = await _context.QuestionConcepts.AsNoTracking().Where(m => questionIds.Contains(m.QuestionId) &&
            (m.Source == ConceptMappingSources.Manual || m.Source == ConceptMappingSources.Rule))
            .Select(m => new { m.QuestionId, m.ConceptId }).ToListAsync(cancellationToken);
        return rows.GroupBy(m => m.QuestionId).ToDictionary(g => g.Key, g => g.Select(m => m.ConceptId).Distinct().ToList());
    }

    public Task<List<UserConceptMastery>> GetProjectionRowsAsync(int userId, CancellationToken cancellationToken = default) =>
        _context.UserConceptMasteries.Where(m => m.UserId == userId).ToListAsync(cancellationToken);
    public void AddProjectionRow(UserConceptMastery row) => _context.UserConceptMasteries.Add(row);
    public void RemoveProjectionRows(IEnumerable<UserConceptMastery> rows) => _context.UserConceptMasteries.RemoveRange(rows);
    public Task SaveChangesAsync(CancellationToken cancellationToken = default) => _context.SaveChangesAsync(cancellationToken);
    public void ClearTracking() => _context.ChangeTracker.Clear();

    public Task<List<MasteryDto>> ReadMasteryAsync(int userId, int? conceptId, CancellationToken cancellationToken = default) =>
        _context.UserConceptMasteries.AsNoTracking().Where(m => m.UserId == userId && (!conceptId.HasValue || m.ConceptId == conceptId))
            .Select(m => new MasteryDto
            {
                ConceptId = m.ConceptId, ConceptName = m.Concept.Name, SubTopicId = m.Concept.SubTopicId,
                MasteryScore = m.MasteryScore, SeenCount = m.SeenCount, CorrectCount = m.CorrectCount, WrongCount = m.WrongCount,
                LastSeenAt = m.LastSeenAt, LastCorrectAt = m.LastCorrectAt, LastWrongAt = m.LastWrongAt, UpdatedAt = m.UpdatedAt,
            }).OrderBy(m => m.ConceptName).ToListAsync(cancellationToken);

    public async Task RecalibrateAsync(IReadOnlyList<LearningEvent> events, CancellationToken cancellationToken = default)
    {
        var ids = events.Where(e => e.IsCorrect.HasValue && (e.Mode is "LEARN" or "TEST" or "EXAM" or "SMART_PRACTICE") &&
                e.ReviewRating == null).Select(e => e.QuestionId).Distinct().OrderBy(id => id).ToArray();
        if (ids.Length == 0) return;
        // Read the question fence BEFORE aggregate history. Change it even if the category is unchanged.
        // Fresh query matters when the grading query already tracked a Question before a rival commit.
        var fences = await _context.Questions.AsNoTracking().Where(q => ids.Contains(q.Id)).OrderBy(q => q.Id)
            .Select(q => new { q.Id, q.CalibrationVersion }).ToListAsync(cancellationToken);
        var local = _context.Questions.Local.ToDictionary(q => q.Id);
        var questions = new List<Question>();
        foreach (var fence in fences)
        {
            if (!local.TryGetValue(fence.Id, out var question))
            { question = new Question { Id = fence.Id }; _context.Attach(question); }
            _context.Entry(question).Property(q => q.CalibrationVersion).OriginalValue = fence.CalibrationVersion;
            question.CalibrationVersion = Guid.NewGuid();
            questions.Add(question);
        }
        // Aggregate global calibration in SQL; never materialize every user's answers.
        var stored = await _context.LearningEvents.AsNoTracking().Where(e => ids.Contains(e.QuestionId) && e.IsCorrect != null &&
                (e.Mode == "LEARN" || e.Mode == "TEST" || e.Mode == "EXAM" || e.Mode == "SMART_PRACTICE") && e.ReviewRating == null)
            .GroupBy(e => e.QuestionId).Select(g => new { QuestionId = g.Key, Total = g.Count(), Correct = g.Count(e => e.IsCorrect == true) })
            .ToListAsync(cancellationToken);
        var groups = stored.ToDictionary(e => e.QuestionId, e => (e.Total, e.Correct));
        foreach (var group in _context.ChangeTracker.Entries<LearningEvent>()
            .Where(e => e.State == EntityState.Added && e.Entity.IsCorrect != null &&
                (e.Entity.Mode == "LEARN" || e.Entity.Mode == "TEST" || e.Entity.Mode == "EXAM" || e.Entity.Mode == "SMART_PRACTICE") && e.Entity.ReviewRating == null)
            .Select(e => e.Entity).GroupBy(e => e.QuestionId))
        {
            var previous = groups.GetValueOrDefault(group.Key);
            groups[group.Key] = (previous.Total + group.Count(), previous.Correct + group.Count(e => e.IsCorrect == true));
        }
        foreach (var q in questions)
        {
            if (!groups.TryGetValue(q.Id, out var stats) || stats.Total < UserConceptMasteryService.MinCalibrationSample)
                q.CalibratedDifficulty = null;
            else
            {
                var rate = (double)stats.Correct / stats.Total;
                q.CalibratedDifficulty = rate >= 0.75 ? 1 : rate >= 0.40 ? 2 : 3;
            }
        }
    }
}
