using FluentValidation;
using QuizArena.DTOs;

namespace QuizArena.Validation
{
    public class ForgotPasswordDtoValidator : AbstractValidator<ForgotPasswordDto>
    {
        public ForgotPasswordDtoValidator()
        {
            RuleFor(x => x.Email)
                .NotEmpty().WithMessage("Email is required")
                .EmailAddress().WithMessage("Invalid email format")
                .Matches("@gmail\\.com$").WithMessage("Email must be a Gmail address (e.g., user@gmail.com)")
                .MaximumLength(100).WithMessage("Email cannot exceed 100 characters");
        }
    }
}
