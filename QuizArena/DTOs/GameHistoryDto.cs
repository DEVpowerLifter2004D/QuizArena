namespace QuizArena.DTOs
{
    public class GameHistoryDto
    {
        public int RoomId { get; set; }
        public string RoomTitle { get; set; } = string.Empty;
        public string QuizSetTitle { get; set; } = string.Empty;
        public int MyScore { get; set; }
        public int MyRank { get; set; }
        public int TotalPlayers { get; set; }
        public DateTime PlayedAt { get; set; }
        public bool IsWin { get; set; }
    }
}
