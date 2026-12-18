using System;

namespace QuizArena.Exceptions
{
    public class QuizArenaException : Exception
    {
        public QuizArenaException(string message) : base(message)
        {
        }

        public QuizArenaException(string message, Exception innerException) : base(message, innerException)
        {
        }
    }

    public class NotFoundException : QuizArenaException
    {
        public NotFoundException(string id, string entityType)
            : base($"{entityType} với mã '{id}' không tồn tại.")
        {
        }
    }

    public class validException : QuizArenaException
    {
        public validException(string message) : base(message)
        {
        }
    }


    public class ValidException : QuizArenaException // Đổi từ validException thành ValidException
    {
        public ValidException(string message) : base(message)
        {
        }
    }

    public class UnauthorizedException : QuizArenaException // Thêm mới
    {
        public UnauthorizedException(string message) : base(message)
        {
        }
    }

    /// <summary>
    /// Phase 1 governance: duplicate resource detected (e.g. duplicate question
    /// text inside the same QuizSet). Mapped to HTTP 409 Conflict.
    /// </summary>
    public class ConflictException : QuizArenaException
    {
        public ConflictException(string message) : base(message)
        {
        }
    }

    /// <summary>
    /// One user may hold only one active Room Battle participation. Carries the
    /// existing room so the client can offer Return/Resume instead of a generic
    /// error. Mapped to HTTP 409 with code ACTIVE_ROOM_EXISTS.
    /// </summary>
    public class ActiveRoomConflictException : ConflictException
    {
        public DTOs.ActiveRoomDto ActiveRoom { get; }

        public ActiveRoomConflictException(DTOs.ActiveRoomDto activeRoom)
            : base("Bạn đang tham gia một phòng khác. Hãy rời phòng hiện tại trước.")
        {
            ActiveRoom = activeRoom;
        }
    }

    /// <summary>
    /// Media storage (Cloudinary) is disabled, misconfigured or unreachable.
    /// Mapped to HTTP 503: the upload did not happen and nothing was stored locally.
    /// </summary>
    public class MediaStorageException : QuizArenaException
    {
        public MediaStorageException(string message) : base(message)
        {
        }
    }

}