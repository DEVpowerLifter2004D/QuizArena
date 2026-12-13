using System.ComponentModel.DataAnnotations;

namespace QuizArena.Models;

/// <summary>An isolated detection/recovery attempt; EndedAt identifies closed cycles.</summary>
public class MisconceptionCycle
{
    public int Id { get; set; }
    public int UserMisconceptionId { get; set; }
    public UserMisconception UserMisconception { get; set; } = null!;
    public int CycleNumber { get; set; }
    [MaxLength(20)] public string Status { get; set; } = MisconceptionStatuses.Pending;
    [MaxLength(20)] public string StatusAtStart { get; set; } = MisconceptionStatuses.Pending;
    public DateTime StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
    /// <summary>Exclusive source-event boundary inherited from the preceding lifecycle, not a running evidence watermark.</summary>
    public DateTime? EvidenceNotBefore { get; set; }
    public int? EvidenceBoundaryEventId { get; set; }
    public LearningEvent? EvidenceBoundaryEvent { get; set; }
    [MaxLength(200)] public string? EndReason { get; set; }
    public List<MisconceptionEvidence> Evidences { get; set; } = new();
    public List<MisconceptionStateTransition> Transitions { get; set; } = new();
}
