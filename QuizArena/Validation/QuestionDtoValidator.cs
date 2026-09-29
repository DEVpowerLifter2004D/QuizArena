using FluentValidation;
using QuizArena.DTOs;

namespace QuizArena.Validation
{
    public class QuestionDtoValidator : AbstractValidator<QuestionDto>
    {
        public QuestionDtoValidator()
        {
            RuleFor(x => x.CategoryId)
                .GreaterThan(0)
                .When(x => x.CategoryId.HasValue)
                .WithMessage("CategoryId must be greater than 0.");

            RuleFor(x => x.QuestionText)
                .NotEmpty().WithMessage("Question text is required.")
                .MaximumLength(1000).WithMessage("Question text cannot exceed 1000 characters.")
                // Phase 1 governance: junk like "haha" must fail at create/update time.
                .Must(text => (text ?? string.Empty).Trim().Length >= 10)
                .WithMessage("Question text must be at least 10 characters.");

            RuleFor(x => x.ImageUrl)
                .MaximumLength(500).WithMessage("Image URL cannot exceed 500 characters.");

            RuleFor(x => x.ExplanationText)
                .MaximumLength(2000).WithMessage("Explanation cannot exceed 2000 characters.");

            RuleFor(x => x.QuestionType)
                .NotEmpty().WithMessage("Question type is required.")
                .MaximumLength(30).WithMessage("Question type cannot exceed 30 characters.")
                .Must(type => new[] { "MultipleChoice", "TrueFalse", "MultipleCorrect" }.Contains(type))
                .WithMessage("Question type must be MultipleChoice, TrueFalse, or MultipleCorrect.");

            RuleFor(x => x.Difficulty)
                .InclusiveBetween(1, 3).WithMessage("Difficulty must be between 1 and 3.");

            RuleFor(x => x.Options)
                .NotNull().WithMessage("Options are required.")
                .Must(options => options != null && options.Count >= 2).WithMessage("At least two options are required.")
                .Must(options => options != null && options.Count <= 8).WithMessage("A question can have at most eight options.");

            RuleForEach(x => x.Options).ChildRules(option =>
            {
                option.RuleFor(x => x.Key)
                    .NotEmpty().WithMessage("Option key is required.")
                    .MaximumLength(5).WithMessage("Option key cannot exceed 5 characters.");

                option.RuleFor(x => x.Text)
                    .NotEmpty().WithMessage("Option text is required.")
                    .MaximumLength(500).WithMessage("Option text cannot exceed 500 characters.");

                option.RuleFor(x => x.ImageUrl)
                    .MaximumLength(500).WithMessage("Option image URL cannot exceed 500 characters.");
            });

            RuleFor(x => x.Options)
                .Must((dto, options) => dto.QuestionType == "MultipleCorrect"
                    ? options != null && options.Count(option => option.IsCorrect) >= 2
                    : options != null && options.Count(option => option.IsCorrect) == 1)
                .WithMessage("MultipleCorrect requires at least two correct options. Other question types require exactly one correct option.");

            // Phase 1 governance: backend is the source of truth for option uniqueness
            // (the frontend already checks this, but it must be enforced server-side).
            RuleFor(x => x.Options)
                .Must(options => options == null || !Services.QuestionGovernance.HasDuplicateOptionTexts(
                    options.Select(o => o.Text)))
                .WithMessage("Option texts must be unique (case-insensitive).");

            RuleFor(x => x.Options)
                .Must((dto, options) => dto.QuestionType != "TrueFalse" || (options != null && options.Count == 2))
                .WithMessage("TrueFalse questions must have exactly two options.");
        }
    }
}
