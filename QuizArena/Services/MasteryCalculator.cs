using QuizArena.Models;

namespace QuizArena.Services;

/// <summary>Pure weighted EMA shared by staged writes and full rebuilds.</summary>
public static class MasteryCalculator
{
    public static Dictionary<int, UserConceptMastery> Calculate(int userId, IEnumerable<LearningEvent> source,
        IReadOnlyDictionary<int, List<int>> mappings, CancellationToken cancellationToken = default)
    {
        var result = new Dictionary<int, UserConceptMastery>();
        // The unique stream key is a durable tie-breaker even BEFORE SQL assigns IDs.
        // Never use temporary EF identities or the client array order for a replay.
        var events = source.DistinctBy(e => (e.UserId, e.QuestionId, e.Mode, e.AttemptNo))
            .OrderBy(e => e.AnsweredAt).ThenBy(e => e.Mode, StringComparer.Ordinal)
            .ThenBy(e => e.QuestionId).ThenBy(e => e.AttemptNo);
        foreach (var e in events)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (e.UserId != userId || !mappings.TryGetValue(e.QuestionId, out var concepts)) continue;
            var correct = e.Outcome is LearningOutcomes.Correct or LearningOutcomes.SelfMastered;
            if (!correct && e.Outcome is not (LearningOutcomes.Incorrect or LearningOutcomes.SelfNotMastered)) continue;
            var subjective = e.Mode == "REVIEW" || e.Outcome is LearningOutcomes.SelfMastered or LearningOutcomes.SelfNotMastered;
            var weight = subjective ? UserConceptMasteryService.SelfAssessmentWeight : 1.0;
            foreach (var concept in concepts.Distinct())
            {
                if (!result.TryGetValue(concept, out var row))
                    result[concept] = row = new UserConceptMastery { UserId = userId, ConceptId = concept };
                var before = row.MasteryScore ?? UserConceptMasteryService.NeutralPrior;
                row.MasteryScore = before + UserConceptMasteryService.Alpha * weight * ((correct ? 1 : 0) - before);
                row.SeenCount++;
                if (correct) { row.CorrectCount++; row.LastCorrectAt = e.AnsweredAt; }
                else { row.WrongCount++; row.LastWrongAt = e.AnsweredAt; }
                row.LastSeenAt = e.AnsweredAt;
            }
        }
        return result;
    }
}
