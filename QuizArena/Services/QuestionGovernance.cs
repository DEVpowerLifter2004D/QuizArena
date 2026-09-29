using System.Text.RegularExpressions;
using QuizArena.Models;

namespace QuizArena.Services
{
    /// <summary>
    /// Phase 1 — Question Bank governance helpers (no database access here).
    ///
    /// Design notes:
    /// - Draft creation stays lightweight (text + options rules only).
    /// - Approval preconditions are strict (text quality, explanation, category,
    ///   option uniqueness, correct-answer rules).
    /// - Placeholder detection is intentionally conservative: it only flags texts
    ///   that are *entirely* placeholder-like, so legitimate questions such as
    ///   "What is a unit test in C#?" remain valid.
    /// - AI-generated metadata is never treated as ground truth; every approval
    ///   decision is rule-based and explainable via <see cref="GetApprovalIssues"/>.
    /// </summary>
    public static class QuestionGovernance
    {
        public const int MinQuestionTextLength = 10;
        public const int MaxQuestionTextLength = 1000;
        public const int MinExplanationLength = 20;

        /// <summary>Tokens that — when they make up the whole question — mark it as placeholder.</summary>
        private static readonly HashSet<string> PlaceholderTokens = new(StringComparer.OrdinalIgnoreCase)
        {
            "haha", "test", "testing", "abc", "xxx", "e2e", "mergaton", "ruerewr",
            "asdf", "qwerty", "hahaha", "hehe", "demo", "sample", "placeholder",
        };

        /// <summary>
        /// Normalizes question text for duplicate comparison:
        /// trim + lowercase + collapse all whitespace runs to a single space.
        /// </summary>
        public static string NormalizeQuestionText(string? text)
        {
            if (string.IsNullOrWhiteSpace(text)) return string.Empty;
            var collapsed = Regex.Replace(text.Trim(), @"\s+", " ");
            return collapsed.ToLowerInvariant();
        }

        /// <summary>
        /// Returns true when the text is obvious placeholder/garbage, e.g. "haha",
        /// "test", "xxx", "hahahaha". Legitimate sentences containing such words
        /// (e.g. "What is a unit test in C#?") return false.
        /// </summary>
        public static bool IsPlaceholderQuestionText(string? text)
        {
            if (string.IsNullOrWhiteSpace(text)) return true;
            var normalized = NormalizeQuestionText(text);

            // Strip everything except letters/digits for the whole-text comparison.
            var alnumOnly = Regex.Replace(normalized, @"[^a-z0-9]", string.Empty);
            if (alnumOnly.Length == 0) return true;
            if (PlaceholderTokens.Contains(alnumOnly)) return true;

            // Repeated single-character garbage: "xxxx", "aaaa", "1111".
            if (alnumOnly.Length >= 4 && alnumOnly.Distinct().Count() == 1) return true;

            // Very low character diversity on short texts: "hahaha", "abcabc".
            if (alnumOnly.Length <= 12 && alnumOnly.Distinct().Count() <= 2) return true;

            return false;
        }

        /// <summary>
        /// Checks whether an option list has duplicate display texts (case-insensitive, trimmed).
        /// </summary>
        public static bool HasDuplicateOptionTexts(IEnumerable<string?> optionTexts)
        {
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var raw in optionTexts)
            {
                var text = (raw ?? string.Empty).Trim();
                if (!seen.Add(text)) return true;
            }
            return false;
        }

        /// <summary>
        /// Returns every reason why the given question must NOT be approved yet.
        /// Empty list means the question is eligible for approval.
        /// </summary>
        public static List<string> GetApprovalIssues(Question question, bool categoryExists)
        {
            var issues = new List<string>();

            var text = (question.QuestionText ?? string.Empty).Trim();
            if (text.Length < MinQuestionTextLength)
                issues.Add($"Question text must be at least {MinQuestionTextLength} characters.");
            else if (IsPlaceholderQuestionText(question.QuestionText))
                issues.Add("Question text looks like placeholder content.");

            var explanation = (question.ExplanationText ?? string.Empty).Trim();
            if (explanation.Length < MinExplanationLength)
                issues.Add($"Explanation is required for approval (at least {MinExplanationLength} characters).");

            if (!question.CategoryId.HasValue)
                issues.Add("Category is required for approval.");
            else if (!categoryExists)
                issues.Add($"Category '{question.CategoryId.Value}' does not exist.");

            var options = question.Options ?? new List<QuestionOption>();
            if (options.Count < 2 || options.Count > 8)
                issues.Add("A question must have between 2 and 8 options.");
            if (options.Any(o => string.IsNullOrWhiteSpace(o.Text)))
                issues.Add("Option text must not be empty.");
            if (HasDuplicateOptionTexts(options.Select(o => o.Text)))
                issues.Add("Option texts must be unique (case-insensitive).");

            var correctCount = options.Count(o => o.IsCorrect);
            switch (question.QuestionType)
            {
                case "MultipleCorrect" when correctCount < 2:
                    issues.Add("MultipleCorrect questions require at least 2 correct options.");
                    break;
                case "TrueFalse" when options.Count != 2 || correctCount != 1:
                    issues.Add("TrueFalse questions require exactly 2 options and exactly 1 correct option.");
                    break;
                case "MultipleChoice" when correctCount != 1:
                    issues.Add("MultipleChoice questions require exactly 1 correct option.");
                    break;
                default:
                    if (question.QuestionType != "MultipleChoice"
                        && question.QuestionType != "TrueFalse"
                        && question.QuestionType != "MultipleCorrect")
                        issues.Add("Question type must be MultipleChoice, TrueFalse, or MultipleCorrect.");
                    break;
            }

            return issues;
        }
    }
}
