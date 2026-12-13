import axiosClient from './axiosClient';

export type StudySessionMode = 'LEARN' | 'TEST' | 'EXAM' | 'SMART_PRACTICE' | 'FLASHCARD';

// Phase 2A: flashcard self-assessment outcome. Must be omitted (undefined) for
// objective modes — the server derives CORRECT/INCORRECT by grading and rejects
// any client-supplied outcome outside FLASHCARD mode.
export type FlashcardOutcome = 'SELF_MASTERED' | 'SELF_NOT_MASTERED';

export interface StudyAnswerInput {
  questionId: number;
  attemptNo: number;
  sequence?: number;
  chosenOptionKey: string | null;
  chosenOptionKeys?: string[];
  timeSpentSeconds: number | null;
  outcome?: FlashcardOutcome;
}

export interface FinishStudySessionPayload {
  clientKey: string;
  mode: StudySessionMode;
  quizSetId: number | null;
  startedAt: string;
  answers: StudyAnswerInput[];
}

export interface StudySessionResult {
  sessionId: number;
  wasAlreadyRecorded: boolean;
  hasObjectiveAccuracy: boolean;
  objectiveAccuracy: number | null;
  selfMasteredCount: number | null;
  selfNotMasteredCount: number | null;
}

export const studySessionApi = {
  finishSession: async (payload: FinishStudySessionPayload): Promise<void> => {
    await axiosClient.post('/api/study-sessions/finish', payload);
  },
};

/**
 * Fire-and-forget analytics persistence. Never throws into the caller:
 * a tracking failure must not block the result UI or alter the quiz result.
 */
export function trackStudySessionFinish(payload: FinishStudySessionPayload): void {
  persistStudySession(payload).catch((err) => {
    if (import.meta.env.DEV) {
      // eslint-disable-next-line no-console
      console.debug('[analytics] study session persist failed', err);
    }
  });
}

/**
 * Final audit: awaitable persistence for completion-screen navigation.
 * Auth uses an `Authorization: Bearer` header (see axiosClient), so
 * `navigator.sendBeacon` cannot carry credentials — instead, completion
 * buttons await this promise (bounded by the caller's timeout) before
 * navigating, so a finished activity is not lost on immediate navigation.
 * Rejections must still be swallowed by the caller: persistence never blocks UX.
 */
export function persistStudySession(payload: FinishStudySessionPayload): Promise<void> {
  return studySessionApi.finishSession(payload);
}

/** Stable idempotency key per completed session (generate once, reuse on retry). */
export function newStudyClientKey(): string {
  return crypto.randomUUID();
}
