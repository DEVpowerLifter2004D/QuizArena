namespace QuizArena.DTOs;

public class MisconceptionPageQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

public class MisconceptionQuery : MisconceptionPageQuery
{
    public string? Status { get; set; }
    public int? ConceptId { get; set; }
}

public class MisconceptionEvidenceQuery : MisconceptionPageQuery
{
    public int? CycleId { get; set; }
    public string? Type { get; set; }
}

public class MisconceptionDto
{
    public int Id { get; set; }
    public int ConceptId { get; set; }
    public string ConceptName { get; set; } = string.Empty;
    public int SubTopicId { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime FirstDetectedAt { get; set; }
    public DateTime? LastDetectedAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class MisconceptionDetailDto : MisconceptionDto
{
    /// <summary>Latest cycle, including a closed one. Check EndedAt to determine whether it is open.</summary>
    public MisconceptionCycleDto? CurrentCycle { get; set; }
    public MisconceptionEvidenceSummaryDto EvidenceSummary { get; set; } = new();
}

public class MisconceptionCycleDto
{
    public int Id { get; set; }
    public int CycleNumber { get; set; }
    public string Status { get; set; } = string.Empty;
    public string StatusAtStart { get; set; } = string.Empty;
    public DateTime StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
    public string? EndReason { get; set; }
}

public class MisconceptionEvidenceSummaryDto
{
    public int SupportingCount { get; set; }
    public int RecoveryCount { get; set; }
    public int DistinctSupportingQuestions { get; set; }
    public int DistinctRecoveryQuestions { get; set; }
}

public class MisconceptionEvidenceDto
{
    public int Id { get; set; }
    public int QuestionId { get; set; }
    public int LearningEventId { get; set; }
    public int CycleId { get; set; }
    public int CycleNumber { get; set; }
    public string Type { get; set; } = string.Empty;
    public DateTime DetectedAt { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string QuestionText { get; set; } = string.Empty;
    public string ConceptName { get; set; } = string.Empty;
    public string MappingSource { get; set; } = string.Empty;
    public int? MappingConfidence { get; set; }
    public string Outcome { get; set; } = string.Empty;
}

public class MisconceptionTransitionDto
{
    public int Id { get; set; }
    public int CycleId { get; set; }
    public int CycleNumber { get; set; }
    public string FromState { get; set; } = string.Empty;
    public string ToState { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
