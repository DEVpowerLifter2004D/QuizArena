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
        var eligibleEvents = events.Where(e => !e.SrsProcessedAt.HasValue &&
            e.Mode is "LEARN" or "TEST" or "EXAM" or "SMART_PRACTICE" &&
            (e.IsCorrect == true && e.Outcome == LearningOutcomes.Correct || e.IsCorrect == false && e.Outcome == LearningOutcomes.Incorrect)).ToList();
        if (eligibleEvents.Count == 0) return;
        var questionIds = eligibleEvents.Select(e => e.QuestionId).Distinct().ToArray();
        var eligibleQuestions = await _repository.GetEligibleQuestionIdsAsync(questionIds, cancellationToken);
        var now = DateTime.UtcNow;
        foreach (var group in eligibleEvents.GroupBy(e => e.UserId))
        {
            var states = (await _repository.GetReviewStatesAsync(group.Key, questionIds, cancellationToken)).ToDictionary(s => s.QuestionId);
            foreach (var e in group)
            {
                cancellationToken.ThrowIfCancellationRequested();
                if (e.SrsProcessedAt.HasValue || !eligibleQuestions.Contains(e.QuestionId)) continue;
                if (!states.TryGetValue(e.QuestionId, out var state))
                {
                    state = new UserReviewState { UserId = e.UserId, QuestionId = e.QuestionId, CreatedAt = now };
                    states.Add(e.QuestionId, state);
                    await _repository.AddAsync(state, cancellationToken);
                }
                // No trustworthy response time exists. Correct -> GOOD, incorrect -> AGAIN.
                // This deliberately never infers EASY from a fast guess.
                var quality = e.IsCorrect == true ? 4 : 0;
                var schedule = SM2Scheduler.Compute(state, quality, now);
                state.RepetitionCount = schedule.RepetitionCount; state.IntervalDays = schedule.IntervalDays;
                state.EaseFactor = schedule.EaseFactor; state.LapseCount = schedule.LapseCount;
                state.LastReviewedAt = schedule.LastReviewedAt; state.NextReviewAt = schedule.NextReviewAt; state.UpdatedAt = now;
                e.QualityScore = quality; e.ReviewMethod = "QUIZ"; e.SrsProcessedAt = now;
                // ReviewRating stays null: quiz evidence is objective, never a claimed self-rating.
            }
        }
    }
}
