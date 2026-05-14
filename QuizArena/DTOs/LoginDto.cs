// DTOs/Auth/LoginDto.cs
using System.ComponentModel.DataAnnotations;

namespace QuizArena.DTOs
{
    public class LoginDto
    {
        [Required(ErrorMessage = "Username is required")]
        [MaxLength(50)]
        public string Username { get; set; } = string.Empty;

        [Required(ErrorMessage = "Password is required")]
        public string Password { get; set; } = string.Empty;
    }
}