using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    // Cau tra loi cua tung user cho tung cau hoi trong 1 room.
    //
    // Cong thuc diem goi y:
    //   Dung: 100 + max(0, (TimePerQuestion - TimeSpent) * 2)
    //   Sai : 0
    public class PlayerAnswer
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

        [Required]
        public int QuestionId { get; set; }
        [JsonIgnore]
        public Question Question { get; set; } = null!;

        // Key cua option user chon: "A", "B", "C", "D"...
        // Khop voi QuestionOption.Key de biet chon dap an nao
        [Required]
        [MaxLength(5)]
        public string ChosenOptionKey { get; set; } = string.Empty;

        public bool IsCorrect { get; set; }

        public DateTime AnsweredAt { get; set; } = DateTime.UtcNow;

        // So giay tu luc cau hoi hien ra den luc user chon - dung tinh bonus diem nhanh
        public int TimeSpent { get; set; } = 0;
    }
}