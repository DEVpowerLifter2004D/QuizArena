using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    // Phong choi - dung cho ca Multiplayer lan Practice solo.
    //
    // GameMode:
    //   "Casual"   = Multiplayer choi vui, khong anh huong stats
    //   "Practice" = Tu hoc 1 minh (MaxPlayers = 1, IsPublic = false)
    //
    // QuizSetId BAT BUOC - moi room deu phai co bo de de dam bao cong bang.
    //   Neu Quick Play → service tu tao QuizSet tam roi gan vao day.
    //
    // Status flow: "Waiting" → "Playing" → "Finished"
    public class Room
    {
        [Key]
        public int Id { get; set; }

        [MaxLength(100)]
        public string Title { get; set; } = string.Empty;

        [Required]
        [MaxLength(10)]
        public string RoomCode { get; set; } = string.Empty;

        [Required]
        public int HostId { get; set; }
        public User Host { get; set; } = null!;

        // BAT BUOC - tat ca player cung lam 1 bo cau hoi nay → cong bang
        public int QuizSetId { get; set; }
        public QuizSet QuizSet { get; set; } = null!;

        // "Casual" hoac "Practice"
        [Required]
        [MaxLength(20)]
        public string GameMode { get; set; } = "Casual";

        // "Waiting" | "Playing" | "Finished"
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = "Waiting";

        // SignalR dung field nay de dong bo cau hoi cho tat ca player
        public int CurrentQuestionIndex { get; set; } = 0;

        [Required]
        public int QuestionCount { get; set; } = 10;

        [Required]
        public int TimePerQuestion { get; set; } = 30;

        [Required]
        public int MaxPlayers { get; set; } = 10;

        // true = Hien trong danh sach phong cong khai
        // false = Chi join duoc bang RoomCode
        public bool IsPublic { get; set; } = true;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? StartedAt { get; set; }
        public DateTime? EndedAt { get; set; }

        // Navigation
        [JsonIgnore] public List<RoomPlayer> Players { get; set; } = new();
        [JsonIgnore] public List<PlayerAnswer> PlayerAnswers { get; set; } = new();
        [JsonIgnore] public List<Result> Results { get; set; } = new();
        [JsonIgnore] public List<RoomMatch> Matches { get; set; } = new();
    }
}