using AutoMapper;
using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Moq;
using QuizArena.Controllers;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Hubs;
using QuizArena.Interfaces;
using QuizArena.Mappers;
using QuizArena.Models;
using QuizArena.Repositories;
using QuizArena.Services;
using QuizArena.Validation;

namespace QuizArena.Tests;

/// <summary>
/// Phase 1 — Question Bank governance tests (security, validation, approval, read filtering).
/// Uses isolated EF InMemory databases; never touches the shared/production database
/// and never deletes production rows (Q1-Q32 are not referenced here).
/// </summary>
public class QuestionGovernanceTests
{
    private static IMapper CreateMapper() =>
        new MapperConfiguration(c => c.AddProfile<UserProfile>()).CreateMapper();

    private static IValidator<QuestionDto> CreateValidator() => new QuestionDtoValidator();

    private static QuestionService CreateQuestionService(AppDbContext ctx) =>
        new(new QuestionRepository(ctx), CreateMapper(), CreateValidator());

    private static void SeedCategory(AppDbContext ctx, int id = 1)
    {
        ctx.Categories.Add(new Category { Id = id, Name = "Science", Description = "Test", IsActive = true });
        ctx.SaveChanges();
    }

    private static List<QuestionOptionDto> ValidOptions(
        string correctKey = "A", int correctCount = 1, bool duplicateText = false)
    {
        var keys = new[] { "A", "B", "C", "D" };
        var options = new List<QuestionOptionDto>();
        for (var i = 0; i < 4; i++)
        {
            options.Add(new QuestionOptionDto
            {
                Key = keys[i],
                Text = duplicateText && i == 1 ? "Option A" : $"Option {(char)('A' + i)}",
                IsCorrect = i < correctCount && keys[i] == correctKey
                    ? true
                    : (correctCount > 1 && i < correctCount),
                DisplayOrder = i + 1,
            });
        }
        // Ensure exactly the requested correct keys for the common cases.
        if (!duplicateText && correctCount == 1)
            options.ForEach(o => o.IsCorrect = o.Key == correctKey);
        return options;
    }

    private static QuestionDto ValidQuestionDto(
        string text = "What is the capital city of France?",
        int? categoryId = 1,
        int? quizSetId = null,
        bool isApproved = false,
        string? explanation = "Paris has been the capital of France for centuries of recorded history.")
    {
        return new QuestionDto
        {
            UserId = 1,
            CategoryId = categoryId,
            QuizSetId = quizSetId,
            QuestionText = text,
            QuestionType = "MultipleChoice",
            Difficulty = 2,
            IsApproved = isApproved,
            ExplanationText = explanation,
            Options = ValidOptions(),
        };
    }

    // ── Security ────────────────────────────────────────────────

    [Fact]
    public async Task Create_IgnoresClientIsApproved_NewQuestionIsDraft()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedCategory(ctx);
        var service = CreateQuestionService(ctx);

        var created = await service.CreateQuestionAsync(ValidQuestionDto(isApproved: true));

        Assert.False(created.IsApproved);
        Assert.False(ctx.Questions.Single().IsApproved);
    }

    [Fact]
    public async Task Update_DoesNotApplyClientIsApproved_DraftStaysDraft()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedCategory(ctx);
        var service = CreateQuestionService(ctx);
        var created = await service.CreateQuestionAsync(ValidQuestionDto());

        var dto = ValidQuestionDto(text: "What is the capital city of Germany?");
        dto.Id = created.Id;
        dto.IsApproved = true;
        var updated = await service.UpdateQuestionAsync(created.Id, dto, userId: 1);

        Assert.False(updated.IsApproved);
    }

    [Fact]
    public async Task Update_ApprovedQuestionGoesBackToDraft_ForReReview()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedCategory(ctx);
        var service = CreateQuestionService(ctx);
        var created = await service.CreateQuestionAsync(ValidQuestionDto());
        await service.ApproveQuestionAsync(created.Id, adminUserId: 99, isAdmin: true);

        var dto = ValidQuestionDto(text: "What is the capital city of Italy?");
        dto.Id = created.Id;
        var updated = await service.UpdateQuestionAsync(created.Id, dto, userId: 1);

        Assert.False(updated.IsApproved);
    }

    [Fact]
    public async Task Update_CannotMoveQuestionToAnotherQuizSet()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedCategory(ctx);
        var service = CreateQuestionService(ctx);
        var created = await service.CreateQuestionAsync(ValidQuestionDto(quizSetId: 5));
        Assert.Equal(5, created.QuizSetId);

        var dto = ValidQuestionDto(quizSetId: 6);
        dto.Id = created.Id;
        var updated = await service.UpdateQuestionAsync(created.Id, dto, userId: 1);

        Assert.Equal(5, updated.QuizSetId);
    }

    [Fact]
    public async Task Approve_NonAdmin_ThrowsUnauthorized()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedCategory(ctx);
        var service = CreateQuestionService(ctx);
        var created = await service.CreateQuestionAsync(ValidQuestionDto());

        await Assert.ThrowsAsync<UnauthorizedException>(() =>
            service.ApproveQuestionAsync(created.Id, adminUserId: 1, isAdmin: false));
        await Assert.ThrowsAsync<UnauthorizedException>(() =>
            service.RejectQuestionAsync(created.Id, adminUserId: 1, isAdmin: false));
    }

    [Fact]
    public void ApproveEndpoint_RequiresAdminRole()
    {
        var approve = typeof(QuestionsController).GetMethod(nameof(QuestionsController.ApproveQuestion))!;
        var reject = typeof(QuestionsController).GetMethod(nameof(QuestionsController.RejectQuestion))!;
        foreach (var method in new[] { approve, reject })
        {
            var attr = method.GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true)
                .Cast<AuthorizeAttribute>()
                .FirstOrDefault(a => a.Roles != null);
            Assert.NotNull(attr);
            Assert.Equal("Admin", attr!.Roles);
        }
    }

    // ── Validation ──────────────────────────────────────────────

    [Fact]
    public async Task Create_ShortText_Rejected()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedCategory(ctx);
        var service = CreateQuestionService(ctx);

        await Assert.ThrowsAsync<ValidException>(() =>
            service.CreateQuestionAsync(ValidQuestionDto(text: "haha")));
    }

    [Fact]
    public async Task Create_DuplicateOptionText_Rejected()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedCategory(ctx);
        var service = CreateQuestionService(ctx);
        var dto = ValidQuestionDto();
        dto.Options = ValidOptions(duplicateText: true);

        await Assert.ThrowsAsync<ValidException>(() => service.CreateQuestionAsync(dto));
    }

    [Fact]
    public async Task Create_MultipleCorrectWithSingleCorrect_Rejected()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedCategory(ctx);
        var service = CreateQuestionService(ctx);
        var dto = ValidQuestionDto(text: "Which of these are programming languages?");
        dto.QuestionType = "MultipleCorrect";
        dto.Options = ValidOptions(correctCount: 1);

        await Assert.ThrowsAsync<ValidException>(() => service.CreateQuestionAsync(dto));
    }

    [Fact]
    public async Task Create_MultipleCorrectWithTwoCorrect_AcceptedAsDraft()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedCategory(ctx);
        var service = CreateQuestionService(ctx);
        var dto = ValidQuestionDto(text: "Which of these are programming languages?");
        dto.QuestionType = "MultipleCorrect";
        dto.Options = ValidOptions(correctCount: 2);

        var created = await service.CreateQuestionAsync(dto);
        Assert.False(created.IsApproved);
    }

    [Fact]
    public async Task Create_InvalidCategory_ThrowsNotFound()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedCategory(ctx);
        var service = CreateQuestionService(ctx);

        await Assert.ThrowsAsync<NotFoundException>(() =>
            service.CreateQuestionAsync(ValidQuestionDto(categoryId: 999)));
    }

    [Fact]
    public async Task Create_DuplicateTextInSameQuizSet_ThrowsConflict()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedCategory(ctx);
        var service = CreateQuestionService(ctx);

        await service.CreateQuestionAsync(ValidQuestionDto(quizSetId: 5));
        var ex = await Assert.ThrowsAsync<ConflictException>(() =>
            service.CreateQuestionAsync(ValidQuestionDto(text: "  WHAT is the capital city of france?  ", quizSetId: 5)));
        Assert.Contains("already exists", ex.Message);
    }

    [Fact]
    public async Task Create_SameTextInDifferentQuizSet_Allowed()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedCategory(ctx);
        var service = CreateQuestionService(ctx);

        await service.CreateQuestionAsync(ValidQuestionDto(quizSetId: 5));
        var second = await service.CreateQuestionAsync(ValidQuestionDto(quizSetId: 6));
        Assert.False(second.IsApproved);
    }

    // ── Approval ────────────────────────────────────────────────

    [Fact]
    public async Task Approve_ValidQuestion_SetsApproved()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedCategory(ctx);
        var service = CreateQuestionService(ctx);
        var created = await service.CreateQuestionAsync(ValidQuestionDto());
        Assert.False(created.IsApproved);

        var approved = await service.ApproveQuestionAsync(created.Id, adminUserId: 99, isAdmin: true);
        Assert.True(approved.IsApproved);
    }

    [Fact]
    public async Task Approve_MissingExplanation_Rejected()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedCategory(ctx);
        var service = CreateQuestionService(ctx);
        var created = await service.CreateQuestionAsync(ValidQuestionDto(explanation: null));

        await Assert.ThrowsAsync<ValidException>(() =>
            service.ApproveQuestionAsync(created.Id, adminUserId: 99, isAdmin: true));
        Assert.False(ctx.Questions.Single().IsApproved);
    }

    [Fact]
    public async Task Approve_MissingCategory_Rejected()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var service = CreateQuestionService(ctx);
        var created = await service.CreateQuestionAsync(ValidQuestionDto(categoryId: null));

        await Assert.ThrowsAsync<ValidException>(() =>
            service.ApproveQuestionAsync(created.Id, adminUserId: 99, isAdmin: true));
    }

    [Fact]
    public async Task Approve_PlaceholderText_Rejected()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedCategory(ctx);
        var service = CreateQuestionService(ctx);
        var created = await service.CreateQuestionAsync(ValidQuestionDto(text: "haha haha haha")); // 14 chars: passes create, fails approval as placeholder

        var ex = await Assert.ThrowsAsync<ValidException>(() =>
            service.ApproveQuestionAsync(created.Id, adminUserId: 99, isAdmin: true));
        Assert.Contains("placeholder", ex.Message);
    }

    [Fact]
    public void PlaceholderDetector_AllowsLegitimateSentenceWithTestWord()
    {
        Assert.False(QuestionGovernance.IsPlaceholderQuestionText("What is a unit test in C#?"));
        Assert.True(QuestionGovernance.IsPlaceholderQuestionText("haha"));
        Assert.True(QuestionGovernance.IsPlaceholderQuestionText("test"));
        Assert.True(QuestionGovernance.IsPlaceholderQuestionText("hahahaha"));
        Assert.True(QuestionGovernance.IsPlaceholderQuestionText("xxx"));
    }

    [Fact]
    public async Task Reject_ApprovedQuestion_MovesBackToDraft()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        SeedCategory(ctx);
        var service = CreateQuestionService(ctx);
        var created = await service.CreateQuestionAsync(ValidQuestionDto());
        await service.ApproveQuestionAsync(created.Id, adminUserId: 99, isAdmin: true);

        var rejected = await service.RejectQuestionAsync(created.Id, adminUserId: 99, isAdmin: true);
        Assert.False(rejected.IsApproved);
        Assert.Equal(1, ctx.Questions.Count()); // never deletes
    }

    // ── Read filtering ──────────────────────────────────────────

    private static async Task<(QuizSetService service, int quizSetId)> SeedQuizSetWithMixedQuestions(AppDbContext ctx)
    {
        ctx.Categories.Add(new Category { Id = 1, Name = "Science", IsActive = true });
        // NOTE: the owner user must exist — EF InMemory drops the QuizSet from
        // Include(Creator) detail queries when the principal row is missing.
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Owner"));
        var set = new QuizSet { Id = 10, CreatorId = 1, Title = "Mixed set", CategoryId = 1, IsPublic = true };
        ctx.QuizSets.Add(set);
        var approved = TestDataBuilders.CreateQuestion(100, 1, 1, "What is the approved question content here?");
        approved.QuizSetId = 10;
        approved.IsApproved = true;
        var draft = TestDataBuilders.CreateQuestion(101, 1, 1, "What is the draft question content here?");
        draft.QuizSetId = 10;
        draft.IsApproved = false;
        ctx.Questions.AddRange(approved, draft);
        await ctx.SaveChangesAsync();
        var mapper = CreateMapper();
        var service = new QuizSetService(
            new QuizSetRepository(ctx), CreateQuestionService(ctx), mapper);
        return (service, 10);
    }

    [Fact]
    public async Task QuizSetDetail_ApprovedOnly_HidesDraft()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (service, id) = await SeedQuizSetWithMixedQuestions(ctx);

        var filtered = await service.GetQuizSetDetailAsync(id, approvedOnly: true);
        Assert.Single(filtered.Questions);
        Assert.All(filtered.Questions, q => Assert.True(q.IsApproved));

        var full = await service.GetQuizSetDetailAsync(id, approvedOnly: false);
        Assert.Equal(2, full.Questions.Count);
    }

    [Fact]
    public async Task QuizSetCursor_ApprovedOnly_HidesDraft()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (service, id) = await SeedQuizSetWithMixedQuestions(ctx);

        var filtered = await service.GetQuestionsByQuizSetCursorAsync(id, null, 20, approvedOnly: true);
        Assert.Single(filtered.Items);

        var full = await service.GetQuestionsByQuizSetCursorAsync(id, null, 20);
        Assert.Equal(2, full.Items.Count);
    }

    [Fact]
    public async Task RoomService_ExcludesDraftQuestions()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Categories.Add(new Category { Id = 1, Name = "Science", IsActive = true });
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Host"));
        ctx.QuizSets.Add(new QuizSet { Id = 10, CreatorId = 1, Title = "Room set", CategoryId = 1 });
        var approved = TestDataBuilders.CreateQuestion(100, 1, 1, "What is the approved room question content?");
        approved.QuizSetId = 10;
        approved.IsApproved = true;
        var draft = TestDataBuilders.CreateQuestion(101, 1, 1, "What is the draft room question content here?");
        draft.QuizSetId = 10;
        draft.IsApproved = false;
        ctx.Questions.AddRange(approved, draft);
        ctx.Rooms.Add(new Room { Id = 20, Title = "R", RoomCode = "ABC123", HostId = 1, QuizSetId = 10 });
        ctx.RoomPlayers.Add(new QuizArena.Models.RoomPlayer { RoomId = 20, UserId = 1, IsReady = true });
        await ctx.SaveChangesAsync();

        var hub = new Mock<IHubContext<GameHub>>();
        var service = new RoomService(
            new RoomRepository(ctx), new QuestionRepository(ctx),
            new PlayerAnswerRepository(ctx), new RoomMatchRepository(ctx),
            new QuizSetRepository(ctx),
            new Mock<IRoomGameService>().Object, CreateMapper(), hub.Object,
            new ActiveRoomGuard(ctx));

        var questions = await service.GetQuestionsForRoomAsync(20, 1);
        Assert.Single(questions);
        Assert.Equal(100, questions[0].Id);
    }

    [Fact]
    public async Task StudySession_RejectsDraftQuestion()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Categories.Add(new Category { Id = 1, Name = "Science", IsActive = true });
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Learner"));
        ctx.QuizSets.Add(new QuizSet { Id = 10, CreatorId = 1, Title = "Study set", CategoryId = 1 });
        var draft = TestDataBuilders.CreateQuestion(101, 1, 1, "What is the draft study question content here?");
        draft.QuizSetId = 10;
        draft.IsApproved = false;
        ctx.Questions.Add(draft);
        await ctx.SaveChangesAsync();

        var service = new StudySessionService(ctx);
        var request = new FinishStudySessionRequestDto
        {
            ClientKey = Guid.NewGuid(),
            Mode = "LEARN",
            QuizSetId = 10,
            StartedAt = DateTime.UtcNow.AddMinutes(-5),
            Answers = new List<StudyAnswerInputDto>
            {
                new() { QuestionId = 101, AttemptNo = 1, ChosenOptionKey = "A", TimeSpentSeconds = 5 },
            },
        };

        await Assert.ThrowsAsync<ValidException>(() => service.FinishSessionAsync(1, request));
        Assert.Equal(0, ctx.StudySessions.Count());
    }

    [Fact]
    public async Task StudySession_AcceptsApprovedQuestion()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Categories.Add(new Category { Id = 1, Name = "Science", IsActive = true });
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Learner"));
        ctx.QuizSets.Add(new QuizSet { Id = 10, CreatorId = 1, Title = "Study set", CategoryId = 1 });
        var approved = TestDataBuilders.CreateQuestion(100, 1, 1, "What is the approved study question content?");
        approved.QuizSetId = 10;
        approved.IsApproved = true;
        ctx.Questions.Add(approved);
        await ctx.SaveChangesAsync();

        var service = new StudySessionService(ctx);
        var result = await service.FinishSessionAsync(1, new FinishStudySessionRequestDto
        {
            ClientKey = Guid.NewGuid(),
            Mode = "LEARN",
            QuizSetId = 10,
            StartedAt = DateTime.UtcNow.AddMinutes(-5),
            Answers = new List<StudyAnswerInputDto>
            {
                new() { QuestionId = 100, AttemptNo = 1, ChosenOptionKey = "A", TimeSpentSeconds = 5 },
            },
        });

        Assert.Equal(1, result.TotalQuestions);
    }

    [Fact]
    public async Task RandomQuestions_DoNotReturnDraft()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Categories.Add(new Category { Id = 1, Name = "Science", IsActive = true });
        var approved = TestDataBuilders.CreateQuestion(100, 1, 1, "What is the approved random question content?");
        approved.IsApproved = true;
        var draft = TestDataBuilders.CreateQuestion(101, 1, 1, "What is the draft random question content here?");
        draft.IsApproved = false;
        ctx.Questions.AddRange(approved, draft);
        await ctx.SaveChangesAsync();
        var service = CreateQuestionService(ctx);

        var results = await service.GetRandomQuestionsAsync(1, null, 5);

        Assert.All(results, q => Assert.True(q.IsApproved));
        Assert.Contains(results, q => q.Id == 100);
    }
}
