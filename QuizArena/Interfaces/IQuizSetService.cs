using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    public interface IQuizSetService
    {
        Task<List<QuizSetDto>> GetPublicQuizSetsAsync();
        Task<List<QuizSetDto>> GetQuizSetsByUserAsync(int userId);
        Task<CursorResult<QuizSetDto>> GetPublicQuizSetsCursorAsync(int? cursor, int limit);
        Task<CursorResult<QuizSetDto>> GetQuizSetsByUserCursorAsync(int userId, int? cursor, int limit);
        Task<CursorResult<QuestionDto>> GetQuestionsByQuizSetCursorAsync(int quizSetId, int? cursor, int limit);
        Task<QuizSetDetailDto> GetQuizSetDetailAsync(int id);
        Task<QuizSetDto> CreateQuizSetAsync(CreateQuizSetDto dto, int userId);
        Task<QuizSetDto> UpdateQuizSetAsync(int id, UpdateQuizSetDto dto, int userId);
        Task DeleteQuizSetAsync(int id, int userId);
        Task<QuizSetDto> GetQuizSetByIdAsync(int id);
    }
}
