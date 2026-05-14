// DTOs/Auth/SendVerificationDto.cs
using System.ComponentModel.DataAnnotations;

namespace QuizArena.DTOs
{
    public class SendVerificationDto
    {
        [Required(ErrorMessage = "Email is required")]
        [EmailAddress(ErrorMessage = "Invalid email format")]
        [MaxLength(100, ErrorMessage = "Email must not exceed 100 characters")]
        public string Email { get; set; } = string.Empty;
    }
}