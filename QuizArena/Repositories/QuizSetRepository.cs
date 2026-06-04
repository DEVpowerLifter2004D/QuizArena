using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Repositories
{
    public class QuizSetRepository : IQuizSetRepository
    {
        private readonly AppDbContext _context;

        public QuizSetRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<List<QuizSet>> GetPublicQuizSetsAsync()
        {
            return await _context.QuizSets
                .Where(q => q.IsPublic)
                .Include(q => q.Creator)
                .Include(q => q.Category)
                .Include(q => q.Questions)
                .OrderByDescending(q => q.CreatedAt)
                .ToListAsync();
        }

        public async Task<List<QuizSet>> GetQuizSetsByUserAsync(int userId)
        {
            return await _context.QuizSets
                .Where(q => q.CreatorId == userId)
                .Include(q => q.Creator)
                .Include(q => q.Category)
                .Include(q => q.Questions)
                .OrderByDescending(q => q.CreatedAt)
                .ToListAsync();
        }

        public async Task<QuizSet?> GetQuizSetByIdAsync(int id)
        {
            return await _context.QuizSets
                .Include(q => q.Creator)
                .FirstOrDefaultAsync(q => q.Id == id);
        }

        public async Task<QuizSet?> GetQuizSetDetailAsync(int id)
        {
            return await _context.QuizSets
                .Include(q => q.Creator)
                .Include(q => q.Category)
                .Include(q => q.Questions)
                    .ThenInclude(q => q.Category)
                .Include(q => q.Questions)
                    .ThenInclude(q => q.Options)
                .FirstOrDefaultAsync(q => q.Id == id);
        }

        public async Task<QuizSet> CreateQuizSetAsync(QuizSet quizSet)
        {
            _context.QuizSets.Add(quizSet);
            await _context.SaveChangesAsync();
            return quizSet;
        }

        public async Task UpdateQuizSetAsync(QuizSet quizSet)
        {
            _context.QuizSets.Update(quizSet);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteQuizSetAsync(int id)
        {
            var quizSet = await _context.QuizSets
                .Include(qs => qs.Questions)
                .FirstOrDefaultAsync(qs => qs.Id == id);

            if (quizSet == null) return;

            // 1. Xóa câu hỏi trước
            _context.Questions.RemoveRange(quizSet.Questions);

            // 2. Xóa quiz set
            _context.QuizSets.Remove(quizSet);

            await _context.SaveChangesAsync();
        }

    }
}
