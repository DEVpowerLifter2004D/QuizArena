using QuizArena.Dtos;
using FluentValidation;
namespace QuizArena.Validation
{
    public class RegisterDtoValidator : AbstractValidator<RegisterDto>
    {
        public RegisterDtoValidator() {
        
        RuleFor(x => x.Username)
            .NotEmpty().WithMessage("Username is required.")
            .Length(3, 50).WithMessage("Username must be between 3 and 50 characters.");



            RuleFor(x => x.Email)
                .NotEmpty().WithMessage("Email is required.")
                .EmailAddress().WithMessage("Invalid email format.")
                .Matches("@gmail\\.com$").WithMessage("Email must be a Gmail address (e.g., user@gmail.com)")
                .MaximumLength(50).WithMessage("Email must not exceed 50 characters.");



                RuleFor(x => x.Password).Equal(x => x.ConfirmPassword).WithMessage("Password and Confirm Password must match.");



        }


    }
}
