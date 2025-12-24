using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using QuizArena.Exceptions;
using QuizArena.Models;
using QuizArena.Interfaces;
using QuizArena.Data;
namespace QuizArena.Repositories
{
    public class QuestionRepository : IQuestionRepository
    {
        private readonly AppDbContext _context;

        public QuestionRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<Question> CreateQuestionAsync(Question question)
        {
            _context.Questions.Add(question);
            await _context.SaveChangesAsync();
            return question;
        }

        public async Task<List<Question>> GetAllQuestionsAsync()
        {
            return await _context.Questions
                .Include(q => q.Category)
                .ToListAsync();
        }

        public async Task<List<Question>> GetQuestionsByCategoryAsync(int categoryId)
        {
            return await _context.Questions
                .Include(q => q.Category)
                .Where(q => q.CategoryId == categoryId)
                .ToListAsync();
        }

        public async Task<bool> CategoryExistsAsync(int categoryId)
        {
            return await _context.Categories.AnyAsync(c => c.Id == categoryId);
        }


        public async Task<Question> GetQuestionByIdAsync(int questionId)
        {
            return await _context.Questions
                .Include(q => q.Category)
                .FirstOrDefaultAsync(q => q.Id == questionId) ?? throw new NotFoundException(questionId.ToString(),"question");
        }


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

        public async Task<List<Question>> GetRandomQuestionsAsync(int? categoryId, int? difficulty, int count)
        {
            var query = _context.Questions.AsQueryable();
            if (categoryId.HasValue)
                query = query.Where(q => q.CategoryId == categoryId.Value);
            if (difficulty.HasValue)
                query = query.Where(q => q.Difficulty == difficulty.Value);

            return await query
                .OrderBy(x => Guid.NewGuid())
                .Take(count)
                .Include(q => q.Category)
                .ToListAsync();
        }



      
        public async Task<List<Question>> GetRandomQuestionsByUserAsync(int userId, int categoryId, int count)
        {
            var query = _context.Questions
                .Where(q => q.UserId == userId && q.CategoryId == categoryId);

            var questions = await query
                .OrderBy(x => EF.Functions.Random())
                .Take(count)
                .ToListAsync();

            if (questions.Count < count)
            {
                throw new ValidException($"User {userId} does not have enough questions in category {categoryId}. Required: {count}, found: {questions.Count}.");
            }

            return questions;
        }

        public async Task<int> CountQuestionsByUserAsync(int userId, int categoryId)
        {
            return await _context.Questions
                .CountAsync(q => q.UserId == userId && q.CategoryId == categoryId);
        }

        public async Task<List<Question>> GetRandomQuestionsAsync(int categoryId, int count)
        {
            return await _context.Questions
                .Where(q => q.CategoryId == categoryId)
                .OrderBy(r => Guid.NewGuid())
                .Take(count)
                .ToListAsync();
        }

    }
}