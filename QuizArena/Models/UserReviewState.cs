namespace QuizArena.Models;

public class UserReviewState
{
    public int Id { get; set; }

    public int UserId { get; set; }
    public int QuestionId { get; set; }

    public int RepetitionCount { get; set; }
    public int IntervalDays { get; set; }

    public decimal EaseFactor { get; set; } = 2.50m;

    public DateTime? LastReviewedAt { get; set; }
    public DateTime NextReviewAt { get; set; }

    public int LapseCount { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public byte[] RowVersion { get; set; } = [];

    // Navigation
    [System.Text.Json.Serialization.JsonIgnore]
    public Question? Question { get; set; }
}