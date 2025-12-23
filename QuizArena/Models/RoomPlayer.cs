using System.ComponentModel.DataAnnotations;

namespace QuizArena.Models
{
    public class RoomPlayer
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int RoomId { get; set; }
        public Room Room { get; set; } = null!;

        [Required]
        public int UserId { get; set; }
        public User User { get; set; } = null!;

        public DateTime JoinedAt { get; set; } = DateTime.UtcNow;

        public bool IsReady { get; set; } = false;  // Sẵn sàng chơi

        public int Score { get; set; } = 0;  // Điểm realtime trong room
    }
}
