using AutoMapper;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Services
{
    public class QuizSetService : IQuizSetService
    {
        private readonly IQuizSetRepository _quizSetRepository;
        private readonly IQuestionService _questionService;
        private readonly IMapper _mapper;

        public QuizSetService(IQuizSetRepository quizSetRepository, IQuestionService questionService, IMapper mapper)
        {
            _quizSetRepository = quizSetRepository;
            _questionService = questionService;
            _mapper = mapper;
        }

        public async Task<List<QuizSetDto>> GetPublicQuizSetsAsync()
        {
            var quizSets = await _quizSetRepository.GetPublicQuizSetsAsync();
            return _mapper.Map<List<QuizSetDto>>(quizSets);
        }

        public async Task<List<QuizSetDto>> GetQuizSetsByUserAsync(int userId)
        {
            var quizSets = await _quizSetRepository.GetQuizSetsByUserAsync(userId);
            return _mapper.Map<List<QuizSetDto>>(quizSets);
        }

        public async Task<CursorResult<QuizSetDto>> GetPublicQuizSetsCursorAsync(int? cursor, int limit)
        {
            var result = await _quizSetRepository.GetPublicQuizSetsCursorAsync(cursor, limit);
            return new CursorResult<QuizSetDto>
            {
                Items = _mapper.Map<List<QuizSetDto>>(result.Items),
                NextCursor = result.NextCursor,
                HasMore = result.HasMore,
            };
        }

        public async Task<CursorResult<QuizSetDto>> GetQuizSetsByUserCursorAsync(int userId, int? cursor, int limit)
        {
            var result = await _quizSetRepository.GetQuizSetsByUserCursorAsync(userId, cursor, limit);
            return new CursorResult<QuizSetDto>
            {
                Items = _mapper.Map<List<QuizSetDto>>(result.Items),
                NextCursor = result.NextCursor,
                HasMore = result.HasMore,
            };
        }

        public Task<CursorResult<QuestionDto>> GetQuestionsByQuizSetCursorAsync(int quizSetId, int? cursor, int limit)
            => GetQuestionsByQuizSetCursorAsync(quizSetId, cursor, limit, approvedOnly: false);

        public async Task<CursorResult<QuestionDto>> GetQuestionsByQuizSetCursorAsync(int quizSetId, int? cursor, int limit, bool approvedOnly)
        {
            var result = await _questionService.GetQuestionsByQuizSetCursorAsync(quizSetId, cursor, limit, approvedOnly);
            return new CursorResult<QuestionDto>
            {
                Items = _mapper.Map<List<QuestionDto>>(result.Items),
                NextCursor = result.NextCursor,
                HasMore = result.HasMore,
            };
        }

        public Task<QuizSetDetailDto> GetQuizSetDetailAsync(int id)
            => GetQuizSetDetailAsync(id, approvedOnly: false);

        public async Task<QuizSetDetailDto> GetQuizSetDetailAsync(int id, bool approvedOnly)
        {
            var quizSet = await _quizSetRepository.GetQuizSetDetailAsync(id);
            if (quizSet == null) throw new NotFoundException(id.ToString(), "QuizSet");
            var dto = _mapper.Map<QuizSetDetailDto>(quizSet);
            // Phase 1 governance: learning/public reads see approved questions only.
            // Management reads (owner/admin) pass approvedOnly: false explicitly.
            // NOTE: filter the DTO, never the tracked entity — replacing the
            // entity collection would corrupt the change tracker (and a later
            // SaveChanges could delete the filtered-out questions).
            if (approvedOnly && dto.Questions != null)
                dto.Questions = dto.Questions.Where(q => q.IsApproved).ToList();
            return dto;
        }

        public async Task<QuizSetDto> CreateQuizSetAsync(CreateQuizSetDto dto, int userId)
        {
            var quizSet = _mapper.Map<QuizSet>(dto);
            quizSet.CreatorId = userId;

            var created = await _quizSetRepository.CreateQuizSetAsync(quizSet);

            var loadedQuizSet = await _quizSetRepository.GetQuizSetDetailAsync(created.Id);

            return _mapper.Map<QuizSetDto>(loadedQuizSet);
        }

        public async Task<QuizSetDto> UpdateQuizSetAsync(int id, UpdateQuizSetDto dto, int userId)
        {
            var quizSet = await _quizSetRepository.GetQuizSetByIdAsync(id);
            if (quizSet == null) throw new NotFoundException(id.ToString(), "QuizSet");
            if (quizSet.CreatorId != userId) throw new UnauthorizedException("Bạn không phải chủ sở hữu.");

            if (dto.Title != null) quizSet.Title = dto.Title;
            if (dto.Description != null) quizSet.Description = dto.Description;
            if (dto.CategoryId.HasValue) quizSet.CategoryId = dto.CategoryId;
            if (dto.IsPublic.HasValue) quizSet.IsPublic = dto.IsPublic.Value;

            await _quizSetRepository.UpdateQuizSetAsync(quizSet);
            return _mapper.Map<QuizSetDto>(quizSet);
        }

        public async Task DeleteQuizSetAsync(int id, int userId)
        {
            var quizSet = await _quizSetRepository.GetQuizSetByIdAsync(id);
            if (quizSet == null) throw new NotFoundException(id.ToString(), "QuizSet");
            if (quizSet.CreatorId != userId) throw new UnauthorizedException("Bạn không phải chủ sở hữu.");

            await _quizSetRepository.DeleteQuizSetAsync(id);
        }

        public async Task<QuizSetDto> GetQuizSetByIdAsync(int id)
        {
            var quizSet = await _quizSetRepository.GetQuizSetByIdAsync(id);
            if (quizSet == null) throw new NotFoundException(id.ToString(), "QuizSet");
            return _mapper.Map<QuizSetDto>(quizSet);
        }

        // Phase 2F: lightweight existence check (no Includes) for QuizSet-scoped reads.
        public async Task<bool> QuizSetExistsAsync(int id)
        {
            return await _quizSetRepository.QuizSetExistsAsync(id);
        }

        public async Task<QuestionDto> AddQuestionToQuizSetAsync(int quizSetId, QuestionDto questionDto, int userId)
        {
            var quizSet = await _quizSetRepository.GetQuizSetByIdAsync(quizSetId);
            if (quizSet == null) throw new NotFoundException(quizSetId.ToString(), "QuizSet");
            if (quizSet.CreatorId != userId) throw new UnauthorizedException("Bạn không phải chủ sở hữu bộ quiz này.");

            questionDto.QuizSetId = quizSetId;
            questionDto.CategoryId ??= quizSet.CategoryId;
            questionDto.UserId = userId;

            return await _questionService.CreateQuestionAsync(questionDto);
        }
    }
}
