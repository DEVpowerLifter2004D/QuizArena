using QuizArena.Data;
using QuizArena.Models;

namespace QuizArena.Tests;

public static class TestDataBuilders
{
    public static User CreateUser(int id, string username, int rating = 1000)
    {
        return new User
        {
            Id = id,
            Username = username,
            Email = $"{username.ToLower()}@test.com",
            PasswordHash = "hash",
            Role = "User",
            Rating = rating,
            Xp = 0,
            BattleStreak = 0,
            LearningStreak = 0,
            MatchesPlayed = 0,
            Wins = 0
        };
    }

    public static Category CreateCategory(int id, string name, bool isActive = true)
    {
        return new Category
        {
            Id = id,
            Name = name,
            Description = $"Test topic {name}",
            IsActive = isActive
        };
    }

    public static Question CreateQuestion(
        int id, int categoryId, int difficulty, string text = "Test question",
        bool isApproved = true, string questionType = "MultipleChoice",
        int creatorId = 1)
    {
        return new Question
        {
            Id = id,
            CategoryId = categoryId,
            CreatorId = creatorId,
            QuestionText = text,
            Difficulty = difficulty,
            QuestionType = questionType,
            IsApproved = isApproved,
            Options = new List<QuestionOption>
            {
                new() { Id = id * 100 + 1, QuestionId = id, Key = "A", Text = "Option A", IsCorrect = true, DisplayOrder = 0 },
                new() { Id = id * 100 + 2, QuestionId = id, Key = "B", Text = "Option B", IsCorrect = false, DisplayOrder = 1 },
                new() { Id = id * 100 + 3, QuestionId = id, Key = "C", Text = "Option C", IsCorrect = false, DisplayOrder = 2 },
                new() { Id = id * 100 + 4, QuestionId = id, Key = "D", Text = "Option D", IsCorrect = false, DisplayOrder = 3 }
            }
        };
    }

    public static void SeedStandardTestData(AppDbContext ctx, int topicId = 1)
    {
        // 2 Easy + 3 Medium + 2 Hard = 7 questions (minimum for a match)
        var questions = new List<Question>();
        var id = 1;
        for (int d = 1; d <= 3; d++)
        {
            int count = d switch { 1 => 2, 2 => 3, 3 => 2, _ => 0 };
            for (int i = 0; i < count; i++)
            {
                questions.Add(CreateQuestion(id++, topicId, d, $"Q{d}-{i + 1}"));
            }
        }
        ctx.Questions.AddRange(questions);
        ctx.SaveChanges();
    }

    public static void SeedExtraQuestions(AppDbContext ctx, int categoryId, int easy = 0, int medium = 0, int hard = 0)
    {
        var maxId = ctx.Questions.Any() ? ctx.Questions.Max(q => q.Id) : 0;
        var id = maxId + 1;
        for (int i = 0; i < easy; i++)
            ctx.Questions.Add(CreateQuestion(id++, categoryId, 1, $"Easy extra {id}"));
        for (int i = 0; i < medium; i++)
            ctx.Questions.Add(CreateQuestion(id++, categoryId, 2, $"Medium extra {id}"));
        for (int i = 0; i < hard; i++)
            ctx.Questions.Add(CreateQuestion(id++, categoryId, 3, $"Hard extra {id}"));
        ctx.SaveChanges();
    }

    public static void SeedMultipleCorrectQuestion(AppDbContext ctx, int categoryId, int id)
    {
        var q = CreateQuestion(id, categoryId, 2, "Multi correct");
        q.QuestionType = "MultipleCorrect";
        foreach (var o in q.Options)
        {
            o.IsCorrect = true;
        }
        ctx.Questions.Add(q);
        ctx.SaveChanges();
    }

    public static void SeedHistory(AppDbContext ctx, int userId, int questionId, DateTime? lastSeen = null, bool correct = true)
    {
        var existing = ctx.UserQuestionHistories
            .FirstOrDefault(h => h.UserId == userId && h.QuestionId == questionId);
        if (existing != null)
        {
            existing.LastSeenAt = lastSeen ?? DateTime.UtcNow;
            if (correct) existing.CorrectCount++;
            else existing.WrongCount++;
        }
        else
        {
            ctx.UserQuestionHistories.Add(new UserQuestionHistory
            {
                UserId = userId,
                QuestionId = questionId,
                LastSeenAt = lastSeen ?? DateTime.UtcNow,
                CorrectCount = correct ? 1 : 0,
                WrongCount = correct ? 0 : 1
            });
        }
        ctx.SaveChanges();
    }
}
