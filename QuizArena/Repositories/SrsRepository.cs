using System.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Repositories;

public class SrsRepository : MasteryRepository, ISrsRepository
{
    public SrsRepository(AppDbContext context) : base(context) { }
    public async Task<UserReviewState?> GetByUserAndQuestionAsync(int userId, int questionId, CancellationToken cancellationToken = default) =>
        _context.UserReviewStates.Local.SingleOrDefault(s => s.UserId == userId && s.QuestionId == questionId)
        ?? await _context.UserReviewStates.SingleOrDefaultAsync(s => s.UserId == userId && s.QuestionId == questionId, cancellationToken);
    public Task AddAsync(UserReviewState state, CancellationToken cancellationToken = default)
    { cancellationToken.ThrowIfCancellationRequested(); _context.UserReviewStates.Add(state); return Task.CompletedTask; }
    public Task UpdateAsync(UserReviewState state, CancellationToken cancellationToken = default)
    { cancellationToken.ThrowIfCancellationRequested(); _context.UserReviewStates.Update(state); return Task.CompletedTask; }
    public async Task<List<(UserReviewState State, Question Question)>> GetUserReviewStatesAsync(int userId, CancellationToken cancellationToken = default) =>
        (await _context.UserReviewStates.AsNoTracking().Include(s => s.Question).ThenInclude(q => q!.Category)
            .Where(s => s.UserId == userId && s.Question != null && s.Question.IsApproved)
            .OrderBy(s => s.NextReviewAt).ThenBy(s => s.Id).ToListAsync(cancellationToken)).Select(s => (s, s.Question!)).ToList();
    public async Task<int> GetNextReviewAttemptAsync(int userId, int questionId, CancellationToken cancellationToken = default)
    {
        var maximum = await _context.LearningEvents.Where(e => e.UserId == userId && e.QuestionId == questionId && e.Mode == "REVIEW")
            .Select(e => (int?)e.AttemptNo).MaxAsync(cancellationToken) ?? 0;
        if (maximum == int.MaxValue) throw new QuizArena.Exceptions.ConflictException("Review attempt capacity has been reached.");
        return maximum + 1;
    }
    public Task<Question?> GetQuestionByIdAsync(int questionId, CancellationToken cancellationToken = default) =>
        _context.Questions.AsNoTracking().SingleOrDefaultAsync(q => q.Id == questionId, cancellationToken);

    /// <summary>
    /// Owner-scoped, approved-only question content for SRS answer reveal.
    /// The EXISTS check on UserReviewStates is the eligibility gate: a caller can
    /// only read answers for questions already in their own review queue.
    /// </summary>
    public Task<Question?> GetReviewQuestionContentAsync(int userId, int questionId, CancellationToken cancellationToken = default) =>
        _context.Questions.AsNoTracking()
            .Include(q => q.Options)
            .Where(q => q.Id == questionId && q.IsApproved
                && _context.UserReviewStates.Any(s => s.UserId == userId && s.QuestionId == q.Id))
            .SingleOrDefaultAsync(cancellationToken);
    public Task AddStudySessionAsync(StudySession session, CancellationToken cancellationToken = default)
    { cancellationToken.ThrowIfCancellationRequested(); _context.StudySessions.Add(session); return Task.CompletedTask; }
    public Task AddLearningEventAsync(LearningEvent learningEvent, CancellationToken cancellationToken = default)
    { cancellationToken.ThrowIfCancellationRequested(); _context.LearningEvents.Add(learningEvent); return Task.CompletedTask; }
    public Task<List<UserConceptMastery>> GetUserConceptMasteriesAsync(int userId, List<int> conceptIds, CancellationToken cancellationToken = default) =>
        _context.UserConceptMasteries.Where(m => m.UserId == userId && conceptIds.Contains(m.ConceptId)).ToListAsync(cancellationToken);
    public Task<List<int>> GetAuthoritativeConceptIdsForQuestionAsync(int questionId, CancellationToken cancellationToken = default) =>
        _context.QuestionConcepts.Where(m => m.QuestionId == questionId && (m.Source == "MANUAL" || m.Source == "RULE"))
            .Select(m => m.ConceptId).ToListAsync(cancellationToken);
    public Task<SrsIdempotencyRecord?> GetIdempotencyRecordAsync(int userId, string endpoint, string key, CancellationToken cancellationToken = default) =>
        _context.SrsIdempotencyRecords.AsNoTracking().SingleOrDefaultAsync(r => r.UserId == userId && r.Endpoint == endpoint && r.Key == key, cancellationToken);
    public Task AddIdempotencyRecordAsync(SrsIdempotencyRecord record, CancellationToken cancellationToken = default)
    { cancellationToken.ThrowIfCancellationRequested(); _context.SrsIdempotencyRecords.Add(record); return Task.CompletedTask; }
    public Task<List<UserReviewState>> GetReviewStatesAsync(int userId, int[] questionIds, CancellationToken cancellationToken = default) =>
        _context.UserReviewStates.Where(s => s.UserId == userId && questionIds.Contains(s.QuestionId)).ToListAsync(cancellationToken);
    public async Task<HashSet<int>> GetEligibleQuestionIdsAsync(int[] questionIds, CancellationToken cancellationToken = default) =>
        (await _context.Questions.Where(q => questionIds.Contains(q.Id) && q.IsApproved).Select(q => q.Id).ToListAsync(cancellationToken)).ToHashSet();

    private async Task<IDbContextTransaction?> ReadTransactionAsync(CancellationToken cancellationToken)
    {
        if (!_context.Database.IsRelational()) return null;
        if (_context.Database.CurrentTransaction is { } existing)
        {
            if (existing.GetDbTransaction().IsolationLevel is not (IsolationLevel.Serializable or IsolationLevel.Snapshot))
                throw new InvalidOperationException("SRS aggregate reads require consistent transaction isolation.");
            return null;
        }
        return await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
    }

    public async Task<(List<SrsDueReviewDto> Items, int TotalCount)> GetDuePageAsync(int userId, DateTime now, int offset, int size, CancellationToken cancellationToken = default)
    {
        await using var transaction = await ReadTransactionAsync(cancellationToken);
        var query = _context.UserReviewStates.AsNoTracking().Where(s => s.UserId == userId && s.Question != null && s.Question.IsApproved && s.NextReviewAt <= now);
        var count = await query.CountAsync(cancellationToken);
        var items = await query.OrderBy(s => s.NextReviewAt).ThenBy(s => s.Id).Skip(offset).Take(size)
            .Select(s => new SrsDueReviewDto
            {
                QuestionId = s.QuestionId, QuestionText = s.Question!.QuestionText, Difficulty = s.Question.Difficulty,
                CategoryId = s.Question.CategoryId, CategoryName = s.Question.Category == null ? null : s.Question.Category.Name,
                NextReviewAt = s.NextReviewAt, LastReviewedAt = s.LastReviewedAt, RepetitionCount = s.RepetitionCount,
                IntervalDays = s.IntervalDays, EaseFactor = s.EaseFactor, LapseCount = s.LapseCount, IsOverdue = s.NextReviewAt < now,
            }).ToListAsync(cancellationToken);
        foreach (var item in items)
        {
            item.NextReviewAt = DateTime.SpecifyKind(item.NextReviewAt, DateTimeKind.Utc);
            if (item.LastReviewedAt.HasValue) item.LastReviewedAt = DateTime.SpecifyKind(item.LastReviewedAt.Value, DateTimeKind.Utc);
            item.SecondsOverdue = item.IsOverdue ? (long)(now - item.NextReviewAt).TotalSeconds : 0;
        }
        if (transaction != null) await transaction.CommitAsync(cancellationToken);
        return (items, count);
    }

    public async Task<(List<LearningEvent> Items, int TotalCount)> GetReviewHistoryAsync(int userId, int? questionId,
        DateTime? fromDate, DateTime? toDate, string? rating, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        await using var transaction = await ReadTransactionAsync(cancellationToken);
        var query = _context.LearningEvents.AsNoTracking().Include(e => e.Question)
            .Where(e => e.UserId == userId && (e.Mode == "REVIEW" || e.ReviewMethod == "QUIZ"));
        if (questionId.HasValue) query = query.Where(e => e.QuestionId == questionId);
        if (fromDate.HasValue) query = query.Where(e => e.AnsweredAt >= fromDate);
        if (toDate.HasValue) query = query.Where(e => e.AnsweredAt <= toDate);
        if (rating != null) query = query.Where(e => e.ReviewRating == rating);
        var count = await query.CountAsync(cancellationToken);
        var items = await query.OrderByDescending(e => e.AnsweredAt).ThenByDescending(e => e.Id)
            .Skip(Services.SrsInput.Offset(page, pageSize)).Take(pageSize).ToListAsync(cancellationToken);
        if (transaction != null) await transaction.CommitAsync(cancellationToken);
        return (items, count);
    }

    public Task<int> GetDueCountAsync(int userId, CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        return _context.UserReviewStates
            .Where(s => s.UserId == userId && s.Question != null && s.Question.IsApproved && s.NextReviewAt <= now)
            .CountAsync(cancellationToken);
    }

    public async Task<SrsStatisticsAggregate> GetStatisticsAsync(int userId, CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        var start = now.Date;
        var end = start.AddDays(1);
        await using var transaction = await ReadTransactionAsync(cancellationToken);
        var events = _context.LearningEvents.Where(e => e.UserId == userId && (e.Mode == "REVIEW" || e.ReviewMethod == "QUIZ"));
        var states = _context.UserReviewStates.Where(s => s.UserId == userId && s.Question != null && s.Question.IsApproved);
        var data = await _context.Users.Where(u => u.Id == userId).Select(u => new
        {
            Reviewed = events.Count(), Today = events.Count(e => e.AnsweredAt >= start && e.AnsweredAt < end),
            Correct = events.Count(e => e.Mode != "REVIEW" && e.IsCorrect == true),
            Objective = events.Count(e => e.Mode != "REVIEW" && e.IsCorrect != null), Tracked = states.Count(),
            Due = states.Count(s => s.NextReviewAt <= now), Overdue = states.Count(s => s.NextReviewAt < now),
            Again = events.Count(e => e.ReviewRating == "AGAIN"), Hard = events.Count(e => e.ReviewRating == "HARD"),
            Good = events.Count(e => e.ReviewRating == "GOOD"), Easy = events.Count(e => e.ReviewRating == "EASY"),
        }).SingleOrDefaultAsync(cancellationToken);
        if (transaction != null) await transaction.CommitAsync(cancellationToken);
        if (data == null) return new SrsStatisticsAggregate();
        var ratings = new Dictionary<string, int> { ["AGAIN"] = data.Again, ["HARD"] = data.Hard, ["GOOD"] = data.Good, ["EASY"] = data.Easy };
        return new SrsStatisticsAggregate
        {
            TotalReviewed = data.Reviewed, TotalReviewsToday = data.Today, TotalTrackedQuestions = data.Tracked,
            TotalDue = data.Due, TotalOverdue = data.Overdue, SuccessRate = data.Objective == 0 ? 0 : (double)data.Correct / data.Objective,
            ObjectiveReviewCount = data.Objective, ObjectiveAccuracy = data.Objective == 0 ? null : (double)data.Correct / data.Objective,
            ReviewsByRating = ratings.Where(r => r.Value > 0).ToDictionary(r => r.Key, r => r.Value),
        };
    }
}
