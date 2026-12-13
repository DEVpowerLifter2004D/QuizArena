using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Services;

/// <summary>Scheduling projection of the SAME graded event; never creates an answer/session/event or saves.</summary>
public class QuizReviewService : IQuizReviewService
{
    private readonly ISrsRepository _repository;
    public QuizReviewService(ISrsRepository repository) => _repository = repository;

    public async Task StageAsync(IReadOnlyList<LearningEvent> events, CancellationToken cancellationToken = default)
    {
        // Legacy persisted events with no sequence/receipt are never backfilled.
        var pending = LearningEventOrder.Order(events.Where(e => !e.SrsProcessedAt.HasValue &&
            (e.Id <= 0 || e.SessionSequence.HasValue))).ToList();
        var eligibleEvents = pending.Where(e => (e.Mode is "LEARN" or "TEST" or "EXAM" or "SMART_PRACTICE") &&
            e.ReviewRating == null && (e.ReviewMethod == null || e.ReviewMethod == "QUIZ") &&
            (e.IsCorrect == true && e.Outcome == LearningOutcomes.Correct || e.IsCorrect == false && e.Outcome == LearningOutcomes.Incorrect)).ToList();
        foreach (var e in pending.Except(eligibleEvents))
        { e.SrsProcessedAt = e.AnsweredAt; e.SrsResult = SrsSchedulingPolicy.Ineligible; }
        if (eligibleEvents.Count == 0) return;
        var questionIds = eligibleEvents.Select(e => e.QuestionId).Distinct().ToArray();
        var eligibleQuestions = await _repository.GetEligibleQuestionIdsAsync(questionIds, cancellationToken);
        foreach (var group in eligibleEvents.GroupBy(e => e.UserId))
        {
            var states = (await _repository.GetReviewStatesAsync(group.Key, questionIds, cancellationToken)).ToDictionary(s => s.QuestionId);
            foreach (var e in group)
            {
                cancellationToken.ThrowIfCancellationRequested();
                var now = DateTime.SpecifyKind(e.AnsweredAt, DateTimeKind.Utc);
                if (e.SrsProcessedAt.HasValue) continue;
                e.SrsProcessedAt = now;
                if (!eligibleQuestions.Contains(e.QuestionId))
                { e.SrsResult = SrsSchedulingPolicy.Ineligible; continue; }
                var isNew = !states.TryGetValue(e.QuestionId, out var state);
                if (isNew)
                {
                    state = new UserReviewState { UserId = e.UserId, QuestionId = e.QuestionId, CreatedAt = now };
                    states.Add(e.QuestionId, state);
                    await _repository.AddAsync(state, cancellationToken);
                }
                // No trustworthy response time exists. Correct -> GOOD, incorrect -> AGAIN.
                // This deliberately never infers EASY from a fast guess.
                var quality = e.IsCorrect == true ? 4 : 0;
                var decision = SrsSchedulingPolicy.Evaluate(isNew ? null : state, quality, now);
                SrsSchedulingPolicy.Apply(state!, decision, now);
                e.QualityScore = quality; e.ReviewMethod = "QUIZ"; e.SrsResult = decision.Outcome;
                // ReviewRating stays null: quiz evidence is objective, never a claimed self-rating.
            }
        }
    }
}
