using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Người chơi đang có mặt trong phòng.
    /// Lưu điểm realtime để hiển thị bảng xếp hạng trực tiếp trong trận.
    /// </summary>
    public class RoomPlayer
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int RoomId { get; set; }
        [JsonIgnore]
        public Room Room { get; set; } = null!;

        [Required]
        public int UserId { get; set; }
        [JsonIgnore]
        public User User { get; set; } = null!;

        public DateTime JoinedAt { get; set; } = DateTime.UtcNow;

        /// <summary>User đã bấm "Sẵn sàng" chưa. Host start khi tất cả IsReady = true.</summary>
        public bool IsReady { get; set; } = false;

        /// <summary>
        /// Điểm tích lũy realtime trong room này.
        /// Được cập nhật mỗi khi PlayerAnswer được ghi nhận đúng.
        /// </summary>
        public int Score { get; set; } = 0;
    }
}