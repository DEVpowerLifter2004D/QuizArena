import { useCallback, useEffect, useRef, useState } from 'react';
import i18n from '@/i18n';
import { normalizeApiError } from '@/shared/api/apiError';
import { isCorrectSelection, questionIssue } from '../components/questions/QuestionRenderer';
import type { FlashcardOutcome, LearningMode, Question, SessionResult, SessionSnapshot, StudyAnswer } from '../types/learn.types';
import { modeDuration } from '../utils/learnRoutes';
import { freezePayload, newClientKey, readSession, removeSession, sessionStorageKey, writeSession } from '../utils/sessionPersistence';

/** A session source. Quiz sets load their approved practice pool; Smart Practice
 *  loads the recommended-question snapshot taken on the setup screen. */
export type SessionLoader = (signal: AbortSignal) => Promise<{ title: string; questions: Question[]; quizSetId: number | null; durationSeconds?: number | null }>;

export function useLearningSession(userId: number, quizSetId: number | null, mode: LearningMode, load: SessionLoader) {
  const storageKey = sessionStorageKey(userId, quizSetId ?? 0, mode);
  const [snapshot, setSnapshot] = useState<SessionSnapshot | null>(() => readSession(storageKey, userId, quizSetId, mode));
  const current = useRef(snapshot); const visit = useRef<{ id: number; at: number } | null>(null);
  const [error, setError] = useState(''); const [loading, setLoading] = useState(!snapshot); const [generation, setGeneration] = useState(0); const [durable, setDurable] = useState(true);
  const commit = useCallback((s: SessionSnapshot) => { current.current = s; setSnapshot(s); setDurable(writeSession(storageKey, s)); }, [storageKey]);
  const flush = useCallback((s: SessionSnapshot): SessionSnapshot => {
    const active = visit.current; if (!active) return s; const now = performance.now(); visit.current = { id: active.id, at: now };
    return { ...s, times: { ...s.times, [active.id]: (s.times[active.id] ?? 0) + Math.max(0, now - active.at) } };
  }, []);
  useEffect(() => {
    const controller = new AbortController(); let active = true;
    if (!current.current) {
      setLoading(true); setError('');
      load(controller.signal).then(source => {
        if (!active) return;
        const questions = source.questions;
        if (!questions.length) throw new Error(i18n.t('No approved questions are available for this session.'));
        if (questions.length > 1000) throw new Error(i18n.t('The session exceeds the supported 1,000-answer limit.'));
        const issue = questions.map(questionIssue).find(Boolean); if (issue) throw new Error(issue);
        if (new Set(questions.map(q => q.id)).size !== questions.length) throw new Error(i18n.t('Duplicate question identities were returned.'));
        const now = Date.now(); const duration = source.durationSeconds !== undefined ? source.durationSeconds : modeDuration(mode, questions.length);
        commit({ version: 1, ownerId: userId, quizSetId: source.quizSetId, title: source.title, mode, clientKey: newClientKey(), startedAt: new Date(now).toISOString(), questions, queue: questions.map(q => q.id), position: 0, round: 1, phase: 'active', selections: {}, attempts: [], mastered: [], marked: [], answerOrder: [], times: {}, revealed: false, feedback: null, deadline: duration === null ? null : now + duration * 1000, frozen: null, result: null, completedAt: null });
      }).catch((e: unknown) => { if (active) setError(e instanceof Error && !('isAxiosError' in e) ? e.message : normalizeApiError(e).message); }).finally(() => { if (active) setLoading(false); });
    }
    return () => { active = false; controller.abort(); };
  }, [userId, quizSetId, mode, generation, commit, load]);
  useEffect(() => {
    const s = current.current; visit.current = s?.phase === 'active' ? { id: s.queue[s.position], at: performance.now() } : null;
    return () => { const value = current.current; if (value?.phase === 'active') { const updated = flush(value); current.current = updated; writeSession(storageKey, updated); } visit.current = null; };
  }, [snapshot?.queue, snapshot?.position, snapshot?.phase, storageKey, flush]);
  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => { const s = current.current; if (s && !s.result) { const value = s.phase === 'active' ? flush(s) : s; current.current = value; writeSession(storageKey, value); e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', beforeUnload); return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [flush, storageKey]);
  const finish = useCallback(() => {
    let s = current.current; if (!s || s.frozen || s.result) return;
    s = flush(s);
    let attempts = s.attempts;
    if (s.mode === 'TEST' || s.mode === 'EXAM') {
      const order = [...s.answerOrder, ...s.questions.map(q => q.id).filter(id => !s!.answerOrder.includes(id))];
      attempts = order.map((id, i) => { const keys = [...(s!.selections[id] ?? [])].sort(); return { questionId: id, attemptNo: 1, sequence: i + 1, chosenOptionKey: keys[0] ?? null, chosenOptionKeys: keys, timeSpentSeconds: Math.floor((s!.times[id] ?? 0) / 1000) }; });
    }
    if (!attempts.length) return;
    const frozen = freezePayload({ clientKey: s.clientKey, mode: s.mode, quizSetId: s.quizSetId, startedAt: s.startedAt, answers: attempts });
    visit.current = null; commit({ ...s, phase: 'completed', attempts: frozen.answers, frozen, feedback: null, completedAt: new Date().toISOString() });
  }, [commit, flush]);
  const choose = (keys: string[]) => { const s = current.current; if (!s || s.phase !== 'active' || s.frozen || s.feedback) return; const id = s.queue[s.position]; commit({ ...s, selections: { ...s.selections, [id]: [...keys] }, answerOrder: s.answerOrder.includes(id) ? s.answerOrder : [...s.answerOrder, id] }); };
  const record = (outcome?: FlashcardOutcome) => {
    let s = current.current; if (!s || s.phase !== 'active' || s.frozen || s.feedback || s.attempts.length >= 1000 || (s.mode === 'FLASHCARD' && (!s.revealed || !outcome))) return;
    s = flush(s); const id = s.queue[s.position]; const question = s.questions.find(q => q.id === id)!; const keys = s.mode === 'FLASHCARD' ? [] : [...(s.selections[id] ?? [])].sort();
    if (s.mode !== 'FLASHCARD' && !keys.length) return;
    const answer: StudyAnswer = { questionId: id, attemptNo: s.attempts.filter(a => a.questionId === id).length + 1, sequence: s.attempts.length + 1, chosenOptionKey: keys[0] ?? null, ...(s.mode === 'FLASHCARD' ? { outcome } : { chosenOptionKeys: keys }), timeSpentSeconds: Math.floor((s.times[id] ?? 0) / 1000) };
    const understood = s.mode === 'FLASHCARD' ? outcome === 'SELF_MASTERED' : isCorrectSelection(question, keys);
    commit({ ...s, attempts: [...s.attempts, answer], feedback: answer, times: { ...s.times, [id]: 0 }, mastered: understood && !s.mastered.includes(id) ? [...s.mastered, id] : s.mastered });
    visit.current = { id, at: performance.now() };
  };
  const next = () => {
    const s = current.current; if (!s || s.phase !== 'active' || !s.feedback || s.frozen) return;
    if (s.position < s.queue.length - 1) { commit({ ...s, position: s.position + 1, feedback: null, revealed: false }); return; }
    if (s.mastered.length === s.questions.length) { finish(); return; }
    commit({ ...s, phase: 'round', feedback: null, revealed: false });
  };
  const retryRound = () => { const s = current.current; if (!s || s.phase !== 'round' || s.frozen || s.attempts.length >= 1000) return; const queue = s.questions.filter(q => !s.mastered.includes(q.id)).map(q => q.id); const selections = { ...s.selections }; for (const id of queue) delete selections[id]; commit({ ...s, queue, position: 0, round: s.round + 1, phase: 'active', selections, feedback: null, revealed: false }); };
  const jump = (position: number) => { const s = current.current; if (!s || s.phase !== 'active' || s.frozen || !['TEST', 'EXAM'].includes(s.mode) || position < 0 || position >= s.queue.length) return; commit({ ...flush(s), position }); };
  const flag = () => { const s = current.current; if (!s || s.frozen) return; const id = s.queue[s.position]; commit({ ...s, marked: s.marked.includes(id) ? s.marked.filter(v => v !== id) : [...s.marked, id] }); };
  const reveal = () => { const s = current.current; if (s?.phase === 'active' && s.mode === 'FLASHCARD' && !s.frozen && !s.feedback) commit({ ...s, revealed: !s.revealed }); };
  const accept = useCallback((result: SessionResult) => { const s = current.current; if (s?.frozen && s.clientKey === result.clientKey) commit({ ...s, result }); }, [commit]);
  const abandon = () => { removeSession(storageKey); current.current = null; visit.current = null; setSnapshot(null); };
  const restart = () => { abandon(); setError(''); setLoading(true); setGeneration(n => n + 1); };
  return { snapshot, loading, error, durable, finish, choose, record, next, retryRound, jump, flag, reveal, accept, abandon, restart, retryLoad: () => setGeneration(n => n + 1) };
}
