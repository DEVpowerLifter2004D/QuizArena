using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Services;
using System.Net;
using System.Text;
using System.Text.Json;

namespace QuizArena.Tests;

public class AiBattleTests
{
    private static readonly JsonSerializerOptions CamelCase = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

    // ── Helpers ──────────────────────────────────────────────

    private static (AiBattleService service, Mock<IQuizSetService> quizSets) CreateService(
        bool aiEnabled = false,
        HttpMessageHandler? handler = null)
    {
        var configValues = new Dictionary<string, string?>
        {
            ["AI:Enabled"] = aiEnabled ? "true" : "false",
            ["AI:BaseUrl"] = "http://localhost:9999",
            ["AI:Model"] = "test-model",
            ["AI:ApiKey"] = "test-key",
            ["Jwt:Key"] = "TestSigningKeyForManifest0123456789"
        };
        var config = new ConfigurationBuilder().AddInMemoryCollection(configValues).Build();

        var quizSets = new Mock<IQuizSetService>();
        var mockFactory = new Mock<IHttpClientFactory>();
        handler ??= new FailingHandler();
        mockFactory.Setup(f => f.CreateClient("AiBattle")).Returns(new HttpClient(handler));

        var service = new AiBattleService(config, mockFactory.Object, quizSets.Object);
        return (service, quizSets);
    }

    private class FailingHandler : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.InternalServerError));
        }
    }

    private class FakeHandler : HttpMessageHandler
    {
        private readonly string _responseBody;
        private readonly bool _throw;

        public FakeHandler(string responseBody, bool throwToo = false)
        {
            _responseBody = responseBody;
            _throw = throwToo;
        }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            if (_throw)
                throw new HttpRequestException("simulated LLM outage");
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(_responseBody, Encoding.UTF8, "application/json")
            });
        }
    }

    private static string ChatResponse(string llmContent)
    {
        var body = new { choices = new[] { new { message = new { content = llmContent } } } };
        return JsonSerializer.Serialize(body, CamelCase);
    }

    private static string AnalyzeLlmJson(string topic = "LLM Analyzed Topic")
    {
        return JsonSerializer.Serialize(new
        {
            topic,
            focusAreas = new[] { "Area A", "Area B", "Area C" },
            quality = "rich",
            messages = Array.Empty<string>(),
            difficulty = "Hard"
        }, CamelCase);
    }

    private static string ChallengeLlmJson(int count, bool duplicateCorrect = false)
    {
        var questions = new List<object>();
        for (var i = 0; i < count; i++)
        {
            questions.Add(new
            {
                questionText = $"LLM question {i}?",
                explanation = $"Explanation grounded in material for question {i}.",
                difficulty = 2,
                questionType = "MultipleChoice",
                focusArea = "Area A",
                sourceRef = "a phrase from the material",
                options = new[]
                {
                    new { key = "A", text = "Correct value", isCorrect = true, displayOrder = 0 },
                    new { key = "B", text = "Distractor", isCorrect = duplicateCorrect, displayOrder = 1 }
                }
            });
        }
        return JsonSerializer.Serialize(new
        {
            topic = "LLM Challenge Topic",
            focusAreas = new[] { "Area A", "Area B" },
            questions
        }, CamelCase);
    }

    private static QuizSetDetailDto CreateQuizSet(int ownerId = 1, bool isPublic = true, bool includeMultiCorrect = false)
    {
        var questions = new List<QuestionDto>();
        for (var i = 0; i < 12; i++)
        {
            questions.Add(new QuestionDto
            {
                Id = i + 1,
                QuestionText = $"Local question {i + 1}?",
                ExplanationText = $"Local explanation {i + 1}.",
                Difficulty = i % 3 + 1,
                QuestionType = "MultipleChoice",
                Options = new List<QuestionOptionDto>
                {
                    new() { Key = "A", Text = "Correct", IsCorrect = true, DisplayOrder = 0 },
                    new() { Key = "B", Text = "Wrong B", IsCorrect = false, DisplayOrder = 1 },
                    new() { Key = "C", Text = "Wrong C", IsCorrect = false, DisplayOrder = 2 },
                    new() { Key = "D", Text = "Wrong D", IsCorrect = false, DisplayOrder = 3 }
                }
            });
        }
        if (includeMultiCorrect)
        {
            questions.Add(new QuestionDto
            {
                Id = 999,
                QuestionText = "Pick all?",
                ExplanationText = "Multi-correct.",
                Difficulty = 2,
                QuestionType = "MultipleCorrect",
                Options = new List<QuestionOptionDto>
                {
                    new() { Key = "A", Text = "X", IsCorrect = true, DisplayOrder = 0 },
                    new() { Key = "B", Text = "Y", IsCorrect = true, DisplayOrder = 1 }
                }
            });
        }
        return new QuizSetDetailDto
        {
            Id = 42,
            Title = "Biology Basics",
            Description = "Intro to cells",
            CreatorId = ownerId,
            IsPublic = isPublic,
            Questions = questions
        };
    }

    private static string CustomTextContent = string.Join(' ', Enumerable.Range(1, 10)
        .Select(i => $"Sentence {i} is a reasonably long factual statement used as source material."));

    private static AiChallengeRequest ChallengeRequest(int count = 5, string source = AiMaterialSource.Custom, int? quizSetId = null)
    {
        return new AiChallengeRequest
        {
            Source = source,
            QuizSetId = quizSetId,
            CustomText = source == AiMaterialSource.Custom ? CustomTextContent : null,
            Settings = new AiBattleSettingsDto { QuestionCount = count }
        };
    }

    private class ManifestQuestion
    {
        public string QuestionText { get; set; } = string.Empty;
        public string? Statement { get; set; }
        public string QuestionType { get; set; } = string.Empty;
        public List<ManifestOption> Options { get; set; } = new();
    }

    private class ManifestOption
    {
        public string Key { get; set; } = string.Empty;
        public string Text { get; set; } = string.Empty;
        public bool IsCorrect { get; set; }
    }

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
                var q = new ManifestQuestion
                {
                    QuestionText = el.GetProperty("QuestionText").GetString() ?? string.Empty,
                    Statement = el.TryGetProperty("DerivedStatement", out var st) ? st.GetString() : null,
                    QuestionType = el.GetProperty("QuestionType").GetString() ?? string.Empty,
                    Options = el.GetProperty("Options").EnumerateArray()
                        .Select(o => new ManifestOption
                        {
                            Key = o.GetProperty("Key").GetString() ?? string.Empty,
                            Text = o.GetProperty("Text").GetString() ?? string.Empty,
                            IsCorrect = o.GetProperty("IsCorrect").GetBoolean()
                        })
                        .ToList()
                };
                list.Add(q);
            }
        }
        return list;
    }

    private static string CorrectKeyFor(string manifest, int index)
        => DecodeManifestQuestions(manifest)[index].Options.First(o => o.IsCorrect).Key;

    private static string WrongKeyFor(string manifest, int index)
        => DecodeManifestQuestions(manifest)[index].Options.First(o => !o.IsCorrect).Key;

    // ── Analyze ──────────────────────────────────────────────

    [Fact]
    public async Task Analyze_AiDisabled_CustomText_ReturnsDeterministicAnalysis()
    {
        var (service, _) = CreateService(aiEnabled: false);

        var result = await service.AnalyzeAsync(1, new AiAnalyzeRequest
        {
            Source = AiMaterialSource.Custom,
            CustomText = CustomTextContent
        });

        Assert.NotNull(result);
        Assert.Equal("limited", result.Quality);
        Assert.Equal("Adaptive", result.Difficulty);
        Assert.Equal(10, result.QuestionCount);
        Assert.Equal(15, result.TimePerQuestion);
        Assert.False(string.IsNullOrWhiteSpace(result.Topic));
    }

    [Fact]
    public async Task Analyze_AiEnabled_ValidLlm_ReturnsLlmAnalysis()
    {
        var handler = new FakeHandler(ChatResponse(AnalyzeLlmJson()));
        var (service, _) = CreateService(aiEnabled: true, handler: handler);

        var result = await service.AnalyzeAsync(1, new AiAnalyzeRequest
        {
            Source = AiMaterialSource.Custom,
            CustomText = CustomTextContent
        });

        Assert.Equal("LLM Analyzed Topic", result.Topic);
        Assert.Equal("rich", result.Quality);
        Assert.Equal("Hard", result.Difficulty);
        Assert.Contains("Area A", result.FocusAreas);
    }

    [Fact]
    public async Task Analyze_AiEnabled_LlmThrows_FallsBackToDeterministic()
    {
        var handler = new FakeHandler("irrelevant", throwToo: true);
        var (service, _) = CreateService(aiEnabled: true, handler: handler);

        var result = await service.AnalyzeAsync(1, new AiAnalyzeRequest
        {
            Source = AiMaterialSource.Custom,
            CustomText = CustomTextContent
        });

        Assert.Equal("limited", result.Quality);
        Assert.Equal("Adaptive", result.Difficulty);
    }

    [Fact]
    public async Task Analyze_NoMaterial_Throws()
    {
        var (service, _) = CreateService(aiEnabled: false);

        await Assert.ThrowsAsync<ValidException>(() => service.AnalyzeAsync(1, new AiAnalyzeRequest
        {
            Source = AiMaterialSource.Custom,
            CustomText = "   "
        }));
    }

    // ── Challenge + fallbacks ────────────────────────────────

    [Fact]
    public async Task Challenge_AiDisabled_SourceQuizSet_ReturnsLocalQuestionsAndManifest()
    {
        var (service, quizSets) = CreateService(aiEnabled: false);
        quizSets.Setup(q => q.GetQuizSetDetailAsync(42)).ReturnsAsync(CreateQuizSet());

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5, source: AiMaterialSource.QuizSet, quizSetId: 42));

        Assert.NotNull(bundle);
        Assert.Equal(5, bundle.QuestionCount);
        Assert.Equal(5, bundle.Questions.Count);
        Assert.False(string.IsNullOrWhiteSpace(bundle.Manifest));
        Assert.Contains("Biology Basics", bundle.Topic);
        // Không rò rỉ đáp án: option DTO không có IsCorrect và mỗi câu có 4 option.
        Assert.All(bundle.Questions, q => Assert.Equal(4, q.Options.Count));
    }

    [Fact]
    public async Task Challenge_AiDisabled_ExcludesMultipleCorrectQuestions()
    {
        var (service, quizSets) = CreateService(aiEnabled: false);
        quizSets.Setup(q => q.GetQuizSetDetailAsync(42))
            .ReturnsAsync(CreateQuizSet(includeMultiCorrect: true));

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 15, source: AiMaterialSource.QuizSet, quizSetId: 42));

        // Multi-correct (999) bị loại: chỉ còn 12 câu 1-correct → count = 12 (không phải 13).
        Assert.Equal(12, bundle.QuestionCount);
        Assert.DoesNotContain("Pick all?", bundle.Questions.Select(q => q.QuestionText));
    }

    [Fact]
    public async Task Challenge_AiDisabled_CustomText_TrueFalseMode_ReturnsTrueFalseFallback()
    {
        var (service, _) = CreateService(aiEnabled: false);

        var bundle = await service.GenerateChallengeAsync(1, new AiChallengeRequest
        {
            Source = AiMaterialSource.Custom,
            CustomText = CustomTextContent,
            Settings = new AiBattleSettingsDto
            {
                QuestionCount = 5,
                QuestionTypes = new List<string> { "TrueFalse" }
            }
        });

        Assert.Equal(5, bundle.QuestionCount);
        Assert.All(bundle.Questions, q => Assert.Equal("TrueFalse", q.QuestionType));
        Assert.All(bundle.Questions, q => Assert.Equal(2, q.Options.Count));
        // Mỗi câu có statement KHÁC NHAU được hiển thị (không lặp cùng source content).
        Assert.Equal(bundle.Questions.Count, bundle.Questions.Select(q => q.Statement).Distinct().Count());
        Assert.All(bundle.Questions, q => Assert.False(string.IsNullOrWhiteSpace(q.Statement)));
        Assert.False(string.IsNullOrWhiteSpace(bundle.Manifest));
    }

    [Fact]
    public async Task Challenge_AiDisabled_CustomText_DefaultsToMultipleChoice_DiverseContent()
    {
        var (service, _) = CreateService(aiEnabled: false);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));

        Assert.Equal(5, bundle.QuestionCount);
        Assert.All(bundle.Questions, q => Assert.Equal("MultipleChoice", q.QuestionType));
        // Không trùng nội dung — mỗi câu khai thác một statement KHÁC NHAU của material.
        Assert.Equal(bundle.Questions.Count, bundle.Questions.Select(q => q.Statement).Distinct().Count());
        var graded = DecodeManifestQuestions(bundle.Manifest);
        Assert.All(graded, q => Assert.Single(q.Options.Where(o => o.IsCorrect)));
    }

    [Fact]
    public async Task Challenge_AiEnabled_ValidLlm_UsesGeneratedQuestions()
    {
        var handler = new FakeHandler(ChatResponse(ChallengeLlmJson(5)));
        var (service, _) = CreateService(aiEnabled: true, handler: handler);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));

        Assert.Equal(5, bundle.QuestionCount);
        Assert.Contains("LLM question 0?", bundle.Questions.Select(q => q.QuestionText));
        Assert.Equal("LLM Challenge Topic", bundle.Topic);
        Assert.Equal("MultipleChoice", bundle.Questions[0].QuestionType);
    }

    [Fact]
    public async Task Challenge_AiEnabled_InvalidLlmJson_FallsBack()
    {
        var handler = new FakeHandler(ChatResponse("this is not json at all"));
        var (service, _) = CreateService(aiEnabled: true, handler: handler);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));

        Assert.Equal(5, bundle.QuestionCount);
        Assert.False(bundle.Questions.All(q => q.QuestionType == "TrueFalse"));
        Assert.Equal(bundle.Questions.Count, bundle.Questions.Select(q => q.Statement).Distinct().Count());
    }

    [Fact]
    public async Task Challenge_AiEnabled_DuplicateQuestionText_FallsBack()
    {
        var dup = new
        {
            topic = "LLM Challenge Topic",
            focusAreas = new[] { "Area A" },
            questions = Enumerable.Range(0, 5).Select(i => new
            {
                questionText = "Same question twice?", // duplicate question text
                explanation = "Explanation for duplicate text.",
                difficulty = 2,
                questionType = "MultipleChoice",
                focusArea = "Area A",
                sourceRef = "a phrase from the material",
                options = new[]
                {
                    new { key = "A", text = "Correct value", isCorrect = true, displayOrder = 0 },
                    new { key = "B", text = "Distractor", isCorrect = false, displayOrder = 1 }
                }
            })
        };
        var handler = new FakeHandler(ChatResponse(JsonSerializer.Serialize(dup, CamelCase)));
        var (service, _) = CreateService(aiEnabled: true, handler: handler);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));

        // LLM trả duplicate → validation reject → fallback tạo bộ hợp lệ, không reuse duplicate output.
        Assert.Equal(5, bundle.QuestionCount);
        Assert.Equal(bundle.Questions.Count, bundle.Questions.Select(q => q.Statement).Distinct().Count());
    }

    [Fact]
    public async Task Challenge_AiEnabled_WrongQuestionCount_FallsBack()
    {
        var handler = new FakeHandler(ChatResponse(ChallengeLlmJson(2))); // request 5, LLM trả 2
        var (service, _) = CreateService(aiEnabled: true, handler: handler);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));

        Assert.Equal(5, bundle.QuestionCount);
        Assert.False(bundle.Questions.All(q => q.QuestionType == "TrueFalse"));
        Assert.Equal(bundle.Questions.Count, bundle.Questions.Select(q => q.Statement).Distinct().Count());
    }

    [Fact]
    public async Task Challenge_AiEnabled_TwoCorrectOptions_FallsBack()
    {
        var handler = new FakeHandler(ChatResponse(ChallengeLlmJson(5, duplicateCorrect: true)));
        var (service, _) = CreateService(aiEnabled: true, handler: handler);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));

        Assert.Equal(5, bundle.QuestionCount);
        Assert.False(bundle.Questions.All(q => q.QuestionType == "TrueFalse"));
        Assert.Equal(bundle.Questions.Count, bundle.Questions.Select(q => q.Statement).Distinct().Count());
    }

    [Fact]
    public async Task Challenge_AiEnabled_LlmThrows_FallsBack()
    {
        var handler = new FakeHandler("irrelevant", throwToo: true);
        var (service, _) = CreateService(aiEnabled: true, handler: handler);

        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));

        Assert.Equal(5, bundle.QuestionCount);
        Assert.False(bundle.Questions.All(q => q.QuestionType == "TrueFalse"));
        Assert.Equal(bundle.Questions.Count, bundle.Questions.Select(q => q.Statement).Distinct().Count());
    }

    [Fact]
    public async Task Challenge_AiDisabled_CustomText_MixedTypes_WhenRequested()
    {
        var (service, _) = CreateService(aiEnabled: false);

        var bundle = await service.GenerateChallengeAsync(1, new AiChallengeRequest
        {
            Source = AiMaterialSource.Custom,
            CustomText = CustomTextContent,
            Settings = new AiBattleSettingsDto
            {
                QuestionCount = 6,
                QuestionTypes = new List<string> { "MultipleChoice", "TrueFalse" }
            }
        });

        Assert.Equal(10, bundle.QuestionCount);
        Assert.Contains(bundle.Questions, q => q.QuestionType == "MultipleChoice");
        Assert.Contains(bundle.Questions, q => q.QuestionType == "TrueFalse");
        Assert.Equal(bundle.Questions.Count, bundle.Questions.Select(q => q.Statement).Distinct().Count());
    }

    [Fact]
    public async Task Challenge_AiDisabled_CustomText_TrueFalseMode_IncludesFalsePolarityStatements()
    {
        var (service, _) = CreateService(aiEnabled: false);

        var bundle = await service.GenerateChallengeAsync(1, new AiChallengeRequest
        {
            Source = AiMaterialSource.Custom,
            CustomText = CustomTextContent,
            Settings = new AiBattleSettingsDto
            {
                QuestionCount = 10,
                QuestionTypes = new List<string> { "TrueFalse" }
            }
        });

        Assert.Equal(10, bundle.QuestionCount);
        Assert.All(bundle.Questions, q => Assert.Equal("TrueFalse", q.QuestionType));
        Assert.Equal(bundle.Questions.Count, bundle.Questions.Select(q => q.Statement).Distinct().Count());
        // Ít nhất một câu là phủ định (đáp án đúng = False, không phải toàn bộ đều "True").
        var graded = DecodeManifestQuestions(bundle.Manifest);
        Assert.Contains(graded, q => q.Statement != null && q.Statement.Contains(" not ")
                                     && q.Options.First(o => o.IsCorrect).Text == "False");
    }

    [Fact]
    public async Task Challenge_PrivateQuizSetOfAnotherUser_Throws()
    {
        var (service, quizSets) = CreateService(aiEnabled: false);
        quizSets.Setup(q => q.GetQuizSetDetailAsync(42))
            .ReturnsAsync(CreateQuizSet(ownerId: 99, isPublic: false));

        await Assert.ThrowsAsync<UnauthorizedException>(
            () => service.GenerateChallengeAsync(1, ChallengeRequest(count: 5, source: AiMaterialSource.QuizSet, quizSetId: 42)));
    }

    [Fact]
    public async Task Challenge_QuizSetSource_WithoutQuizSetId_Throws()
    {
        var (service, _) = CreateService(aiEnabled: false);

        await Assert.ThrowsAsync<ValidException>(
            () => service.GenerateChallengeAsync(1, ChallengeRequest(count: 5, source: AiMaterialSource.QuizSet, quizSetId: null)));
    }

    [Fact]
    public async Task Challenge_NoCustomText_Throws()
    {
        var (service, _) = CreateService(aiEnabled: false);

        await Assert.ThrowsAsync<ValidException>(() => service.GenerateChallengeAsync(1, new AiChallengeRequest
        {
            Source = AiMaterialSource.Custom,
            CustomText = "",
            Settings = new AiBattleSettingsDto { QuestionCount = 5 }
        }));
    }

    // ── Grading (manifest) ───────────────────────────────────

    [Fact]
    public async Task GradeAnswer_CorrectKey_GainsPoints()
    {
        var (service, _) = CreateService(aiEnabled: false);
        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));

        var record = new AiAnswerRecordDto { QuestionIndex = 0, ChosenOptionKey = CorrectKeyFor(bundle.Manifest, 0), TimeSpent = 3 };
        var result = await service.GradeAnswerAsync(new AiAnswerRequest
        {
            BattleId = bundle.BattleId,
            Manifest = bundle.Manifest,
            Answers = new List<AiAnswerRecordDto> { record },
            QuestionIndex = 0
        });

        Assert.True(result.IsCorrect);
        Assert.Equal(100, result.BasePoints);
        Assert.InRange(result.Gained, 100, 125);
        Assert.Equal("answered", result.AiStatus);
    }

    [Fact]
    public async Task GradeAnswer_WrongKey_GivesZero()
    {
        var (service, _) = CreateService(aiEnabled: false);
        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));

        var result = await service.GradeAnswerAsync(new AiAnswerRequest
        {
            BattleId = bundle.BattleId,
            Manifest = bundle.Manifest,
            Answers = new List<AiAnswerRecordDto> { new() { QuestionIndex = 0, ChosenOptionKey = WrongKeyFor(bundle.Manifest, 0), TimeSpent = 3 } },
            QuestionIndex = 0
        });

        Assert.False(result.IsCorrect);
        Assert.Equal(0, result.Gained);
    }

    [Fact]
    public async Task GradeAnswer_TamperedManifest_Throws()
    {
        var (service, _) = CreateService(aiEnabled: false);
        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));

        var parts = bundle.Manifest.Split('.');
        var payload = parts[0];
        parts[0] = (payload[0] == 'A' ? 'B' : 'A') + payload[1..];
        var tampered = string.Join(".", parts);

        await Assert.ThrowsAsync<ValidException>(() => service.GradeAnswerAsync(new AiAnswerRequest
        {
            BattleId = bundle.BattleId,
            Manifest = tampered,
            Answers = new List<AiAnswerRecordDto> { new() { QuestionIndex = 0, ChosenOptionKey = "A", TimeSpent = 3 } },
            QuestionIndex = 0
        }));
    }

    [Fact]
    public async Task GradeAnswer_WrongBattleId_Throws()
    {
        var (service, _) = CreateService(aiEnabled: false);
        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));

        await Assert.ThrowsAsync<ValidException>(() => service.GradeAnswerAsync(new AiAnswerRequest
        {
            BattleId = Guid.NewGuid(),
            Manifest = bundle.Manifest,
            Answers = new List<AiAnswerRecordDto> { new() { QuestionIndex = 0, ChosenOptionKey = "A", TimeSpent = 3 } },
            QuestionIndex = 0
        }));
    }

    // ── Finish ───────────────────────────────────────────────

    [Fact]
    public async Task Finish_AllCorrect_ComputesResult()
    {
        var (service, _) = CreateService(aiEnabled: false);
        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));

        var answers = Enumerable.Range(0, 5)
            .Select(i => new AiAnswerRecordDto { QuestionIndex = i, ChosenOptionKey = CorrectKeyFor(bundle.Manifest, i), TimeSpent = 3 })
            .ToList();

        var result = await service.FinishAsync(new AiFinishRequest
        {
            BattleId = bundle.BattleId,
            Manifest = bundle.Manifest,
            Answers = answers
        });

        Assert.Equal(bundle.BattleId, result.BattleId);
        Assert.Equal(1f, result.Accuracy);
        Assert.Equal(5, result.BestStreak);
        Assert.Equal(5, result.QuestionsAnswered);
        Assert.Equal(5, result.Review.Count);
        Assert.InRange(result.YourScore, 500, 700);
        Assert.InRange(result.XpGained, 60, 71); // 20 + 40 + win(10)
        Assert.NotEmpty(result.Insights.StrongAreas);
    }

    [Fact]
    public async Task Finish_EmptyAnswers_ComputesZero()
    {
        var (service, _) = CreateService(aiEnabled: false);
        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));

        var result = await service.FinishAsync(new AiFinishRequest
        {
            BattleId = bundle.BattleId,
            Manifest = bundle.Manifest,
            Answers = new List<AiAnswerRecordDto>()
        });

        Assert.Equal(0f, result.Accuracy);
        Assert.Equal(0, result.YourScore);
        Assert.Equal(5, result.Review.Count);
        Assert.False(result.Won);
    }

    [Fact]
    public async Task Finish_TamperedManifest_Throws()
    {
        var (service, _) = CreateService(aiEnabled: false);
        var bundle = await service.GenerateChallengeAsync(1, ChallengeRequest(count: 5));

        var parts = bundle.Manifest.Split('.');
        parts[1] = (parts[1][0] == '0' ? '1' : '0') + parts[1][1..];
        var tampered = string.Join(".", parts);

        await Assert.ThrowsAsync<ValidException>(() => service.FinishAsync(new AiFinishRequest
        {
            BattleId = bundle.BattleId,
            Manifest = tampered,
            Answers = new List<AiAnswerRecordDto>()
        }));
    }

    // ── Settings normalization ───────────────────────────────

    [Fact]
    public async Task Challenge_InvalidSettings_AreClampedToAllowedValues()
    {
        var (service, _) = CreateService(aiEnabled: false);

        var bundle = await service.GenerateChallengeAsync(1, new AiChallengeRequest
        {
            Source = AiMaterialSource.Custom,
            CustomText = CustomTextContent,
            Settings = new AiBattleSettingsDto
            {
                QuestionCount = 100,     // → 10
                TimePerQuestion = 999,   // → 15
                Difficulty = "Nightmare", // → Adaptive
                QuestionTypes = new List<string> { "Essay" } // → MultipleChoice
            }
        });

        Assert.Equal(10, bundle.QuestionCount);
        Assert.Equal(15, bundle.TimePerQuestion);
        Assert.Equal("Adaptive", bundle.Difficulty);
    }
}