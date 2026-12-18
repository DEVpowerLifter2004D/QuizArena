namespace QuizArena.DTOs
{
    /// <summary>
    /// GET /api/analytics response. Property names serialize to camelCase to match
    /// the AnalyticsPage contract (AnalyticsData in analyticsData.ts).
    /// All aggregates are computed from persisted canonical answers — never mocked.
    /// </summary>
    public class AnalyticsOverviewDto
    {
        public bool HasObjectiveAccuracy => QuestionsAnswered > 0;
        public int? ObjectiveAccuracy => HasObjectiveAccuracy ? Accuracy : null;
        public int QuestionsAnswered { get; set; }
        public int Accuracy { get; set; }
        public int StudyMinutes { get; set; }
        public int BestStreak { get; set; }
        public int AccuracyDelta { get; set; }
        public int QuestionsDelta { get; set; }
        public int StudyDelta { get; set; }
    }

    public class PerformancePointDto
    {
        public bool HasObjectiveAccuracy => Questions > 0;
        public int? ObjectiveAccuracy => HasObjectiveAccuracy ? Accuracy : null;
        public string Date { get; set; } = string.Empty;
        public string Label { get; set; } = string.Empty;
        public int Accuracy { get; set; }
        public int Questions { get; set; }
        /// <summary>"day" for short ranges, "week" when the range is aggregated.</summary>
        public string Granularity { get; set; } = "day";
    }

    public class TopicPerformanceDto
    {
        public string Topic { get; set; } = string.Empty;
        public int Accuracy { get; set; }
        public int Questions { get; set; }
        public int Correct { get; set; }
        public int Wrong { get; set; }
        /// <summary>Current-period accuracy minus previous-period accuracy (percentage points). 0 = neutral/insufficient history.</summary>
        public int Trend { get; set; }
    }

    public class StudyActivityDto
    {
        public bool HasObjectiveAccuracy => Questions > 0;
        public int? ObjectiveAccuracy => HasObjectiveAccuracy ? Accuracy : null;
        public string Date { get; set; } = string.Empty;
        public string Weekday { get; set; } = string.Empty;
        public int Day { get; set; }
        public string Month { get; set; } = string.Empty;
        public int Questions { get; set; }
        public int StudyMinutes { get; set; }
        public int Accuracy { get; set; }
        public int Level { get; set; }
    }

    public class NovaInsightDto
    {
        public string Title { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
    }

    public class NextActionDto
    {
        public string Topic { get; set; } = string.Empty;
        public int Accuracy { get; set; }
        public string Detail { get; set; } = string.Empty;
        /// <summary>Button label. The page routes every CTA to an existing route (/quiz-sets).</summary>
        public string Cta { get; set; } = string.Empty;
    }

    public class RecommendedFocusDto
    {
        public string Topic { get; set; } = string.Empty;
        public string SubTopic { get; set; } = string.Empty;
    }

    public class AnalyticsResponseDto
    {
        public AnalyticsOverviewDto Overview { get; set; } = new();
        public List<PerformancePointDto> Performance { get; set; } = new();
        public List<TopicPerformanceDto> StrongTopics { get; set; } = new();
        public List<TopicPerformanceDto> WeakTopics { get; set; } = new();
        public List<StudyActivityDto> Activities { get; set; } = new();
        public int Streak { get; set; }
        public List<NovaInsightDto> Insights { get; set; } = new();
        public RecommendedFocusDto RecommendedFocus { get; set; } = new();
        public List<NextActionDto> NextActions { get; set; } = new();
    }
}
