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

}