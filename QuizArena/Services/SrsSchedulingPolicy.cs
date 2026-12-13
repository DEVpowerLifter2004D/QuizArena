using QuizArena.Exceptions;
using QuizArena.Models;

namespace QuizArena.Services;

public static class SrsSchedulingPolicy
{
    public const string Applied = "APPLIED";
    public const string EarlySuccess = "EARLY_SUCCESS";
    public const string EarlyLapse = "EARLY_LAPSE_UNCHANGED";
    public const string Ineligible = "INELIGIBLE";
    public sealed record Decision(SM2Scheduler.Sm2Result Schedule, string Outcome, bool Applied);

    public static Decision Evaluate(UserReviewState? state, int quality, DateTime now)
    {
        if (quality is < 0 or > 5 || now.Kind != DateTimeKind.Utc || now.Date >= DateTime.MaxValue.Date)
            throw new ValidException("Valid quality and supported UTC review time are required.");
        SM2Scheduler.ValidateState(state);
        if (state != null && now < state.NextReviewAt &&
            (quality >= 3 || state.RepetitionCount == 0))
            return new(new SM2Scheduler.Sm2Result
            {
                Quality = quality, RepetitionCount = state.RepetitionCount, IntervalDays = state.IntervalDays,
                EaseFactor = state.EaseFactor, LapseCount = state.LapseCount,
                LastReviewedAt = state.LastReviewedAt.HasValue ? DateTime.SpecifyKind(state.LastReviewedAt.Value, DateTimeKind.Utc) : null,
                NextReviewAt = DateTime.SpecifyKind(state.NextReviewAt, DateTimeKind.Utc),
            }, quality >= 3 ? EarlySuccess : EarlyLapse, false);
        return new(SM2Scheduler.Compute(state, quality, now), Applied, true);
    }

    public static void Apply(UserReviewState state, Decision decision, DateTime now)
    {
        if (!decision.Applied) return;
        var s = decision.Schedule;
        state.RepetitionCount = s.RepetitionCount; state.IntervalDays = s.IntervalDays;
        state.EaseFactor = s.EaseFactor; state.LapseCount = s.LapseCount;
        state.LastReviewedAt = s.LastReviewedAt; state.NextReviewAt = s.NextReviewAt; state.UpdatedAt = now;
    }
}
