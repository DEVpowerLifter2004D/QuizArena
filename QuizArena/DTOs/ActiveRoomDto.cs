namespace QuizArena.DTOs
{
    /// <summary>
    /// The authenticated user's single authoritative Room Battle participation.
    /// Only that user's own room is ever described; no answer keys or private
    /// gameplay data are included.
    /// </summary>
    public class ActiveRoomDto
    {
        public bool HasActiveRoom { get; set; }
        public int? RoomId { get; set; }
        public string? RoomCode { get; set; }
        public string? RoomTitle { get; set; }

        /// <summary>Waiting | Playing (the room's persisted status).</summary>
        public string? RoomStatus { get; set; }

        public string? QuizSetTitle { get; set; }

        /// <summary>Active match identity when the battle is live.</summary>
        public Guid? MatchId { get; set; }

        public bool IsHost { get; set; }
        public int PlayerCount { get; set; }

        /// <summary>Frontend route that legitimately resumes this participation.</summary>
        public string? ResumePath { get; set; }

        /// <summary>
        /// Other active rooms the same account is still attached to (legacy
        /// inconsistent data). Never auto-terminated: the owner reconciles them.
        /// </summary>
        public List<int> ConflictingRoomIds { get; set; } = new();
    }
}
