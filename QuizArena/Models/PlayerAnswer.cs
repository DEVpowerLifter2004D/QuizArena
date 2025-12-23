using QuizArena.Models;
using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

public class PlayerAnswer
{
    [Key]
    public int Id { get; set; }

    [Required]
    public int RoomId { get; set; }

    [Required]
    public int UserId { get; set; }

    [Required]
    public int QuestionId { get; set; }

    [Required]
    public string ChosenAnswer { get; set; } = string.Empty;

    public bool IsCorrect { get; set; }

    public DateTime AnswerTime { get; set; } // Thời điểm trả lời

    // Navigation
    [JsonIgnore] public Room Room { get; set; } = null!;
    [JsonIgnore] public User User { get; set; } = null!;
    [JsonIgnore] public Question Question { get; set; } = null!;
}