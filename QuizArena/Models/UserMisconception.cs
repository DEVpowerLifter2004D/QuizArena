using System.ComponentModel.DataAnnotations;

namespace QuizArena.Models;

/// <summary>One durable diagnosis per learner and concept; cycles retain its history.</summary>
public class UserMisconception
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public int ConceptId { get; set; }
    public Concept Concept { get; set; } = null!;
    [MaxLength(20)] public string Status { get; set; } = MisconceptionStatuses.Pending;
    public DateTime FirstDetectedAt { get; set; }
    public DateTime? LastDetectedAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    /// <summary>Maximum accepted source timestamp/identity, inherited as the boundary when a cycle closes.</summary>
    public DateTime? LastEvidenceAnsweredAt { get; set; }
    public int? LastEvidenceLearningEventId { get; set; }
    public LearningEvent? LastEvidenceLearningEvent { get; set; }
    [Timestamp] public byte[] RowVersion { get; set; } = Array.Empty<byte>();
    public List<MisconceptionCycle> Cycles { get; set; } = new();
    public List<MisconceptionEvidence> Evidences { get; set; } = new();
    public List<MisconceptionStateTransition> Transitions { get; set; } = new();
}

public static class MisconceptionStatuses
{
    public const string Pending = "PENDING";
    public const string Active = "ACTIVE";
    public const string Verifying = "VERIFYING";
    public const string Resolved = "RESOLVED";
    public static readonly IReadOnlySet<string> All = new HashSet<string>
        { Pending, Active, Verifying, Resolved };
}

public static class MisconceptionCycleStatuses
{
    public const string ReopenPending = "REOPEN_PENDING";
    public const string Failed = "FAILED";
}

public static class MisconceptionEvidenceTypes
{
    public const string Supporting = "SUPPORTING";
    public const string Recovery = "RECOVERY";
}
