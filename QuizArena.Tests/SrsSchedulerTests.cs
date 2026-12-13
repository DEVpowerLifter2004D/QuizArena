using QuizArena.Exceptions;
using QuizArena.Models;
using QuizArena.Services;

namespace QuizArena.Tests;

public class SrsSchedulerTests
{
    [Theory]
    [InlineData(0, 1.70)] [InlineData(1, 1.96)] [InlineData(2, 2.18)]
    [InlineData(3, 2.36)] [InlineData(4, 2.50)] [InlineData(5, 2.60)]
    public void AllQualities_HaveExactEase(int quality, double expected) =>
        Assert.Equal((decimal)expected, SM2Scheduler.Compute(null, quality).EaseFactor);

    [Theory]
    [InlineData("AGAIN", 0)] [InlineData(" hard ", 3)] [InlineData("good", 4)] [InlineData("EASY", 5)]
    public void RatingMapping(string rating, int expected) => Assert.Equal(expected, SM2Scheduler.RatingToQuality(rating));

    [Theory]
    [InlineData(-1)] [InlineData(6)] [InlineData(int.MaxValue)]
    public void InvalidQuality_IsRejected(int quality) => Assert.Throws<ValidException>(() => SM2Scheduler.Compute(null, quality));

    [Theory]
    [InlineData(-1, 0, 2.5, 0)] [InlineData(1, 0, 2.5, 0)] [InlineData(0, -1, 2.5, 0)]
    [InlineData(1, 1, 1.2, 0)] [InlineData(0, 0, 100, 0)] [InlineData(0, 0, 2.5, -1)]
    [InlineData(3, 3652059, 2.5, 0)]
    [InlineData(int.MaxValue, 1, 2.5, 0)] [InlineData(0, 0, 2.5, int.MaxValue)]
    public void InvalidStoredState_IsRejected(int repetition, int interval, double ease, int lapse) =>
        Assert.Throws<ConflictException>(() => SM2Scheduler.Compute(new UserReviewState
            { RepetitionCount = repetition, IntervalDays = interval, EaseFactor = (decimal)ease, LapseCount = lapse }, 4));

    [Fact]
    public void Success_Lapse_Minimum_Rounding_AndCap()
    {
        var first = SM2Scheduler.Compute(null, 4);
        Assert.Equal(1, first.IntervalDays);
        var second = SM2Scheduler.Compute(new() { RepetitionCount = 1, IntervalDays = 1 }, 4);
        Assert.Equal(6, second.IntervalDays);
        var rounded = SM2Scheduler.Compute(new() { RepetitionCount = 2, IntervalDays = 6, EaseFactor = 2.36m }, 4);
        Assert.Equal(15, rounded.IntervalDays); // ceiling of 14.16
        var failed = SM2Scheduler.Compute(new() { RepetitionCount = 4, IntervalDays = 20, EaseFactor = 1.3m, LapseCount = 2 }, 0);
        Assert.Equal(0, failed.RepetitionCount); Assert.Equal(1, failed.IntervalDays);
        Assert.Equal(3, failed.LapseCount); Assert.Equal(1.3m, failed.EaseFactor);
        var at = new DateTime(2026, 12, 13, 12, 0, 0, DateTimeKind.Utc);
        var capped = SM2Scheduler.Compute(new() { RepetitionCount = 30, IntervalDays = SM2Scheduler.MaxIntervalDays, EaseFactor = 2.5m }, 5, at);
        Assert.Equal((DateTime.MaxValue.Date - at.Date).Days, capped.IntervalDays);
        Assert.Equal(DateTime.MaxValue.Date, capped.NextReviewAt.Date);
        Assert.Throws<ConflictException>(() => SM2Scheduler.Compute(new() { RepetitionCount = int.MaxValue - 1, IntervalDays = 1 }, 4));
        Assert.Throws<ConflictException>(() => SM2Scheduler.Compute(new() { LapseCount = int.MaxValue - 1 }, 0));
    }

    [Fact]
    public void DatesAreUtc_AndDateOverflowCannotBePersisted()
    {
        var now = new DateTime(2026, 12, 13, 23, 30, 0, DateTimeKind.Utc);
        var result = SM2Scheduler.Compute(null, 4, now);
        Assert.Equal(now.AddDays(1), result.NextReviewAt); Assert.Equal(DateTimeKind.Utc, result.NextReviewAt.Kind);
        Assert.Throws<ValidException>(() => SM2Scheduler.Compute(null, 4, DateTime.SpecifyKind(now, DateTimeKind.Unspecified)));
        Assert.Throws<ValidException>(() => SM2Scheduler.Compute(null, 4, DateTime.SpecifyKind(DateTime.MaxValue, DateTimeKind.Utc)));
        var nearLimit = DateTime.SpecifyKind(DateTime.MaxValue.Date.AddDays(-1), DateTimeKind.Utc);
        Assert.Equal(DateTime.MaxValue.Date, SM2Scheduler.Compute(new() { RepetitionCount = 1, IntervalDays = 1 }, 4, nearLimit).NextReviewAt.Date);
    }
}
