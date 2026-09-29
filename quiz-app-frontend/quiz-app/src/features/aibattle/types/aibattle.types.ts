export const AI_MATERIAL_SOURCES = {
  Custom: 'Custom',
  QuizSet: 'QuizSet',
} as const;

export type AiMaterialSource = (typeof AI_MATERIAL_SOURCES)[keyof typeof AI_MATERIAL_SOURCES];

export interface AiAnalyzeRequest {
  source: AiMaterialSource;
  quizSetId?: number | null;
  customText?: string | null;
}

export interface AiBattleSettings {
  questionCount: number;
  timePerQuestion: number;
  difficulty: string;
  questionTypes: string[];
}

export interface AiChallengeRequest {
  source: AiMaterialSource;
  quizSetId?: number | null;
  customText?: string | null;
  settings?: AiBattleSettings;
  topic?: string | null;
  focusAreas?: string[] | null;
}

export interface AiAnswerRecord {
  questionIndex: number;
  chosenOptionKey: string;
  timeSpent: number;
}

export interface AiAnswerRequest {
  battleId: string;
  manifest: string;
  answers: AiAnswerRecord[];
  questionIndex: number;
}

export interface AiFinishRequest {
  battleId: string;
  manifest: string;
  answers: AiAnswerRecord[];
  /** ISO timestamp of battle start (for DurationSeconds). Optional; server falls back to SUM(TimeSpent). */
  startedAt?: string | null;
}

export interface AiMaterialAnalysis {
  topic: string;
  focusAreas: string[];
  quality: string;
  messages: string[];
  difficulty: string;
  questionCount: number;
  timePerQuestion: number;
}

export interface AiOption {
  id: number;
  key: string;
  text: string;
  displayOrder: number;
}

export interface AiBattleQuestion {
  index: number;
  questionText: string;
  statement?: string | null;
  imageUrl?: string | null;
  difficulty: number;
  questionType: string;
  sourceRef?: string | null;
  options: AiOption[];
}

export interface AiBattleBundle {
  battleId: string;
  topic: string;
  focusAreas: string[];
  questionCount: number;
  timePerQuestion: number;
  difficulty: string;
  generationMode?: string;
  sources: string[];
  questions: AiBattleQuestion[];
  manifest: string;
}

export interface AiAnswerResult {
  battleId: string;
  questionIndex: number;
  isCorrect: boolean;
  gained: number;
  basePoints: number;
  speedBonus: number;
  streakBonus: number;
  streak: number;
  totalScore: number;
  aiScore?: number;
  reaction: string;
  aiStatus: string;
}

export interface AiInsights {
  strongAreas: string[];
  weakAreas: string[];
}

export interface AiReviewItem {
  questionIndex: number;
  questionText: string;
  statement?: string | null;
  explanationText?: string | null;
  chosenOptionKey: string;
  correctOptionKey: string;
  isCorrect: boolean;
  timeSpent: number;
  sourceRef?: string | null;
  allOptions: AiOption[];
}

export interface AiBattleResult {
  battleId: string;
  won: boolean;
  draw: boolean;
  yourScore: number;
  aiScore: number;
  accuracy: number;
  bestStreak: number;
  questionsAnswered: number;
  xpGained: number;
  aiPerformance: string;
  insights: AiInsights;
  review: AiReviewItem[];
}

export const AI_QUESTION_COUNT_OPTIONS = [5, 10, 15, 20] as const;
export const AI_TIME_PER_QUESTION_OPTIONS = [10, 15, 20] as const;
export const AI_DIFFICULTY_OPTIONS = ['Easy', 'Medium', 'Hard', 'Adaptive'] as const;
export const AI_QUESTION_TYPE_OPTIONS = ['MultipleChoice', 'TrueFalse'] as const;

export const DEFAULT_AI_BATTLE_SETTINGS: AiBattleSettings = {
  questionCount: 10,
  timePerQuestion: 15,
  difficulty: 'Adaptive',
  questionTypes: ['MultipleChoice'],
};

export function isAiBattleBundle(value: unknown): value is AiBattleBundle {
  const bundle = value as AiBattleBundle;
  return Boolean(
    bundle &&
    typeof bundle === 'object' &&
    typeof bundle.battleId === 'string' &&
    bundle.battleId.length > 0 &&
    typeof bundle.manifest === 'string' &&
    bundle.manifest.length > 0 &&
    Array.isArray(bundle.questions) &&
    bundle.questions.length > 0 &&
    typeof bundle.timePerQuestion === 'number' &&
    bundle.questions.every(
      q =>
        q &&
        typeof q.index === 'number' &&
        typeof q.questionText === 'string' &&
        Array.isArray(q.options) &&
        q.options.length >= 2,
    ),
  );
}