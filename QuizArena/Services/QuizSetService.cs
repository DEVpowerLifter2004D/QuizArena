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
        private readonly IQuestionRepository _questionRepository;
        private readonly IMapper _mapper;

        public QuizSetService(IQuizSetRepository quizSetRepository, IQuestionRepository questionRepository, IMapper mapper)
        {
            _quizSetRepository = quizSetRepository;
            _questionRepository = questionRepository;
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

        public async Task<CursorResult<QuestionDto>> GetQuestionsByQuizSetCursorAsync(int quizSetId, int? cursor, int limit)
        {
            var result = await _questionRepository.GetQuestionsByQuizSetCursorAsync(quizSetId, cursor, limit);
            return new CursorResult<QuestionDto>
            {
                Items = _mapper.Map<List<QuestionDto>>(result.Items),
                NextCursor = result.NextCursor,
                HasMore = result.HasMore,
            };
        }

        public async Task<QuizSetDetailDto> GetQuizSetDetailAsync(int id)
        {
            var quizSet = await _quizSetRepository.GetQuizSetDetailAsync(id);
            if (quizSet == null) throw new NotFoundException(id.ToString(), "QuizSet");
            return _mapper.Map<QuizSetDetailDto>(quizSet);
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
    }
}
