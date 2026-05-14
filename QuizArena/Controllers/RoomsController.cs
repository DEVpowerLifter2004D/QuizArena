    using Microsoft.AspNetCore.Authorization;
    using Microsoft.AspNetCore.Mvc;
    using QuizArena.DTOs;
    using QuizArena.Exceptions;
    using QuizArena.Interfaces;
    using System.Security.Claims;
    using System.Threading.Tasks;

    namespace QuizArena.Controllers
    {
        [Route("[controller]")]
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
                    var questions = await _roomService.GetQuestionsForRoomAsync(roomId);
                    return Ok(questions);
                });
            }



            [HttpPost("{roomId}/answers")]
            public async Task<IActionResult> SubmitAnswer(int roomId, [FromBody] PlayerAnswerDto answerDto)
            {
                var userId = GetCurrentUserId();
                await _roomService.SubmitAnswerAsync(roomId, userId, answerDto);
                return Ok(); // 200 OK, không cần trả data
            }


            [HttpPatch("{roomId}/settings")]
            public async Task<ActionResult<RoomDto>> UpdateRoomSettings(int roomId, [FromBody] UpdateRoomSettingsDto dto)
            {
                var userId = GetCurrentUserId();
                var room = await _roomService.UpdateRoomSettingsAsync(roomId, userId, dto);
                return Ok(room);
            }
        [HttpGet("{roomId}/results")]
        public async Task<ActionResult<List<GameResultDto>>> GetResults(int roomId)
        {
            return await HandleActionWithErrorLoggingAsync<List<GameResultDto>>(async () =>
            {
                var results = await _roomService.GetResultsAsync(roomId);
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


            [HttpPost("{roomId}/ready")]
            public async Task<ActionResult<RoomDto>> ToggleReady(int roomId, [FromBody] ToggleReadyDto dto)
            {
                var userId = GetCurrentUserId();
                var room = await _roomService.ToggleReadyAsync(roomId, userId, dto.IsReady);
                return Ok(room);
            }


            [HttpPost("{roomId}/finish")]
            public async Task<ActionResult> FinishGame(int roomId)
            {

                var userId = GetCurrentUserId();
                await _roomService.FinishGameAsync(roomId, userId);
                return Ok();
            }

            // RoomsController.cs - THÊM ENDPOINT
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
        public async Task<ActionResult<List<PlayerAnswerReviewDto>>> GetMyAnswers(int roomId)
        {
            return await HandleActionWithErrorLoggingAsync<List<PlayerAnswerReviewDto>>(async () =>
            {
                var userId = GetCurrentUserId();
                var answers = await _roomService.GetMyAnswersAsync(roomId, userId);
                return Ok(answers);
            });
        }

    }
    }