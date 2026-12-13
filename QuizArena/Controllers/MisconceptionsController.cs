using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;

namespace QuizArena.Controllers;

/// <summary>Authenticated, owner-scoped diagnosis and audit history. Lifecycle writes are internal only.</summary>
[Authorize]
[Route("api/misconceptions")]
public class MisconceptionsController : ApiBaseController
{
    private readonly IMisconceptionService _service;
    public MisconceptionsController(IMisconceptionService service) => _service = service;

    [HttpGet]
    public Task<ActionResult<PagedResult<MisconceptionDto>>> GetList([FromQuery] MisconceptionQuery query) =>
        HandleActionWithErrorLoggingAsync<PagedResult<MisconceptionDto>>(async () =>
            Ok(await _service.GetListAsync(GetUserId(), query)));

    [HttpGet("{id:int}")]
    public Task<ActionResult<MisconceptionDetailDto>> GetDetail(int id) =>
        HandleActionWithErrorLoggingAsync<MisconceptionDetailDto>(async () =>
            Ok(await _service.GetDetailAsync(GetUserId(), id)));

    [HttpGet("{id:int}/evidence")]
    public Task<ActionResult<PagedResult<MisconceptionEvidenceDto>>> GetEvidence(int id, [FromQuery] MisconceptionEvidenceQuery query) =>
        HandleActionWithErrorLoggingAsync<PagedResult<MisconceptionEvidenceDto>>(async () =>
            Ok(await _service.GetEvidenceAsync(GetUserId(), id, query)));

    [HttpGet("{id:int}/transitions")]
    public Task<ActionResult<PagedResult<MisconceptionTransitionDto>>> GetTransitions(int id, [FromQuery] MisconceptionPageQuery query) =>
        HandleActionWithErrorLoggingAsync<PagedResult<MisconceptionTransitionDto>>(async () =>
            Ok(await _service.GetTransitionsAsync(GetUserId(), id, query)));

    private int GetUserId() => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) && id > 0
        ? id : throw new UnauthorizedException("Invalid user token.");
}
