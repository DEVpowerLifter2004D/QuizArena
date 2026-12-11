using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Kết quả tổng kết của từng player sau mỗi trận.
    /// Thay thế cho MatchHistory — lưu snapshot cuối trận.
    ///
    /// Dùng để:
    ///   1. Xem lịch sử thi đấu ("Hôm qua mình chơi 3 trận, rank 1/2/3")
    ///   2. Tính User.Wins (sau khi lưu Result, service check FinalRank = 1)
    ///   3. Admin xem report matches
    /// </summary>
    public class Result
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int RoomId { get; set; }
        [JsonIgnore]
        public Room Room { get; set; } = null!;

        /// <summary>Match this snapshot belongs to. Null for legacy results.</summary>
        public Guid? MatchId { get; set; }
        [JsonIgnore]
        public RoomMatch? Match { get; set; }

        [Required]
        public int UserId { get; set; }
        [JsonIgnore]
        public User User { get; set; } = null!;

        [Required]
        public int TotalScore { get; set; }

        /// <summary>
        /// Hạng trong phòng đó (1 = nhất, 2 = nhì...).
        /// Thay cho IsWinner vì nhiều người có thể "win" nếu logic thay đổi.
        /// </summary>
        public int FinalRank { get; set; }

        /// <summary>Số câu đúng / tổng số câu. VD: 8/10 = 0.8.</summary>
        public float AccuracyRate { get; set; }

        public DateTime FinishedAt { get; set; } = DateTime.UtcNow;
    }
}