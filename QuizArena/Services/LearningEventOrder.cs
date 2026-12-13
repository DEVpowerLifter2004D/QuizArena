using QuizArena.Models;

namespace QuizArena.Services;

/// <summary>New sessions preserve validated sequence. Legacy equal-time events retain mode/question/attempt order.</summary>
public static class LearningEventOrder
{
    public static IOrderedEnumerable<LearningEvent> Order(IEnumerable<LearningEvent> source) => source
        .OrderBy(e => e.AnsweredAt).ThenBy(e => e.Mode, StringComparer.Ordinal)
        .ThenBy(e => e.SessionSequence.HasValue ? 1 : 0).ThenBy(e => e.SessionSequence ?? 0)
        .ThenBy(e => e.QuestionId).ThenBy(e => e.AttemptNo);
}
