using System.ComponentModel.DataAnnotations;

namespace QuizArena.DTOs
{
    public class ResetPasswordDto
    {
        [Required]
        public string Token { get; set; } = string.Empty;

        [Required]
        [MinLength(6)]
        public string NewPassword { get; set; } = string.Empty;

        [Required]
        [MinLength(6)]
        public string ConfirmNewPassword { get; set; } = string.Empty;
    }
}
