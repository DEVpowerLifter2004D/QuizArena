export type ProgressRange = '7d' | '30d' | '3m';
export type ProgressMode = 'ALL' | 'LEARN' | 'TEST' | 'EXAM' | 'AI_BATTLE';

export interface AnalyticsOverview {
  questionsAnswered: number;
  accuracy: number;
  studyMinutes: number;
  bestStreak: number;
  hasObjectiveAccuracy: boolean;
  objectiveAccuracy: number | null;
  accuracyDelta: number;
  questionsDelta: number;
  studyDelta: number;
}

export interface PerformancePoint {
  date: string;
  label: string;
  accuracy: number;
  questions: number;
  hasObjectiveAccuracy: boolean;
  objectiveAccuracy: number | null;
  granularity?: 'day' | 'week';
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
  date: string;
  weekday: string;
  day: number;
  month: string;
  questions: number;
  studyMinutes: number;
  accuracy: number;
  level: number;
}

export interface LearningAnalytics {
  overview: AnalyticsOverview;
  performance: PerformancePoint[];
  strongTopics: TopicPerformance[];
  weakTopics: TopicPerformance[];
  activities: StudyActivity[];
  streak: number;
}

export interface MasteryRow {
  conceptId: number;
  conceptName: string;
  subTopicId: number;
  masteryScore: number | null;
  seenCount: number;
  correctCount: number;
  wrongCount: number;
  lastSeenAt: string | null;
}
