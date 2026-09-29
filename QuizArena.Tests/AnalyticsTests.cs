using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using QuizArena.Controllers;
using QuizArena.Data;
using QuizArena.Exceptions;
using QuizArena.Models;
using QuizArena.Services;
using System.Text.Json;

namespace QuizArena.Tests;

/// <summary>
/// Phase 3 — Analytics API (GET /api/analytics) built from persisted canonical answers.
/// Uses the EF InMemory provider; dates are anchored to UtcNow.
/// </summary>
public class AnalyticsTests
{
    private static readonly DateTime Today = DateTime.UtcNow.Date;

    private static AppDbContext NewContext()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Learner"));
        ctx.Users.Add(TestDataBuilders.CreateUser(2, "Other"));
        ctx.Categories.Add(TestDataBuilders.CreateCategory(7, "Algebra"));
        ctx.Categories.Add(TestDataBuilders.CreateCategory(8, "Geometry"));
        ctx.QuizSets.Add(new QuizSet { Id = 12, CreatorId = 1, Title = "Algebra Basics", CategoryId = 7, IsPublic = true });
        var q1 = TestDataBuilders.CreateQuestion(101, 7, 1, "Q1"); q1.QuizSetId = 12;
        var q2 = TestDataBuilders.CreateQuestion(102, 7, 2, "Q2"); q2.QuizSetId = 12;
        var q3 = TestDataBuilders.CreateQuestion(103, 8, 1, "Q3"); q3.QuizSetId = 12;
        ctx.Questions.AddRange(q1, q2, q3);
        ctx.SaveChanges();
        return ctx;
    }

    private static StudySession AddSession(AppDbContext ctx, int userId, string mode, int daysAgo, int durationSecs = 600, int? categoryId = 7, int? quizSetId = 12)
    {
        var day = Today.AddDays(-daysAgo);
        var s = new StudySession
        {
            ClientKey = Guid.NewGuid(),
            UserId = userId,
            Mode = mode,
            QuizSetId = quizSetId,
            CategoryId = categoryId,
            StartedAt = day.AddHours(10),
            FinishedAt = day.AddHours(10).AddSeconds(durationSecs),
            DurationSeconds = durationSecs,
        };
        ctx.StudySessions.Add(s);
        ctx.SaveChanges();
        return s;
    }

    private static void AddStudyAnswer(AppDbContext ctx, int sessionId, int questionId, bool correct, int daysAgo, int attemptNo = 1)
    {
        var day = Today.AddDays(-daysAgo);
        ctx.StudyAnswers.Add(new StudyAnswer
        {
            SessionId = sessionId,
            QuestionId = questionId,
            AttemptNo = attemptNo,
            ChosenOptionKey = correct ? "A" : "B",
            IsCorrect = correct,
            TimeSpentSeconds = 10,
            AnsweredAt = day.AddHours(10).AddMinutes(questionId % 60),
        });
        ctx.SaveChanges();
        var s = ctx.StudySessions.Find(sessionId)!;
        s.TotalQuestions += 1;
        ctx.SaveChanges();
    }

    private static Guid AddBattle(AppDbContext ctx, int userId, int daysAgo, int correct, int total, int? categoryId = 7, int durationSecs = 300)
    {
        var day = Today.AddDays(-daysAgo);
        var id = Guid.NewGuid();
        ctx.AiBattles.Add(new AiBattle
        {
            Id = id,
            UserId = userId,
            Source = categoryId.HasValue ? "QuizSet" : "Custom",
            QuizSetId = categoryId.HasValue ? 12 : null,
            CategoryId = categoryId,
            GenerationMode = "fallback",
            QuestionCount = total,
            CorrectCount = correct,
            Accuracy = total > 0 ? correct / (float)total : 0f,
            YourScore = correct * 120,
            AiScore = 100,
            BestStreak = correct,
            XpGained = 30,
            FinishedAt = day.AddHours(11),
            DurationSeconds = durationSecs,
        });
        for (var i = 0; i < total; i++)
        {
            ctx.AiBattleAnswers.Add(new AiBattleAnswer
            {
                BattleId = id,
                QuestionIndex = i,
                ChosenOptionKey = i < correct ? "A" : "B",
                TimeSpent = 5,
                IsCorrect = i < correct,
                Gained = i < correct ? 120 : 0,
                AnsweredAt = day.AddHours(11).AddMinutes(i),
            });
        }
        ctx.SaveChanges();
        return id;
    }

    private static Guid AddMatch(AppDbContext ctx, int userId, int daysAgo, int correct, int total, int topicId = 7, int durationSecs = 180)
    {
        var day = Today.AddDays(-daysAgo);
        var id = Guid.NewGuid();
        ctx.QuickMatchMatches.Add(new QuickMatchMatch
        {
            Id = id,
            PlayerAId = userId,
            PlayerBId = 2,
            TopicId = topicId,
            Status = "Finished",
            PlayerAScore = correct * 120,
            PlayerBScore = 0,
            StartedAt = day.AddHours(12),
            FinishedAt = day.AddHours(12).AddSeconds(durationSecs),
        });
        ctx.SaveChanges();
        for (var i = 0; i < total; i++)
        {
            var mq = new QuickMatchMatchQuestion { MatchId = id, QuestionId = 101, QuestionOrder = i };
            ctx.QuickMatchMatchQuestions.Add(mq);
            ctx.SaveChanges();
            ctx.QuickMatchAnswers.Add(new QuickMatchAnswer
            {
                MatchId = id,
                MatchQuestionId = mq.Id,
                UserId = userId,
                SelectedOptionKey = i < correct ? "A" : "B",
                IsCorrect = i < correct,
                ResponseTime = 5,
                Score = i < correct ? 120 : 0,
                AnsweredAt = day.AddHours(12).AddMinutes(i),
            });
        }
        ctx.SaveChanges();
        return id;
    }

    private static int AddRoom(AppDbContext ctx, int userId, int daysAgo, int correct, int total, int durationSecs = 240)
    {
        var day = Today.AddDays(-daysAgo);
        var room = new Room
        {
            Title = "Arena",
            RoomCode = "T" + Guid.NewGuid().ToString("N")[..8].ToUpperInvariant(),
            HostId = userId,
            QuizSetId = 12,
            GameMode = "Casual",
            Status = "Finished",
            QuestionCount = total,
            TimePerQuestion = 30,
            MaxPlayers = 2,
            CreatedAt = day.AddHours(13),
            StartedAt = day.AddHours(13),
            EndedAt = day.AddHours(13).AddSeconds(durationSecs),
        };
        ctx.Rooms.Add(room);
        ctx.SaveChanges();
        for (var i = 0; i < total; i++)
        {
            ctx.PlayerAnswers.Add(new PlayerAnswer
            {
                RoomId = room.Id,
                UserId = userId,
                QuestionId = 101,
                ChosenOptionKey = i < correct ? "A" : "B",
                IsCorrect = i < correct,
                AnsweredAt = day.AddHours(13).AddMinutes(i),
                TimeSpent = 8,
            });
        }
        ctx.SaveChanges();
        return room.Id;
    }

    private static AnalyticsService Svc(AppDbContext ctx) => new(ctx);

    // A01 unauthenticated → [Authorize] on controller
    [Fact]
    public void A01_AnalyticsEndpoint_RequiresAuthorization()
    {
        Assert.NotEmpty(typeof(AnalyticsController).GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true));
        var get = typeof(AnalyticsController).GetMethod("Get");
        Assert.NotNull(get);
        Assert.NotEmpty(get.GetCustomAttributes(typeof(HttpGetAttribute), inherit: true));
    }

    // A02 user isolation
    [Fact]
    public async Task A02_UserIsolation()
    {
        using var ctx = NewContext();
        var s = AddSession(ctx, 1, "LEARN", 0);
        AddStudyAnswer(ctx, s.Id, 101, true, 0);
        var s2 = AddSession(ctx, 2, "LEARN", 0);
        AddStudyAnswer(ctx, s2.Id, 101, true, 0);
        AddStudyAnswer(ctx, s2.Id, 102, true, 0);

        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "ALL");
        Assert.Equal(1, r.Overview.QuestionsAnswered);
    }

    // A03 defaults (null → 7d/ALL)
    [Fact]
    public async Task A03_DefaultRangeMode()
    {
        using var ctx = NewContext();
        var s = AddSession(ctx, 1, "LEARN", 0);
        AddStudyAnswer(ctx, s.Id, 101, true, 0);

        var r = await Svc(ctx).GetAnalyticsAsync(1, null, null);
        Assert.Equal(1, r.Overview.QuestionsAnswered);
        Assert.Equal(7, r.Performance.Count);
    }

    // A04 7d window excludes old data
    [Fact]
    public async Task A04_SevenDayWindow()
    {
        using var ctx = NewContext();
        var s = AddSession(ctx, 1, "LEARN", 0);
        AddStudyAnswer(ctx, s.Id, 101, true, 0);
        var old = AddSession(ctx, 1, "LEARN", 20);
        AddStudyAnswer(ctx, old.Id, 101, true, 20);

        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "ALL");
        Assert.Equal(1, r.Overview.QuestionsAnswered);
        Assert.Equal(7, r.Performance.Count);
    }

    // A05 30d window
    [Fact]
    public async Task A05_ThirtyDayWindow()
    {
        using var ctx = NewContext();
        var s = AddSession(ctx, 1, "LEARN", 20);
        AddStudyAnswer(ctx, s.Id, 101, true, 20);

        var r7 = await Svc(ctx).GetAnalyticsAsync(1, "7d", "ALL");
        var r30 = await Svc(ctx).GetAnalyticsAsync(1, "30d", "ALL");
        Assert.Equal(0, r7.Overview.QuestionsAnswered);
        Assert.Equal(1, r30.Overview.QuestionsAnswered);
        Assert.Equal(30, r30.Performance.Count);
    }

    // A06 3m window
    [Fact]
    public async Task A06_ThreeMonthWindow()
    {
        using var ctx = NewContext();
        var s = AddSession(ctx, 1, "LEARN", 60);
        AddStudyAnswer(ctx, s.Id, 101, true, 60);

        var r30 = await Svc(ctx).GetAnalyticsAsync(1, "30d", "ALL");
        var r3m = await Svc(ctx).GetAnalyticsAsync(1, "3m", "ALL");
        Assert.Equal(0, r30.Overview.QuestionsAnswered);
        Assert.Equal(1, r3m.Overview.QuestionsAnswered);
        Assert.Equal(90, r3m.Performance.Count);
    }

    // A07 invalid range
    [Fact]
    public async Task A07_InvalidRange_Rejected()
    {
        using var ctx = NewContext();
        await Assert.ThrowsAsync<ValidException>(() => Svc(ctx).GetAnalyticsAsync(1, "9d", "ALL"));
    }

    // A08 invalid mode
    [Fact]
    public async Task A08_InvalidMode_Rejected()
    {
        using var ctx = NewContext();
        await Assert.ThrowsAsync<ValidException>(() => Svc(ctx).GetAnalyticsAsync(1, "7d", "REVIEW"));
    }

    // A09/A10/A11 mode isolation
    [Fact]
    public async Task A09_LearnMode_SeesOnlyLearn()
    {
        using var ctx = NewContext();
        var l = AddSession(ctx, 1, "LEARN", 0);
        AddStudyAnswer(ctx, l.Id, 101, true, 0);
        var t = AddSession(ctx, 1, "TEST", 0);
        AddStudyAnswer(ctx, t.Id, 101, true, 0);

        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "LEARN");
        Assert.Equal(1, r.Overview.QuestionsAnswered);
    }

    [Fact]
    public async Task A10_TestMode_SeesOnlyTest()
    {
        using var ctx = NewContext();
        var l = AddSession(ctx, 1, "LEARN", 0);
        AddStudyAnswer(ctx, l.Id, 101, true, 0);
        var t = AddSession(ctx, 1, "TEST", 0);
        AddStudyAnswer(ctx, t.Id, 102, false, 0);

        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "TEST");
        Assert.Equal(1, r.Overview.QuestionsAnswered);
        Assert.Equal(0, r.Overview.Accuracy);
    }

    [Fact]
    public async Task A11_ExamMode_SeesOnlyExam()
    {
        using var ctx = NewContext();
        var e = AddSession(ctx, 1, "EXAM", 0);
        AddStudyAnswer(ctx, e.Id, 101, true, 0);
        AddBattle(ctx, 1, 0, 5, 5);

        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "EXAM");
        Assert.Equal(1, r.Overview.QuestionsAnswered);
    }

    // A12 AI_BATTLE (Custom null-category counts in totals, absent from topics)
    [Fact]
    public async Task A12_AiBattleMode()
    {
        using var ctx = NewContext();
        AddBattle(ctx, 1, 0, 3, 5, categoryId: null);
        var s = AddSession(ctx, 1, "LEARN", 0);
        AddStudyAnswer(ctx, s.Id, 101, true, 0);

        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "AI_BATTLE");
        Assert.Equal(5, r.Overview.QuestionsAnswered);
        Assert.Equal(60, r.Overview.Accuracy);
        Assert.Empty(r.StrongTopics);
        Assert.Empty(r.WeakTopics);
    }

    // A13 retries don't inflate
    [Fact]
    public async Task A13_RetriesDoNotInflate()
    {
        using var ctx = NewContext();
        var s = AddSession(ctx, 1, "LEARN", 0);
        AddStudyAnswer(ctx, s.Id, 101, false, 0, attemptNo: 1);
        AddStudyAnswer(ctx, s.Id, 101, true, 0, attemptNo: 2);
        AddStudyAnswer(ctx, s.Id, 101, true, 0, attemptNo: 3);

        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "LEARN");
        Assert.Equal(1, r.Overview.QuestionsAnswered);
        Assert.Equal(0, r.Overview.Accuracy);
    }

    // A14 weighted accuracy (10@100% + 100@50% → 55%, not 75%)
    [Fact]
    public async Task A14_AccuracyIsWeighted()
    {
        using var ctx = NewContext();
        var s = AddSession(ctx, 1, "LEARN", 0);
        for (var i = 0; i < 10; i++)
            AddStudyAnswer(ctx, s.Id, 101, true, 0);
        var t = AddSession(ctx, 1, "TEST", 0);
        for (var i = 0; i < 100; i++)
            AddStudyAnswer(ctx, t.Id, 102, i % 2 == 0, 0);

        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "ALL");
        Assert.Equal(110, r.Overview.QuestionsAnswered);
        Assert.Equal(55, r.Overview.Accuracy);
    }

    // A15 AI Battle counts each question once
    [Fact]
    public async Task A15_AiBattleCountsQuestionsOnce()
    {
        using var ctx = NewContext();
        AddBattle(ctx, 1, 0, 4, 5);

        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "AI_BATTLE");
        Assert.Equal(5, r.Overview.QuestionsAnswered);
        Assert.Equal(80, r.Overview.Accuracy);
    }

    // A16 QuickMatch aggregates into ALL, excluded from LEARN
    [Fact]
    public async Task A16_QuickMatch_AllOnly()
    {
        using var ctx = NewContext();
        AddMatch(ctx, 1, 0, 4, 7);

        var all = await Svc(ctx).GetAnalyticsAsync(1, "7d", "ALL");
        var learn = await Svc(ctx).GetAnalyticsAsync(1, "7d", "LEARN");
        Assert.Equal(7, all.Overview.QuestionsAnswered);
        Assert.Equal(57, all.Overview.Accuracy);
        Assert.Equal(0, learn.Overview.QuestionsAnswered);
    }

    // A17 calendar dates/counts
    [Fact]
    public async Task A17_CalendarActivity()
    {
        using var ctx = NewContext();
        var s = AddSession(ctx, 1, "LEARN", 2, durationSecs: 120);
        AddStudyAnswer(ctx, s.Id, 101, true, 2);
        AddStudyAnswer(ctx, s.Id, 102, false, 2);

        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "ALL");
        Assert.Equal(84, r.Activities.Count);
        var day = r.Activities.Single(a => a.Date == Today.AddDays(-2).ToString("yyyy-MM-dd"));
        Assert.Equal(2, day.Questions);
        Assert.Equal(50, day.Accuracy);
        Assert.Equal(2, day.StudyMinutes);
        Assert.True(day.Level > 0);
        var empty = r.Activities.Single(a => a.Date == Today.AddDays(-1).ToString("yyyy-MM-dd"));
        Assert.Equal(0, empty.Questions);
        Assert.Equal(0, empty.Level);
    }

    // A18 streaks
    [Fact]
    public async Task A18_Streaks()
    {
        using var ctx = NewContext();
        foreach (var d in new[] { 0, 1, 2 })
        {
            var s = AddSession(ctx, 1, "LEARN", d);
            AddStudyAnswer(ctx, s.Id, 101, true, d);
        }
        var gap = AddSession(ctx, 1, "LEARN", 5);
        AddStudyAnswer(ctx, gap.Id, 101, true, 5);
        AddStudyAnswer(ctx, gap.Id, 102, true, 5);

        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "ALL");
        Assert.Equal(3, r.Streak);
        Assert.Equal(3, r.Overview.BestStreak);
    }

    // A19 topic aggregation per category
    [Fact]
    public async Task A19_TopicAggregation()
    {
        using var ctx = NewContext();
        var s = AddSession(ctx, 1, "LEARN", 0);
        AddStudyAnswer(ctx, s.Id, 101, true, 0);
        AddStudyAnswer(ctx, s.Id, 102, true, 0);
        AddStudyAnswer(ctx, s.Id, 103, false, 0); // Geometry (cat 8)

        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "ALL");
        var algebra = r.StrongTopics.SingleOrDefault(t => t.Topic == "Algebra");
        Assert.NotNull(algebra);
        Assert.Equal(2, algebra.Questions);
        Assert.Equal(100, algebra.Accuracy);
        var geo = r.WeakTopics.SingleOrDefault(t => t.Topic == "Geometry");
        Assert.NotNull(geo);
        Assert.Equal(0, geo.Accuracy);
        Assert.Equal(1, geo.Wrong);
    }

    // A20 topic trend current − previous
    [Fact]
    public async Task A20_TopicTrend()
    {
        using var ctx = NewContext();
        var prev = AddSession(ctx, 1, "LEARN", 10);
        AddStudyAnswer(ctx, prev.Id, 101, false, 10);
        AddStudyAnswer(ctx, prev.Id, 102, false, 10);
        AddStudyAnswer(ctx, prev.Id, 103, true, 10);
        var cur = AddSession(ctx, 1, "LEARN", 1);
        AddStudyAnswer(ctx, cur.Id, 101, true, 1);
        AddStudyAnswer(ctx, cur.Id, 102, true, 1);
        AddStudyAnswer(ctx, cur.Id, 103, true, 1);

        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "ALL");
        var algebra = r.StrongTopics.Single(t => t.Topic == "Algebra");
        // prev 0/2 (0%), cur 2/2 (100%) → trend +100
        Assert.Equal(100, algebra.Trend);
    }

    // A21 insufficient history → trend neutral
    [Fact]
    public async Task A21_NoPreviousHistory_TrendNeutral()
    {
        using var ctx = NewContext();
        var s = AddSession(ctx, 1, "LEARN", 0);
        AddStudyAnswer(ctx, s.Id, 101, true, 0);

        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "ALL");
        Assert.Equal(0, r.StrongTopics.Single().Trend);
    }

    // A22 deterministic NOVA (same input → same output)
    [Fact]
    public async Task A22_DeterministicOutput()
    {
        using var ctx = NewContext();
        var s = AddSession(ctx, 1, "LEARN", 1);
        AddStudyAnswer(ctx, s.Id, 101, true, 1);
        AddStudyAnswer(ctx, s.Id, 103, false, 1);

        var svc = Svc(ctx);
        var a = JsonSerializer.Serialize(await svc.GetAnalyticsAsync(1, "30d", "ALL"));
        var b = JsonSerializer.Serialize(await svc.GetAnalyticsAsync(1, "30d", "ALL"));
        Assert.Equal(a, b);
        var r = await svc.GetAnalyticsAsync(1, "30d", "ALL");
        Assert.NotEmpty(r.Insights);
        Assert.NotEmpty(r.NextActions);
        Assert.True(r.NextActions.Count <= 3);
    }

    // A23 Next Move CTAs are known labels (page routes all to /quiz-sets)
    [Fact]
    public async Task A23_NextMoveCtasAreKnown()
    {
        using var ctx = NewContext();
        var s = AddSession(ctx, 1, "LEARN", 0);
        AddStudyAnswer(ctx, s.Id, 101, true, 0);
        AddStudyAnswer(ctx, s.Id, 103, false, 0);

        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "ALL");
        var allowed = new HashSet<string> { "START PRACTICE", "REVIEW MISTAKES", "KEEP THE STREAK ALIVE" };
        Assert.NotEmpty(r.NextActions);
        Assert.All(r.NextActions, a => Assert.Contains(a.Cta, allowed));
        Assert.NotEqual(string.Empty, r.RecommendedFocus.Topic);
        Assert.NotEqual(string.Empty, r.RecommendedFocus.SubTopic);
    }

    // A24 empty user → zeros (page shows empty state)
    [Fact]
    public async Task A24_EmptyUser()
    {
        using var ctx = NewContext();
        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "ALL");
        Assert.Equal(0, r.Overview.QuestionsAnswered);
        Assert.Equal(0, r.Overview.Accuracy);
        Assert.Equal(0, r.Streak);
        Assert.Empty(r.StrongTopics);
        Assert.Empty(r.WeakTopics);
        Assert.Empty(r.NextActions);
    }

    // A25 date boundaries (inclusive start, exclusive end)
    [Fact]
    public async Task A25_DateBoundaries()
    {
        using var ctx = NewContext();
        var rangeStart = Today.AddDays(-6); // 7d window start
        // exactly at window start → included
        ctx.StudySessions.Add(new StudySession
        {
            ClientKey = Guid.NewGuid(), UserId = 1, Mode = "LEARN",
            FinishedAt = rangeStart.AddHours(1), StartedAt = rangeStart, DurationSeconds = 60,
        });
        ctx.SaveChanges();
        var s = ctx.StudySessions.Single();
        ctx.StudyAnswers.Add(new StudyAnswer
        {
            SessionId = s.Id, QuestionId = 101, AttemptNo = 1,
            ChosenOptionKey = "A", IsCorrect = true, AnsweredAt = rangeStart, // exactly 00:00
        });
        // one tick before window → excluded from current
        ctx.StudyAnswers.Add(new StudyAnswer
        {
            SessionId = s.Id, QuestionId = 102, AttemptNo = 1,
            ChosenOptionKey = "B", IsCorrect = false, AnsweredAt = rangeStart.AddTicks(-1),
        });
        // exactly at tomorrow 00:00 → excluded
        ctx.StudyAnswers.Add(new StudyAnswer
        {
            SessionId = s.Id, QuestionId = 103, AttemptNo = 1,
            ChosenOptionKey = "B", IsCorrect = false, AnsweredAt = Today.AddDays(1),
        });
        ctx.SaveChanges();

        var r = await Svc(ctx).GetAnalyticsAsync(1, "7d", "LEARN");
        Assert.Equal(1, r.Overview.QuestionsAnswered);
        Assert.Equal(100, r.Overview.Accuracy);
    }
}
