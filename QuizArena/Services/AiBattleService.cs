using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;
using System.Diagnostics;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace QuizArena.Services
{
    /// <summary>
    /// Backend cho AI Battle. Scoped service — không giữ state trận đấu.
    /// Stateless design: /challenge trả về "manifest" ký HMAC chứa đáp án + explanation,
    /// client giữ manifest và gửi lại theo từng /answer và lúc /finish để server chấm.
    /// LLM chỉ được gọi ở /analyze và /challenge (TRƯỚC trận). /answer và /finish chấm xác định.
    /// Khi AI tắt (Ai:Enabled=false) hoặc LLM lỗi/invalid → tự động fallback sinh câu từ material.
    /// </summary>
    public class AiBattleService : IAiBattleService
    {
        private const string ClientName = "AiBattle";
        private const int MaxSourceQuestionsForMaterial = 30;

        private static readonly JsonSerializerOptions CaseInsensitive = new()
        {
            PropertyNameCaseInsensitive = true
        };

        private readonly IConfiguration _config;
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly IQuizSetService _quizSetService;
        private readonly ILogger<AiBattleService> _logger;
        private readonly AppDbContext _context;
        private readonly bool _aiEnabled;
        private readonly string _signingKey;

        public AiBattleService(
            IConfiguration config,
            IHttpClientFactory httpClientFactory,
            IQuizSetService quizSetService,
            ILogger<AiBattleService> logger,
            AppDbContext context)
        {
            _config = config;
            _httpClientFactory = httpClientFactory;
            _quizSetService = quizSetService;
            _logger = logger;
            _context = context;
            _aiEnabled = bool.TryParse(_config["AI:Enabled"], out var e) && e;
            _signingKey = _config["Jwt:Key"] ?? "QuizArena-AiBattle-SigningKey";
        }

        // ───────────────────────────── Public API ─────────────────────────────

        public async Task<AiMaterialAnalysisDto> AnalyzeAsync(int userId, AiAnalyzeRequest request)
        {
            var material = await BuildMaterialAsync(userId, request.Source, request.QuizSetId, request.CustomText);

            if (!_aiEnabled)
                return BuildDeterministicAnalysis(material);

            try
            {
                var (system, userPrompt) = AiPromptProvider.BuildAnalyzePrompts(material.Text);
                var raw = await SendChatAsync(system, userPrompt);
                var parsed = TryParseAnalysis(raw);
                if (parsed == null)
                    return BuildDeterministicAnalysis(material);

                return new AiMaterialAnalysisDto
                {
                    Topic = string.IsNullOrWhiteSpace(parsed.Topic) ? material.TopicHint : parsed.Topic,
                    FocusAreas = NormalizeFocusAreas(parsed.FocusAreas, material.TopicHint),
                    Quality = NormalizeQuality(parsed.Quality),
                    Messages = parsed.Messages ?? new List<string>(),
                    Difficulty = NormalizeDifficultyLabel(parsed.Difficulty),
                    QuestionCount = 10,
                    TimePerQuestion = 15,
                };
            }
            catch (Exception)
            {
                return BuildDeterministicAnalysis(material);
            }
        }

        public async Task<AiBattleBundleDto> GenerateChallengeAsync(int userId, AiChallengeRequest request)
        {
            var swChallenge = Stopwatch.StartNew();
            var model = _config["AI:Model"] ?? "unknown";
            var logBase = new
            {
                Model = model,
                UserId = userId,
                QuestionCount = request.Settings?.QuestionCount ?? 0,
                QuestionTypes = request.Settings?.QuestionTypes != null ? string.Join(",", request.Settings.QuestionTypes) : "",
            };
            _logger.LogInformation("AiBattle::GenerateChallenge start {LogBase}", logBase);

            var settings = NormalizeSettings(request.Settings ?? new AiBattleSettingsDto());
            var material = await BuildMaterialAsync(userId, request.Source, request.QuizSetId, request.CustomText);
            _logger.LogInformation("AiBattle::GenerateChallenge material ready {ElapsedMs}ms materialLen={MaterialLen}",
                swChallenge.ElapsedMilliseconds, material.Text.Length);

            var battleId = Guid.NewGuid();
            var seed = SeedFromGuid(battleId);
            var usedFallback = false;

            var questions = (List<AiInternalQuestion>?)null;
            var topic = material.TopicHint;
            var focusAreas = new List<string> { material.TopicHint };

            if (_aiEnabled)
            {
                var swLlm = Stopwatch.StartNew();
                try
                {
                    var (system, userPrompt) = AiPromptProvider.BuildChallengePrompts(
                        material.Text, settings, request.Topic, request.FocusAreas);
                    _logger.LogInformation("AiBattle::GenerateChallenge prompt built {ElapsedMs}ms promptLen={PromptLen}",
                        swLlm.ElapsedMilliseconds, userPrompt.Length);

                    var raw = await SendChatAsync(system, userPrompt);
                    swLlm.Stop();
                    _logger.LogInformation("AiBattle::GenerateChallenge OpenRouter response received {LlmMs}ms bodyLen={BodyLen}",
                        swLlm.ElapsedMilliseconds, raw.Length);

                    var parsed = TryParseChallenge(raw);
                    _logger.LogInformation("AiBattle::GenerateChallenge parsed json {ElapsedMs}ms parsedOk={ParsedOk}",
                    swChallenge.ElapsedMilliseconds, parsed != null);

                    var validationErrors = new List<string>();
                    if (parsed != null &&
                        ValidateGeneratedQuestions(parsed.Questions, settings, out var vErrors))
                    {
                        questions = parsed.Questions;
                        topic = string.IsNullOrWhiteSpace(parsed.Topic) ? material.TopicHint : parsed.Topic;
                        focusAreas = NormalizeFocusAreas(parsed.FocusAreas, topic)
                            .Concat(material.Sources)
                            .Distinct(StringComparer.OrdinalIgnoreCase)
                            .Take(12)
                            .ToList();
                        _logger.LogInformation("AiBattle::GenerateChallenge validated {ElapsedMs}ms questionCount={QuestionCount}",
                            swChallenge.ElapsedMilliseconds, questions.Count);
                    }
                    else
                    {
                        usedFallback = true;
                        var reasons = validationErrors.Count > 0 ? string.Join(" | ", validationErrors) : "llm json/parse failed";
                        _logger.LogWarning("AiBattle::GenerateChallenge validation failed, falling back {ElapsedMs}ms reasons={Reasons}",
                            swChallenge.ElapsedMilliseconds, reasons);
                    }
                }
                catch (Exception ex)
                {
                    questions = null;
                    usedFallback = true;
                    swLlm.Stop();
                    _logger.LogWarning(ex, "AiBattle::GenerateChallenge exception, falling back {ElapsedMs}ms", swLlm.ElapsedMilliseconds);
                }
            }
            else
            {
                usedFallback = true;
            }

            questions ??= BuildFallbackQuestions(material, settings, seed);
            _logger.LogInformation("AiBattle::GenerateChallenge fallback decision {ElapsedMs}ms usedFallback={UsedFallback} questionCount={QuestionCount}",
                swChallenge.ElapsedMilliseconds, usedFallback, questions.Count);

            // Gán index 0-based cho từng câu.
            for (var i = 0; i < questions.Count; i++) questions[i].Index = i;

            var envelope = new AiManifestEnvelope
            {
                BattleId = battleId,
                TimePerQuestion = settings.TimePerQuestion,
                // Analytics provenance (additive; grading ignores these fields).
                Source = request.Source,
                QuizSetId = request.QuizSetId,
                GenerationMode = usedFallback ? "fallback" : "ai",
                Questions = questions,
            };
            var manifest = SignManifest(JsonSerializer.Serialize(envelope));

            var bundle = new AiBattleBundleDto
            {
                BattleId = battleId,
                Topic = topic,
                FocusAreas = focusAreas,
                QuestionCount = questions.Count,
                TimePerQuestion = settings.TimePerQuestion,
                Difficulty = settings.Difficulty,
                GenerationMode = usedFallback ? "fallback" : "ai",
                Sources = material.Sources,
                Questions = questions.Select(ToClientQuestion).ToList(),
                Manifest = manifest,
            };
            _logger.LogInformation("AiBattle::GenerateChallenge complete total={TotalMs}ms usedFallback={UsedFallback} questionCount={QuestionCount}",
                swChallenge.ElapsedMilliseconds, usedFallback, bundle.QuestionCount);
            return bundle;
        }

        public Task<AiAnswerResultDto> GradeAnswerAsync(AiAnswerRequest request)
        {
            var envelope = VerifyAndParseManifest(request.Manifest, request.BattleId);
            var graded = GradeAll(envelope, request.Answers);
            var record = graded.FirstOrDefault(r => r.QuestionIndex == request.QuestionIndex)
                         ?? graded.LastOrDefault()
                         ?? new AiGradedRecord
                         {
                             QuestionIndex = -1,
                             IsCorrect = false,
                             TimeSpent = 0,
                             ChosenOptionKey = string.Empty,
                         };

            var aiScore = record.QuestionIndex >= 0
                ? ComputeAiScore(envelope.Questions, envelope.TimePerQuestion, SeedFromGuid(envelope.BattleId), record.QuestionIndex + 1).Score
                : 0;

            return Task.FromResult(new AiAnswerResultDto
            {
                BattleId = request.BattleId,
                QuestionIndex = record.QuestionIndex,
                IsCorrect = record.IsCorrect,
                Gained = record.Gained,
                BasePoints = record.IsCorrect ? QuickMatchRules.CorrectBasePoints : 0,
                SpeedBonus = record.SpeedBonus,
                StreakBonus = record.StreakBonus,
                Streak = record.Streak,
                TotalScore = record.TotalScore,
                AiScore = aiScore,
                Reaction = ReactionFor(record.IsCorrect, record.Streak, record.QuestionIndex),
                AiStatus = "answered",
            });
        }

        public async Task<AiBattleResultDto> FinishAsync(int userId, AiFinishRequest request)
        {
            var envelope = VerifyAndParseManifest(request.Manifest, request.BattleId);
            var questions = envelope.Questions;
            var graded = GradeAll(envelope, request.Answers);

            var totalScore = graded.Count > 0 ? graded[^1].TotalScore : 0;
            var correctCount = graded.Count(g => g.IsCorrect);
            var accuracy = questions.Count > 0 ? (float)correctCount / questions.Count : 0f;
            var bestStreak = graded.Count > 0 ? graded[^1].BestStreakSoFar : 0;

            var (aiScore, _, _) = ComputeAiScore(questions, envelope.TimePerQuestion, SeedFromGuid(envelope.BattleId));

            var won = totalScore > aiScore;
            var draw = totalScore == aiScore;
            var xpGained = QuickMatchRules.XpFor(accuracy, won);

            var insights = BuildInsights(questions, graded);
            var review = BuildReview(questions, graded, envelope.TimePerQuestion);

            var result = new AiBattleResultDto
            {
                BattleId = envelope.BattleId,
                Won = won,
                Draw = draw,
                YourScore = totalScore,
                AiScore = aiScore,
                Accuracy = accuracy,
                BestStreak = bestStreak,
                QuestionsAnswered = questions.Count,
                XpGained = xpGained,
                AiPerformance = BuildAiPerformance(insights),
                Insights = insights,
                Review = review,
            };

            // Analytics persistence only — computed result above is authoritative and already final.
            // Any persistence failure is logged and swallowed so scoring/result behavior never changes.
            // XpGained is recorded, intentionally NOT applied to User (no behavior change).
            await TryPersistBattleAsync(userId, request, envelope, graded, result);

            return result;
        }

        /// <summary>
        /// Persists one AiBattle + AiBattleAnswer rows. Idempotent on BattleId (natural key):
        /// a repeated finish returns without inserting duplicates. Never throws — analytics
        /// is secondary to returning the authoritative battle result. No LLM calls here.
        /// </summary>
        private async Task TryPersistBattleAsync(
            int userId,
            AiFinishRequest request,
            AiManifestEnvelope envelope,
            List<AiGradedRecord> graded,
            AiBattleResultDto result)
        {
            try
            {
                var battleId = envelope.BattleId;
                if (await _context.AiBattles.AnyAsync(b => b.Id == battleId))
                    return;

                var finishedAt = DateTime.UtcNow;

                // CategoryId: server-resolved from QuizSet; null for Custom material or deleted sets.
                int? categoryId = null;
                if (envelope.QuizSetId.HasValue)
                {
                    var quizSet = await _context.QuizSets.FindAsync(envelope.QuizSetId.Value);
                    categoryId = quizSet?.CategoryId;
                }

                // DurationSeconds: elapsed battle time from client-reported start when sane,
                // otherwise active answering time. Never trusted blindly — always clamped.
                int durationSeconds;
                if (request.StartedAt.HasValue
                    && request.StartedAt.Value <= finishedAt + TimeSpan.FromMinutes(5))
                {
                    durationSeconds = (int)Math.Clamp((finishedAt - request.StartedAt.Value).TotalSeconds, 0, 12 * 3600);
                }
                else
                {
                    durationSeconds = graded.Sum(g => Math.Max(0, g.TimeSpent));
                }

                var focusByIndex = envelope.Questions.ToDictionary(q => q.Index, q => q.FocusArea);

                var battle = new AiBattle
                {
                    Id = battleId,
                    UserId = userId,
                    Source = string.IsNullOrWhiteSpace(envelope.Source) ? AiMaterialSource.Custom : envelope.Source,
                    QuizSetId = envelope.QuizSetId,
                    CategoryId = categoryId,
                    GenerationMode = envelope.GenerationMode,
                    QuestionCount = envelope.Questions.Count,
                    CorrectCount = graded.Count(g => g.IsCorrect),
                    Accuracy = result.Accuracy,
                    YourScore = result.YourScore,
                    AiScore = result.AiScore,
                    Won = result.Won,
                    Draw = result.Draw,
                    BestStreak = result.BestStreak,
                    XpGained = result.XpGained,
                    StartedAt = request.StartedAt,
                    FinishedAt = finishedAt,
                    DurationSeconds = durationSeconds,
                };
                _context.AiBattles.Add(battle);

                // One row per answered question. Defensive first-wins dedupe by QuestionIndex:
                // a well-formed battle answers each question once, so every row is AttemptNo = 1.
                var seen = new HashSet<int>();
                foreach (var record in graded)
                {
                    if (!seen.Add(record.QuestionIndex))
                        continue;
                    focusByIndex.TryGetValue(record.QuestionIndex, out var focusArea);
                    _context.AiBattleAnswers.Add(new AiBattleAnswer
                    {
                        Battle = battle,
                        QuestionIndex = record.QuestionIndex,
                        QuestionId = null, // AI-generated questions are not DB rows.
                        FocusArea = string.IsNullOrWhiteSpace(focusArea) ? null : focusArea.Trim(),
                        ChosenOptionKey = record.ChosenOptionKey ?? string.Empty,
                        TimeSpent = Math.Max(0, record.TimeSpent),
                        IsCorrect = record.IsCorrect,
                        Gained = Math.Max(0, record.Gained),
                        AnsweredAt = finishedAt,
                    });
                }

                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException ex)
            {
                // Unique-key race: a concurrent finish won — the battle is already recorded.
                _logger.LogWarning(ex, "AiBattle::Finish persist race for battle {BattleId}", envelope.BattleId);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "AiBattle::Finish persist failed for battle {BattleId}", envelope.BattleId);
            }
        }

        // ───────────────────────────── Helpers ─────────────────────────────

        private async Task<AiMaterial> BuildMaterialAsync(int userId, string source, int? quizSetId, string? customText)
        {
            if (string.Equals(source, AiMaterialSource.QuizSet, StringComparison.OrdinalIgnoreCase))
            {
                if (!quizSetId.HasValue)
                    throw new ValidException("Quiz set id is required for a lesson challenge.");

                var quizSet = await _quizSetService.GetQuizSetDetailAsync(quizSetId.Value);
                if (quizSet.CreatorId != userId && !quizSet.IsPublic)
                    throw new UnauthorizedException("Bạn không phải chủ sở hữu bộ quiz này.");

                var sb = new StringBuilder();
                sb.AppendLine($"Quiz set: {quizSet.Title}");
                if (!string.IsNullOrWhiteSpace(quizSet.Description))
                    sb.AppendLine($"Description: {quizSet.Description}");

                var i = 0;
                foreach (var q in quizSet.Questions.Take(MaxSourceQuestionsForMaterial))
                {
                    i++;
                    sb.AppendLine($"Q{i}: {q.QuestionText}");
                    foreach (var o in q.Options.OrderBy(o => o.DisplayOrder))
                        sb.AppendLine($"  {o.Key}) {o.Text}");
                    if (!string.IsNullOrWhiteSpace(q.ExplanationText))
                        sb.AppendLine($"  Explanation: {q.ExplanationText}");
                }

                return new AiMaterial(
                    AiPromptProvider.Truncate(sb.ToString(), AiPromptProvider.MaxMaterialChars),
                    string.IsNullOrWhiteSpace(quizSet.Title) ? "Your lesson" : quizSet.Title,
                    quizSet.Questions,
                    new List<string> { $"QuizSet: {quizSet.Title}" });
            }

            var text = customText?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(text))
                throw new ValidException("Custom material is required.");

            var topic = FirstMeaningfulLine(text) ?? "Your custom material";
            return new AiMaterial(
                AiPromptProvider.Truncate(text, AiPromptProvider.MaxMaterialChars),
                topic,
                null,
                new List<string> { "Custom material" });
        }

        private static AiMaterialAnalysisDto BuildDeterministicAnalysis(AiMaterial material)
        {
            var hasRealQuestions = material.SourceQuestions is { Count: > 0 };
            var quality = hasRealQuestions && material.SourceQuestions!.Count >= 3 ? "rich" : "limited";
            var vn = IsVietnameseText(material.Text);
            var messages = new List<string>();
            if (!hasRealQuestions)
            {
                messages.Add(vn
                    ? "Tôi chỉ tìm thấy một lượng nhỏ tài liệu. Tôi có thể tạo thử thách cơ bản từ đó, nhưng số câu hỏi có thể bị hạn chế."
                    : "I found only a small amount of material. I can create a basic challenge from it, but the questions may be limited.");
            }

            var areas = new List<string>();
            if (material.SourceQuestions is { Count: > 0 })
            {
                var set = material.SourceQuestions;
                var difficultyCount = set.GroupBy(q => q.Difficulty).Count();
                areas.Add(material.TopicHint);
                areas.Add(difficultyCount > 1
                    ? (vn ? "Độ khó đa dạng" : "Mixed difficulty")
                    : (vn ? "Khái niệm cốt lõi" : "Core concepts"));
            }
            else
            {
                areas = new List<string> { material.TopicHint, vn ? "Hiểu biết chung" : "General understanding" };
            }

            return new AiMaterialAnalysisDto
            {
                Topic = material.TopicHint,
                FocusAreas = areas,
                Quality = quality,
                Messages = messages,
                Difficulty = "Adaptive",
                QuestionCount = 10,
                TimePerQuestion = 15,
            };
        }

        // ── Deterministic fallback (không LLM) ──
        private static List<AiInternalQuestion> BuildFallbackQuestions(AiMaterial material, AiBattleSettingsDto settings, int seed)
        {
            if (material.SourceQuestions is { Count: > 0 })
                return BuildFallbackFromQuizSet(material, settings, seed);

            return BuildFallbackFromText(material.Text, material.TopicHint, settings, seed);
        }

        private static List<AiInternalQuestion> BuildFallbackFromQuizSet(AiMaterial material, AiBattleSettingsDto settings, int seed)
        {
            var pool = material.SourceQuestions!
                .Where(q => q.QuestionType != "MultipleCorrect"
                            && q.Options != null
                            && q.Options.Count(o => o.IsCorrect) == 1)
                .Select(q => new AiInternalQuestion
                {
                    Index = 0,
                    QuestionText = q.QuestionText ?? string.Empty,
                    Explanation = q.ExplanationText,
                    Difficulty = q.Difficulty switch { 1 => 1, 3 => 3, _ => 2 },
                    QuestionType = "MultipleChoice",
                    FocusArea = material.TopicHint,
                    SourceRef = material.Sources.FirstOrDefault(),
                    Options = q.Options
                        .OrderBy(o => o.DisplayOrder)
                        .Select(o => new AiInternalOption
                        {
                            Key = NormalizeKey(o.Key, 0),
                            Text = o.Text ?? string.Empty,
                            DisplayOrder = o.DisplayOrder,
                            IsCorrect = o.IsCorrect,
                        })
                        .ToList(),
                })
                .Where(q => IsValidOptionSet(q.Options))
                .ToList();

            if (pool.Count == 0)
                return BuildFallbackFromText(material.Text, material.TopicHint, settings, seed);

            Shuffle(pool, seed);
            return pool.Take(settings.QuestionCount).ToList();
        }

        private static List<AiInternalQuestion> BuildFallbackFromText(string material, string topic, AiBattleSettingsDto settings, int seed)
        {
            var wantMc = settings.QuestionTypes.Contains("MultipleChoice");
            var wantTf = settings.QuestionTypes.Contains("TrueFalse");
            if (!wantMc && !wantTf) wantMc = true;

            var vn = IsVietnameseText(material);
            var mcStems = vn
                ? new[]
                {
                    "Dựa vào tài liệu của bạn, câu nào sau đây là ĐÚNG?",
                    "Theo tài liệu của bạn, phát biểu nào sau đây đúng?",
                    "Dựa vào nội dung được cung cấp, khẳng định nào dưới đây chính xác?",
                    "Xem lại tài liệu của bạn — hãy chọn phát biểu ĐÚNG.",
                }
                : new[]
                {
                    "Based on your material, which of these statements is TRUE?",
                    "According to your material, which statement is correct?",
                    "Review your material — which of the following is an accurate statement?",
                    "Which statement below is TRUE according to the provided material?",
                };
            var mcExplanation = vn
                ? $"Chỉ duy nhất một trong những câu sau được hỗ trợ bởi tài liệu của bạn về \"{topic}\"."
                : $"Only one of these statements is supported by your material about \"{topic}\".";
            var tfStem = vn
                ? "Theo tài liệu được cung cấp, khẳng định sau đây đúng hay sai?"
                : "According to the provided material, is the following statement true or false?";
            var tfExplanation = vn
                ? $"Khẳng định được trích từ tài liệu của bạn về \"{topic}\"."
                : $"The statement is taken from your material about \"{topic}\".";
            var tfRecheckExplanation = vn
                ? $"Khẳng định được trích từ tài liệu của bạn về \"{topic}\" — hãy kiểm tra lại chi tiết này."
                : $"The statement is taken from your material about \"{topic}\" — re-check this detail.";

            var statements = ExtractStatements(material);
            if (statements.Count == 0)
                statements.Add(string.IsNullOrWhiteSpace(topic) ? material : topic);

            Shuffle(statements, seed);

            var requested = Math.Max(settings.QuestionCount, 0);
            var result = new List<AiInternalQuestion>();
            var usedStatement = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var mcIndex = 0;

            foreach (var st in statements)
            {
                if (result.Count >= requested) break;

                // MultipleChoice: đúng = câu gốc verbatim; nhiễu = câu khác bị phủ định (Sai theo material).
                // Mỗi MCQ phải có đủ 3 nhiễu (→ tổng 4 options); thiếu nhiễu thì bỏ qua để không tạo MCQ "không đủ đáp án".
                if (wantMc && result.Count < requested)
                {
                    var distractors = statements
                        .Where(o => !string.Equals(o, st, StringComparison.OrdinalIgnoreCase))
                        .Select(NegateStatement)
                        .Where(n => n != null
                                    && !string.Equals(n, st, StringComparison.OrdinalIgnoreCase)
                                    && !statements.Any(s => string.Equals(s, n, StringComparison.OrdinalIgnoreCase)))
                        .Distinct(StringComparer.OrdinalIgnoreCase)
                        .Take(3)
                        .ToList();
                    if (distractors.Count == 3)
                    {
                        usedStatement.Add(st);
                        var options = new List<AiInternalOption>
                        {
                            new() { Key = NormalizeKey(null, 0), Text = st, DisplayOrder = 0, IsCorrect = true },
                        };
                        for (var d = 0; d < distractors.Count; d++)
                            options.Add(new AiInternalOption
                            {
                                Key = NormalizeKey(null, d + 1),
                                Text = distractors[d]!,
                                DisplayOrder = d + 1,
                                IsCorrect = false,
                            });
                        Shuffle(options, seed + result.Count);
                        result.Add(BuildFallbackQuestion(
                            result.Count,
                            mcStems[mcIndex % mcStems.Length],
                            mcExplanation,
                            topic,
                            st,
                            "MultipleChoice",
                            2,
                            options));
                        mcIndex++;
                    }
                }

                // TrueFalse: statement verbatim (Đúng) + phiên bản phủ định (Sai) để khai thác cùng ý theo hướng khác.
                if (wantTf && result.Count < requested && usedStatement.Add(st))
                {
                    result.Add(BuildFallbackQuestion(
                        result.Count,
                        tfStem,
                        tfExplanation,
                        topic,
                        st,
                        "TrueFalse",
                        1,
                        BuildTrueFalseOptions(true)));
                }

                if (wantTf && result.Count < requested)
                {
                    var negated = NegateStatement(st);
                    if (negated != null
                        && usedStatement.Add(negated)
                        && !statements.Any(s => string.Equals(s, negated, StringComparison.OrdinalIgnoreCase)))
                    {
                        result.Add(BuildFallbackQuestion(
                            result.Count,
                            tfStem,
                            tfRecheckExplanation,
                            topic,
                            negated,
                            "TrueFalse",
                            2,
                            BuildTrueFalseOptions(false)));
                    }
                }
            }

            return result;
        }

        private static List<string> ExtractStatements(string material)
        {
            return material
                .Split(new[] { '.', '!', '?', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries)
                .Select(s => s.Trim().Trim('"', ' ', '-', '*', '•', '#', '\t'))
                .Where(s => s.Length >= 25 && s.Length <= 500)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();
        }

        /// <summary>Phủ định một câu để tạo statement SAI một cách xác định — không chạm vào câu đã phủ định.</summary>
        private static string? NegateStatement(string s)
        {
            var trimmed = (s ?? string.Empty).Trim();
            if (string.IsNullOrWhiteSpace(trimmed)) return null;

            var end = trimmed.Length;
            while (end > 0 && (trimmed[end - 1] == '.' || trimmed[end - 1] == '!' || trimmed[end - 1] == '?' || trimmed[end - 1] == ';'))
                end--;
            var trailingPunct = trimmed[end..];
            var body = " " + trimmed[..end].TrimEnd() + " ";

            var lower = body.ToLowerInvariant();
            if (lower.Contains("không phải là")
                || lower.Contains(" không ")
                || lower.StartsWith("không ")
                || lower.Contains(" not ")
                || lower.Contains(" is not ")
                || lower.Contains(" are not ")
                || lower.Contains(" was not ")
                || lower.Contains(" were not ")
                || lower.Contains(" has not ")
                || lower.Contains(" have not ")
                || lower.Contains(" cannot ")
                || lower.Contains(" can't ")
                || lower.Contains(" isn't ")
                || lower.Contains(" aren't ")
                || lower.Contains(" wasn't ")
                || lower.Contains(" weren't ")
                || lower.Contains(" doesn't ")
                || lower.Contains(" don't ")
                || lower.Contains(" must not ")
                || lower.Contains(" won't "))
                return null;

            var negated = NegateBody(body, lower);
            return negated == null ? null : negated.Trim() + trailingPunct;
        }

        private static string? NegateBody(string body, string lower)
        {
            // Tiếng Việt — kiểm tra token cụ thể trước, "được" làm fallback chung sau.
            if (lower.Contains(" được sử dụng để ")) return ReplaceAnchored(body, " được sử dụng để ", " không được sử dụng để ");
            if (lower.Contains(" được dùng để ")) return ReplaceAnchored(body, " được dùng để ", " không được dùng để ");
            if (lower.Contains(" được gọi là ")) return ReplaceAnchored(body, " được gọi là ", " không được gọi là ");
            if (lower.Contains(" được chia thành ")) return ReplaceAnchored(body, " được chia thành ", " không được chia thành ");
            if (lower.Contains(" cho biết ")) return ReplaceAnchored(body, " cho biết ", " không cho biết ");
            if (lower.Contains(" trả về ")) return ReplaceAnchored(body, " trả về ", " không trả về ");
            if (lower.Contains(" chứa ")) return ReplaceAnchored(body, " chứa ", " không chứa ");
            if (lower.Contains(" gồm ")) return ReplaceAnchored(body, " gồm ", " không gồm ");
            if (lower.Contains(" nằm ")) return ReplaceAnchored(body, " nằm ", " không nằm ");
            if (lower.Contains(" dùng ")) return ReplaceAnchored(body, " dùng ", " không dùng ");
            if (lower.Contains(" sử dụng ")) return ReplaceAnchored(body, " sử dụng ", " không sử dụng ");
            if (lower.Contains(" được ")) return ReplaceAnchored(body, " được ", " không được ");
            if (lower.Contains(" có ")) return ReplaceAnchored(body, " có ", " không có ");
            if (lower.Contains(" là ")) return ReplaceAnchored(body, " là ", " không phải là ");

            // Tiếng Anh
            if (lower.Contains(" is used to ")) return ReplaceAnchored(body, " is used to ", " is not used to ");
            if (lower.Contains(" are used to ")) return ReplaceAnchored(body, " are used to ", " are not used to ");
            if (lower.Contains(" is ")) return ReplaceAnchored(body, " is ", " is not ");
            if (lower.Contains(" are ")) return ReplaceAnchored(body, " are ", " are not ");
            if (lower.Contains(" was ")) return ReplaceAnchored(body, " was ", " was not ");
            if (lower.Contains(" were ")) return ReplaceAnchored(body, " were ", " were not ");
            if (lower.Contains(" returns ")) return ReplaceAnchored(body, " returns ", " does not return ");
            if (lower.Contains(" contains ")) return ReplaceAnchored(body, " contains ", " does not contain ");
            if (lower.Contains(" includes ")) return ReplaceAnchored(body, " includes ", " does not include ");
            if (lower.Contains(" requires ")) return ReplaceAnchored(body, " requires ", " does not require ");
            if (lower.Contains(" provides ")) return ReplaceAnchored(body, " provides ", " does not provide ");
            if (lower.Contains(" supports ")) return ReplaceAnchored(body, " supports ", " does not support ");
            if (lower.Contains(" uses ")) return ReplaceAnchored(body, " uses ", " does not use ");
            if (lower.Contains(" allows ")) return ReplaceAnchored(body, " allows ", " does not allow ");
            if (lower.Contains(" has ")) return ReplaceAnchored(body, " has ", " does not have ");
            if (lower.Contains(" have ")) return ReplaceAnchored(body, " have ", " do not have ");
            if (lower.Contains(" can ")) return ReplaceAnchored(body, " can ", " cannot ");
            if (lower.Contains(" must ")) return ReplaceAnchored(body, " must ", " must not ");
            if (lower.Contains(" will ")) return ReplaceAnchored(body, " will ", " will not ");

            return null;
        }

        private static string ReplaceAnchored(string s, string from, string to)
        {
            var idx = s.IndexOf(from, StringComparison.OrdinalIgnoreCase);
            if (idx < 0) return s;
            return s[..idx] + to + s[(idx + from.Length)..];
        }

        private static readonly System.Text.RegularExpressions.Regex VietnameseDiacritics = new(
            "[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđĐ]");

        /// <summary>Heuristic nhẹ: có ký tự dấu tiếng Việt → coi material/giao diện là tiếng Việt.</summary>
        private static bool IsVietnameseText(string? text)
        {
            return !string.IsNullOrWhiteSpace(text) && VietnameseDiacritics.IsMatch(text);
        }

        private static AiInternalQuestion BuildFallbackQuestion(
            int index, string questionText, string explanation, string topic, string statement,
            string questionType, int difficulty, List<AiInternalOption> options)
        {
            return new AiInternalQuestion
            {
                Index = index,
                QuestionText = questionText,
                Explanation = explanation,
                Difficulty = difficulty,
                QuestionType = questionType,
                FocusArea = topic,
                SourceRef = $"Material·{commitKey(statement)}",
                Options = options,
                DerivedStatement = statement,
            };
        }

        private static List<AiInternalOption> BuildTrueFalseOptions(bool statementIsTrue)
        {
            return new List<AiInternalOption>
            {
                new() { Key = "A", Text = "True", DisplayOrder = 0, IsCorrect = statementIsTrue },
                new() { Key = "B", Text = "False", DisplayOrder = 1, IsCorrect = !statementIsTrue },
            };
        }

        // ── LLM communication ──
        private async Task<string> SendChatAsync(string system, string user)
        {
            var ai = _config.GetSection("AI");
            var baseUrl = ai["BaseUrl"] ?? string.Empty;
            var apiKey = ai["ApiKey"] ?? string.Empty;
            var model = ai["Model"] ?? string.Empty;

            if (string.IsNullOrWhiteSpace(baseUrl) || string.IsNullOrWhiteSpace(model) || string.IsNullOrWhiteSpace(apiKey))
                throw new InvalidOperationException("AI service is not configured.");

            using var client = _httpClientFactory.CreateClient(ClientName);

            var maxTokensRaw = ai["MaxTokens"];
            var maxTokens = string.IsNullOrWhiteSpace(maxTokensRaw)
                ? null
                : int.TryParse(maxTokensRaw, out var mt) && mt > 0 ? (int?)mt : null;

            var body = new
            {
                model,
                temperature = 0.7,
                response_format = new { type = "json_object" },
                max_tokens = maxTokens,
                messages = new object[]
                {
                    new { role = "system", content = system },
                    new { role = "user", content = user },
                },
            };

            using var request = new HttpRequestMessage(HttpMethod.Post, baseUrl.TrimEnd('/') + "/chat/completions");
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
            request.Content = JsonContent.Create(body);

            var swLlm = Stopwatch.StartNew();
            using var response = await client.SendAsync(request);
            swLlm.Stop();
            _logger.LogInformation("AiBattle::LlmCall completed model={Model} status={(int)response.StatusCode} llmMs={LlmMs}",
                model, (int)response.StatusCode, swLlm.ElapsedMilliseconds);
            response.EnsureSuccessStatusCode();

            var swRead = Stopwatch.StartNew();
            var responseJson = await response.Content.ReadAsStringAsync();
            _logger.LogInformation("AiBattle::LlmCall body read readMs={ReadMs} bodyLen={BodyLen}",
                swRead.ElapsedMilliseconds, responseJson.Length);

            using var doc = JsonDocument.Parse(responseJson);
            return doc.RootElement
                .GetProperty("choices")[0]
                .GetProperty("message")
                .GetProperty("content")
                .GetString() ?? string.Empty;
        }

        // ── LLM output parsing ──
        private static AiLlmAnalysis? TryParseAnalysis(string raw)
        {
            var content = AiPromptProvider.StripJsonFences(raw);
            if (string.IsNullOrWhiteSpace(content)) return null;
            try
            {
                return JsonSerializer.Deserialize<AiLlmAnalysis>(content, CaseInsensitive);
            }
            catch (JsonException)
            {
                return null;
            }
        }

        private static AiLlmChallenge? TryParseChallenge(string raw)
        {
            var content = AiPromptProvider.StripJsonFences(raw);
            if (string.IsNullOrWhiteSpace(content)) return null;
            try
            {
                var parsed = JsonSerializer.Deserialize<AiLlmChallenge>(content, CaseInsensitive);
                if (parsed?.Questions == null) return null;
                var questions = new List<AiInternalQuestion>();
                foreach (var q in parsed.Questions)
                    questions.Add(NormalizeQuestion(q));
                parsed.Questions = questions;
                return parsed;
            }
            catch (JsonException)
            {
                return null;
            }
        }

        private static AiInternalQuestion NormalizeQuestion(AiInternalQuestion q)
        {
            var questionText = q.QuestionText?.Trim() ?? string.Empty;
            var statement = q.DerivedStatement?.Trim();
            var questionType = NormalizeQuestionType(q.QuestionType);
            if (string.IsNullOrWhiteSpace(statement) && questionType == "TrueFalse")
                statement = questionText;

            var options = (q.Options ?? new List<AiInternalOption>())
                .OrderBy(o => o.DisplayOrder)
                .ThenBy(o => o.Key)
                .Select((o, i) => new AiInternalOption
                {
                    Key = NormalizeKey(o.Key, i),
                    Text = o.Text?.Trim() ?? string.Empty,
                    DisplayOrder = o.DisplayOrder,
                    IsCorrect = o.IsCorrect,
                })
                .ToList();

            return new AiInternalQuestion
            {
                QuestionText = questionText,
                Explanation = q.Explanation?.Trim() ?? string.Empty,
                QuestionType = questionType,
                FocusArea = q.FocusArea?.Trim() ?? string.Empty,
                SourceRef = q.SourceRef?.Trim(),
                Difficulty = q.Difficulty is >= 1 and <= 3 ? q.Difficulty : 2,
                Options = options,
                DerivedStatement = statement,
            };
        }

        /// <summary>Chuẩn hoá type LLM trả về: TrueFalse | MultipleChoice (ép các giá trị lạ về MultipleChoice).</summary>
        private static string NormalizeQuestionType(string? value)
        {
            if (string.IsNullOrWhiteSpace(value)) return "MultipleChoice";
            if (value.Contains("true", StringComparison.OrdinalIgnoreCase) &&
                value.Contains("false", StringComparison.OrdinalIgnoreCase))
                return "TrueFalse";
            if (value.Contains("multi", StringComparison.OrdinalIgnoreCase) ||
                value.Contains("choice", StringComparison.OrdinalIgnoreCase))
                return "MultipleChoice";
            return "MultipleChoice";
        }

        // ── Validation ──
        private static bool ValidateGeneratedQuestions(List<AiInternalQuestion> questions, AiBattleSettingsDto settings, out List<string> errors)
        {
            errors = new List<string>();
            if (questions.Count != settings.QuestionCount)
            {
                errors.Add($"Expected {settings.QuestionCount} questions but got {questions.Count}.");
                return false;
            }

            var seenText = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var seenStatement = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            for (var i = 0; i < questions.Count; i++)
            {
                var q = questions[i];
                if (string.IsNullOrWhiteSpace(q.QuestionText) || q.QuestionText.Length > 1000)
                {
                    errors.Add($"Question {i + 1}: question text missing or too long.");
                    return false;
                }
                if (!seenText.Add(q.QuestionText))
                {
                    errors.Add($"Question {i + 1}: duplicate question text.");
                    return false;
                }
                if (string.IsNullOrWhiteSpace(q.Explanation) || q.Explanation.Length > 2000)
                {
                    errors.Add($"Question {i + 1}: explanation missing or too long.");
                    return false;
                }
                if (q.Difficulty is < 1 or > 3)
                {
                    errors.Add($"Question {i + 1}: difficulty must be 1..3.");
                    return false;
                }
                if (q.QuestionType != "MultipleChoice" && q.QuestionType != "TrueFalse")
                {
                    errors.Add($"Question {i + 1}: unsupported question type.");
                    return false;
                }
                if (!IsValidOptionSet(q.Options, q.QuestionType == "TrueFalse"))
                {
                    errors.Add($"Question {i + 1}: options are invalid.");
                    return false;
                }
                if (q.Options.Select(o => o.Text).Distinct(StringComparer.OrdinalIgnoreCase).Count() != q.Options.Count)
                {
                    errors.Add($"Question {i + 1}: duplicate option text.");
                    return false;
                }
                if (!string.IsNullOrWhiteSpace(q.DerivedStatement) && !seenStatement.Add(q.DerivedStatement))
                {
                    errors.Add($"Question {i + 1}: duplicate statement content.");
                    return false;
                }
            }

            return true;
        }

        private static bool IsValidOptionSet(List<AiInternalOption>? options, bool trueFalse = false)
        {
            if (options == null) return false;
            if (trueFalse)
            {
                if (options.Count != 2) return false;
            }
            else
            {
                // MultipleChoice phải có đúng 4-5 options (1 đúng + 3-4 sai) — không chấp nhận MCQ 2-3 options nữa.
                if (options.Count is < 4 or > 5) return false;
            }
            if (options.Any(o => string.IsNullOrWhiteSpace(o.Key) || o.Key.Length > 5 || string.IsNullOrWhiteSpace(o.Text) || o.Text.Length > 500))
                return false;
            if (options.Select(o => o.Key).Distinct(StringComparer.OrdinalIgnoreCase).Count() != options.Count)
                return false;
            return options.Count(o => o.IsCorrect) == 1;
        }

        // ── Manifest (HMAC-signed, stateless grading) ──
        private string SignManifest(string canonicalJson)
        {
            var payload = Convert.ToBase64String(Encoding.UTF8.GetBytes(canonicalJson));
            var hash = ComputeHmac(canonicalJson);
            return payload + "." + Convert.ToHexString(hash);
        }

        private AiManifestEnvelope VerifyAndParseManifest(string manifest, Guid battleId)
        {
            if (string.IsNullOrWhiteSpace(manifest))
                throw new ValidException("Battle manifest is missing.");

            var parts = manifest.Split('.');
            if (parts.Length != 2)
                throw new ValidException("Battle manifest is malformed.");

            string canonical;
            try
            {
                canonical = Encoding.UTF8.GetString(Convert.FromBase64String(parts[0]));
            }
            catch (FormatException)
            {
                throw new ValidException("Battle manifest is malformed.");
            }

            var expected = ComputeHmac(canonical);
            var actual = new byte[0];
            try
            {
                actual = Convert.FromHexString(parts[1]);
            }
            catch (FormatException)
            {
                throw new ValidException("Battle manifest signature is invalid.");
            }

            if (expected.Length != actual.Length ||
                !CryptographicOperations.FixedTimeEquals(expected, actual))
                throw new ValidException("Battle manifest signature is invalid.");

            AiManifestEnvelope envelope;
            try
            {
                envelope = JsonSerializer.Deserialize<AiManifestEnvelope>(canonical, CaseInsensitive) ?? new AiManifestEnvelope();
            }
            catch (JsonException)
            {
                throw new ValidException("Battle manifest payload is invalid.");
            }

            if (envelope.Questions.Count == 0)
                throw new ValidException("Battle manifest has no questions.");
            if (envelope.BattleId != battleId)
                throw new ValidException("Battle id does not match the manifest.");

            return envelope;
        }

        private byte[] ComputeHmac(string value)
        {
            using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(_signingKey));
            return hmac.ComputeHash(Encoding.UTF8.GetBytes(value));
        }

        // ── Grading (deterministic, no LLM) ──
        private static List<AiGradedRecord> GradeAll(AiManifestEnvelope envelope, IReadOnlyList<AiAnswerRecordDto> inputs)
        {
            var byIndex = envelope.Questions.ToDictionary(q => q.Index, q => q);
            var records = new List<AiGradedRecord>();
            var streak = 0;
            var best = 0;
            var running = 0;

            foreach (var input in inputs)
            {
                var q = byIndex.TryGetValue(input.QuestionIndex, out var found) ? found : null;
                var key = input.ChosenOptionKey?.Trim().ToUpperInvariant() ?? string.Empty;
                var timeSpent = Math.Clamp(input.TimeSpent, 0, envelope.TimePerQuestion);
                var isCorrect = q != null
                               && !string.IsNullOrEmpty(key)
                               && q.Options.Any(o => string.Equals(o.Key, key, StringComparison.OrdinalIgnoreCase) && o.IsCorrect);

                var gained = 0;
                if (isCorrect)
                {
                    streak++;
                    best = Math.Max(best, streak);
                    var speedBonus = QuickMatchRules.SpeedBonusFor(timeSpent, envelope.TimePerQuestion);
                    var streakBonus = QuickMatchRules.StreakBonusFor(streak);
                    gained = QuickMatchRules.CorrectBasePoints + speedBonus + streakBonus;
                }
                else
                {
                    streak = 0;
                }

                running += gained;
                records.Add(new AiGradedRecord
                {
                    QuestionIndex = input.QuestionIndex,
                    ChosenOptionKey = key,
                    TimeSpent = timeSpent,
                    IsCorrect = isCorrect,
                    Gained = gained,
                    SpeedBonus = isCorrect ? QuickMatchRules.SpeedBonusFor(timeSpent, envelope.TimePerQuestion) : 0,
                    StreakBonus = isCorrect ? QuickMatchRules.StreakBonusFor(streak) : 0,
                    Streak = isCorrect ? streak : 0,
                    BestStreakSoFar = best,
                    TotalScore = running,
                });
            }

            return records;
        }

        // ── AI opponent score (deterministic) ──
        private static (int Score, int BestStreak, int CorrectCount) ComputeAiScore(
            IReadOnlyList<AiInternalQuestion> questions, int timePerQuestion, int seed, int? prefixCount = null)
        {
            var rng = new Random(seed);
            var score = 0;
            var streak = 0;
            var best = 0;
            var correct = 0;

            var limit = prefixCount.HasValue && prefixCount.Value > 0
                ? Math.Min(prefixCount.Value, questions.Count)
                : questions.Count;

            for (var i = 0; i < limit; i++)
            {
                var q = questions[i];
                var p = q.Difficulty switch { 1 => 0.90, 2 => 0.78, _ => 0.60 };
                if (rng.NextDouble() < p)
                {
                    correct++;
                    streak++;
                    best = Math.Max(best, streak);
                    var timeSpent = rng.Next(timePerQuestion);
                    var gained = QuickMatchRules.CorrectBasePoints
                                 + QuickMatchRules.SpeedBonusFor(timeSpent, timePerQuestion)
                                 + QuickMatchRules.StreakBonusFor(streak);
                    score += gained;
                }
                else
                {
                    streak = 0;
                }
            }

            return (score, best, correct);
        }

        // ── Result assembly ──
        private static AiInsightsDto BuildInsights(IReadOnlyList<AiInternalQuestion> questions, List<AiGradedRecord> graded)
        {
            var strong = new List<string>();
            var weak = new List<string>();
            var byIndex = graded.ToDictionary(g => g.QuestionIndex, g => g);

            foreach (var q in questions)
            {
                var area = string.IsNullOrWhiteSpace(q.FocusArea) ? "General concepts" : q.FocusArea;
                var wasAnswered = byIndex.TryGetValue(q.Index, out var g);
                if (wasAnswered && g!.IsCorrect)
                {
                    if (!strong.Contains(area)) strong.Add(area);
                }
                else
                {
                    if (!weak.Contains(area)) weak.Add(area);
                }
            }

            return new AiInsightsDto { StrongAreas = strong, WeakAreas = weak };
        }

        private static List<AiReviewItemDto> BuildReview(
            IReadOnlyList<AiInternalQuestion> questions, List<AiGradedRecord> graded, int timePerQuestion)
        {
            var byIndex = graded.ToDictionary(g => g.QuestionIndex, g => g);
            var review = new List<AiReviewItemDto>();

            foreach (var q in questions.OrderBy(q => q.Index))
            {
                var g = byIndex.TryGetValue(q.Index, out var found) ? found : null;
                var correctKey = q.Options.FirstOrDefault(o => o.IsCorrect)?.Key ?? string.Empty;

                review.Add(new AiReviewItemDto
                {
                    QuestionIndex = q.Index,
                    QuestionText = q.QuestionText,
                    Statement = q.DerivedStatement,
                    ExplanationText = q.Explanation,
                    ChosenOptionKey = g?.ChosenOptionKey ?? string.Empty,
                    CorrectOptionKey = correctKey,
                    IsCorrect = g?.IsCorrect ?? false,
                    TimeSpent = g?.TimeSpent ?? timePerQuestion,
                    SourceRef = q.SourceRef,
                    AllOptions = q.Options
                        .OrderBy(o => o.DisplayOrder)
                        .Select(o => new OptionForGameDto
                        {
                            Id = o.Index + 1,
                            Key = o.Key,
                            Text = o.Text,
                            DisplayOrder = o.DisplayOrder,
                        })
                        .ToList(),
                });
            }

            return review;
        }

        private static string BuildAiPerformance(AiInsightsDto insights)
        {
            if (insights.WeakAreas.Count > 0)
                return $"NOVA punished every stumble. Recheck \"{insights.WeakAreas[0]}\" before a rematch.";
            return "NOVA found no weaknesses today. Flawless run.";
        }

        private static string ReactionFor(bool isCorrect, int streak, int index)
        {
            if (!isCorrect) return index % 2 == 0 ? "Tough one." : "The material is unforgiving.";
            if (streak >= 3) return "Three in a row?";
            return index % 2 == 0 ? "Nice one." : "You're keeping up.";
        }

        // ── Small utilities ──
        private static AiBattleSettingsDto NormalizeSettings(AiBattleSettingsDto s)
        {
            var questionCount = new[] { 5, 10, 15, 20 }.Contains(s.QuestionCount) ? s.QuestionCount : 10;
            var time = new[] { 10, 15, 20 }.Contains(s.TimePerQuestion) ? s.TimePerQuestion : 15;
            var difficulty = new[] { "Easy", "Medium", "Hard", "Adaptive" }
                .Any(d => string.Equals(d, s.Difficulty, StringComparison.OrdinalIgnoreCase))
                ? s.Difficulty
                : "Adaptive";

            var types = (s.QuestionTypes ?? new List<string>())
                .Where(t => string.Equals(t, "MultipleChoice", StringComparison.OrdinalIgnoreCase)
                            || string.Equals(t, "TrueFalse", StringComparison.OrdinalIgnoreCase))
                .Select(t => t == "TrueFalse" || t == "truefalse" ? "TrueFalse" : "MultipleChoice")
                .Distinct()
                .ToList();
            if (types.Count == 0) types.Add("MultipleChoice");

            return new AiBattleSettingsDto
            {
                QuestionCount = questionCount,
                TimePerQuestion = time,
                Difficulty = difficulty,
                QuestionTypes = types,
            };
        }

        private static string NormalizeDifficultyLabel(string? value)
        {
            if (new[] { "Easy", "Medium", "Hard", "Adaptive" }
                .Any(d => string.Equals(d, value, StringComparison.OrdinalIgnoreCase)))
                return value!;
            return "Adaptive";
        }

        private static string NormalizeQuality(string? value)
        {
            if (value == "rich" || value == "limited" || value == "invalid") return value;
            return "limited";
        }

        private static List<string> NormalizeFocusAreas(List<string>? areas, string fallback)
        {
            var result = (areas ?? new List<string>())
                .Select(a => a?.Trim() ?? string.Empty)
                .Where(a => a.Length > 0)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Take(12)
                .ToList();
            if (result.Count == 0 && !string.IsNullOrWhiteSpace(fallback))
                result.Add(fallback);
            return result;
        }

        private static string NormalizeKey(string? key, int fallbackIndex)
        {
            var k = (key ?? string.Empty).Trim().ToUpperInvariant();
            if (k.Length is <= 0 or > 5) return ((char)('A' + Math.Min(fallbackIndex, 25))).ToString();
            return k;
        }

        private static string? FirstMeaningfulLine(string text)
        {
            var line = text.Split('\n')
                .Select(l => l.Trim().TrimStart('-', '*', '•', '#'))
                .FirstOrDefault(l => l.Length > 0);
            if (string.IsNullOrWhiteSpace(line)) return null;
            return line.Length <= 64 ? line : line[..61] + "...";
        }

        private static int SeedFromGuid(Guid guid)
        {
            var bytes = guid.ToByteArray();
            return Math.Abs(BitConverter.ToInt32(bytes, 0));
        }

        private static void Shuffle<T>(IList<T> list, int seed)
        {
            var rng = new Random(seed);
            for (var n = list.Count - 1; n > 0; n--)
            {
                var k = rng.Next(n + 1);
                (list[n], list[k]) = (list[k], list[n]);
            }
        }

        private static string commitKey(string s)
        {
            using var sha = SHA256.Create();
            var hash = sha.ComputeHash(Encoding.UTF8.GetBytes(s));
            return Convert.ToHexString(hash)[..8];
        }

        private static AiBattleQuestionDto ToClientQuestion(AiInternalQuestion q)
        {
            return new AiBattleQuestionDto
            {
                Index = q.Index,
                QuestionText = q.QuestionText,
                Statement = q.DerivedStatement,
                ImageUrl = null,
                Difficulty = q.Difficulty,
                QuestionType = q.QuestionType,
                SourceRef = q.SourceRef,
                Options = q.Options
                    .OrderBy(o => o.DisplayOrder)
                    .Select(o => new OptionForGameDto
                    {
                        Id = o.Index + 1,
                        Key = o.Key,
                        Text = o.Text,
                        DisplayOrder = o.DisplayOrder,
                    })
                    .ToList(),
            };
        }

        // ───────────────────────────── Internal models ─────────────────────────────

        private sealed class AiMaterial
        {
            public string Text { get; }
            public string TopicHint { get; }
            public List<DTOs.QuestionDto>? SourceQuestions { get; }
            public List<string> Sources { get; }

            public AiMaterial(string text, string topicHint, List<DTOs.QuestionDto>? sourceQuestions, List<string> sources)
            {
                Text = text;
                TopicHint = topicHint;
                SourceQuestions = sourceQuestions;
                Sources = sources;
            }
        }

        private sealed class AiLlmAnalysis
        {
            public string? Topic { get; set; }
            public List<string> FocusAreas { get; set; } = new();
            public string? Quality { get; set; }
            public List<string> Messages { get; set; } = new();
            public string? Difficulty { get; set; }
        }

        private sealed class AiLlmChallenge
        {
            public string? Topic { get; set; }
            public List<string> FocusAreas { get; set; } = new();
            public List<AiInternalQuestion> Questions { get; set; } = new();
        }

        private sealed class AiInternalQuestion
        {
            public int Index { get; set; }
            public string QuestionText { get; set; } = string.Empty;
            public string? Explanation { get; set; }
            public string? FocusArea { get; set; }
            public int Difficulty { get; set; } = 2;
            public string QuestionType { get; set; } = "MultipleChoice";
            public string? SourceRef { get; set; }
            public List<AiInternalOption> Options { get; set; } = new();
            public string? DerivedStatement { get; set; }
        }

        private sealed class AiInternalOption
        {
            public int Index { get; set; }
            public string Key { get; set; } = string.Empty;
            public string Text { get; set; } = string.Empty;
            public int DisplayOrder { get; set; }
            public bool IsCorrect { get; set; }
        }

        private sealed class AiManifestEnvelope
        {
            public Guid BattleId { get; set; }
            public int TimePerQuestion { get; set; } = 15;
            /// <summary>Material source ("QuizSet" | "Custom") — analytics only, carried for finish-time persistence.</summary>
            public string Source { get; set; } = string.Empty;
            public int? QuizSetId { get; set; }
            /// <summary>"ai" | "fallback" — analytics only.</summary>
            public string? GenerationMode { get; set; }
            public List<AiInternalQuestion> Questions { get; set; } = new();
        }

        private sealed class AiGradedRecord
        {
            public int QuestionIndex { get; set; }
            public string ChosenOptionKey { get; set; } = string.Empty;
            public int TimeSpent { get; set; }
            public bool IsCorrect { get; set; }
            public int Gained { get; set; }
            public int SpeedBonus { get; set; }
            public int StreakBonus { get; set; }
            public int Streak { get; set; }
            public int BestStreakSoFar { get; set; }
            public int TotalScore { get; set; }
        }
    }
}