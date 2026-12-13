using System.ComponentModel.DataAnnotations;

namespace QuizArena.Models;

/// <summary>An actual parent state change; cycle creation alone never produces a transition.</summary>
public class MisconceptionStateTransition
{
    public int Id { get; set; }
    public int UserMisconceptionId { get; set; }
    public int UserId { get; set; }
    public UserMisconception UserMisconception { get; set; } = null!;
    public int MisconceptionCycleId { get; set; }
    public MisconceptionCycle Cycle { get; set; } = null!;
    [MaxLength(20)] public string FromState { get; set; } = string.Empty;
    [MaxLength(20)] public string ToState { get; set; } = string.Empty;
    [MaxLength(500)] public string Reason { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public int LearningEventId { get; set; }
    public LearningEvent LearningEvent { get; set; } = null!;
}
