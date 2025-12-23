using AutoMapper;
using FluentValidation;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Interfaces;
using QuizArena.Models;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Linq;
using QuizArena.Exceptions;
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
            var validationResult = await _validator.ValidateAsync(questionDto);
            if (!validationResult.IsValid)
            {
                throw new validException(validationResult.Errors.Select(e => e.ErrorMessage).FirstOrDefault() ?? "Validation failed.");
            }

            if (!await _questionRepository.CategoryExistsAsync(questionDto.CategoryId))
            {
                throw new NotFoundException(questionDto.CategoryId.ToString(), "Category");
            }

            var question = _mapper.Map<Question>(questionDto);
            var createdQuestion = await _questionRepository.CreateQuestionAsync(question);
            return _mapper.Map<QuestionDto>(createdQuestion);
        }

        public async Task<List<QuestionDto>> GetAllQuestionsAsync()
        {
            var questions = await _questionRepository.GetAllQuestionsAsync();
            return _mapper.Map<List<QuestionDto>>(questions);
        }

        public async Task<List<QuestionDto>> GetQuestionsByCategoryAsync(int categoryId)
        {
            if (!await _questionRepository.CategoryExistsAsync(categoryId))
            {
                throw new NotFoundException(categoryId.ToString(), "Category");
            }

            var questions = await _questionRepository.GetQuestionsByCategoryAsync(categoryId);
            return _mapper.Map<List<QuestionDto>>(questions);
        }



        public async Task<QuestionDto> UpdateQuestionAsync(int questionId, QuestionDto questionDto, int userId)
        {
            var validationResult = await _validator.ValidateAsync(questionDto);
            if (!validationResult.IsValid)
            {
                throw new ValidException(validationResult.Errors.Select(e => e.ErrorMessage).FirstOrDefault() ?? "Validation failed.");
            }

            if (!await _questionRepository.CategoryExistsAsync(questionDto.CategoryId))
            {
                throw new NotFoundException(questionDto.CategoryId.ToString(), "Category");
            }

            var question = await _questionRepository.GetQuestionByIdAsync(questionId);
            if (question.UserId != userId)
            {
                throw new UnauthorizedException("You are not authorized to update this question.");
            }

            _mapper.Map(questionDto, question);
            question.UserId = userId; // Giữ UserId không đổi
            await _questionRepository.UpdateQuestionAsync(question);
            return _mapper.Map<QuestionDto>(question);
        }

        public async Task DeleteQuestionAsync(int questionId, int userId)
        {
            var question = await _questionRepository.GetQuestionByIdAsync(questionId);
            if (question.UserId != userId)
            {
                throw new UnauthorizedException("You are not authorized to delete this question.");
            }

            await _questionRepository.DeleteQuestionAsync(questionId);
        }
        public async Task<List<QuestionDto>> GetRandomQuestionsByUserAsync(int userId, int categoryId, int count)
        {
            if (count <= 0) throw new ValidException("Count must be greater than 0.");
            if (!await _questionRepository.CategoryExistsAsync(categoryId))
                throw new NotFoundException(categoryId.ToString(), "Category");

            var questions = await _questionRepository.GetRandomQuestionsByUserAsync(userId, categoryId, count);
            return _mapper.Map<List<QuestionDto>>(questions);
        }

        public async Task<List<QuestionDto>> GetRandomQuestionsAsync(int? categoryId, int? difficulty, int count)
        {
            if (count <= 0)
                throw new ValidException("Count must be greater than 0.");

            if (categoryId.HasValue && !await _questionRepository.CategoryExistsAsync(categoryId.Value))
                throw new NotFoundException(categoryId.Value.ToString(), "Category");

            var questions = await _questionRepository.GetRandomQuestionsAsync(categoryId, difficulty, count);
            return _mapper.Map<List<QuestionDto>>(questions);
        }
    }
}