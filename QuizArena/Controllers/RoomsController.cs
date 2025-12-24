using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using System.Security.Claims;
using System.Threading.Tasks;

namespace QuizArena.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class RoomsController : ApiBaseController
    {
        private readonly IRoomService _roomService;

        public RoomsController(IRoomService roomService)
        {
            _roomService = roomService;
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

        [HttpPost("{roomId}/leave")]
        public async Task<ActionResult<RoomDto>> LeaveRoom(int roomId)
        {
            var userId = GetCurrentUserId();
            var room = await _roomService.LeaveRoomAsync(roomId, userId);
            return Ok(room);
        }

        [HttpGet("{roomId}/questions")]
        public async Task<ActionResult<List<QuestionDto>>> GetQuestions(int roomId)
        {
            return await HandleActionWithErrorLoggingAsync<List<QuestionDto>>(async () =>
            {
                var questions = await _roomService.GetQuestionsForRoomAsync(roomId);
                return Ok(questions);
            });
        }
    }
}