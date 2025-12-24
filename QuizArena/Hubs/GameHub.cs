using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using QuizArena.DTOs;

namespace QuizArena.Hubs
{
    [Authorize]
    public class GameHub : Hub
    {
        public async Task JoinRoom(string roomCode)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, roomCode);
            await Clients.Group(roomCode).SendAsync("PlayerJoined", Context.UserIdentifier);
        }

        public async Task LeaveRoom(string roomCode)
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, roomCode);
        }

        public async Task StartGame(string roomCode)
        {
            await Clients.Group(roomCode).SendAsync("GameStarted");
        }

        public async Task UpdateRoom(string roomCode, RoomDto room)
        {
            await Clients.Group(roomCode).SendAsync("RoomUpdated", room);
        }
    }
}