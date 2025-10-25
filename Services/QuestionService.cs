using AutoMapper;
using FluentValidation;
using Microsoft.AspNetCore.Http;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading.Tasks;

namespace QuizArena.Services
{
    public class QuestionService : IQuestionService
    {
        private readonly IQuestionRepository _questionRepository;
        private readonly IMapper _mapper;
        private readonly IValidator<QuestionDto> _validator;
        private readonly IHttpContextAccessor _httpContextAccessor;

        public QuestionService(
            IQuestionRepository questionRepository,
            IMapper mapper,
            IValidator<QuestionDto> validator,
            IHttpContextAccessor httpContextAccessor)
        {
            _questionRepository = questionRepository;
            _mapper = mapper;
            _validator = validator;
            _httpContextAccessor = httpContextAccessor;
        }

        public async Task<QuestionDto> CreateQuestionAsync(QuestionDto questionDto)
        {
            var validationResult = await _validator.ValidateAsync(questionDto);
            if (!validationResult.IsValid)
            {
                throw new ValidationException(validationResult.Errors.Select(e => e.ErrorMessage).FirstOrDefault() ?? "Validation failed.");
            }

            if (!await _questionRepository.CategoryExistsAsync(questionDto.CategoryId))
            {
                throw new NotFoundException(questionDto.CategoryId.ToString(), "Category");
            }

            // Lấy UserId từ token
            var userId = _httpContextAccessor.HttpContext?.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userId))
            {
                throw new QuizArenaException("User not authenticated.");
            }

            questionDto.UserId = int.Parse(userId);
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
    }
}