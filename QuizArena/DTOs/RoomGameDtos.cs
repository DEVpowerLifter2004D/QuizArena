using System.Text.Json.Serialization;

namespace QuizArena.DTOs
{
    // ---- Commands / results shared by REST and SignalR ----

    public class SubmitAnswerCommand
    {
        public int QuestionId { get; set; }
        public List<string> ChosenOptionKeys { get; set; } = new();

        /// <summary>Legacy CSV field accepted for backward compatibility.</summary>
        public string? ChosenAnswer { get; set; }
    }

    public class SubmitAnswerResultDto
    {
        public bool Accepted { get; set; }
        public bool Duplicate { get; set; }
        public int? AnswerId { get; set; }
        public DateTime ReceivedAt { get; set; }
        public string? Code { get; set; }
        public string? Message { get; set; }
    }

    public class MatchStartResultDto
    {
        public Guid MatchId { get; set; }
        public int RoomId { get; set; }
    }

    public class UsePowerUpCommand
    {
        public int QuestionId { get; set; }
    }

    public class PowerUpResultDto
    {
        public bool Applied { get; set; }
        public bool AlreadyUsed { get; set; }
        public string? Code { get; set; }
        public string? Message { get; set; }
        public int QuestionId { get; set; }
        public List<string> EliminatedKeys { get; set; } = new();
        public int? TargetQuestionId { get; set; }
        public bool IsFinalQuestion { get; set; }
    }

    // ---- Snapshot / reconnect ----

    public class RoomGameSnapshotDto
    {
        public RoomDto Room { get; set; } = new();
        public MatchInfoDto Match { get; set; } = new();
        public string Phase { get; set; } = "Pending";
        public GameQuestionDto? Question { get; set; }
        public GameTimingDto? Timing { get; set; }
        public GameMeDto Me { get; set; } = new();
        public List<LeaderboardEntryDto> Leaderboard { get; set; } = new();
        public LeaderboardEntryDto? Rival { get; set; }
        public RevealDto? Reveal { get; set; }
        public List<GameResultDto>? Results { get; set; }
        public string? Message { get; set; }
    }

    public class MatchInfoDto
    {
        public Guid? MatchId { get; set; }
        public string Status { get; set; } = "None";
        public DateTime? StartedAt { get; set; }
        public DateTime? EndedAt { get; set; }
        public DateTime? AbortedAt { get; set; }
        public string? AbortReason { get; set; }
    }

    public class GameQuestionDto
    {
        public int Index { get; set; }
        public int Total { get; set; }
        public int Id { get; set; }
        public string QuestionText { get; set; } = string.Empty;
        public string? ImageUrl { get; set; }
        public string QuestionType { get; set; } = "MultipleChoice";
        public int Difficulty { get; set; }
        public List<OptionForGameDto> Options { get; set; } = new();
    }

    public class GameTimingDto
    {
        public DateTime? StartedAt { get; set; }
        public DateTime? DeadlineAt { get; set; }
        public DateTime ServerTime { get; set; }
        public long RemainingMs { get; set; }
        public int GraceMs { get; set; }
        public int RevealDelayMs { get; set; }
        public int TimePerQuestion { get; set; }
    }

    public class GameMeDto
    {
        public int UserId { get; set; }
        public int Score { get; set; }
        public int Rank { get; set; }
        public string ConnectionStatus { get; set; } = "Online";
        public AnswerSnapshotDto? Answer { get; set; }
        public List<AnswerHistoryEntryDto> AnswerHistory { get; set; } = new();
        public PowerUpsDto PowerUps { get; set; } = new();
    }

    public class AnswerSnapshotDto
    {
        public int QuestionId { get; set; }
        public List<string> ChosenOptionKeys { get; set; } = new();
        public bool Answered { get; set; }
        public bool Accepted { get; set; }
        public bool IsCorrect { get; set; }
        public int PointsAwarded { get; set; }
    }

    public class AnswerHistoryEntryDto
    {
        public int QuestionId { get; set; }
        public int QuestionIndex { get; set; }
        public List<string> ChosenOptionKeys { get; set; } = new();
        public string AnswerStatus { get; set; } = "Answered";
        public bool IsCorrect { get; set; }
        public int PointsAwarded { get; set; }
    }

    public class PowerUpsDto
    {
        public FiftyFiftyStateDto FiftyFifty { get; set; } = new();
        public DoublePointsStateDto DoublePoints { get; set; } = new();
    }

    public class FiftyFiftyStateDto
    {
        public bool Used { get; set; }
        public int? QuestionId { get; set; }
        public List<string> EliminatedKeys { get; set; } = new();
    }

    public class DoublePointsStateDto
    {
        public bool Used { get; set; }
        public int? TargetQuestionId { get; set; }
        public bool IsFinalQuestion { get; set; }
    }

    public class LeaderboardEntryDto
    {
        public int UserId { get; set; }
        public string Username { get; set; } = string.Empty;
        public string? AvatarUrl { get; set; }
        public int Points { get; set; }
        public int Rank { get; set; }
        public DateTime JoinedAt { get; set; }
        public string ConnectionStatus { get; set; } = "Online";
    }

    public class RevealDto
    {
        public int QuestionId { get; set; }
        public int QuestionIndex { get; set; }
        public List<string> CorrectOptionKeys { get; set; } = new();
        public string? ExplanationText { get; set; }
        public List<RevealResultDto> Results { get; set; } = new();
        public DateTime RevealAt { get; set; }
        public DateTime AdvanceAt { get; set; }
    }

    public class RevealResultDto
    {
        public int UserId { get; set; }
        public bool Answered { get; set; }
        public List<string> ChosenOptionKeys { get; set; } = new();
        public bool IsCorrect { get; set; }
        public int PointsAwarded { get; set; }
        public int TotalScore { get; set; }
    }

    public class MatchAbortedEventDto
    {
        public int RoomId { get; set; }
        public Guid MatchId { get; set; }
        public string Status { get; set; } = "Aborted";
        public string AbortReason { get; set; } = "Server_Restart_Interruption";
        public string Message { get; set; } = "Trận đấu bị gián đoạn do sự cố kết nối máy chủ.";
    }

    public class PlayerConnectionChangedDto
    {
        public int UserId { get; set; }
        public string Status { get; set; } = "Online";
    }
}
