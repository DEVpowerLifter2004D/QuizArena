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
        public async Task<ActionResult<RoomDto>> CreateRoom([FromBody] RoomDto roomDto)
        {
            return await HandleActionWithErrorLoggingAsync<RoomDto>(async () =>
            {
                var userId = GetCurrentUserId();
                var createdRoom = await _roomService.CreateRoomAsync(roomDto, userId);
                return CreatedAtAction(nameof(GetRoom), new { roomId = createdRoom.Id }, createdRoom);
            });
        }

        [HttpPost("{roomCode}/join")]
        public async Task<ActionResult<RoomDto>> JoinRoom(string roomCode)
        {
            return await HandleActionWithErrorLoggingAsync<RoomDto>(async () =>
            {
                var userId = GetCurrentUserId();
                var room = await _roomService.JoinRoomAsync(roomCode, userId);
                return Ok(room);
            });
        }

        [HttpPost("{roomId}/start")]
        public async Task<ActionResult<RoomDto>> StartRoom(int roomId)
        {
            return await HandleActionWithErrorLoggingAsync<RoomDto>(async () =>
            {
                var userId = GetCurrentUserId();
                var room = await _roomService.StartRoomAsync(roomId, userId);
                return Ok(room);
            });
        }

        [HttpPost("{roomId}/end")]
        public async Task<ActionResult<RoomDto>> EndRoom(int roomId)
        {
            return await HandleActionWithErrorLoggingAsync<RoomDto>(async () =>
            {
                var userId = GetCurrentUserId();
                var room = await _roomService.EndRoomAsync(roomId, userId);
                return Ok(room);
            });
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

        [HttpGet]
        public async Task<ActionResult<List<RoomDto>>> GetRooms([FromQuery] string? status)
        {
            return await HandleActionWithErrorLoggingAsync<List<RoomDto>>(async () =>
            {
                var rooms = await _roomService.GetRoomsAsync(status);
                return Ok(rooms);
            });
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
    }
}