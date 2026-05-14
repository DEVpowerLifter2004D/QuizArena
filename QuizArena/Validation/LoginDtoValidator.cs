using FluentValidation;
using QuizArena.Dtos;
using QuizArena.DTOs;
namespace QuizArena.Validation
{
    public class LoginDtoValidator :  AbstractValidator<LoginDto>
    {


       public LoginDtoValidator() {
        RuleFor(x => x.Username)
            .NotEmpty().WithMessage("Username or Email is required.");

            RuleFor (x => x.Password).NotEmpty().WithMessage("Password is required.").NotEmpty().WithMessage("Password must be at least 6 characters long.").MinimumLength(6).WithMessage("Password must be at least 6 characters long.");
        }
    }
}
