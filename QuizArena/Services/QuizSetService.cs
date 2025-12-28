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
        private readonly IMapper _mapper;

        public QuizSetService(IQuizSetRepository quizSetRepository, IMapper mapper)
        {
            _quizSetRepository = quizSetRepository;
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
