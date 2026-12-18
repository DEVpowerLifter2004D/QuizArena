using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;

namespace QuizArena.Services
{
    /// <summary>
    /// Builds the Learning Analytics dashboard from persisted canonical answers.
    ///
    /// Canonical rules (analytics-only, no behavior changes elsewhere):
    ///   - Study: only StudyAnswer rows with AttemptNo = 1 (retries never inflate totals).
    ///   - AI Battle: one row per battle question (writers dedupe by QuestionIndex).
    ///   - QuickMatch: answers from Finished matches only. Arena: answers from Finished rooms only.
    ///   - Sources are disjoint tables — no double counting.
    ///   - studyMinutes = elapsed session/match/room wall-time (SUM(DurationSeconds),
    ///     match FinishedAt-StartedAt, room EndedAt-StartedAt); per-answer TimeSpent is only
    ///     a fallback when no valid wall-time exists.
    ///   - Accuracy is always correct/total (weighted), never an average of averages.
    ///   - Trends compare the current window with the previous equal-length window; 0 = neutral.
    ///   - Streaks derive from active dates only — User.*Streak counters are never used or changed.
    ///   - NOVA insights are rule-based and deterministic. No LLM calls.
    ///
    /// Performance: AsNoTracking + IQueryable, server-side filtering/grouping, no N+1.
    /// Only the requesting user's rows inside the needed windows are read.
    /// </summary>
    public class AnalyticsService : IAnalyticsService
    {
        private static readonly IReadOnlySet<string> Ranges =
            new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "7d", "30d", "3m" };

        private static readonly IReadOnlySet<string> Modes =
            new HashSet<string>(StringComparer.Ordinal) { "ALL", "LEARN", "TEST", "EXAM", "AI_BATTLE" };

        private const int CalendarDays = 84;
        private const int StreakLookbackDays = 730;
        private const int QuickMatchMinutesCap = 3600;
        private const int RoomMinutesCap = 12 * 3600;

        private static readonly string[] MonthAbbrev =
            { "", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec" };

        private readonly AppDbContext _context;

        public AnalyticsService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<AnalyticsResponseDto> GetAnalyticsAsync(int userId, string? range, string? mode)
        {
            range = (range ?? "7d").Trim().ToLowerInvariant();
            mode = (mode ?? "ALL").Trim().ToUpperInvariant();
            if (!Ranges.Contains(range))
                throw new ValidException($"Invalid range '{range}'. Allowed: 7d, 30d, 3m.");
            if (!Modes.Contains(mode))
                throw new ValidException($"Invalid mode '{mode}'. Allowed: ALL, LEARN, TEST, EXAM, AI_BATTLE.");

            int days = range == "7d" ? 7 : range == "30d" ? 30 : 90;
            var today = DateTime.UtcNow.Date;
            var tomorrow = today.AddDays(1);
            var rangeStart = today.AddDays(-(days - 1)); // inclusive; `days` days ending today
            var prevStart = rangeStart.AddDays(-days);   // previous comparable window
            var calStart = today.AddDays(-(CalendarDays - 1));
            var streakFrom = today.AddDays(-StreakLookbackDays);

            bool useStudy = mode == "ALL" || mode == "LEARN" || mode == "TEST" || mode == "EXAM";
            bool useAi = mode == "ALL" || mode == "AI_BATTLE";
            bool useQm = mode == "ALL";
            bool useArena = mode == "ALL";

            // ── Canonical answer streams (server-side grouped) ──
            var study = useStudy ? await FetchStudyAsync(userId, mode, prevStart, tomorrow) : StreamData.Empty;
            var ai = useAi ? await FetchAiAsync(userId, prevStart, tomorrow) : StreamData.Empty;
            var qm = useQm ? await FetchQuickMatchAsync(userId, prevStart, tomorrow) : StreamData.Empty;
            var arena = useArena ? await FetchArenaAsync(userId, prevStart, tomorrow) : StreamData.Empty;
            var streams = new[] { study, ai, qm, arena };

            // ── Overview (current vs previous window) ──
            var cur = AggregateWindow(streams, rangeStart, tomorrow);
            var prev = AggregateWindow(streams, prevStart, rangeStart);
            var overview = new AnalyticsOverviewDto
            {
                QuestionsAnswered = cur.Questions,
                Accuracy = Pct(cur.Correct, cur.Questions),
                StudyMinutes = (int)Math.Round(cur.Seconds / 60.0),
                BestStreak = LongestRun(BuildDayMap(streams, rangeStart, tomorrow)),
                AccuracyDelta = Pct(cur.Correct, cur.Questions) - Pct(prev.Correct, prev.Questions),
                QuestionsDelta = PercentChange(cur.Questions, prev.Questions),
                StudyDelta = PercentChange((int)Math.Round(cur.Seconds / 60.0), (int)Math.Round(prev.Seconds / 60.0)),
            };

            // ── Performance ──
            // Short ranges keep daily points. Longer ranges aggregate complete weeks
            // so the chart stays readable; weekly accuracy is recalculated from the
            // week's total correct/total answers, never averaged from daily percentages.
            var performance = new List<PerformancePointDto>();
            if (days > 30)
            {
                var buckets = new List<(DateTime Start, DateTime End)>();
                var bucketEnd = tomorrow;
                while (bucketEnd > rangeStart)
                {
                    var start = bucketEnd.AddDays(-7);
                    if (start < rangeStart) start = rangeStart;
                    buckets.Add((start, bucketEnd));
                    bucketEnd = start;
                }
                buckets.Reverse();

                foreach (var (start, end) in buckets)
                {
                    var q = 0;
                    var c = 0;
                    for (var d = start; d < end; d = d.AddDays(1))
                    {
                        var (dayQuestions, dayCorrect) = SumDay(streams, d);
                        q += dayQuestions;
                        c += dayCorrect;
                    }
                    performance.Add(new PerformancePointDto
                    {
                        Date = DayStr(start),
                        Label = MonthDayStr(start),
                        Accuracy = Pct(c, q),
                        Questions = q,
                        Granularity = "week",
                    });
                }
            }
            else
            {
                for (var d = rangeStart; d < tomorrow; d = d.AddDays(1))
                {
                    var (q, c) = SumDay(streams, d);
                    performance.Add(new PerformancePointDto
                    {
                        Date = DayStr(d),
                        Label = days == 7 ? WeekdayStr(d) : MonthDayStr(d),
                        Accuracy = Pct(c, q),
                        Questions = q,
                    });
                }
            }

            // ── Topics (current window; trend vs previous window) ──
            var curTopics = AggregateTopics(streams, rangeStart, tomorrow);
            var prevTopics = AggregateTopics(streams, prevStart, rangeStart);
            var catIds = curTopics.Keys.Union(prevTopics.Keys).Where(id => id.HasValue).Select(id => id!.Value).Distinct().ToList();
            var catNames = catIds.Count == 0
                ? new Dictionary<int, string>()
                : await _context.Categories.AsNoTracking()
                    .Where(c => catIds.Contains(c.Id))
                    .ToDictionaryAsync(c => c.Id, c => c.Name);

            var topicRows = new List<(TopicPerformanceDto Row, int PrevAcc)>();
            foreach (var (catId, tq, tc) in curTopics.Values)
            {
                if (!catId.HasValue || !catNames.TryGetValue(catId.Value, out var name))
                    continue; // AI Custom battles have no category — counted in totals, never faked into topics
                prevTopics.TryGetValue(catId, out var prevBucket);
                int prevQ = prevBucket?.Questions ?? 0;
                int prevC = prevBucket?.Correct ?? 0;
                var acc = Pct(tc, tq);
                var prevAcc = Pct(prevC, prevQ);
                topicRows.Add((new TopicPerformanceDto
                {
                    Topic = name,
                    Accuracy = acc,
                    Questions = tq,
                    Correct = tc,
                    Wrong = tq - tc,
                    Trend = prevQ > 0 ? acc - prevAcc : 0,
                }, prevAcc));
            }
            var strongTopics = topicRows.Where(t => t.Row.Accuracy >= 70).OrderByDescending(t => t.Row.Accuracy).Select(t => t.Row).ToList();
            var weakTopics = topicRows.Where(t => t.Row.Accuracy < 70).OrderBy(t => t.Row.Accuracy).Select(t => t.Row).ToList();

            // ── Recommended focus sub-topic: QuizSet with most wrong answers in the weakest topic ──
            string focusSub = "General review";
            if (weakTopics.Count > 0)
            {
                var weakestMatch = curTopics.FirstOrDefault(kv => kv.Value.CategoryId.HasValue && catNames.TryGetValue(kv.Value.CategoryId!.Value, out var n) && n == weakTopics[0].Topic);
                var weakestId = weakestMatch.Key;
                var setWrong = AggregateSetWrong(streams, rangeStart, tomorrow, weakestId);
                var topSet = setWrong.Where(kv => kv.Key.HasValue).OrderByDescending(kv => kv.Value).FirstOrDefault();
                if (topSet.Key.HasValue)
                {
                    var setTitle = await _context.QuizSets.AsNoTracking()
                        .Where(s => s.Id == topSet.Key.Value)
                        .Select(s => s.Title)
                        .FirstOrDefaultAsync();
                    if (!string.IsNullOrWhiteSpace(setTitle))
                        focusSub = setTitle!;
                }
            }

            // ── Calendar (fixed 84-day window) ──
            var activities = new List<StudyActivityDto>();
            for (var d = calStart; d < tomorrow; d = d.AddDays(1))
            {
                var (q, c) = SumDay(streams, d);
                var secs = SumMinutes(streams, d);
                activities.Add(new StudyActivityDto
                {
                    Date = DayStr(d),
                    Weekday = WeekdayStr(d),
                    Day = d.Day,
                    Month = MonthDayStr(d),
                    Questions = q,
                    StudyMinutes = (int)Math.Round(secs / 60.0),
                    Accuracy = Pct(c, q),
                    Level = q <= 0 ? 0 : q < 6 ? 1 : q < 14 ? 2 : q < 26 ? 3 : 4,
                });
            }

            // ── Streaks from active dates (bounded lookback, mode-filtered) ──
            var activeDates = await FetchActiveDatesAsync(userId, mode, useStudy, useAi, useQm, useArena, streakFrom, tomorrow);
            int streak = 0;
            for (var d = today; activeDates.Contains(d); d = d.AddDays(-1))
                streak++;

            // ── NOVA insights (rule-based, deterministic, real data only) ──
            var insights = new List<NovaInsightDto>
            {
                new()
                {
                    Title = "Momentum",
                    Description = overview.AccuracyDelta > 0
                        ? $"You've improved {overview.AccuracyDelta} points recently."
                        : overview.AccuracyDelta < 0
                            ? $"Your accuracy dipped {Math.Abs(overview.AccuracyDelta)} points recently."
                            : "Your accuracy is steady — push for a new personal best.",
                },
            };
            if (strongTopics.Count > 0)
                insights.Add(new NovaInsightDto { Title = "Strongest area", Description = $"Your strongest area is {strongTopics[0].Topic}." });
            if (weakTopics.Count > 0)
                insights.Add(new NovaInsightDto { Title = "Focus area", Description = $"You repeatedly miss {weakTopics[0].Topic} questions." });
            insights.Add(new NovaInsightDto
            {
                Title = "Consistency",
                Description = streak > 0
                    ? $"{streak}-day streak — keep the rhythm."
                    : activeDates.Count > 0
                        ? $"{activeDates.Count} active days in the lookback — short sessions add up."
                        : "Complete a session to start your streak.",
            });

            // ── Next actions (1–3 cards; every CTA routes to the existing /quiz-sets) ──
            var nextActions = new List<NextActionDto>();
            if (weakTopics.Count > 0)
            {
                var w = weakTopics[0];
                nextActions.Add(new NextActionDto
                {
                    Topic = w.Topic.ToUpperInvariant(),
                    Accuracy = w.Accuracy,
                    Detail = $"{w.Wrong} recent mistakes — you may need more practice with {focusSub}.",
                    Cta = "START PRACTICE",
                });
                if (weakTopics.Count > 1)
                {
                    var second = weakTopics[1];
                    nextActions.Add(new NextActionDto
                    {
                        Topic = second.Topic.ToUpperInvariant(),
                        Accuracy = second.Accuracy,
                        Detail = "Review your recent mistakes to lock in the basics.",
                        Cta = "REVIEW MISTAKES",
                    });
                }
            }
            if (streak >= 3)
            {
                nextActions.Add(new NextActionDto
                {
                    Topic = "STREAK ALIVE",
                    Accuracy = streak,
                    Detail = $"{streak}-day streak — one quiz today keeps it alive.",
                    Cta = "KEEP THE STREAK ALIVE",
                });
            }

            return new AnalyticsResponseDto
            {
                Overview = overview,
                Performance = performance,
                StrongTopics = strongTopics,
                WeakTopics = weakTopics,
                Activities = activities,
                Streak = streak,
                Insights = insights,
                RecommendedFocus = weakTopics.Count > 0
                    ? new RecommendedFocusDto { Topic = weakTopics[0].Topic, SubTopic = focusSub }
                    : new RecommendedFocusDto { Topic = string.Empty, SubTopic = string.Empty },
                NextActions = nextActions,
            };
        }

        // ══ Source fetchers (server-side grouped, AsNoTracking) ══

        private sealed record DayAgg(DateTime Date, int Questions, int Correct);
        private sealed record TopicAgg(DateTime Date, int? CategoryId, int? QuizSetId, int Questions, int Correct);
        private sealed record DaySecs(DateTime Date, int Seconds);

        private sealed class StreamData
        {
            public List<DayAgg> Days { get; init; } = new();
            public List<TopicAgg> Topics { get; init; } = new();
            public List<DaySecs> Minutes { get; init; } = new();
            public static readonly StreamData Empty = new();
        }

        private async Task<StreamData> FetchStudyAsync(int userId, string mode, DateTime fromDate, DateTime toDate)
        {
            var answers = _context.StudyAnswers.AsNoTracking();
            var sessions = _context.StudySessions.AsNoTracking();
            var baseQuery = from a in answers
                            join s in sessions on a.SessionId equals s.Id
                            where s.UserId == userId && (mode == "ALL" || s.Mode == mode)
                                && a.AttemptNo == 1 && a.IsCorrect != null
                                && a.AnsweredAt >= fromDate && a.AnsweredAt < toDate
                            select new { a, s };
            return new StreamData
            {
                Days = await (from x in baseQuery
                              group x by x.a.AnsweredAt.Date into g
                              select new DayAgg(g.Key, g.Count(), g.Count(v => v.a.IsCorrect == true))).ToListAsync(),
                Topics = await (from x in baseQuery
                                join q in _context.Questions.AsNoTracking() on x.a.QuestionId equals q.Id
                                // Topic = the question's own category (skill precision); fall back to the
                                // session's category when the question itself is uncategorized.
                                group x by new { CategoryId = q.CategoryId ?? x.s.CategoryId, x.s.QuizSetId, Date = x.a.AnsweredAt.Date } into g
                                select new TopicAgg(g.Key.Date, g.Key.CategoryId, g.Key.QuizSetId, g.Count(), g.Count(v => v.a.IsCorrect == true))).ToListAsync(),
                Minutes = await (from s in sessions
                                 where s.UserId == userId && (mode == "ALL" || s.Mode == mode)
                                    && s.FinishedAt >= fromDate && s.FinishedAt < toDate
                                 group s by s.FinishedAt.Date into g
                                 select new DaySecs(g.Key, g.Sum(v => v.DurationSeconds))).ToListAsync(),
            };
        }

        private async Task<StreamData> FetchAiAsync(int userId, DateTime fromDate, DateTime toDate)
        {
            var answers = _context.AiBattleAnswers.AsNoTracking();
            var battles = _context.AiBattles.AsNoTracking();
            var baseQuery = from ans in answers
                            join b in battles on ans.BattleId equals b.Id
                            where b.UserId == userId
                                && ans.AnsweredAt >= fromDate && ans.AnsweredAt < toDate
                            select new { ans, b };
            return new StreamData
            {
                Days = await (from x in baseQuery
                              group x by x.ans.AnsweredAt.Date into g
                              select new DayAgg(g.Key, g.Count(), g.Count(v => v.ans.IsCorrect))).ToListAsync(),
                Topics = await (from x in baseQuery
                                group x by new { x.b.CategoryId, x.b.QuizSetId, Date = x.ans.AnsweredAt.Date } into g
                                select new TopicAgg(g.Key.Date, g.Key.CategoryId, g.Key.QuizSetId, g.Count(), g.Count(v => v.ans.IsCorrect))).ToListAsync(),
                Minutes = await (from b in battles
                                 where b.UserId == userId && b.FinishedAt >= fromDate && b.FinishedAt < toDate
                                 group b by b.FinishedAt.Date into g
                                 select new DaySecs(g.Key, g.Sum(v => v.DurationSeconds))).ToListAsync(),
            };
        }

        private async Task<StreamData> FetchQuickMatchAsync(int userId, DateTime fromDate, DateTime toDate)
        {
            var answers = _context.QuickMatchAnswers.AsNoTracking();
            var matches = _context.QuickMatchMatches.AsNoTracking();
            var matchQuestions = _context.QuickMatchMatchQuestions.AsNoTracking();
            var questions = _context.Questions.AsNoTracking();

            var baseQuery = from ans in answers
                            join m in matches on ans.MatchId equals m.Id
                            where ans.UserId == userId && m.Status == "Finished"
                                && (m.PlayerAId == userId || m.PlayerBId == userId)
                                && ans.AnsweredAt >= fromDate && ans.AnsweredAt < toDate
                            select new { ans, m };
            var days = await (from x in baseQuery
                              group x by x.ans.AnsweredAt.Date into g
                              select new DayAgg(g.Key, g.Count(), g.Count(v => v.ans.IsCorrect))).ToListAsync();
            var topics = await (from x in baseQuery
                                join mq in matchQuestions on x.ans.MatchQuestionId equals mq.Id
                                join q in questions on mq.QuestionId equals q.Id
                                group x by new { CategoryId = (int?)x.m.TopicId, QuizSetId = q.QuizSetId, Date = x.ans.AnsweredAt.Date } into g
                                select new TopicAgg(g.Key.Date, g.Key.CategoryId, g.Key.QuizSetId, g.Count(), g.Count(v => v.ans.IsCorrect))).ToListAsync();

            // Minutes: per-match wall-time when valid, else per-answer ResponseTime fallback.
            // Validity is decided in memory (no TimeSpan SQL translation); only ranged rows are read.
            var matchIds = await (from x in baseQuery select x.m.Id).Distinct().ToListAsync();
            var spans = new List<DaySecs>();
            var invalidMatchIds = new List<Guid>();
            if (matchIds.Count > 0)
            {
                var matchRows = await _context.QuickMatchMatches.AsNoTracking()
                    .Where(m => matchIds.Contains(m.Id))
                    .Select(m => new { m.Id, m.StartedAt, m.FinishedAt })
                    .ToListAsync();
                foreach (var r in matchRows)
                {
                    if (r.FinishedAt.HasValue && r.FinishedAt.Value > r.StartedAt)
                    {
                        var secs = (int)(r.FinishedAt.Value - r.StartedAt).TotalSeconds;
                        if (secs > 0 && secs <= QuickMatchMinutesCap)
                        {
                            spans.Add(new DaySecs(r.FinishedAt.Value.Date, secs));
                            continue;
                        }
                    }
                    invalidMatchIds.Add(r.Id);
                }
            }
            var fallback = invalidMatchIds.Count == 0
                ? new List<DaySecs>()
                : await (from x in baseQuery
                         where invalidMatchIds.Contains(x.m.Id)
                         group x by x.ans.AnsweredAt.Date into g
                         select new DaySecs(g.Key, g.Sum(v => v.ans.ResponseTime))).ToListAsync();
            return new StreamData { Days = days, Topics = topics, Minutes = spans.Concat(fallback).ToList() };
        }

        private async Task<StreamData> FetchArenaAsync(int userId, DateTime fromDate, DateTime toDate)
        {
            var answers = _context.PlayerAnswers.AsNoTracking();
            var rooms = _context.Rooms.AsNoTracking();
            var questions = _context.Questions.AsNoTracking();

            var baseQuery = from pa in answers
                            join r in rooms on pa.RoomId equals r.Id
                            where pa.UserId == userId && r.Status == "Finished"
                                && pa.AnsweredAt >= fromDate && pa.AnsweredAt < toDate
                            select new { pa, r };
            var days = await (from x in baseQuery
                              group x by x.pa.AnsweredAt.Date into g
                              select new DayAgg(g.Key, g.Count(), g.Count(v => v.pa.IsCorrect))).ToListAsync();
            var topics = await (from x in baseQuery
                                join q in questions on x.pa.QuestionId equals q.Id
                                group x by new { CategoryId = q.CategoryId, QuizSetId = q.QuizSetId, Date = x.pa.AnsweredAt.Date } into g
                                select new TopicAgg(g.Key.Date, g.Key.CategoryId, g.Key.QuizSetId, g.Count(), g.Count(v => v.pa.IsCorrect))).ToListAsync();

            // Minutes: per-room wall-time when valid, else per-answer TimeSpent fallback.
            var roomIds = await (from x in baseQuery select x.r.Id).Distinct().ToListAsync();
            var spans = new List<DaySecs>();
            var invalidRoomIds = new List<int>();
            if (roomIds.Count > 0)
            {
                var roomRows = await _context.Rooms.AsNoTracking()
                    .Where(r => roomIds.Contains(r.Id))
                    .Select(r => new { r.Id, r.StartedAt, r.EndedAt })
                    .ToListAsync();
                foreach (var r in roomRows)
                {
                    if (r.StartedAt.HasValue && r.EndedAt.HasValue && r.EndedAt.Value > r.StartedAt.Value)
                    {
                        var secs = (int)(r.EndedAt.Value - r.StartedAt.Value).TotalSeconds;
                        if (secs > 0 && secs <= RoomMinutesCap)
                        {
                            spans.Add(new DaySecs(r.EndedAt.Value.Date, secs));
                            continue;
                        }
                    }
                    invalidRoomIds.Add(r.Id);
                }
            }
            var fallback = invalidRoomIds.Count == 0
                ? new List<DaySecs>()
                : await (from x in baseQuery
                         where invalidRoomIds.Contains(x.r.Id)
                         group x by x.pa.AnsweredAt.Date into g
                         select new DaySecs(g.Key, g.Sum(v => v.pa.TimeSpent))).ToListAsync();
            return new StreamData { Days = days, Topics = topics, Minutes = spans.Concat(fallback).ToList() };
        }

        private async Task<HashSet<DateTime>> FetchActiveDatesAsync(
            int userId, string mode, bool useStudy, bool useAi, bool useQm, bool useArena,
            DateTime fromDate, DateTime toDate)
        {
            var dates = new HashSet<DateTime>();
            if (useStudy)
            {
                var d = await (from a in _context.StudyAnswers.AsNoTracking()
                               join s in _context.StudySessions.AsNoTracking() on a.SessionId equals s.Id
                               where s.UserId == userId && (mode == "ALL" || s.Mode == mode)
                                   && a.AttemptNo == 1 && a.IsCorrect != null
                                   && a.AnsweredAt >= fromDate && a.AnsweredAt < toDate
                               select a.AnsweredAt.Date).Distinct().ToListAsync();
                foreach (var x in d) dates.Add(x);
            }
            if (useAi)
            {
                var d = await (from ans in _context.AiBattleAnswers.AsNoTracking()
                               join b in _context.AiBattles.AsNoTracking() on ans.BattleId equals b.Id
                               where b.UserId == userId && ans.AnsweredAt >= fromDate && ans.AnsweredAt < toDate
                               select ans.AnsweredAt.Date).Distinct().ToListAsync();
                foreach (var x in d) dates.Add(x);
            }
            if (useQm)
            {
                var d = await (from ans in _context.QuickMatchAnswers.AsNoTracking()
                               join m in _context.QuickMatchMatches.AsNoTracking() on ans.MatchId equals m.Id
                               where ans.UserId == userId && m.Status == "Finished"
                                   && (m.PlayerAId == userId || m.PlayerBId == userId)
                                   && ans.AnsweredAt >= fromDate && ans.AnsweredAt < toDate
                               select ans.AnsweredAt.Date).Distinct().ToListAsync();
                foreach (var x in d) dates.Add(x);
            }
            if (useArena)
            {
                var d = await (from pa in _context.PlayerAnswers.AsNoTracking()
                               join r in _context.Rooms.AsNoTracking() on pa.RoomId equals r.Id
                               where pa.UserId == userId && r.Status == "Finished"
                                   && pa.AnsweredAt >= fromDate && pa.AnsweredAt < toDate
                               select pa.AnsweredAt.Date).Distinct().ToListAsync();
                foreach (var x in d) dates.Add(x);
            }
            return dates;
        }

        // ══ In-memory combine (small bounded sets) ══

        private sealed record WindowTotal(int Questions, int Correct, double Seconds);

        private static WindowTotal AggregateWindow(StreamData[] streams, DateTime fromDate, DateTime toDate)
        {
            int q = 0, c = 0;
            double s = 0;
            foreach (var st in streams)
            {
                q += st.Days.Where(d => d.Date >= fromDate && d.Date < toDate).Sum(d => d.Questions);
                c += st.Days.Where(d => d.Date >= fromDate && d.Date < toDate).Sum(d => d.Correct);
                s += st.Minutes.Where(m => m.Date >= fromDate && m.Date < toDate).Sum(m => (double)m.Seconds);
            }
            return new WindowTotal(q, c, s);
        }

        private static (int Questions, int Correct) SumDay(StreamData[] streams, DateTime date)
        {
            int q = 0, c = 0;
            foreach (var st in streams)
                foreach (var d in st.Days)
                    if (d.Date == date) { q += d.Questions; c += d.Correct; }
            return (q, c);
        }

        private static double SumMinutes(StreamData[] streams, DateTime date)
        {
            double s = 0;
            foreach (var st in streams)
                foreach (var m in st.Minutes)
                    if (m.Date == date) s += m.Seconds;
            return s;
        }

        private sealed record TopicBucket(int? CategoryId, int Questions, int Correct);

        private static Dictionary<int?, TopicBucket> AggregateTopics(StreamData[] streams, DateTime fromDate, DateTime toDate)
        {
            var map = new Dictionary<int?, TopicBucket>();
            foreach (var st in streams)
                foreach (var t in st.Topics)
                {
                    if (t.Date < fromDate || t.Date >= toDate || !t.CategoryId.HasValue)
                        continue;
                    if (!map.TryGetValue(t.CategoryId, out var b))
                        b = new TopicBucket(t.CategoryId, 0, 0);
                    map[t.CategoryId] = b with { Questions = b.Questions + t.Questions, Correct = b.Correct + t.Correct };
                }
            return map;
        }

        private static Dictionary<int?, int> AggregateSetWrong(StreamData[] streams, DateTime fromDate, DateTime toDate, int? categoryId)
        {
            var map = new Dictionary<int?, int>();
            foreach (var st in streams)
                foreach (var t in st.Topics)
                {
                    if (t.Date < fromDate || t.Date >= toDate || t.CategoryId != categoryId)
                        continue;
                    // Questions created directly in the editor can have no quiz set.
                    // A null dictionary key throws, so those rows never name a focus set.
                    if (!t.QuizSetId.HasValue)
                        continue;
                    int wrong = t.Questions - t.Correct;
                    map[t.QuizSetId] = map.TryGetValue(t.QuizSetId, out var w) ? w + wrong : wrong;
                }
            return map;
        }

        private static int LongestRun(Dictionary<DateTime, (int q, int c)> dayMap)
        {
            int best = 0, run = 0;
            foreach (var kv in dayMap.OrderBy(kv => kv.Key))
            {
                run = kv.Value.q > 0 ? run + 1 : 0;
                best = Math.Max(best, run);
            }
            return best;
        }

        private static Dictionary<DateTime, (int q, int c)> BuildDayMap(StreamData[] streams, DateTime fromDate, DateTime toDate)
        {
            var map = new Dictionary<DateTime, (int q, int c)>();
            for (var d = fromDate; d < toDate; d = d.AddDays(1))
                map[d] = SumDay(streams, d);
            return map;
        }

        private static int Pct(int correct, int total) => total <= 0 ? 0 : (int)Math.Round(correct * 100.0 / total);

        private static int PercentChange(int cur, int prev) => prev <= 0 ? 0 : (int)Math.Round((cur - prev) * 100.0 / prev);

        private static string DayStr(DateTime d) => d.ToString("yyyy-MM-dd");

        private static string WeekdayStr(DateTime d) => d.DayOfWeek.ToString().Substring(0, 3);

        private static string MonthDayStr(DateTime d) => $"{MonthAbbrev[d.Month]} {d.Day}";
    }
}
