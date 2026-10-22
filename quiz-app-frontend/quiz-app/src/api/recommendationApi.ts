import axiosClient from './axiosClient';
import type { QuestionDto } from './quizSetApi';

export interface WeakConcept {
  conceptId: number;
  conceptName: string;
  subTopicId: number;
  masteryScore: number;
  seenCount: number;
}

export interface RecommendedQuestion {
  question: QuestionDto;
  reason: string;
  conceptId: number;
  conceptName: string;
  masteryScore: number;
  difficultyUsed: number;
  daysSinceLastAttempt: number | null;
}

export const fetchWeakConcepts = async (): Promise<WeakConcept[]> => {
  const { data } = await axiosClient.get('/api/recommendations/weak-concepts');
  return data;
};

export const fetchRecommendedQuestions = async (
  count = 10,
  quizSetId?: number | null,
): Promise<RecommendedQuestion[]> => {
  const { data } = await axiosClient.get('/api/recommendations/questions', {
    params: { count, quizSetId: quizSetId ?? undefined },
  });
  return data;
};
