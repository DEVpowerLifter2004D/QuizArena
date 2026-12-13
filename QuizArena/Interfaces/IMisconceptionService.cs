using QuizArena.DTOs;

namespace QuizArena.Interfaces;

public interface IMisconceptionService
{
    Task<PagedResult<MisconceptionDto>> GetListAsync(int userId, MisconceptionQuery query);
    Task<MisconceptionDetailDto> GetDetailAsync(int userId, int id);
    Task<PagedResult<MisconceptionEvidenceDto>> GetEvidenceAsync(int userId, int id, MisconceptionEvidenceQuery query);
    Task<PagedResult<MisconceptionTransitionDto>> GetTransitionsAsync(int userId, int id, MisconceptionPageQuery query);
}
