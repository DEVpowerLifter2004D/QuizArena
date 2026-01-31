using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    public class Room
    {
        [Key]
        public int Id { get; set; }

        public string Title { get; set; } = string.Empty; // ← THÊM DÒNG NÀY (tên phòng do host đặt)
        [Required]
        [MaxLength(10)]
        public string RoomCode { get; set; } = string.Empty;  // Giữ nguyên

        [Required]
        public int HostId { get; set; }
        public User Host { get; set; } = null!;

        public int? QuizSetId { get; set; }  // <-- THÊM: Liên kết bộ câu hỏi riêng
        public QuizSet? QuizSet { get; set; }

        public bool IsSoloMode { get; set; } = false;  // <-- THÊM: Flag cho chơi solo (vs AI/random)
        public int? BotId { get; set; }  // <-- THÊM: ID bot nếu solo

        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = "Open";

        [Required]
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [Required]
        public int CategoryId { get; set; }  // Giữ nếu không dùng QuizSet

        [Required]
        public int QuestionCount { get; set; } = 10;  // <-- Sửa: Tổng câu hỏi/room (không per player nữa cho multi)

        [Required]
        public int TimePerQuestion { get; set; } = 30;  // <-- Sửa: Thời gian mỗi câu (giây)

        public int MaxPlayers { get; set; } = 50;  // <-- THÊM: Giới hạn người chơi

        // Navigation
        [JsonIgnore]
        public List<RoomPlayer> Players { get; set; } = new List<RoomPlayer>();  // <-- THÊM: List người chơi

        [JsonIgnore]
        public List<Result> Results { get; set; } = new List<Result>();

        [JsonIgnore]
        public List<PlayerAnswer> PlayerAnswers { get; set; } = new List<PlayerAnswer>();

        public bool IsPublic { get; set; } = true;
    }
}