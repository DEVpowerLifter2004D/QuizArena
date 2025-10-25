using System.Collections.Generic;
using System.Threading.Tasks;
using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    public interface IQuestionService
    {
        Task<QuestionDto> CreateQuestionAsync(QuestionDto questionDto);
        Task<List<QuestionDto>> GetAllQuestionsAsync();
        Task<List<QuestionDto>> GetQuestionsByCategoryAsync(int categoryId);
    }
}