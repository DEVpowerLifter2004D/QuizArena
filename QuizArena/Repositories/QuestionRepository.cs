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
            // Services load a tracked entity. Never broadly Update a stale question graph:
            // calibration is exclusively owned by the learning writer.
            if (_context.Entry(question).State == EntityState.Detached)
                throw new ConflictException("Question must be reloaded before it can be edited.");
            _context.ChangeTracker.DetectChanges();
            _context.Entry(question).Property(q => q.CalibratedDifficulty).IsModified = false;
            _context.Entry(question).Property(q => q.CalibrationVersion).IsModified = false;
            try { await _context.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException)
            {
                _context.ChangeTracker.Clear();
                throw new ConflictException("Question changed concurrently. Reload it and retry the edit.");
            }
        }

        public async Task DeleteQuestionAsync(int questionId)
        {
            var question = await GetQuestionByIdAsync(questionId);
            _context.Questions.Remove(question);
            await _context.SaveChangesAsync();
        }

        public async Task<bool> CategoryExistsAsync(int categoryId)
            => await _context.Categories.AnyAsync(c => c.Id == categoryId);

        public async Task<bool> IsImageUrlReferencedAsync(string imageUrl)
        {
            if (string.IsNullOrWhiteSpace(imageUrl)) return false;

            // Question/option rows are the primary owners; frozen room snapshots copy
            // the question image and must keep working until the match ends.
            return await _context.Questions.AnyAsync(q => q.ImageUrl == imageUrl)
                || await _context.Set<QuestionOption>().AnyAsync(o => o.ImageUrl == imageUrl)
                || await _context.RoomQuestions.AnyAsync(r => r.ImageUrl == imageUrl);
        }

        public Task<CursorResult<Question>> GetQuestionsByQuizSetCursorAsync(int quizSetId, int? cursor, int limit)
            => GetQuestionsByQuizSetCursorAsync(quizSetId, cursor, limit, approvedOnly: false);

        public async Task<CursorResult<Question>> GetQuestionsByQuizSetCursorAsync(int quizSetId, int? cursor, int limit, bool approvedOnly)
        {
            var query = _context.Questions
                .Include(q => q.Options)
                .Where(q => q.QuizSetId == quizSetId)
                .AsQueryable();

            // Phase 1 governance: public/learning reads see approved questions only.
            if (approvedOnly)
                query = query.Where(q => q.IsApproved);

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

        /// <summary>
        /// Phase 2C: QuestionConcept rows (with Question+Options+Concept) restricted to
        /// authoritative sources and approved questions, optionally scoped to one QuizSet.
        /// AI/IMPORTED suggestions and drafts never enter recommendation candidates.
        /// Phase 2F: read-only (AsNoTracking) and without the Concept include —
        /// concept names come from mastery DTOs, so the extra JOIN is unnecessary.
        /// </summary>
        public async Task<List<QuestionConcept>> GetMappingsForConceptsAsync(List<int> conceptIds, int? quizSetId = null)
        {
            if (conceptIds.Count == 0) return new List<QuestionConcept>();
            var query = _context.QuestionConcepts
                .AsNoTracking()
                .Include(m => m.Question).ThenInclude(q => q.Options)
                .Where(m => conceptIds.Contains(m.ConceptId)
                    && (m.Source == ConceptMappingSources.Manual || m.Source == ConceptMappingSources.Rule)
                    && m.Question.IsApproved)
                .AsQueryable();
            if (quizSetId.HasValue)
                query = query.Where(m => m.Question.QuizSetId == quizSetId.Value);
            return await query.ToListAsync();
        }

        /// <summary>
        /// Phase 1 governance: duplicate detection scoped to the same QuizSet
        /// (questions without a QuizSet form their own shared pool scope).
        /// Comparison is done in memory on normalized text because normalization
        /// (lowercase + whitespace collapsing) is not index-friendly; scopes are
        /// small (one quiz set), so this stays cheap. Race-condition backstop
        /// (DB unique index) is deferred to Phase 2 by design.
        /// </summary>
        public async Task<bool> ExistsNormalizedDuplicateAsync(int? quizSetId, string normalizedText, int? excludeQuestionId = null)
        {
            if (string.IsNullOrEmpty(normalizedText)) return false;

            var candidates = await _context.Questions
                .Where(q => q.QuizSetId == quizSetId)
                .Where(q => !excludeQuestionId.HasValue || q.Id != excludeQuestionId.Value)
                .Select(q => q.QuestionText)
                .ToListAsync();

            return candidates.Any(text =>
                string.Equals(
                    Services.QuestionGovernance.NormalizeQuestionText(text),
                    normalizedText,
                    StringComparison.Ordinal));
        }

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
