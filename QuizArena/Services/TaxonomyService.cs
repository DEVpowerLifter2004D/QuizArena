using Microsoft.Extensions.Logging;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Services
{
    /// <summary>
    /// Phase 2B: taxonomy + Question↔Concept mapping management.
    /// Creates are Admin-gated at the controller; reads are authenticated users.
    /// Names are unique per parent (duplicate → 409 Conflict).
    /// </summary>
    public class TaxonomyService : ITaxonomyService
    {
        private readonly ITaxonomyRepository _taxonomy;
        private readonly ILogger<TaxonomyService> _logger;

        public TaxonomyService(
            ITaxonomyRepository taxonomy,
            ILogger<TaxonomyService>? logger = null)
        {
            _taxonomy = taxonomy;
            _logger = logger ?? Microsoft.Extensions.Logging.Abstractions.NullLogger<TaxonomyService>.Instance;
        }

        private static string RequireName(string? name, string entity)
        {
            var trimmed = (name ?? string.Empty).Trim();
            if (trimmed.Length == 0)
                throw new ValidException($"{entity} name is required.");
            if (trimmed.Length > 100)
                throw new ValidException($"{entity} name cannot exceed 100 characters.");
            return trimmed;
        }

        public async Task<SubTopicDto> CreateSubTopicAsync(CreateSubTopicDto dto)
        {
            ArgumentNullException.ThrowIfNull(dto);
            if (!await _taxonomy.CategoryExistsAsync(dto.CategoryId))
                throw new NotFoundException(dto.CategoryId.ToString(), "Category");
            var name = RequireName(dto.Name, "SubTopic");
            if (await _taxonomy.SubTopicNameExistsAsync(dto.CategoryId, name))
                throw new ConflictException($"SubTopic '{name}' already exists in this category.");

            var created = await _taxonomy.CreateSubTopicAsync(new SubTopic
            {
                CategoryId = dto.CategoryId,
                Name = name,
                Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim(),
            });
            _logger.LogInformation("Taxonomy::SubTopic created {SubTopicId} in category {CategoryId}.",
                created.Id, created.CategoryId);
            return Map(created);
        }

        public async Task<ConceptDto> CreateConceptAsync(CreateConceptDto dto)
        {
            ArgumentNullException.ThrowIfNull(dto);
            if (!await _taxonomy.SubTopicExistsAsync(dto.SubTopicId))
                throw new NotFoundException(dto.SubTopicId.ToString(), "SubTopic");
            var name = RequireName(dto.Name, "Concept");
            if (await _taxonomy.ConceptNameExistsAsync(dto.SubTopicId, name))
                throw new ConflictException($"Concept '{name}' already exists in this sub-topic.");

            var created = await _taxonomy.CreateConceptAsync(new Concept
            {
                SubTopicId = dto.SubTopicId,
                Name = name,
                Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim(),
            });
            _logger.LogInformation("Taxonomy::Concept created {ConceptId} in sub-topic {SubTopicId}.",
                created.Id, created.SubTopicId);
            return Map(created);
        }

        public async Task<KnowledgePointDto> CreateKnowledgePointAsync(CreateKnowledgePointDto dto)
        {
            ArgumentNullException.ThrowIfNull(dto);
            if (!await _taxonomy.ConceptExistsAsync(dto.ConceptId))
                throw new NotFoundException(dto.ConceptId.ToString(), "Concept");
            var name = RequireName(dto.Name, "KnowledgePoint");
            if (await _taxonomy.KnowledgePointNameExistsAsync(dto.ConceptId, name))
                throw new ConflictException($"KnowledgePoint '{name}' already exists in this concept.");

            var created = await _taxonomy.CreateKnowledgePointAsync(new KnowledgePoint
            {
                ConceptId = dto.ConceptId,
                Name = name,
                Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim(),
            });
            _logger.LogInformation("Taxonomy::KnowledgePoint created {KnowledgePointId} in concept {ConceptId}.",
                created.Id, created.ConceptId);
            return Map(created);
        }

        public async Task<List<SubTopicDto>> GetSubTopicsAsync(int categoryId)
        {
            if (!await _taxonomy.CategoryExistsAsync(categoryId))
                throw new NotFoundException(categoryId.ToString(), "Category");
            return (await _taxonomy.GetSubTopicsByCategoryAsync(categoryId, activeOnly: true))
                .Select(Map).ToList();
        }

        public async Task<List<ConceptDto>> GetConceptsAsync(int subTopicId)
        {
            if (!await _taxonomy.SubTopicExistsAsync(subTopicId))
                throw new NotFoundException(subTopicId.ToString(), "SubTopic");
            return (await _taxonomy.GetConceptsBySubTopicAsync(subTopicId, activeOnly: true))
                .Select(Map).ToList();
        }

        public async Task<List<KnowledgePointDto>> GetKnowledgePointsAsync(int conceptId)
        {
            if (!await _taxonomy.ConceptExistsAsync(conceptId))
                throw new NotFoundException(conceptId.ToString(), "Concept");
            return (await _taxonomy.GetKnowledgePointsByConceptAsync(conceptId, activeOnly: true))
                .Select(Map).ToList();
        }

        public async Task<List<QuestionConceptDto>> GetQuestionConceptsAsync(int questionId)
        {
            if (!await _taxonomy.QuestionExistsAsync(questionId))
                throw new NotFoundException(questionId.ToString(), "Question");
            return (await _taxonomy.GetQuestionConceptsAsync(questionId)).Select(Map).ToList();
        }

        public async Task<QuestionConceptDto> AssignQuestionConceptAsync(int questionId, AssignQuestionConceptDto dto)
        {
            ArgumentNullException.ThrowIfNull(dto);
            if (!await _taxonomy.QuestionExistsAsync(questionId))
                throw new NotFoundException(questionId.ToString(), "Question");
            if (!await _taxonomy.ConceptExistsAsync(dto.ConceptId))
                throw new NotFoundException(dto.ConceptId.ToString(), "Concept");

            var source = string.IsNullOrWhiteSpace(dto.Source)
                ? ConceptMappingSources.Manual
                : dto.Source.Trim().ToUpperInvariant();
            if (!ConceptMappingSources.All.Contains(source))
                throw new ValidException($"Invalid source '{dto.Source}'. Allowed: MANUAL, RULE, AI, IMPORTED.");
            if (dto.Confidence.HasValue && (dto.Confidence.Value < 0 || dto.Confidence.Value > 100))
                throw new ValidException("Confidence must be between 0 and 100.");

            if (await _taxonomy.MappingExistsAsync(questionId, dto.ConceptId))
                throw new ConflictException("This question is already mapped to the concept.");

            var created = await _taxonomy.CreateQuestionConceptAsync(new QuestionConcept
            {
                QuestionId = questionId,
                ConceptId = dto.ConceptId,
                Source = source,
                Confidence = dto.Confidence,
            });
            _logger.LogInformation("Taxonomy::QuestionConcept assigned question {QuestionId} concept {ConceptId} source {Source}.",
                questionId, dto.ConceptId, source);

            var withConcept = (await _taxonomy.GetQuestionConceptsAsync(questionId))
                .First(m => m.Id == created.Id);
            return Map(withConcept);
        }

        public async Task UnassignQuestionConceptAsync(int questionId, int conceptId)
        {
            if (!await _taxonomy.QuestionExistsAsync(questionId))
                throw new NotFoundException(questionId.ToString(), "Question");
            // Idempotent: absent mapping is still success (NoContent).
            await _taxonomy.DeleteQuestionConceptAsync(questionId, conceptId);
            _logger.LogInformation("Taxonomy::QuestionConcept unassigned question {QuestionId} concept {ConceptId}.",
                questionId, conceptId);
        }

        private static SubTopicDto Map(SubTopic s) => new()
        {
            Id = s.Id, CategoryId = s.CategoryId, Name = s.Name,
            Description = s.Description, IsActive = s.IsActive, CreatedAt = s.CreatedAt,
        };

        private static ConceptDto Map(Concept c) => new()
        {
            Id = c.Id, SubTopicId = c.SubTopicId, Name = c.Name,
            Description = c.Description, IsActive = c.IsActive, CreatedAt = c.CreatedAt,
        };

        private static KnowledgePointDto Map(KnowledgePoint k) => new()
        {
            Id = k.Id, ConceptId = k.ConceptId, Name = k.Name,
            Description = k.Description, IsActive = k.IsActive, CreatedAt = k.CreatedAt,
        };

        private static QuestionConceptDto Map(QuestionConcept m) => new()
        {
            Id = m.Id, QuestionId = m.QuestionId, ConceptId = m.ConceptId,
            ConceptName = m.Concept?.Name ?? string.Empty,
            Source = m.Source, Confidence = m.Confidence, CreatedAt = m.CreatedAt,
        };
    }
}
