using AutoMapper;
using FluentValidation;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Services
{
    public class QuestionService : IQuestionService
    {
        private readonly IQuestionRepository _questionRepository;
        private readonly IMapper _mapper;
        private readonly IValidator<QuestionDto> _validator;

        public QuestionService(IQuestionRepository questionRepository, IMapper mapper, IValidator<QuestionDto> validator)
        {
            _questionRepository = questionRepository;
            _mapper = mapper;
            _validator = validator;
        }

        public async Task<QuestionDto> CreateQuestionAsync(QuestionDto questionDto)
        {
            var validation = await _validator.ValidateAsync(questionDto);
            if (!validation.IsValid)
                throw new ValidException(validation.Errors.First().ErrorMessage);

            // CategoryId la nullable trong model moi - chi check neu co gia tri
            if (questionDto.CategoryId.HasValue && !await _questionRepository.CategoryExistsAsync(questionDto.CategoryId.Value))
                throw new NotFoundException(questionDto.CategoryId.ToString(), "Category");

            var question = _mapper.Map<Question>(questionDto);
            var created = await _questionRepository.CreateQuestionAsync(question);
            return _mapper.Map<QuestionDto>(created);
        }

        public async Task<List<QuestionDto>> GetAllQuestionsAsync()
        {
            var questions = await _questionRepository.GetAllQuestionsAsync();
            return _mapper.Map<List<QuestionDto>>(questions);
        }

        public async Task<List<QuestionDto>> GetQuestionsByCategoryAsync(int categoryId)
        {
            if (!await _questionRepository.CategoryExistsAsync(categoryId))
                throw new NotFoundException(categoryId.ToString(), "Category");

            var questions = await _questionRepository.GetQuestionsByCategoryAsync(categoryId);
            return _mapper.Map<List<QuestionDto>>(questions);
        }

        public async Task<QuestionDto> UpdateQuestionAsync(int questionId, QuestionDto questionDto, int userId)
        {
            var validation = await _validator.ValidateAsync(questionDto);
            if (!validation.IsValid)
                throw new ValidException(validation.Errors.First().ErrorMessage);

            if (questionDto.CategoryId.HasValue && !await _questionRepository.CategoryExistsAsync(questionDto.CategoryId.Value))
                throw new NotFoundException(questionDto.CategoryId.ToString(), "Category");

            var question = await _questionRepository.GetQuestionByIdAsync(questionId);

            // Model moi: CreatorId thay vi UserId
            if (question.CreatorId != userId)
                throw new UnauthorizedException("Ban khong co quyen sua cau hoi nay.");

            _mapper.Map(questionDto, question);
            question.CreatorId = userId;
            await _questionRepository.UpdateQuestionAsync(question);
            return _mapper.Map<QuestionDto>(question);
        }

        public async Task DeleteQuestionAsync(int questionId, int userId)
        {
            var question = await _questionRepository.GetQuestionByIdAsync(questionId);

            // Model moi: CreatorId thay vi UserId
            if (question.CreatorId != userId)
                throw new UnauthorizedException("Ban khong co quyen xoa cau hoi nay.");

            await _questionRepository.DeleteQuestionAsync(questionId);
        }

        public async Task<List<QuestionDto>> GetRandomQuestionsAsync(int? categoryId, int? difficulty, int count)
        {
            if (count <= 0)
                throw new ValidException("Count phai lon hon 0.");

            if (categoryId.HasValue && !await _questionRepository.CategoryExistsAsync(categoryId.Value))
                throw new NotFoundException(categoryId.Value.ToString(), "Category");

            var questions = await _questionRepository.GetRandomQuestionsAsync(categoryId, difficulty, count);
            return _mapper.Map<List<QuestionDto>>(questions);
        }

        // GetRandomQuestionsByUserAsync: doi UserId → CreatorId trong repository
        public async Task<List<QuestionDto>> GetRandomQuestionsByCreatorAsync(int creatorId, int? categoryId, int count)
        {
            if (count <= 0)
                throw new ValidException("Count phai lon hon 0.");

            var questions = await _questionRepository.GetRandomQuestionsByCreatorAsync(creatorId, categoryId, count);
            return _mapper.Map<List<QuestionDto>>(questions);
        }
    }
}