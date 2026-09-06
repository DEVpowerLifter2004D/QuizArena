using QuizArena.Models;

namespace QuizArena.Services
{
    // ── Trạng thái một trận Quick Match — lưu in-memory (KHÔNG phải DB entity) ──
    public class QuickMatch
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        /// <summary>
        /// FK to the persisted QuickMatchMatch row. Set after DB save.
        /// Used by AdvanceMatchAsync / FinishMatchAsync to update the DB record.
        /// </summary>
        public Guid? PersistedMatchId { get; set; }
        public string Status { get; set; } = "Playing"; // Playing / Finished / Aborted
        public DateTime? FinishedAt { get; set; }
        public int CurrentIndex { get; set; } = 0;
        /// <summary>
        /// UTC timestamp when the current question was sent to players.
        /// Used for server-side response time calculation (replaces client-provided timeSpent).
        /// </summary>
        public DateTime? QuestionSentAt { get; set; }
        public int TopicId { get; set; }
        public string TopicName { get; set; } = string.Empty;
        public List<QuickMatchQuestionState> Questions { get; set; } = new();
        public Dictionary<int, QuickMatchPlayerState> Players { get; set; } = new();
        public HashSet<int> RematchAccepted { get; set; } = new();
        /// <summary>Prevents duplicate CreateMatchAsync calls when both players accept rematch simultaneously.</summary>
        public bool RematchCreating { get; set; }
        public CancellationTokenSource? TimeoutCts { get; set; }

        public void CancelTimeout()
        {
            TimeoutCts?.Cancel();
            TimeoutCts = null;
        }
    }

    public class QuickMatchPlayerState
    {
        public int UserId { get; set; }
        public string Username { get; set; } = string.Empty;
        public string? AvatarUrl { get; set; }
        public int RatingBefore { get; set; }
        public int Score { get; set; } = 0;
        public int CorrectStreak { get; set; } = 0; // streak trong trận (battle streak bonus)
        public int BestStreak { get; set; } = 0;
        public int CorrectCount { get; set; } = 0;
        // answers[questionIndex] — null nếu chưa trả lời
        public Dictionary<int, QuickMatchAnswerState> Answers { get; set; } = new();
    }

    public class QuickMatchAnswerState
    {
        public bool IsCorrect { get; set; }
        public int TimeSpent { get; set; }
        public string ChosenOptionKey { get; set; } = string.Empty;
        public int Gained { get; set; }
    }

    public class QuickMatchQuestionState
    {
        public Question Question { get; set; } = null!; // giữ nguyên (bao gồm IsCorrect nội bộ)
    }

    public class QueueEntry
    {
        public int UserId { get; set; }
        public int Rating { get; set; }
        public int TopicId { get; set; }
        public DateTime EnqueuedAt { get; set; } = DateTime.UtcNow;
    }

    public class PendingDisconnect
    {
        public Guid MatchId { get; set; }
        public CancellationTokenSource Cts { get; set; } = null!;
    }
}