using AutoMapper;
using Moq;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Interfaces;
using QuizArena.Mappers;
using QuizArena.Models;
using QuizArena.Repositories;
using QuizArena.Services;

namespace QuizArena.Tests;

/// <summary>
/// Phase 2F — recommendation query-shape regression tests.
///
/// Invariant under test: generating recommendations issues a bounded number of
/// data-access calls that does NOT grow with the number of weak concepts or
/// candidate questions (no query-per-concept, no query-per-question).
/// Verified at the service seams with strict call-count assertions, plus one
/// real-repository scale test. (EF InMemory issues no SQL commands, so command
/// counting is done live against SQL Server in the scratch measurement phase.)
/// </summary>
public class RecommendationPerformanceTests
{
    private static IMapper CreateMapper() =>
        new MapperConfiguration(c => c.AddProfile<UserProfile>()).CreateMapper();

    private static MasteryDto WeakDto(int conceptId, double score = 0.2) => new()
    {
        ConceptId = conceptId,
        ConceptName = $"Concept {conceptId}",
        SubTopicId = 1,
        MasteryScore = score,
        SeenCount = 5,
    };

    private static QuestionConcept Mapping(int questionId, int conceptId, Question question) => new()
    {
        Id = questionId * 10 + conceptId,
        QuestionId = questionId,
        ConceptId = conceptId,
        Source = ConceptMappingSources.Manual,
        Question = question,
    };

    private static Question CandidateQuestion(int id) => new()
    {
        Id = id,
        CreatorId = 1,
        CategoryId = 1,
        QuizSetId = 7,
        QuestionText = $"Candidate question {id} with sufficient text length?",
        Difficulty = 2,
        QuestionType = "MultipleChoice",
        IsApproved = true,
        Options = new List<QuestionOption>
        {
            new() { Id = id * 100 + 1, QuestionId = id, Key = "A", Text = "Option A", IsCorrect = true, DisplayOrder = 0 },
            new() { Id = id * 100 + 2, QuestionId = id, Key = "B", Text = "Option B", IsCorrect = false, DisplayOrder = 1 },
        },
    };

    private static RecommendationService CreateService(
        AppDbContext ctx,
        Mock<IUserConceptMasteryService> mastery,
        Mock<IQuestionRepository> questions,
        Mock<IQuizSetService>? quizSets = null)
    {
        return new RecommendationService(
            ctx, mastery.Object, questions.Object,
            (quizSets ?? new Mock<IQuizSetService>()).Object, CreateMapper());
    }

    private static (Mock<IUserConceptMasteryService> mastery, Mock<IQuestionRepository> questions)
        ArrangeWeakConceptsWithCandidates(int conceptCount, int questionsPerConcept)
    {
        var mastery = new Mock<IUserConceptMasteryService>();
        mastery.Setup(m => m.GetUserMasteryAsync(1)).ReturnsAsync(
            Enumerable.Range(1, conceptCount).Select(c => WeakDto(c)).ToList());

        var mappings = new List<QuestionConcept>();
        var qid = 100;
        for (var c = 1; c <= conceptCount; c++)
            for (var i = 0; i < questionsPerConcept; i++, qid++)
                mappings.Add(Mapping(qid, c, CandidateQuestion(qid)));

        var questions = new Mock<IQuestionRepository>();
        questions.Setup(q => q.GetMappingsForConceptsAsync(
                It.IsAny<List<int>>(), It.IsAny<int?>()))
            .ReturnsAsync(mappings);
        return (mastery, questions);
    }

    [Fact]
    public async Task SeamCalls_BoundedRegardlessOfWeakConceptCount()
    {
        foreach (var conceptCount in new[] { 3, 10 })
        {
            var ctx = TestHelpers.CreateInMemoryContext();
            var (mastery, questions) = ArrangeWeakConceptsWithCandidates(conceptCount, questionsPerConcept: 5);

            var result = await CreateService(ctx, mastery, questions)
                .GetRecommendedQuestionsAsync(1, count: 50);

            // 3 concepts × cap 3 = 9; 10 concepts × cap 3 = 30.
            // Candidate volume differs, data-access call counts must not.
            Assert.Equal(Math.Min(conceptCount * 3, 50), result.Count);
            mastery.Verify(m => m.GetUserMasteryAsync(1), Times.Once);
            questions.Verify(q => q.GetMappingsForConceptsAsync(
                It.IsAny<List<int>>(), It.IsAny<int?>()), Times.Once);
        }
    }

    [Fact]
    public async Task QuizSetCheck_AtMostOncePerRequest()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (mastery, questions) = ArrangeWeakConceptsWithCandidates(10, questionsPerConcept: 5);
        var quizSets = new Mock<IQuizSetService>();
        quizSets.Setup(s => s.QuizSetExistsAsync(7)).ReturnsAsync(true);

        await CreateService(ctx, mastery, questions, quizSets)
            .GetRecommendedQuestionsAsync(1, count: 10, quizSetId: 7);

        quizSets.Verify(s => s.QuizSetExistsAsync(7), Times.Once);
    }

    [Fact]
    public async Task QuizSetCheck_SkippedWithoutQuizSetId()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        var (mastery, questions) = ArrangeWeakConceptsWithCandidates(10, questionsPerConcept: 5);
        var quizSets = new Mock<IQuizSetService>(MockBehavior.Strict);

        await CreateService(ctx, mastery, questions, quizSets)
            .GetRecommendedQuestionsAsync(1, count: 10);

        quizSets.Verify(s => s.QuizSetExistsAsync(It.IsAny<int>()), Times.Never);
    }

    [Fact]
    public async Task RealRepository_TenWeakConcepts_ReturnsBoundedDeterministicResults()
    {
        var ctx = TestHelpers.CreateInMemoryContext();
        ctx.Users.Add(TestDataBuilders.CreateUser(1, "Perf"));
        ctx.Categories.Add(TestDataBuilders.CreateCategory(1, "Science"));
        for (var c = 1; c <= 10; c++)
        {
            ctx.SubTopics.Add(new SubTopic { Id = c, CategoryId = 1, Name = $"Sub{c}" });
            ctx.Concepts.Add(new Concept { Id = c, SubTopicId = c, Name = $"Concept {c}" });
            ctx.UserConceptMasteries.Add(new UserConceptMastery
            {
                UserId = 1, ConceptId = c, MasteryScore = 0.2, SeenCount = 5,
                CorrectCount = 1, WrongCount = 4, UpdatedAt = DateTime.UtcNow,
            });
        }
        var qid = 100;
        for (var c = 1; c <= 10; c++)
            for (var i = 0; i < 5; i++, qid++)
            {
                var q = TestDataBuilders.CreateQuestion(qid, 1, 2, $"Perf question {qid} content here?");
                q.QuizSetId = 7;
                ctx.Questions.Add(q);
                ctx.QuestionConcepts.Add(new QuestionConcept
                {
                    QuestionId = qid, ConceptId = c, Source = ConceptMappingSources.Manual,
                });
            }
        ctx.SaveChanges();

        var mastery = new UserConceptMasteryService(ctx, new TaxonomyRepository(ctx));
        var svc = new RecommendationService(
            ctx, mastery, new QuestionRepository(ctx),
            new Mock<IQuizSetService>().Object, CreateMapper());

        var first = await svc.GetRecommendedQuestionsAsync(1, count: 50);
        var second = await svc.GetRecommendedQuestionsAsync(1, count: 50);

        // 10 concepts × cap 3 = 30 max.
        Assert.Equal(30, first.Count);
        Assert.Equal(
            first.Select(r => r.Question.Id).ToArray(),
            second.Select(r => r.Question.Id).ToArray());
    }
}
