export interface SrsStatistics {
  totalDue: number; totalOverdue: number; totalReviewed: number; totalReviewsToday: number;
  totalTrackedQuestions: number; totalMastered: null; masteryCriterion: 'NOT_DEFINED';
  hasObjectiveAccuracy?: boolean; objectiveAccuracy?: number | null;
}
export interface ConceptMastery {
  conceptId: number; conceptName: string; subTopicId: number; masteryScore: number | null;
  seenCount: number; correctCount: number; wrongCount: number; lastSeenAt: string | null;
}
export interface WeakConcept { conceptId: number; conceptName: string; subTopicId: number; masteryScore: number; seenCount: number }
export type DiagnosisStatus = 'PENDING' | 'ACTIVE' | 'VERIFYING' | 'RESOLVED';
export interface Diagnosis { id: number; conceptId: number; conceptName: string; status: DiagnosisStatus; updatedAt: string }
export interface Page<T> { items: T[]; page: number; pageSize: number; totalCount: number; totalPages: number }
export interface PerformancePoint { date: string; label: string; questions: number; accuracy: number; hasObjectiveAccuracy?: boolean; objectiveAccuracy?: number | null }
export interface LearningAnalytics {
  overview: { questionsAnswered: number; accuracy: number; studyMinutes: number; bestStreak: number;
    hasObjectiveAccuracy?: boolean; objectiveAccuracy?: number | null };
  performance: PerformancePoint[];
}
export interface PublicQuizSet { id: number; title: string; description?: string | null; questionCount: number; creatorUsername: string }
export interface StudySessionSummary { totalSessions: number; totalMinutes: number; lastSessionAt: string | null }
export type Resource<T> = { status: 'loading'; data: null; error: null } | { status: 'success'; data: T; error: null } |
  { status: 'error'; data: null; error: string };
