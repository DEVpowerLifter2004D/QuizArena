using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Repositories
{
    public class TaxonomyRepository : ITaxonomyRepository
    {
        private readonly AppDbContext _context;
        public TaxonomyRepository(AppDbContext context) => _context = context;

        public Task<bool> CategoryExistsAsync(int categoryId)
            => _context.Categories.AnyAsync(c => c.Id == categoryId);

        public Task<bool> SubTopicExistsAsync(int subTopicId)
            => _context.SubTopics.AnyAsync(s => s.Id == subTopicId);

        public Task<bool> ConceptExistsAsync(int conceptId)
            => _context.Concepts.AnyAsync(c => c.Id == conceptId);

        public Task<bool> QuestionExistsAsync(int questionId)
            => _context.Questions.AnyAsync(q => q.Id == questionId);

        public async Task<SubTopic> CreateSubTopicAsync(SubTopic subTopic)
        {
            _context.SubTopics.Add(subTopic);
            await _context.SaveChangesAsync();
            return subTopic;
        }

        public async Task<Concept> CreateConceptAsync(Concept concept)
        {
            _context.Concepts.Add(concept);
            await _context.SaveChangesAsync();
            return concept;
        }

        public async Task<KnowledgePoint> CreateKnowledgePointAsync(KnowledgePoint knowledgePoint)
        {
            _context.KnowledgePoints.Add(knowledgePoint);
            await _context.SaveChangesAsync();
            return knowledgePoint;
        }

        public Task<bool> SubTopicNameExistsAsync(int categoryId, string name)
            => _context.SubTopics.AnyAsync(s => s.CategoryId == categoryId && s.Name == name);

        public Task<bool> ConceptNameExistsAsync(int subTopicId, string name)
            => _context.Concepts.AnyAsync(c => c.SubTopicId == subTopicId && c.Name == name);

        public Task<bool> KnowledgePointNameExistsAsync(int conceptId, string name)
            => _context.KnowledgePoints.AnyAsync(k => k.ConceptId == conceptId && k.Name == name);

        public Task<List<SubTopic>> GetSubTopicsByCategoryAsync(int categoryId, bool activeOnly)
            => _context.SubTopics
                .Where(s => s.CategoryId == categoryId && (!activeOnly || s.IsActive))
                .OrderBy(s => s.Name)
                .ToListAsync();

        public Task<List<Concept>> GetConceptsBySubTopicAsync(int subTopicId, bool activeOnly)
            => _context.Concepts
                .Where(c => c.SubTopicId == subTopicId && (!activeOnly || c.IsActive))
                .OrderBy(c => c.Name)
                .ToListAsync();

        public Task<List<KnowledgePoint>> GetKnowledgePointsByConceptAsync(int conceptId, bool activeOnly)
            => _context.KnowledgePoints
                .Where(k => k.ConceptId == conceptId && (!activeOnly || k.IsActive))
                .OrderBy(k => k.Name)
                .ToListAsync();

        public Task<bool> MappingExistsAsync(int questionId, int conceptId)
            => _context.QuestionConcepts.AnyAsync(m => m.QuestionId == questionId && m.ConceptId == conceptId);

        public async Task<QuestionConcept> CreateQuestionConceptAsync(QuestionConcept mapping)
        {
            _context.QuestionConcepts.Add(mapping);
            await _context.SaveChangesAsync();
            return mapping;
        }

        public async Task<bool> DeleteQuestionConceptAsync(int questionId, int conceptId)
        {
            var mapping = await _context.QuestionConcepts
                .FirstOrDefaultAsync(m => m.QuestionId == questionId && m.ConceptId == conceptId);
            if (mapping == null) return false;
            _context.QuestionConcepts.Remove(mapping);
            await _context.SaveChangesAsync();
            return true;
        }

        public Task<List<QuestionConcept>> GetQuestionConceptsAsync(int questionId)
            => _context.QuestionConcepts
                .Include(m => m.Concept)
                .Where(m => m.QuestionId == questionId)
                .OrderBy(m => m.Concept.Name)
                .ToListAsync();

        public async Task<Dictionary<int, List<int>>> GetAuthoritativeConceptIdsAsync(List<int> questionIds)
        {
            if (questionIds.Count == 0) return new Dictionary<int, List<int>>();
            var rows = await _context.QuestionConcepts
                .Where(m => questionIds.Contains(m.QuestionId)
                    && (m.Source == ConceptMappingSources.Manual || m.Source == ConceptMappingSources.Rule))
                .Select(m => new { m.QuestionId, m.ConceptId })
                .ToListAsync();
            return rows
                .GroupBy(r => r.QuestionId)
                .ToDictionary(g => g.Key, g => g.Select(r => r.ConceptId).Distinct().ToList());
        }
    }
}
