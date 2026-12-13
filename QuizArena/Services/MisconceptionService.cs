using AutoMapper;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;

namespace QuizArena.Services;

public class MisconceptionService : IMisconceptionService
{
    private readonly IMisconceptionRepository _repository;
    private readonly IMapper _mapper;
    public MisconceptionService(IMisconceptionRepository repository, IMapper mapper)
    {
        _repository = repository;
        _mapper = mapper;
    }

    public async Task<PagedResult<MisconceptionDto>> GetListAsync(int userId, MisconceptionQuery query)
    {
        var (rows, total) = await _repository.GetListAsync(userId, query);
        return Page<MisconceptionDto>(rows, total, query);
    }

    public async Task<MisconceptionDetailDto> GetDetailAsync(int userId, int id)
    {
        return await _repository.GetDetailAsync(userId, id)
            ?? throw new NotFoundException(id.ToString(), "Misconception");
    }

    public async Task<PagedResult<MisconceptionEvidenceDto>> GetEvidenceAsync(int userId, int id, MisconceptionEvidenceQuery query)
    {
        await RequireOwnerAsync(userId, id);
        var (rows, total) = await _repository.GetEvidenceAsync(userId, id, query);
        return Page<MisconceptionEvidenceDto>(rows, total, query);
    }

    public async Task<PagedResult<MisconceptionTransitionDto>> GetTransitionsAsync(int userId, int id, MisconceptionPageQuery query)
    {
        await RequireOwnerAsync(userId, id);
        var (rows, total) = await _repository.GetTransitionsAsync(userId, id, query);
        return Page<MisconceptionTransitionDto>(rows, total, query);
    }

    private async Task RequireOwnerAsync(int userId, int id)
    {
        if (await _repository.GetOwnedAsync(userId, id) == null)
            throw new NotFoundException(id.ToString(), "Misconception");
    }

    private PagedResult<T> Page<T>(object rows, int total, MisconceptionPageQuery query) => new()
    {
        Items = _mapper.Map<List<T>>(rows), TotalCount = total, Page = query.Page, PageSize = query.PageSize,
    };
}
