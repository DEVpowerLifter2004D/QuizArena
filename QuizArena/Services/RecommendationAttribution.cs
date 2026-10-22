using System.Text.Json;
using QuizArena.Models;

namespace QuizArena.Services
{
    /// <summary>
    /// Phase 2D: offline-evaluation helpers over <see cref="RecommendationImpression"/>.
    /// Pure functions, no database access — used by tests and future evaluation
    /// harnesses. Terminology is deliberately proxy-based: there is no click
    /// event, so nothing here is called CTR or true completion.
    ///
    /// ActedUponProxy rule: a LearningEvent (UserId, QuestionId, AnsweredAt) is
    /// attributed to an impression iff same UserId, the question is in the
    /// impression, and CreatedAt &lt; AnsweredAt &lt;= CreatedAt + 72h
    /// (the upper bound is inclusive: exactly 72h still counts).
    /// With several valid impressions, the nearest previous one wins.
    /// Events before the impression or after the window are never attributed.
    /// </summary>
    public static class RecommendationAttribution
    {
        public static readonly TimeSpan AttributionWindow = TimeSpan.FromHours(72);

        public sealed record AttributionImpression(
            int Id, int UserId, IReadOnlyList<int> QuestionIds, DateTime CreatedAt);

        /// <summary>
        /// Projects a stored impression to its evaluable shape. Malformed JSON
        /// (should never happen — the writer serializes it) degrades to an
        /// empty question list rather than throwing, so one bad row cannot
        /// break an offline evaluation pass.
        /// </summary>
        public static AttributionImpression FromEntity(RecommendationImpression entity)
        {
            ArgumentNullException.ThrowIfNull(entity);
            return new AttributionImpression(
                entity.Id, entity.UserId, ParseIds(entity.QuestionIdsJson), entity.CreatedAt);
        }

        public static IReadOnlyList<int> ParseIds(string json)
        {
            try
            {
                return JsonSerializer.Deserialize<List<int>>(json) ?? new List<int>();
            }
            catch (JsonException)
            {
                return new List<int>();
            }
        }

        /// <summary>
        /// Returns the nearest valid previous impression for the given event,
        /// or null when the event is unattributable. Deterministic: ties on
        /// CreatedAt break by higher Id (later write wins).
        /// </summary>
        public static AttributionImpression? FindAttributingImpression(
            IEnumerable<AttributionImpression> impressions,
            int userId, int questionId, DateTime answeredAt)
        {
            return impressions
                .Where(i => i.UserId == userId
                    && i.QuestionIds.Contains(questionId)
                    && i.CreatedAt < answeredAt
                    && answeredAt <= i.CreatedAt + AttributionWindow)
                .OrderByDescending(i => i.CreatedAt)
                .ThenByDescending(i => i.Id)
                .FirstOrDefault();
        }
    }
}
