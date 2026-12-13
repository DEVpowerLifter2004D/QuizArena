using QuizArena.Models;
using QuizArena.Exceptions;

namespace QuizArena.Services
{
    
    public static class SM2Scheduler
    {
        private const decimal MinEaseFactor = 1.3m;
        private const decimal DefaultEaseFactor = 2.5m;
        // Absolute capacity of DateTime, not an arbitrary product recall horizon.
        public const int MaxIntervalDays = 3652058;

        /// <summary>Maps client rating to SM-2 quality (0..5).</summary>
        public static int RatingToQuality(string rating)
        {
            var r = (rating ?? string.Empty).Trim().ToUpperInvariant();
            return r switch
            {
                "AGAIN" => 0,
                "HARD" => 3,
                "GOOD" => 4,
                "EASY" => 5,
                _ => throw new KeyNotFoundException($"Invalid rating '{rating}'. Allowed: AGAIN, HARD, GOOD, EASY.")
            };
        }
        public static Sm2Result Compute(UserReviewState? current, int quality, DateTime? reviewedAt = null)
        {
            if (quality is < 0 or > 5) throw new ValidException("Quality must be between 0 and 5.");
            var now = reviewedAt ?? DateTime.UtcNow;
            if (now.Kind != DateTimeKind.Utc || now.Date >= DateTime.MaxValue.Date)
                throw new ValidException("Review time must be UTC and within the supported date range.");
            var remainingCalendarDays = (DateTime.MaxValue.Date - now.Date).Days;

            var state = current ?? new UserReviewState
            {
                RepetitionCount = 0,
                IntervalDays = 0,
                EaseFactor = DefaultEaseFactor,
                LapseCount = 0,
            };

            if (state.RepetitionCount < 0 || state.RepetitionCount == int.MaxValue || state.LapseCount < 0 ||
                state.LapseCount == int.MaxValue || state.IntervalDays < 0 || state.IntervalDays > MaxIntervalDays ||
                state.EaseFactor < MinEaseFactor || state.EaseFactor > 99.99m ||
                (state.RepetitionCount > 0 && state.IntervalDays == 0))
                throw new ConflictException("Stored review scheduling state is invalid. Please contact support.");
            if (quality >= 3 && state.RepetitionCount == int.MaxValue - 1 || quality < 3 && state.LapseCount == int.MaxValue - 1)
                throw new ConflictException("Review scheduling counter capacity has been reached.");

            int nextRepetition = state.RepetitionCount;
            int nextInterval;
            int nextLapse = state.LapseCount;
            decimal nextEase = state.EaseFactor;

            if (quality < 3)
            {
                // Lapse: reset repetition, count lapse, restart interval at 1 day.
                nextRepetition = 0;
                nextLapse = state.LapseCount + 1;
                nextInterval = 1;
            }
            else
            {
                // Success: advance repetition.
                nextRepetition = state.RepetitionCount + 1;

                if (nextRepetition == 1)
                    nextInterval = 1;
                else if (nextRepetition == 2)
                    nextInterval = 6;
                else
                    nextInterval = (int)Math.Min(remainingCalendarDays, Math.Ceiling(state.IntervalDays * state.EaseFactor));

                // Standard SM-2 ease factor update.
            }

            var difference = 5 - quality;
            var efDelta = 0.1m - difference * (0.08m + difference * 0.02m);
            nextEase = Math.Clamp(state.EaseFactor + efDelta, MinEaseFactor, 99.99m);
            nextInterval = Math.Min(nextInterval, remainingCalendarDays);

            var nextReview = now.AddDays(nextInterval);

            return new Sm2Result
            {
                Quality = quality,
                RepetitionCount = nextRepetition,
                IntervalDays = nextInterval,
                EaseFactor = nextEase,
                LapseCount = nextLapse,
                LastReviewedAt = now,
                NextReviewAt = nextReview,
            };
        }

        public sealed record Sm2Result
        {
            public int Quality { get; init; }
            public int RepetitionCount { get; init; }
            public int IntervalDays { get; init; }
            public decimal EaseFactor { get; init; }
            public int LapseCount { get; init; }
            public DateTime LastReviewedAt { get; init; }
            public DateTime NextReviewAt { get; init; }
        }
    }
}
