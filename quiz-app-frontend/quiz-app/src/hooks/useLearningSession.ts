import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';
import { persistStudySession, newStudyClientKey, type FinishStudySessionPayload, type StudyAnswerInput, type StudySessionMode } from '../api/studySessionApi';
import { learningError } from '../api/learningApi';

type Answer = Omit<StudyAnswerInput, 'attemptNo' | 'sequence'>;
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

/** A finalized payload/key is immutable; failures retain it and success alone marks persistence. */
export function useLearningSession(mode: StudySessionMode, quizSetId: number) {
  const userId = useSelector((state: RootState) => state.auth.user?.id);
  const draftKey = `quizarena.pending-session:${userId ?? 'anonymous'}:${mode}:${quizSetId}`;
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [error, setError] = useState('');
  const answers = useRef<StudyAnswerInput[]>([]);
  const frozen = useRef<FinishStudySessionPayload | null>(null);
  const pending = useRef<Promise<boolean> | null>(null);
  const saved = useRef(false);
  const dirty = useRef(false);
  const startedAt = useRef(new Date().toISOString());
  const epoch = useRef(0);
  const recovering = useRef(false);

  useEffect(() => {
    epoch.current++;
    answers.current = []; frozen.current = null; pending.current = null;
    saved.current = false; dirty.current = false; startedAt.current = new Date().toISOString();
    setStatus('idle'); setError('');
    recovering.current = false;
    try {
      const raw = sessionStorage.getItem(draftKey);
      if (raw) {
        const previous = JSON.parse(raw) as FinishStudySessionPayload;
        if (previous.mode === mode && previous.quizSetId === quizSetId && previous.clientKey && previous.answers?.length) {
          frozen.current = previous; dirty.current = true; recovering.current = true;
          setStatus('error'); setError('Phiên trước chưa xác nhận lưu. Gửi lại cùng yêu cầu trước khi bắt đầu phiên mới.');
        }
      }
    } catch { /* Storage may be disabled; normal in-page retry remains available. */ }
  }, [mode, quizSetId, draftKey]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty.current && !saved.current) { event.preventDefault(); event.returnValue = ''; }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const record = useCallback((answer: Answer) => {
    if (frozen.current) return;
    const attemptNo = answers.current.filter(a => a.questionId === answer.questionId).length + 1;
    answers.current.push({ ...answer, chosenOptionKeys: answer.chosenOptionKeys ? [...answer.chosenOptionKeys] : undefined,
      attemptNo, sequence: answers.current.length + 1 });
    dirty.current = true;
    setStatus('idle');
  }, []);

  const finish = useCallback((finalAnswers?: StudyAnswerInput[]): Promise<boolean> => {
    if (saved.current) return Promise.resolve(true);
    if (pending.current) return pending.current;
    if (!frozen.current) {
      const list = finalAnswers ?? answers.current;
      if (list.length === 0) return Promise.resolve(true);
      frozen.current = JSON.parse(JSON.stringify({ clientKey: newStudyClientKey(), mode, quizSetId,
        startedAt: startedAt.current, answers: list })) as FinishStudySessionPayload;
      dirty.current = true;
      try { sessionStorage.setItem(draftKey, JSON.stringify(frozen.current)); } catch { /* In-page retry still retains the payload. */ }
    }
    const generation = epoch.current;
    const payload = frozen.current;
    setStatus('saving'); setError('');
    const operation = persistStudySession(payload).then(() => {
      try {
        const stored = sessionStorage.getItem(draftKey);
        if (stored && (JSON.parse(stored) as FinishStudySessionPayload).clientKey === payload.clientKey)
          sessionStorage.removeItem(draftKey);
      } catch { /* A replay is harmless if storage is unavailable. */ }
      if (generation === epoch.current) {
        saved.current = true; setStatus('saved');
        if (recovering.current) {
          recovering.current = false; frozen.current = null; answers.current = [];
          saved.current = false; dirty.current = false; startedAt.current = new Date().toISOString();
        }
      }
      return true;
    }).catch((reason: unknown) => {
      if (generation === epoch.current) { setError(learningError(reason)); setStatus('error'); }
      return false;
    }).finally(() => { if (generation === epoch.current) pending.current = null; });
    pending.current = operation;
    return operation;
  }, [mode, quizSetId, draftKey]);

  const startNew = () => {
    if (dirty.current && !saved.current) return false;
    epoch.current++; answers.current = []; frozen.current = null; pending.current = null;
    saved.current = false; dirty.current = false; startedAt.current = new Date().toISOString();
    setStatus('idle'); setError(''); return true;
  };
  return { record, finish, startNew, status, error, isFinalized: frozen.current !== null,
    markDirty: () => { dirty.current = true; },
    leave: async (go: () => void, finalAnswers?: StudyAnswerInput[]) => { if (await finish(finalAnswers)) go(); } };
}
