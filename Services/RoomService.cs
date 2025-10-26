using AutoMapper;
using QuizArena.Data;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;
using System;
using System.Linq;
using System.Threading.Tasks;

namespace QuizArena.Services
{
    public class RoomService : IRoomService
    {
        private readonly IRoomRepository _roomRepository;
        private readonly IMapper _mapper;

        public RoomService(IRoomRepository roomRepository, IMapper mapper)
        {
            _roomRepository = roomRepository;
            _mapper = mapper;
        }

        public async Task<RoomDto> CreateRoomAsync(RoomDto roomDto, int hostId)
        {
            // Chuyển kiểm tra CategoryId sang repository
            if (roomDto.CategoryId.HasValue)
            {
                await _roomRepository.ValidateCategoryAsync(roomDto.CategoryId.Value);
            }

            var room = _mapper.Map<Room>(roomDto);
            room.HostId = hostId;
            room.RoomCode = GenerateRoomCode();
            room.Status = "Open";
            room.CreatedAt = DateTime.UtcNow;

            var createdRoom = await _roomRepository.CreateRoomAsync(room);
            return _mapper.Map<RoomDto>(createdRoom);
        }

        public async Task<RoomDto> JoinRoomAsync(string roomCode, int playerId)
        {
            var room = await _roomRepository.GetRoomByCodeAsync(roomCode);
            if (room.Status != "Open")
            {
                throw new ValidException("Room is not open for joining.");
            }
            if (room.HostId == playerId)
            {
                throw new ValidException("Host cannot join their own room.");
            }
            if (room.Player2Id != null)
            {
                throw new ValidException("Room is already full.");
            }

            room.Player2Id = playerId;
            room.Status = "Full";
            await _roomRepository.UpdateRoomAsync(room);
            return _mapper.Map<RoomDto>(room);
        }

        public async Task<RoomDto> StartRoomAsync(int roomId, int userId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.HostId != userId)
            {
                throw new UnauthorizedException("Only the host can start the room.");
            }
            if (room.Status != "Full")
            {
                throw new ValidException("Room is not ready to start.");
            }

            room.Status = "Playing";
            await _roomRepository.UpdateRoomAsync(room);
            return _mapper.Map<RoomDto>(room);
        }

        public async Task<RoomDto> EndRoomAsync(int roomId, int userId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            if (room.HostId != userId)
            {
                throw new UnauthorizedException("Only the host can end the room.");
            }
            if (room.Status != "Playing")
            {
                throw new ValidException("Room is not in playing state.");
            }

            room.Status = "Finished";
            await _roomRepository.UpdateRoomAsync(room);
            return _mapper.Map<RoomDto>(room);
        }

        public async Task<RoomDto> GetRoomAsync(int roomId)
        {
            var room = await _roomRepository.GetRoomByIdAsync(roomId);
            return _mapper.Map<RoomDto>(room);
        }

        public async Task<List<RoomDto>> GetRoomsAsync(string? status)
        {
            var rooms = await _roomRepository.GetRoomsAsync(status);
            return _mapper.Map<List<RoomDto>>(rooms);
        }

        private string GenerateRoomCode()
        {
            var random = new Random();
            const string chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
            return new string(Enumerable.Repeat(chars, 6).Select(s => s[random.Next(s.Length)]).ToArray());
        }
    }
}