using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Repositories
{
    public class QuestionRepository : IQuestionRepository
    {
        private readonly AppDbContext _context;
        public QuestionRepository(AppDbContext context) => _context = context;

        public async Task<Question> CreateQuestionAsync(Question question)
        {
            _context.Questions.Add(question);
            await _context.SaveChangesAsync();
            return question;
        }

        public async Task<List<Question>> GetAllQuestionsAsync()
            => await _context.Questions
                .Include(q => q.Options)   // Include Options thay vi CorrectAnswer cu
                .Include(q => q.Category)
                .ToListAsync();

        public async Task<List<Question>> GetQuestionsByCategoryAsync(int categoryId)
            => await _context.Questions
                .Include(q => q.Options)
                .Include(q => q.Category)
                .Where(q => q.CategoryId == categoryId)
                .ToListAsync();

        public async Task<Question> GetQuestionByIdAsync(int questionId)
            => await _context.Questions
                .Include(q => q.Options)
                .Include(q => q.Category)
                .FirstOrDefaultAsync(q => q.Id == questionId)
                ?? throw new NotFoundException(questionId.ToString(), "Question");

        public async Task UpdateQuestionAsync(Question question)
        {
            _context.Questions.Update(question);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteQuestionAsync(int questionId)
        {
            var question = await GetQuestionByIdAsync(questionId);
            _context.Questions.Remove(question);
            await _context.SaveChangesAsync();
        }

        public async Task<bool> CategoryExistsAsync(int categoryId)
            => await _context.Categories.AnyAsync(c => c.Id == categoryId);

        public async Task<List<Question>> GetRandomQuestionsAsync(int? categoryId, int? difficulty, int count)
        {
            var query = _context.Questions
                .Include(q => q.Options)
                .AsQueryable();

            if (categoryId.HasValue)
                query = query.Where(q => q.CategoryId == categoryId.Value);
            if (difficulty.HasValue)
                query = query.Where(q => q.Difficulty == difficulty.Value);

            return await query
                .Where(q => q.IsApproved)
                .OrderBy(x => Guid.NewGuid())
                .Take(count)
                .ToListAsync();
        }

        // Doi tu GetRandomQuestionsByUserAsync (UserId) sang CreatorId
        public async Task<List<Question>> GetRandomQuestionsByCreatorAsync(int creatorId, int? categoryId, int count)
        {
            var query = _context.Questions
                .Include(q => q.Options)
                .Where(q => q.CreatorId == creatorId);

            if (categoryId.HasValue)
                query = query.Where(q => q.CategoryId == categoryId.Value);

            var questions = await query
                .OrderBy(x => EF.Functions.Random())
                .Take(count)
                .ToListAsync();

            if (questions.Count < count)
                throw new ValidException(
                    $"Khong du cau hoi. Can {count}, co {questions.Count}.");

            return questions;
        }

        // Overload cu - giu lai de tuong thich voi code khac dang goi
        public async Task<List<Question>> GetRandomQuestionsAsync(int categoryId, int count)
            => await _context.Questions
                .Include(q => q.Options)
                .Where(q => q.CategoryId == categoryId && q.IsApproved)
                .OrderBy(r => Guid.NewGuid())
                .Take(count)
                .ToListAsync();
    }
}