// DTOs/Auth/ForgotPasswordDto.cs
using System.ComponentModel.DataAnnotations;

namespace QuizArena.DTOs
{
    public class ForgotPasswordDto
    {
        [Required(ErrorMessage = "Email is required")]
        [EmailAddress(ErrorMessage = "Invalid email format")]
        public string Email { get; set; } = string.Empty;
    }
}