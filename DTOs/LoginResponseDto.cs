using QuizArena.Dtos;

namespace QuizArena.DTOs
{
    public class LoginResponseDto
    {


        public UserDto User { get; set; } = null!;
        public string Token { get; set; } = string.Empty;
    }
}
