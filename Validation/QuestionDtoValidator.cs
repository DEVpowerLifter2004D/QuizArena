using FluentValidation;
using QuizArena.DTOs;

namespace QuizArena.Validation
{
    public class QuestionDtoValidator : AbstractValidator<QuestionDto>
    {
        public QuestionDtoValidator()
        {
            RuleFor(x => x.CategoryId)
                .GreaterThan(0).WithMessage("CategoryId must be greater than 0.");

            RuleFor(x => x.QuestionText)
                .NotEmpty().WithMessage("Question text is required.")
                .MaximumLength(500).WithMessage("Question text cannot exceed 500 characters.");

            RuleFor(x => x.OptionA)
                .NotEmpty().WithMessage("Option A is required.")
                .MaximumLength(100).WithMessage("Option A cannot exceed 100 characters.");

            RuleFor(x => x.OptionB)
                .NotEmpty().WithMessage("Option B is required.")
                .MaximumLength(100).WithMessage("Option B cannot exceed 100 characters.");

            RuleFor(x => x.OptionC)
                .NotEmpty().WithMessage("Option C is required.")
                .MaximumLength(100).WithMessage("Option C cannot exceed 100 characters.");

            RuleFor(x => x.OptionD)
                .NotEmpty().WithMessage("Option D is required.")
                .MaximumLength(100).WithMessage("Option D cannot exceed 100 characters.");

            RuleFor(x => x.CorrectAnswer)
                .NotEmpty().WithMessage("Correct answer is required.")
                .MaximumLength(100).WithMessage("Correct answer cannot exceed 100 characters.")
                .Must((dto, correctAnswer) => new[] { dto.OptionA, dto.OptionB, dto.OptionC, dto.OptionD }.Contains(correctAnswer))
                .WithMessage("Correct answer must match one of the options.");

            RuleFor(x => x.Difficulty)
                .InclusiveBetween(1, 3).WithMessage("Difficulty must be between 1 and 3.");
        }
    }
}