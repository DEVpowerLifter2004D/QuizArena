using FluentValidation;
using QuizArena.DTOs;

namespace QuizArena.Validation
{
    /// <summary>
    /// Validator for POST /api/srs/review request body.
    /// Registered automatically via AddFluentValidation + RegisterValidatorsFromAssemblyContaining.
    /// </summary>
    public class SubmitSrsReviewRequestValidator : AbstractValidator<SubmitSrsReviewRequest>
    {
        private static readonly HashSet<string> AllowedRatings =
            new(StringComparer.OrdinalIgnoreCase) { "AGAIN", "HARD", "GOOD", "EASY" };

        public SubmitSrsReviewRequestValidator()
        {
            RuleFor(x => x.QuestionId)
                .GreaterThan(0)
                .WithMessage("QuestionId must be greater than 0.");

            RuleFor(x => x.Rating)
                .NotEmpty().WithMessage("Rating is required.")
                .Must(r => AllowedRatings.Contains((r ?? string.Empty).Trim()))
                .WithMessage("Rating must be one of: AGAIN, HARD, GOOD, EASY.");
        }
    }
}
