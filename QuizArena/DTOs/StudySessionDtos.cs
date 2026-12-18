namespace QuizArena.DTOs
{
    /// <summary>
    /// One answer attempt inside a solo finish payload.
    /// The client NEVER sends IsCorrect — the server grades from QuestionOptions.
    /// </summary>
    public class StudyAnswerInputDto
    {
        public int QuestionId { get; set; }

        /// <summary>1-based attempt number per question. AttemptNo = 1 is canonical for analytics.</summary>
        public int AttemptNo { get; set; } = 1;
        /// <summary>Optional actual answer order; provide contiguous 1..N for every answer or omit all.</summary>
        public int? Sequence { get; set; }

        /// <summary>Single chosen key ("A".."H"). Null/empty = left unanswered (graded incorrect).</summary>
        public string? ChosenOptionKey { get; set; }

        /// <summary>
        /// Optional full selection for MultipleCorrect questions. When present and non-empty,
        /// grading uses this set; otherwise <see cref="ChosenOptionKey"/> is used.
        /// </summary>
        public List<string>? ChosenOptionKeys { get; set; }

        public int? TimeSpentSeconds { get; set; }

        /// <summary>
        /// Phase 2A: flashcard self-assessment only ("SELF_MASTERED" |
        /// "SELF_NOT_MASTERED"). Must be null for objective modes (LEARN / TEST /
        /// EXAM / SMART_PRACTICE), whose outcome the server derives by grading.
        /// Any other value is rejected.
        /// </summary>
        public string? Outcome { get; set; }
    }

    public class FinishStudySessionRequestDto
    {
        /// <summary>Client-generated idempotency key. Retried posts with the same key are deduplicated.</summary>
        public Guid ClientKey { get; set; }

        /// <summary>"LEARN" | "TEST" | "EXAM" | "SMART_PRACTICE" | "FLASHCARD" — server-validated whitelist.</summary>
        public string Mode { get; set; } = string.Empty;

        public int? QuizSetId { get; set; }

        /// <summary>Client-observed session start (set when questions are ready). Must not be in the future.</summary>
        public DateTime StartedAt { get; set; }

        public List<StudyAnswerInputDto> Answers { get; set; } = new();
    }

    public class StudySessionResultDto
    {
        public int SessionId { get; set; }
        public Guid ClientKey { get; set; }
        public string Mode { get; set; } = string.Empty;

        /// <summary>Distinct questions with a canonical (AttemptNo = 1) attempt.</summary>
        public int TotalQuestions { get; set; }

        /// <summary>Canonical attempts graded correct.</summary>
        public int CorrectCount { get; set; }

        public float Accuracy { get; set; }
        public bool HasObjectiveAccuracy { get; set; }
        public float? ObjectiveAccuracy { get; set; }
        public int? SelfMasteredCount { get; set; }
        public int? SelfNotMasteredCount { get; set; }
        public int DurationSeconds { get; set; }

        /// <summary>True when this clientKey was already recorded (idempotent replay).</summary>
        public bool WasAlreadyRecorded { get; set; }
    }

    /// <summary>Read-only persisted totals for the authenticated learner's dashboard.
    /// Counts logical StudySession rows (idempotent retries are one row), never
    /// individual LearningEvents or answers.</summary>
    public class StudySessionSummaryDto
    {
        public int TotalSessions { get; set; }
        public int TotalMinutes { get; set; }
        public DateTime? LastSessionAt { get; set; }
    }
}
