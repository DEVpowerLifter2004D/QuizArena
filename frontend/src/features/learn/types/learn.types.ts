export type QuestionType = 'MultipleChoice' | 'MultipleCorrect' | 'TrueFalse';
export type LearningMode = 'LEARN' | 'FLASHCARD' | 'TEST' | 'EXAM' | 'SMART_PRACTICE';
export type FlashcardOutcome = 'SELF_MASTERED' | 'SELF_NOT_MASTERED';
export interface QuestionOption { id: number; questionId: number; key: string; text: string; imageUrl: string | null; isCorrect: boolean; displayOrder: number }
export interface Question { id: number; userId: number; quizSetId: number | null; categoryId: number | null; questionText: string; imageUrl: string | null; explanationText: string | null; questionType: QuestionType; difficulty: number; isApproved: boolean; options: QuestionOption[] }
export interface QuizSet { id: number; title: string; description: string | null; creatorId: number; creatorUsername: string; questionCount: number; categoryId: number | null; categoryName: string | null; isPublic: boolean; isAIGenerated: boolean; createdAt: string }
export interface QuizSetDetail extends QuizSet { questions: Question[] }
export interface Category { id: number; name: string }
export interface CursorPage<T> { items: T[]; nextCursor: number | null; hasMore: boolean }
export interface QuizInput { title: string; description: string; categoryId: number | null; isPublic: boolean }
export type QuestionInput = Omit<Question, 'id' | 'userId' | 'quizSetId' | 'isApproved'>;
export interface StudyAnswer { questionId: number; attemptNo: number; sequence: number; chosenOptionKey: string | null; chosenOptionKeys?: string[]; timeSpentSeconds: number | null; outcome?: FlashcardOutcome }
export interface FinishPayload { clientKey: string; mode: LearningMode; quizSetId: number | null; startedAt: string; answers: StudyAnswer[] }
export interface SessionResult { sessionId: number; clientKey: string; mode: LearningMode; totalQuestions: number; correctCount: number; accuracy: number; hasObjectiveAccuracy: boolean; objectiveAccuracy: number | null; selfMasteredCount: number | null; selfNotMasteredCount: number | null; durationSeconds: number; wasAlreadyRecorded: boolean }
export interface SessionSnapshot {
  version: 1; ownerId: number; quizSetId: number | null; title: string; mode: LearningMode; clientKey: string; startedAt: string;
  questions: Question[]; queue: number[]; position: number; round: number; phase: 'active' | 'round' | 'completed';
  selections: Record<number, string[]>; attempts: StudyAnswer[]; mastered: number[]; marked: number[]; answerOrder: number[];
  times: Record<number, number>; revealed: boolean; feedback: StudyAnswer | null; deadline: number | null;
  frozen: FinishPayload | null; result: SessionResult | null; completedAt: string | null;
}
