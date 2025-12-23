using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    public class User
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [MaxLength(50)]
        public string Username { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string Email { get; set; } = string.Empty;

        [Required]
        [JsonIgnore] // Không trả về PasswordHash trong API response
        public string PasswordHash { get; set; } = string.Empty;

        public int ScoreTotal { get; set; } = 0;

        public int MatchesPlayed { get; set; } = 0;

        public int Wins { get; set; } = 0;

        public int Rank { get; set; } = 0;

        // Navigation properties
        [JsonIgnore]
        public List<Room> HostedRooms { get; set; } = new List<Room>();

        [JsonIgnore]
        public List<Room> JoinedRooms { get; set; } = new List<Room>();

        [JsonIgnore]
        public List<PlayerAnswer> PlayerAnswers { get; set; } = new List<PlayerAnswer>();

        [JsonIgnore]
        public List<Result> Results { get; set; } = new List<Result>();


        public List<Question> Questions { get; set; } = new List<Question>();
    }
}
