using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using System.Security.Claims;

namespace QuizArena.Controllers
{
    [Route("[controller]")]
    [ApiController]
    [Authorize]
    public class RoomsController : ApiBaseController
    {
        private readonly IRoomService _roomService;
        private readonly IRoomGameService _gameService;

        public RoomsController(IRoomService roomService, IRoomGameService gameService)
        {
            _roomService = roomService;
            _gameService = gameService;
        }

        [HttpPost]
        public async Task<ActionResult<RoomDto>> CreateRoom([FromBody] CreateRoomRequestDto dto)
        {
            var userId = GetCurrentUserId();
            var room = await _roomService.CreateRoomAsync(dto, userId);
            return CreatedAtAction(nameof(GetRoom), new { roomId = room.Id }, room);
        }

        [HttpPost("{roomCode}/join")]
        public async Task<ActionResult<RoomDto>> JoinRoom(string roomCode)
        {
            var userId = GetCurrentUserId();
            var room = await _roomService.JoinRoomAsync(roomCode, userId);
            return Ok(room);
        }

        [HttpPost("{roomId}/start")]
        public async Task<ActionResult<RoomDto>> StartGame(int roomId)
        {
            var userId = GetCurrentUserId();
            var room = await _roomService.StartGameAsync(roomId, userId);
            return Ok(room);
        }

        [AllowAnonymous]
        [HttpGet("open")]
        public async Task<ActionResult<List<RoomDto>>> GetOpenRooms()
        {
            var rooms = await _roomService.GetOpenRoomsAsync();
            return Ok(rooms);
        }

        private int GetCurrentUserId()
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim) || !int.TryParse(userIdClaim, out var userId))
            {
                throw new UnauthorizedException("Invalid user token.");
            }
            return userId;
        }

        [HttpGet("{roomId}")]
        public async Task<ActionResult<RoomDto>> GetRoom(int roomId)
        {
            return await HandleActionWithErrorLoggingAsync<RoomDto>(async () =>
            {
                var room = await _roomService.GetRoomAsync(roomId);
                return Ok(room);
            });
        }

        [HttpGet("code/{roomCode}")]
        public async Task<ActionResult<RoomDto>> GetRoomByCode(string roomCode)
        {
            return await HandleActionWithErrorLoggingAsync<RoomDto>(async () =>
            {
                var room = await _roomService.GetRoomByCodeAsync(roomCode);
                return Ok(room);
            });
        }

        /// <summary>
        /// Authoritative active Room Battle participation for the authenticated
        /// user only. Never accepts a UserId from the client.
        /// </summary>
        [HttpGet("me/active")]
        public async Task<ActionResult<ActiveRoomDto>> GetMyActiveRoom()
        {
            return await HandleActionWithErrorLoggingAsync<ActiveRoomDto>(async () =>
            {
                var userId = GetCurrentUserId();
                var active = await _roomService.GetMyActiveRoomAsync(userId);
                return Ok(active);
            });
        }

        [HttpPost("{roomId}/leave")]
        public async Task<ActionResult<RoomDto>> LeaveRoom(int roomId)
        {
            var userId = GetCurrentUserId();
            var room = await _roomService.LeaveRoomAsync(roomId, userId);
            return Ok(room);
        }

        [HttpGet("{roomId}/questions")]
        public async Task<ActionResult<List<QuestionForGameDto>>> GetQuestions(int roomId)
        {
            return await HandleActionWithErrorLoggingAsync<List<QuestionForGameDto>>(async () =>
            {
                var userId = GetCurrentUserId();
                var questions = await _roomService.GetQuestionsForRoomAsync(roomId, userId);
                return Ok(questions);
            });
        }

        /// <summary>
        /// Shared answer path with SignalR SubmitAnswer.
        /// </summary>
        [HttpPost("{roomId}/answers")]
        public async Task<ActionResult<SubmitAnswerResultDto>> SubmitAnswer(int roomId, [FromBody] PlayerAnswerDto answerDto)
        {
            var userId = GetCurrentUserId();
            var result = await _gameService.SubmitAnswerAsync(roomId, userId, new SubmitAnswerCommand
            {
                QuestionId = answerDto.QuestionId,
                ChosenOptionKeys = answerDto.ChosenOptionKeys,
                ChosenAnswer = answerDto.ChosenAnswer
            });

            if (!result.Accepted && !result.Duplicate)
            {
                return Conflict(result);
            }

            return Ok(result);
        }

        [HttpGet("{roomId}/game-state")]
        public async Task<ActionResult<RoomGameSnapshotDto>> GetGameState(int roomId)
        {
            return await HandleActionWithErrorLoggingAsync<RoomGameSnapshotDto>(async () =>
            {
                var userId = GetCurrentUserId();
                var snapshot = await _gameService.GetSnapshotAsync(roomId, userId);
                return Ok(snapshot);
            });
        }

        [HttpPost("{roomId}/reconnect")]
        public async Task<ActionResult<RoomGameSnapshotDto>> Reconnect(int roomId)
        {
            return await HandleActionWithErrorLoggingAsync<RoomGameSnapshotDto>(async () =>
            {
                var userId = GetCurrentUserId();
                var snapshot = await _gameService.GetSnapshotAsync(roomId, userId);
                return Ok(snapshot);
            });
        }

        [HttpPatch("{roomId}/settings")]
        public async Task<ActionResult<RoomDto>> UpdateRoomSettings(int roomId, [FromBody] UpdateRoomSettingsDto dto)
        {
            var userId = GetCurrentUserId();
            var room = await _roomService.UpdateRoomSettingsAsync(roomId, userId, dto);
            return Ok(room);
        }

        [HttpGet("{roomId}/results")]
        public async Task<ActionResult<List<GameResultDto>>> GetResults(int roomId, [FromQuery] Guid? matchId)
        {
            return await HandleActionWithErrorLoggingAsync<List<GameResultDto>>(async () =>
            {
                var userId = GetCurrentUserId();
                var results = await _roomService.GetResultsAsync(roomId, userId, matchId);
                return Ok(results);
            });
        }

        [HttpPost("{roomId}/kick/{playerId}")]
        public async Task<IActionResult> KickPlayer(int roomId, int playerId)
        {
            var hostId = GetCurrentUserId();
            await _roomService.KickPlayerAsync(roomId, hostId, playerId);
            return Ok();
        }

        [HttpPost("{roomId}/transfer-host")]
        public async Task<ActionResult<RoomDto>> TransferHost(int roomId, [FromBody] TransferHostDto dto)
        {
            var userId = GetCurrentUserId();
            var room = await _roomService.TransferHostAsync(roomId, userId, dto.NewHostId);
            return Ok(room);
        }

        [HttpPost("{roomId}/ready")]
        public async Task<ActionResult<RoomDto>> ToggleReady(int roomId, [FromBody] ToggleReadyDto dto)
        {
            var userId = GetCurrentUserId();
            var room = await _roomService.ToggleReadyAsync(roomId, userId, dto.IsReady);
            return Ok(room);
        }

        /// <summary>
        /// Emergency/Admin finish only. Hosts cannot end a match early.
        /// </summary>
        [HttpPost("{roomId}/finish")]
        public async Task<ActionResult> FinishGame(int roomId)
        {
            if (!User.IsInRole("Admin"))
            {
                return Conflict(new { error = "Finish is server-controlled; host cannot end the match." });
            }

            await _gameService.ForceFinishAsync(roomId);
            return Ok();
        }

        [HttpPost("{roomId}/reset")]
        public async Task<ActionResult<RoomDto>> ResetRoom(int roomId)
        {
            return await HandleActionWithErrorLoggingAsync<RoomDto>(async () =>
            {
                var userId = GetCurrentUserId();
                var room = await _roomService.ResetRoomAsync(roomId, userId);
                return Ok(room);
            });
        }

        [HttpGet("{roomId}/my-answers")]
        public async Task<ActionResult<List<PlayerAnswerReviewDto>>> GetMyAnswers(int roomId, [FromQuery] Guid? matchId)
        {
            return await HandleActionWithErrorLoggingAsync<List<PlayerAnswerReviewDto>>(async () =>
            {
                var userId = GetCurrentUserId();
                var answers = await _roomService.GetMyAnswersAsync(roomId, userId, matchId);
                return Ok(answers);
            });
        }
    }
}
