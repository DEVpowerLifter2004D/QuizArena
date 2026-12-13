using System.Security.Cryptography;
using System.Text.Json;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Validation;

namespace QuizArena.Services;

public static class StudySessionInput
{
    public static FinishStudySessionRequestDto Normalize(FinishStudySessionRequestDto input, DateTime now)
    {
        var result = new FinishStudySessionRequestValidator().Validate(input);
        if (!result.IsValid) throw new ValidException(result.Errors[0].ErrorMessage);
        if (input.StartedAt > now.AddMinutes(5)) throw new ValidException("startedAt cannot be in the future.");
        var ordered = input.Answers.Any(a => a.Sequence.HasValue)
            ? input.Answers.OrderBy(a => a.Sequence).ToList()
            : input.Answers.OrderBy(a => a.AttemptNo).ThenBy(a => a.QuestionId).ToList();
        return new FinishStudySessionRequestDto
        {
            ClientKey = input.ClientKey, Mode = input.Mode.Trim().ToUpperInvariant(),
            QuizSetId = input.QuizSetId, StartedAt = input.StartedAt,
            Answers = ordered.Select((a, index) => new StudyAnswerInputDto
            {
                QuestionId = a.QuestionId, AttemptNo = a.AttemptNo, Sequence = index + 1,
                ChosenOptionKeys = Keys(a).ToList(), ChosenOptionKey = Keys(a).FirstOrDefault(),
                TimeSpentSeconds = a.TimeSpentSeconds,
                Outcome = string.IsNullOrWhiteSpace(a.Outcome) ? null : a.Outcome.Trim().ToUpperInvariant(),
            }).ToList(),
        };
    }

    public static string[] Keys(StudyAnswerInputDto a) =>
        (a.ChosenOptionKeys is { Count: > 0 } ? a.ChosenOptionKeys : new List<string> { a.ChosenOptionKey ?? "" })
        .Select(k => (k ?? "").Trim().ToUpperInvariant()).Where(k => k.Length > 0)
        .Distinct(StringComparer.Ordinal).OrderBy(k => k, StringComparer.Ordinal).ToArray();

    public static string Hash(FinishStudySessionRequestDto normalized) => Convert.ToHexString(SHA256.HashData(
        JsonSerializer.SerializeToUtf8Bytes(new
        {
            normalized.Mode, normalized.QuizSetId, normalized.StartedAt,
            Answers = normalized.Answers.Select(a => new
            { a.QuestionId, a.AttemptNo, a.Sequence, Keys = Keys(a), a.TimeSpentSeconds, a.Outcome }),
        })));
}
