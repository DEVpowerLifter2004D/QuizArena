using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;
using System.Linq.Expressions;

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

        public async Task<PagedResult<Question>> GetQuestionsAsync(QuestionQuery query)
        {
            var q = _context.Questions
                .Include(x => x.Options)
                .Include(x => x.Category)
                .AsQueryable();

            if (query.CategoryId.HasValue)
                q = q.Where(x => x.CategoryId == query.CategoryId.Value);

            if (query.Difficulty.HasValue)
                q = q.Where(x => x.Difficulty == query.Difficulty.Value);

            if (!string.IsNullOrWhiteSpace(query.Keyword))
                q = q.Where(x => x.QuestionText.Contains(query.Keyword));

            var sortDir = query.SortDir?.ToLower() == "asc" ? "asc" : "desc";
            q = sortDir switch
            {
                "asc"  => ApplySort(q, query.SortBy, true),
                _      => ApplySort(q, query.SortBy, false),
            };

            var totalCount = await q.CountAsync();

            var items = await q
                .Skip((query.Page - 1) * query.PageSize)
                .Take(query.PageSize)
                .ToListAsync();

            return new PagedResult<Question>
            {
                Items = items,
                Page = query.Page,
                PageSize = query.PageSize,
                TotalCount = totalCount,
            };
        }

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

        public async Task<CursorResult<Question>> GetQuestionsByQuizSetCursorAsync(int quizSetId, int? cursor, int limit)
        {
            var query = _context.Questions
                .Include(q => q.Options)
                .Where(q => q.QuizSetId == quizSetId)
                .AsQueryable();

            if (cursor.HasValue)
                query = query.Where(q => q.Id < cursor.Value);

            var items = await query
                .OrderByDescending(q => q.CreatedAt)
                .ThenByDescending(q => q.Id)
                .Take(limit + 1)
                .ToListAsync();

            var hasMore = items.Count > limit;
            if (hasMore) items.RemoveAt(items.Count - 1);

            return new CursorResult<Question>
            {
                Items = items,
                NextCursor = items.Count > 0 ? items.Last().Id : null,
                HasMore = hasMore,
            };
        }

        public async Task<List<Question>> GetQuestionsByQuizSetIdAsync(int quizSetId)
            => await _context.Questions
                .Include(q => q.Options)
                .Where(q => q.QuizSetId == quizSetId)
                .OrderBy(q => q.CreatedAt)
                .ToListAsync();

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

        private static IQueryable<Question> ApplySort(IQueryable<Question> source, string sortBy, bool asc)
        {
            Expression<Func<Question, object>> keySelector = sortBy?.ToLower() switch
            {
                "questiontext"  => x => x.QuestionText,
                "difficulty"    => x => x.Difficulty,
                "questiontype"  => x => x.QuestionType,
                "id"            => x => x.Id,
                _               => x => x.CreatedAt,
            };

            return asc ? source.OrderBy(keySelector) : source.OrderByDescending(keySelector);
        }
    }
}