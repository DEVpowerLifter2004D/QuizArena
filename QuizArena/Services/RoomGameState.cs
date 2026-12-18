using QuizArena.DTOs;

using System.Threading;

namespace QuizArena.Services
{
    public enum QuestionPhase
    {
        Pending,
        Open,
        Closing,
        Revealed,
        Completed
    }

    public sealed class FrozenOption
    {
        public int Id { get; init; }
        public string Key { get; init; } = string.Empty;
        public string Text { get; init; } = string.Empty;
        public string? ImageUrl { get; init; }
        public int DisplayOrder { get; init; }
        public bool IsCorrect { get; init; }
    }

    public sealed class FrozenQuestion
    {
        public int QuestionId { get; init; }
        public int Index { get; init; }
        public string QuestionText { get; init; } = string.Empty;
        public string? ImageUrl { get; init; }
        public string QuestionType { get; init; } = "MultipleChoice";
        public int Difficulty { get; init; }
        public string? ExplanationText { get; init; }
        public List<FrozenOption> Options { get; init; } = new();

        public List<string> CorrectKeys => Options.Where(o => o.IsCorrect).Select(o => o.Key).ToList();

        public GameQuestionDto ToClientDto(int total)
        {
            return new GameQuestionDto
            {
                Index = Index,
                Total = total,
                Id = QuestionId,
                QuestionText = QuestionText,
                ImageUrl = ImageUrl,
                QuestionType = QuestionType,
                Difficulty = Difficulty,
                Options = Options
                    .OrderBy(o => o.DisplayOrder)
                    .Select(o => new OptionForGameDto
                    {
                        Id = o.Id,
                        Key = o.Key,
                        Text = o.Text,
                        ImageUrl = o.ImageUrl,
                        DisplayOrder = o.DisplayOrder
                    })
                    .ToList()
            };
        }
    }

    public sealed class PlayerGameState
    {
        public int UserId { get; init; }
        public string Username { get; init; } = string.Empty;
        public string? AvatarUrl { get; init; }
        public DateTime JoinedAt { get; init; }
        public int Score { get; set; }
        public string ConnectionStatus { get; set; } = "Online";
        public HashSet<string> ConnectionIds { get; } = new();

        public bool FiftyFiftyUsed { get; set; }
        public int? FiftyFiftyQuestionId { get; set; }
        public List<string> FiftyFiftyEliminatedKeys { get; set; } = new();

        public bool DoublePointsUsed { get; set; }
        public int? DoublePointsTargetQuestionId { get; set; }
        public DateTime? DoublePointsActivatedAt { get; set; }

        public LeaderboardEntryDto ToLeaderboardEntry(int rank)
        {
            return new LeaderboardEntryDto
            {
                UserId = UserId,
                Username = Username,
                AvatarUrl = AvatarUrl,
                Points = Score,
                Rank = rank,
                JoinedAt = JoinedAt,
                ConnectionStatus = ConnectionStatus
            };
        }
    }

    public sealed class AnswerRuntime
    {
        public int UserId { get; init; }
        public int QuestionId { get; init; }
        public int QuestionIndex { get; init; }
        public List<string> ChosenOptionKeys { get; init; } = new();
        public bool IsCorrect { get; init; }
        public int PointsAwarded { get; init; }
        public bool Accepted { get; init; }
        public DateTime AnsweredAt { get; init; }
        public string Status { get; init; } = "Answered";
    }

    public sealed class RoomGameState
    {
        public int RoomId { get; init; }
        public int HostId { get; init; }
        public string RoomCode { get; init; } = string.Empty;
        public Guid MatchId { get; init; }
        public string Status { get; set; } = "Active";
        public int CurrentIndex { get; set; }
        public int QuestionGeneration { get; set; }
        public QuestionPhase Phase { get; set; } = QuestionPhase.Pending;

        public List<FrozenQuestion> Questions { get; init; } = new();
        public int TimePerQuestion { get; init; }

        public DateTime QuestionStartedAt { get; set; }
        public DateTime DeadlineAt { get; set; }
        public DateTime? RevealedAt { get; set; }
        public DateTime? FinishedAt { get; set; }

        public HashSet<int> AnsweredUserIds { get; } = new();
        public Dictionary<int, AnswerRuntime> Answers { get; } = new();
        public Dictionary<int, PlayerGameState> Players { get; } = new();

        public SemaphoreSlim Gate { get; init; } = new(1, 1);
        public ITimer? CloseTimer { get; set; }
        public ITimer? FinalizeTimer { get; set; }
        public ITimer? RevealTimer { get; set; }
        public Dictionary<int, ITimer> OfflineTimers { get; } = new();

        // Submissions received before finalize takes the gate. Finalize drains
        // these so an answer received inside the grace window is never rejected
        // merely because the finalize timer won the gate race.
        private readonly object _submissionLock = new();
        private readonly HashSet<TaskCompletionSource<bool>> _inFlightSubmissions = new();

        public TaskCompletionSource<bool> RegisterSubmission()
        {
            var completion = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            lock (_submissionLock)
            {
                _inFlightSubmissions.Add(completion);
            }
            return completion;
        }

        public void CompleteSubmission(TaskCompletionSource<bool> completion)
        {
            lock (_submissionLock)
            {
                _inFlightSubmissions.Remove(completion);
            }
            completion.TrySetResult(true);
        }

        /// <summary>
        /// Wait for submissions that were already in flight when finalize
        /// started. New submissions are not awaited; the gate + DeadlineAt
        /// check still rejects anything received after the grace window.
        /// </summary>
        public async Task WaitForInFlightSubmissionsAsync(TimeSpan timeout)
        {
            Task[] pending;
            lock (_submissionLock)
            {
                pending = _inFlightSubmissions.Select(t => (Task)t.Task).ToArray();
            }

            if (pending.Length == 0) return;

            var all = Task.WhenAll(pending);
            await Task.WhenAny(all, Task.Delay(timeout));
        }

        public bool FinishPending { get; set; }
        public string? AbortReason { get; set; }
        public DateTime? AbortedAt { get; set; }

        public FrozenQuestion Current => Questions[CurrentIndex];
        public int TotalQuestions => Questions.Count;

        public int NextIndex => CurrentIndex + 1;
        public bool HasNextQuestion => CurrentIndex + 1 < Questions.Count;

        public void CancelQuestionTimers()
        {
            CloseTimer?.Dispose();
            FinalizeTimer?.Dispose();
            RevealTimer?.Dispose();
            CloseTimer = null;
            FinalizeTimer = null;
            RevealTimer = null;
        }

        public List<PlayerGameState> RankedPlayers()
        {
            return Players.Values
                .OrderByDescending(p => p.Score)
                .ThenBy(p => p.JoinedAt)
                .ThenBy(p => p.UserId.ToString(), StringComparer.Ordinal)
                .ToList();
        }

        public List<LeaderboardEntryDto> BuildLeaderboard()
        {
            return RankedPlayers()
                .Select((p, i) => p.ToLeaderboardEntry(i + 1))
                .ToList();
        }

        public LeaderboardEntryDto? RivalFor(int userId)
        {
            var board = BuildLeaderboard();
            var index = board.FindIndex(e => e.UserId == userId);
            if (index < 0) return null;

            if (index == 0)
            {
                return board.Count > 1 ? board[1] : null;
            }
            return board[index - 1];
        }
    }
}
