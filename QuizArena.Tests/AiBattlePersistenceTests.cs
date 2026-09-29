using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Interfaces;
using QuizArena.Models;
using QuizArena.Services;
using System.Net.Http;
using System.Text;
using System.Text.Json;

namespace QuizArena.Tests;

/// <summary>
/// Phase 2B — AI Battle persistence (AiBattles/AiBattleAnswers) wired into FinishAsync.
/// Persistence is analytics-only: scoring/generation/UX behavior is unchanged.
/// </summary>
public class AiBattlePersistenceTests
{
    private static (AiBattleService service, Mock<IQuizSetService> quizSets) CreateService(
        AppDbContext ctx, bool aiEnabled = false)
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["AI:Enabled"] = aiEnabled ? "true" : "false",
            ["AI:BaseUrl"] = "http://localhost:9999",
            ["AI:Model"] = "test-model",
            ["AI:ApiKey"] = "test-key",
            ["Jwt:Key"] = "TestSigningKeyForManifest0123456789"
        }).Build();

        var quizSets = new Mock<IQuizSetService>();
        var mockFactory = new Mock<IHttpClientFactory>();
        return (new AiBattleService(config, mockFactory.Object, quizSets.Object, NullLogger<AiBattleService>.Instance, ctx), quizSets);
    }

    private static string CustomTextContent = string.Join(' ', Enumerable.Range(1, 10)
        .Select(i => $"Sentence {i} is a reasonably long factual statement used as source material."));

    private static AiChallengeRequest ChallengeRequest(int count = 5, string source = AiMaterialSource.Custom, int? quizSetId = null)
        => new()
        {
            Source = source,
            QuizSetId = quizSetId,
            CustomText = source == AiMaterialSource.Custom ? CustomTextContent : null,
            Settings = new AiBattleSettingsDto { QuestionCount = count }
        };

    private static List<ManifestQuestion> DecodeManifestQuestions(string manifest)
    {
        var payload = manifest.Split('.')[0];
        var json = Encoding.UTF8.GetString(Convert.FromBase64String(payload));
        using var doc = JsonDocument.Parse(json);
        var list = new List<ManifestQuestion>();
        if (doc.RootElement.TryGetProperty("Questions", out var arr))
        {
            foreach (var el in arr.EnumerateArray())
            {
                list.Add(new ManifestQuestion
                {
                    Options = el.GetProperty("Options").EnumerateArray()
                        .Select(o => new ManifestOption
                        {
                            Key = o.GetProperty("Key").GetString() ?? string.Empty,
                            IsCorrect = o.GetProperty("IsCorrect").GetBoolean()
                        }).ToList()
                });
            }
        }
        return list;
    }

    private sealed class ManifestQuestion
    {
        public List<ManifestOption> Options { get; set; } = new();
    }

    private sealed class ManifestOption
    {
        public string Key { get; set; } = string.Empty;
        public bool IsCorrect { get; set; }
    }

    private static string CorrectKeyFor(string manifest, int index)
        => DecodeManifestQuestions(manifest)[index].Options.First(o => o.IsCorrect).Key;

    private static string WrongKeyFor(string manifest, int index)
        => DecodeManifestQuestions(manifest)[index].Options.First(o => !o.IsCorrect).Key;

    private static QuizSetDetailDto QuizSetDto()
    {
        var questions = new List<QuestionDto>();
        for (var i = 0; i < 5; i++)
        {
            questions.Add(new QuestionDto
            {
                Id = 100 + i,
                QuestionText = $"Lesson question {i + 1}?",
                Difficulty = 2,
                QuestionType = "MultipleChoice",
                Options = new List<QuestionOptionDto>
                {
                    new() { Key = "A", Text = "Correct", IsCorrect = true, DisplayOrder = 0 },
                    new() { Key = "B", Text = "Wrong B", IsCorrect = false, DisplayOrder = 1 },
                    new() { Key = "C", Text = "Wrong C", IsCorrect = false, DisplayOrder = 2 },
                    new() { Key = "D", Text = "Wrong D", IsCorrect = false, DisplayOrder = 3 },
                }
            });
        }
        return new QuizSetDetailDto
        {
            Id = 42,
            Title = "Biology Basics",
            CreatorId = 1,
            IsPublic = true,
            Questions = questions
        };
    }

    private static AiFinishRequest FinishReq(Guid battleId, string manifest, List<AiAnswerRecordDto> answers, DateTime? startedAt = null)
        => new() { BattleId = battleId, Manifest = manifest, Answers = answers, StartedAt = startedAt };

    private static List<AiAnswerRecordDto> AllCorrect(string manifest, int count, int timeSpent = 3)
        => Enumerable.Range(0, count)
            .Select(i => new AiAnswerRecordDto { QuestionIndex = i, ChosenOptionKey = CorrectKeyFor(manifest, i), TimeSpent = timeSpent })
            .ToList();

    // 1. completed AI Battle persists AiBattle
    [Fact]
    public async Task B01_CompletedCustomBattle_PersistsBattleRow()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Nova"));
        ctx.SaveChanges();
        var (service, _) = CreateService(ctx);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));
        var result = await service.FinishAsync(1, FinishReq(bundle.BattleId, bundle.Manifest,
            AllCorrect(bundle.Manifest, 5), DateTime.UtcNow.AddMinutes(-2)));

        var row = await ctx.AiBattles.SingleAsync();
        Assert.Equal(bundle.BattleId, row.Id);
        Assert.Equal(1, row.UserId);
        Assert.Equal(AiMaterialSource.Custom, row.Source);
        Assert.Null(row.CategoryId);
        Assert.Null(row.QuizSetId);
        Assert.Equal("fallback", row.GenerationMode);
        Assert.Equal(5, row.QuestionCount);
        Assert.Equal(5, row.CorrectCount);
        Assert.Equal(1f, row.Accuracy);
        Assert.Equal(result.YourScore, row.YourScore);
        Assert.Equal(result.AiScore, row.AiScore);
        Assert.True(row.XpGained > 0);
        Assert.InRange(row.DurationSeconds, 100, 600);
        Assert.Equal(5, await ctx.AiBattleAnswers.CountAsync());
    }

    // 2. correct answer persists correctly
    [Fact]
    public async Task B02_CorrectAnswers_PersistedCorrectly()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Nova"));
        ctx.SaveChanges();
        var (service, _) = CreateService(ctx);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 3));
        await service.FinishAsync(1, FinishReq(bundle.BattleId, bundle.Manifest, AllCorrect(bundle.Manifest, 3)));

        var rows = await ctx.AiBattleAnswers.OrderBy(a => a.QuestionIndex).ToListAsync();
        Assert.Equal(3, rows.Count);
        Assert.All(rows, r => Assert.True(r.IsCorrect));
        Assert.All(rows, r => Assert.True(r.Gained > 0));
        Assert.All(rows, r => Assert.NotNull(r.FocusArea));
        for (var i = 0; i < 3; i++) Assert.Equal(i, rows[i].QuestionIndex);
    }

    // 3. wrong answer persists correctly
    [Fact]
    public async Task B03_WrongAnswers_PersistedCorrectly()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Nova"));
        ctx.SaveChanges();
        var (service, _) = CreateService(ctx);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 3));
        var answers = Enumerable.Range(0, 3)
            .Select(i => new AiAnswerRecordDto { QuestionIndex = i, ChosenOptionKey = WrongKeyFor(bundle.Manifest, i), TimeSpent = 4 })
            .ToList();
        var result = await service.FinishAsync(1, FinishReq(bundle.BattleId, bundle.Manifest, answers));

        Assert.Equal(0f, result.Accuracy);
        var rows = await ctx.AiBattleAnswers.ToListAsync();
        Assert.Equal(3, rows.Count);
        Assert.All(rows, r => Assert.False(r.IsCorrect));
        Assert.All(rows, r => Assert.Equal(0, r.Gained));
        Assert.All(rows, r => Assert.Equal(4, r.TimeSpent));
        var battle = await ctx.AiBattles.SingleAsync();
        Assert.Equal(0, battle.CorrectCount);
        Assert.Equal(0f, battle.Accuracy);
    }

    // 4. multiple answers persist (mixed + chosen keys + score sum)
    [Fact]
    public async Task B04_MixedAnswers_PersistChosenKeysAndScoreSum()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Nova"));
        ctx.SaveChanges();
        var (service, _) = CreateService(ctx);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));
        var answers = new List<AiAnswerRecordDto>();
        for (var i = 0; i < 5; i++)
        {
            var correct = i < 3;
            answers.Add(new AiAnswerRecordDto
            {
                QuestionIndex = i,
                ChosenOptionKey = correct ? CorrectKeyFor(bundle.Manifest, i) : WrongKeyFor(bundle.Manifest, i),
                TimeSpent = 5
            });
        }
        var result = await service.FinishAsync(1, FinishReq(bundle.BattleId, bundle.Manifest, answers));

        var rows = await ctx.AiBattleAnswers.OrderBy(a => a.QuestionIndex).ToListAsync();
        Assert.Equal(5, rows.Count);
        for (var i = 0; i < 5; i++)
            Assert.Equal(answers[i].ChosenOptionKey, rows[i].ChosenOptionKey);
        Assert.Equal(result.YourScore, rows.Sum(r => r.Gained));
        var battle = await ctx.AiBattles.SingleAsync();
        Assert.Equal(3, battle.CorrectCount);
    }

    // 5. UserId comes from authenticated user
    [Fact]
    public async Task B05_UserId_FromAuthenticatedUser()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(7, "Seven"));
        ctx.SaveChanges();
        var (service, _) = CreateService(ctx);

        var bundle = await service.GenerateChallengeAsync(7, ChallengeRequest(count: 2));
        await service.FinishAsync(7, FinishReq(bundle.BattleId, bundle.Manifest, AllCorrect(bundle.Manifest, 2)));

        var row = await ctx.AiBattles.SingleAsync();
        Assert.Equal(7, row.UserId);
    }

    // 6. client cannot spoof UserId
    [Fact]
    public async Task B06_ClientCannotSpoofUserId()
    {
        Assert.Null(typeof(AiFinishRequest).GetProperty("UserId"));
        Assert.Null(typeof(AiAnswerRecordDto).GetProperty("UserId"));
    }

    // 7. final totals match authoritative result
    [Fact]
    public async Task B07_TotalsMatchAuthoritativeResult()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Nova"));
        ctx.SaveChanges();
        var (service, _) = CreateService(ctx);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));
        var result = await service.FinishAsync(1, FinishReq(bundle.BattleId, bundle.Manifest, AllCorrect(bundle.Manifest, 5)));

        var row = await ctx.AiBattles.SingleAsync();
        Assert.Equal(result.BattleId, row.Id);
        Assert.Equal(result.QuestionsAnswered, row.QuestionCount);
        Assert.Equal(result.YourScore, row.YourScore);
        Assert.Equal(result.AiScore, row.AiScore);
        Assert.Equal(result.Accuracy, row.Accuracy);
        Assert.Equal(result.BestStreak, row.BestStreak);
        Assert.Equal(result.XpGained, row.XpGained);
        Assert.Equal(result.Won, row.Won);
        Assert.Equal(result.Draw, row.Draw);
        Assert.Equal((int)Math.Round(result.Accuracy * result.QuestionsAnswered), row.CorrectCount);
    }

    // 8. one row per question (AttemptNo = 1 reading).
    // Malformed duplicate-index input is rejected by the pre-existing result assembly
    // (BuildInsights/BuildReview keyed by QuestionIndex) BEFORE persistence runs, so
    // nothing is persisted and no partial rows are left behind. Behavior unchanged by 2B.
    [Fact]
    public async Task B08_DuplicateQuestionIndex_RejectedNothingPersisted()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Nova"));
        ctx.SaveChanges();
        var (service, _) = CreateService(ctx);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 2));
        var answers = new List<AiAnswerRecordDto>
        {
            new() { QuestionIndex = 0, ChosenOptionKey = CorrectKeyFor(bundle.Manifest, 0), TimeSpent = 2 },
            new() { QuestionIndex = 0, ChosenOptionKey = WrongKeyFor(bundle.Manifest, 0), TimeSpent = 2 },
            new() { QuestionIndex = 1, ChosenOptionKey = CorrectKeyFor(bundle.Manifest, 1), TimeSpent = 2 },
        };
        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.FinishAsync(1, FinishReq(bundle.BattleId, bundle.Manifest, answers)));

        Assert.Equal(0, await ctx.AiBattles.CountAsync());
        Assert.Equal(0, await ctx.AiBattleAnswers.CountAsync());
    }

    // 9. duplicate finish is idempotent
    [Fact]
    public async Task B09_DuplicateFinish_Idempotent()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Nova"));
        ctx.SaveChanges();
        var (service, _) = CreateService(ctx);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 3));
        var req = FinishReq(bundle.BattleId, bundle.Manifest, AllCorrect(bundle.Manifest, 3));
        var first = await service.FinishAsync(1, req);
        var second = await service.FinishAsync(1, req);

        Assert.Equal(first.YourScore, second.YourScore);
        Assert.Equal(first.Accuracy, second.Accuracy);
        Assert.Equal(1, await ctx.AiBattles.CountAsync());
    }

    // 10. duplicate finish does not duplicate answers
    [Fact]
    public async Task B10_RepeatFinish_NoNewAnswerRows()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Nova"));
        ctx.SaveChanges();
        var (service, _) = CreateService(ctx);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 3));
        var req = FinishReq(bundle.BattleId, bundle.Manifest, AllCorrect(bundle.Manifest, 3));
        await service.FinishAsync(1, req);
        await service.FinishAsync(1, req);

        Assert.Equal(1, await ctx.AiBattles.CountAsync());
        Assert.Equal(3, await ctx.AiBattleAnswers.CountAsync());
    }

    // 11. unfinished/cancelled battle does not persist
    [Fact]
    public async Task B11_AnswerOnly_DoesNotPersistBattle()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Nova"));
        ctx.SaveChanges();
        var (service, _) = CreateService(ctx);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 3));
        await service.GradeAnswerAsync(new AiAnswerRequest
        {
            BattleId = bundle.BattleId,
            Manifest = bundle.Manifest,
            Answers = AllCorrect(bundle.Manifest, 1),
            QuestionIndex = 0
        });

        Assert.Equal(0, await ctx.AiBattles.CountAsync());
        Assert.Equal(0, await ctx.AiBattleAnswers.CountAsync());
    }

    // 12. persistence failure does not alter scoring/result behavior
    [Fact]
    public async Task B12_PersistFailure_StillReturnsCorrectResult()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (service, _) = CreateService(ctx);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));
        ctx.Dispose(); // every DB access now fails

        var result = await service.FinishAsync(1, FinishReq(bundle.BattleId, bundle.Manifest, AllCorrect(bundle.Manifest, 5)));

        Assert.Equal(1f, result.Accuracy);
        Assert.Equal(5, result.QuestionsAnswered);
        Assert.True(result.YourScore > 0);
    }

    // QuizSet source resolves CategoryId server-side
    [Fact]
    public async Task B13_QuizSetSource_ResolvesCategoryId()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Nova"));
        ctx.Categories.Add(TestDataBuilders.CreateCategory(7, "Biology"));
        ctx.QuizSets.Add(new QuizSet { Id = 42, CreatorId = 1, Title = "Biology Basics", CategoryId = 7, IsPublic = true });
        ctx.SaveChanges();
        var (service, quizSets) = CreateService(ctx);
        quizSets.Setup(q => q.GetQuizSetDetailAsync(42)).ReturnsAsync(QuizSetDto());

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5, source: AiMaterialSource.QuizSet, quizSetId: 42));
        var n = bundle.Questions.Count;
        await service.FinishAsync(1, FinishReq(bundle.BattleId, bundle.Manifest, AllCorrect(bundle.Manifest, n)));

        var row = await ctx.AiBattles.SingleAsync();
        Assert.Equal(AiMaterialSource.QuizSet, row.Source);
        Assert.Equal(42, row.QuizSetId);
        Assert.Equal(7, row.CategoryId);
    }

    // StartedAt absent → DurationSeconds falls back to SUM(TimeSpent)
    [Fact]
    public async Task B14_NoStartedAt_FallsBackToSumTimeSpent()
    {
        using var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Nova"));
        ctx.SaveChanges();
        var (service, _) = CreateService(ctx);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 4));
        await service.FinishAsync(1, FinishReq(bundle.BattleId, bundle.Manifest, AllCorrect(bundle.Manifest, 4, timeSpent: 6)));

        var row = await ctx.AiBattles.SingleAsync();
        Assert.Null(row.StartedAt);
        Assert.Equal(24, row.DurationSeconds);
    }
}
