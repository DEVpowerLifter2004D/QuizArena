using System.ComponentModel.DataAnnotations;

namespace QuizArena.DTOs
{
    public class ForgotPasswordDto
    {
        [Required]
        [EmailAddress]
        [MaxLength(100)]
        public string Email { get; set; } = string.Empty;
    }
}
