using System.ComponentModel.DataAnnotations;

namespace QuizArena.Models;

/// <summary>Immutable evidence for one event and concept, with an authoritative mapping snapshot.</summary>
public class MisconceptionEvidence
{
    public int Id { get; set; }
    public int UserMisconceptionId { get; set; }
    /// <summary>Identity bridge for composite FKs to the parent and source event.</summary>
    public int UserId { get; set; }
    public UserMisconception UserMisconception { get; set; } = null!;
    public int MisconceptionCycleId { get; set; }
    public MisconceptionCycle Cycle { get; set; } = null!;
    public int QuestionId { get; set; }
    public Question Question { get; set; } = null!;
    public int LearningEventId { get; set; }
    public LearningEvent LearningEvent { get; set; } = null!;
    [MaxLength(20)] public string Type { get; set; } = string.Empty;
    public DateTime DetectedAt { get; set; }
    [MaxLength(500)] public string Reason { get; set; } = string.Empty;
    // Deliberately not a FK: deleting/replacing a mapping must not rewrite evidence.
    public int MappingIdSnapshot { get; set; }
    [MaxLength(20)] public string MappingSourceSnapshot { get; set; } = string.Empty;
    public int? MappingConfidenceSnapshot { get; set; }
    public DateTime MappingCreatedAtSnapshot { get; set; }
    [MaxLength(100)] public string ConceptNameSnapshot { get; set; } = string.Empty;
    [MaxLength(1000)] public string QuestionTextSnapshot { get; set; } = string.Empty;
    public bool QuestionApprovedSnapshot { get; set; }
    [MaxLength(32)] public string OutcomeSnapshot { get; set; } = string.Empty;
}
