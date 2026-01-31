using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    public class Result
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int RoomId { get; set; }

        [Required]
        public int UserId { get; set; }

        [Required]
        public int TotalScore { get; set; }

        [Required]
        public DateTime FinishTime { get; set; } = DateTime.UtcNow;

        [Required]
        public bool IsWinner { get; set; }  

        // Navigation properties
        [JsonIgnore]
        public Room Room { get; set; } = null!;

        [JsonIgnore]
        public User User { get; set; } = null!;
    }
}
