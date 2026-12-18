import type { Question } from './learn.types';

/* SRS, recommendation and misconception contracts, copied field-for-field from
   the backend DTOs that are actually implemented today. */

export type SrsRating = 'AGAIN' | 'HARD' | 'GOOD' | 'EASY';

export interface Paged<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface SrsStatistics {
  totalReviewed: number;
  totalDue: number;
  totalOverdue: number;
  totalMastered: number | null;
  masteryCriterion: string;
  totalReviewsToday: number;
  reviewsByRating: Record<string, number>;
  successRate: number;
  objectiveReviewCount: number;
  hasObjectiveAccuracy: boolean;
  objectiveAccuracy: number | null;
  totalTrackedQuestions: number;
}

export interface SrsDueReview {
  questionId: number;
  questionText: string;
  difficulty: number;
  categoryId: number | null;
  categoryName: string | null;
  nextReviewAt: string;
  lastReviewedAt: string | null;
  repetitionCount: number;
  interval: number;
  easeFactor: number;
  lapseCount: number;
  isOverdue: boolean;
  secondsOverdue: number;
}

export interface SrsHistoryItem {
  schedulingOutcome: string | null;
  questionId: number;
  questionText: string | null;
  rating: string | null;
  qualityScore: number | null;
  reviewMethod: string | null;
  attemptNo: number;
  reviewedAt: string;
  isCorrect: boolean | null;
  outcome: string | null;
  nextReviewAt: string | null;
  intervalDays: number | null;
}

export interface SrsReviewData {
  schedulingApplied: boolean;
  schedulingOutcome: string | null;
  questionId: number;
  rating: string | null;
  quality: number;
  repetitionCount: number;
  easeFactor: number;
  interval: number;
  lastReviewedAt: string | null;
  nextReviewAt: string;
  lapseCount: number;
}

export interface SrsReviewResponse {
  success: boolean;
  message: string | null;
  data: SrsReviewData | null;
}

export interface WeakConcept {
  conceptId: number;
  conceptName: string;
  subTopicId: number;
  masteryScore: number;
  seenCount: number;
}

export interface RecommendedQuestion {
  question: Question;
  reason: string;
  conceptId: number;
  conceptName: string;
  masteryScore: number;
  difficultyUsed: number;
  daysSinceLastAttempt: number | null;
}

export type MisconceptionStatus = 'PENDING' | 'ACTIVE' | 'VERIFYING' | 'RESOLVED';

export interface Misconception {
  id: number;
  conceptId: number;
  conceptName: string;
  subTopicId: number;
  status: string;
  firstDetectedAt: string;
  lastDetectedAt: string | null;
  resolvedAt: string | null;
  updatedAt: string;
}

export interface MisconceptionCycle {
  id: number;
  cycleNumber: number;
  status: string;
  statusAtStart: string;
  startedAt: string;
  endedAt: string | null;
  endReason: string | null;
}

export interface MisconceptionEvidenceSummary {
  supportingCount: number;
  recoveryCount: number;
  distinctSupportingQuestions: number;
  distinctRecoveryQuestions: number;
}

export interface MisconceptionDetail extends Misconception {
  currentCycle: MisconceptionCycle | null;
  evidenceSummary: MisconceptionEvidenceSummary;
}

export interface MisconceptionEvidence {
  id: number;
  questionId: number;
  learningEventId: number;
  cycleId: number;
  cycleNumber: number;
  type: string;
  detectedAt: string;
  reason: string;
  questionText: string;
  conceptName: string;
  mappingSource: string;
  mappingConfidence: number | null;
  outcome: string;
}

export interface MisconceptionTransition {
  id: number;
  cycleId: number;
  cycleNumber: number;
  fromState: string;
  toState: string;
  reason: string;
  createdAt: string;
}
