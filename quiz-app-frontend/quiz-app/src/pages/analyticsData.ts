export type AnalyticsRange = '7d' | '30d' | '3m';

export type PerformanceMode = 'ALL' | 'LEARN' | 'TEST' | 'EXAM' | 'AI_BATTLE';

export interface AnalyticsOverview {
  hasObjectiveAccuracy?: boolean;
  objectiveAccuracy?: number | null;
  questionsAnswered: number;
  accuracy: number;
  studyMinutes: number;
  bestStreak: number;
  accuracyDelta: number;
  questionsDelta: number;
  studyDelta: number;
}

export interface PerformancePoint {
  hasObjectiveAccuracy?: boolean;
  objectiveAccuracy?: number | null;
  date: string;
  label: string;
  accuracy: number;
  questions: number;
}

export interface TopicPerformance {
  topic: string;
  accuracy: number;
  questions: number;
  correct: number;
  wrong: number;
  trend: number;
}

export interface StudyActivity {
  hasObjectiveAccuracy?: boolean;
  objectiveAccuracy?: number | null;
  date: string;
  weekday: string;
  day: number;
  month: string;
  questions: number;
  studyMinutes: number;
  accuracy: number;
  level: number;
}

export interface NovaInsight {
  title: string;
  description: string;
}

export interface NextActionRecommendation {
  topic: string;
  accuracy: number;
  detail: string;
  cta: string;
}

export interface AnalyticsData {
  overview: AnalyticsOverview;
  performance: PerformancePoint[];
  strongTopics: TopicPerformance[];
  weakTopics: TopicPerformance[];
  activities: StudyActivity[];
  streak: number;
  insights: NovaInsight[];
  recommendedFocus: { topic: string; subTopic: string };
  nextActions: NextActionRecommendation[];
}

export { fetchAnalyticsApi as fetchAnalytics } from '../api/analyticsApi';
