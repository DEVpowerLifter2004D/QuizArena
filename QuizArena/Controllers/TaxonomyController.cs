using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;

namespace QuizArena.Controllers
{
    /// <summary>
    /// Phase 2B: knowledge taxonomy reads (authenticated users) and management
    /// (Admin only), plus Question↔Concept mapping. Kept in this controller so
    /// the Phase-1 QuestionsController stays frozen.
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class TaxonomyController : ApiBaseController
    {
        private readonly ITaxonomyService _taxonomy;

        public TaxonomyController(ITaxonomyService taxonomy)
        {
            _taxonomy = taxonomy;
        }

        [HttpGet("subtopics")]
        public async Task<ActionResult<List<SubTopicDto>>> GetSubTopics([FromQuery] int categoryId)
        {
            return await HandleActionWithErrorLoggingAsync<List<SubTopicDto>>(async () =>
            {
                if (categoryId <= 0)
                    throw new ValidException("categoryId is required.");
                return Ok(await _taxonomy.GetSubTopicsAsync(categoryId));
            });
        }

        [HttpGet("concepts")]
        public async Task<ActionResult<List<ConceptDto>>> GetConcepts([FromQuery] int subTopicId)
        {
            return await HandleActionWithErrorLoggingAsync<List<ConceptDto>>(async () =>
            {
                if (subTopicId <= 0)
                    throw new ValidException("subTopicId is required.");
                return Ok(await _taxonomy.GetConceptsAsync(subTopicId));
            });
        }

        [HttpGet("knowledge-points")]
        public async Task<ActionResult<List<KnowledgePointDto>>> GetKnowledgePoints([FromQuery] int conceptId)
        {
            return await HandleActionWithErrorLoggingAsync<List<KnowledgePointDto>>(async () =>
            {
                if (conceptId <= 0)
                    throw new ValidException("conceptId is required.");
                return Ok(await _taxonomy.GetKnowledgePointsAsync(conceptId));
            });
        }

        [Authorize(Roles = "Admin")]
        [HttpPost("subtopics")]
        public async Task<ActionResult<SubTopicDto>> CreateSubTopic([FromBody] CreateSubTopicDto dto)
        {
            return await HandleActionWithErrorLoggingAsync<SubTopicDto>(async () =>
            {
                var created = await _taxonomy.CreateSubTopicAsync(dto);
                return CreatedAtAction(nameof(GetSubTopics),
                    new { categoryId = created.CategoryId }, created);
            });
        }

        [Authorize(Roles = "Admin")]
        [HttpPost("concepts")]
        public async Task<ActionResult<ConceptDto>> CreateConcept([FromBody] CreateConceptDto dto)
        {
            return await HandleActionWithErrorLoggingAsync<ConceptDto>(async () =>
            {
                var created = await _taxonomy.CreateConceptAsync(dto);
                return CreatedAtAction(nameof(GetConcepts),
                    new { subTopicId = created.SubTopicId }, created);
            });
        }

        [Authorize(Roles = "Admin")]
        [HttpPost("knowledge-points")]
        public async Task<ActionResult<KnowledgePointDto>> CreateKnowledgePoint([FromBody] CreateKnowledgePointDto dto)
        {
            return await HandleActionWithErrorLoggingAsync<KnowledgePointDto>(async () =>
            {
                var created = await _taxonomy.CreateKnowledgePointAsync(dto);
                return CreatedAtAction(nameof(GetKnowledgePoints),
                    new { conceptId = created.ConceptId }, created);
            });
        }

        [HttpGet("questions/{questionId}/concepts")]
        public async Task<ActionResult<List<QuestionConceptDto>>> GetQuestionConcepts(int questionId)
        {
            return await HandleActionWithErrorLoggingAsync<List<QuestionConceptDto>>(async () =>
                Ok(await _taxonomy.GetQuestionConceptsAsync(questionId)));
        }

        [Authorize(Roles = "Admin")]
        [HttpPost("questions/{questionId}/concepts")]
        public async Task<ActionResult<QuestionConceptDto>> AssignQuestionConcept(
            int questionId, [FromBody] AssignQuestionConceptDto dto)
        {
            return await HandleActionWithErrorLoggingAsync<QuestionConceptDto>(async () =>
            {
                var created = await _taxonomy.AssignQuestionConceptAsync(questionId, dto);
                return CreatedAtAction(nameof(GetQuestionConcepts),
                    new { questionId }, created);
            });
        }

        [Authorize(Roles = "Admin")]
        [HttpDelete("questions/{questionId}/concepts/{conceptId}")]
        public async Task<ActionResult> UnassignQuestionConcept(int questionId, int conceptId)
        {
            return await HandleActionWithErrorLoggingAsync(async () =>
            {
                await _taxonomy.UnassignQuestionConceptAsync(questionId, conceptId);
                return NoContent();
            });
        }
    }
}
