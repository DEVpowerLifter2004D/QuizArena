using FluentValidation;
using QuizArena.DTOs;
using QuizArena.Models;
using QuizArena.Services;

namespace QuizArena.Validation;

public sealed class FinishStudySessionRequestValidator : AbstractValidator<FinishStudySessionRequestDto>
{
    public FinishStudySessionRequestValidator()
    {
        RuleFor(x => x.ClientKey).NotEmpty();
        RuleFor(x => x.Mode).Must(m => StudySessionService.AllowedModes.Contains((m ?? "").Trim().ToUpperInvariant()));
        RuleFor(x => x.QuizSetId).Must(id => !id.HasValue || id > 0);
        RuleFor(x => x.StartedAt).Must(t => t != default && t.Kind == DateTimeKind.Utc);
        RuleFor(x => x.Answers).NotNull().Must(a => a != null && a.Count is > 0 and <= StudySessionService.MaxAnswersPerSession);
        RuleFor(x => x).Custom((request, context) =>
        {
            if (request.Answers == null) return;
            foreach (var answer in request.Answers)
                if (answer == null || answer.QuestionId <= 0 || answer.AttemptNo < 1 || answer.TimeSpentSeconds < 0)
                    context.AddFailure("answers", "Each answer requires a positive question/attempt and nonnegative measured time.");
            if (request.Answers.Any(a => a == null)) return;
            foreach (var group in request.Answers.GroupBy(a => a.QuestionId))
                if (!group.Select(a => a.AttemptNo).OrderBy(a => a).SequenceEqual(Enumerable.Range(1, group.Count())))
                    context.AddFailure("answers", "Attempts for each question must start at 1 and be contiguous without duplicates.");
            if (request.Answers.Any(a => a.Sequence.HasValue))
            {
                if (request.Answers.Any(a => !a.Sequence.HasValue) ||
                    !request.Answers.Select(a => a.Sequence!.Value).OrderBy(n => n).SequenceEqual(Enumerable.Range(1, request.Answers.Count)))
                    context.AddFailure("answers", "Provide sequence 1..N for all answers, or omit sequence for all answers.");
                else foreach (var group in request.Answers.OrderBy(a => a.Sequence).GroupBy(a => a.QuestionId))
                    if (!group.Select(a => a.AttemptNo).SequenceEqual(Enumerable.Range(1, group.Count())))
                        context.AddFailure("answers", "Sequence must preserve each question's attempt order.");
            }
            var flashcard = string.Equals(request.Mode?.Trim(), "FLASHCARD", StringComparison.OrdinalIgnoreCase);
            foreach (var a in request.Answers)
            {
                var outcome = (a.Outcome ?? "").Trim().ToUpperInvariant();
                if (flashcard && (!LearningOutcomes.FlashcardOutcomes.Contains(outcome) ||
                    !string.IsNullOrWhiteSpace(a.ChosenOptionKey) || a.ChosenOptionKeys?.Any(k => !string.IsNullOrWhiteSpace(k)) == true))
                    context.AddFailure("answers", "Flashcard requires self-assessment and no selected options.");
                if (!flashcard && outcome.Length > 0)
                    context.AddFailure("answers", "Objective answers must not contain a client-supplied outcome.");
            }
        });
    }
}
