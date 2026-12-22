import { useCallback, useEffect, useRef, useState } from 'react';
import i18n from '@/i18n';
import { normalizeApiError } from '@/shared/api/apiError';
import { hubApi } from '../api/hub.api';
import { questionIssue } from '../components/questions/QuestionRenderer';
import type { Question } from '../types/learn.types';
import type { SrsDueReview, SrsRating } from '../types/hub.types';
import { newClientKey } from '../utils/sessionPersistence';
import { notifyDueReviewChanged } from './useDueReviewCount';
import { readPendingReviews, removePendingReview, upsertPendingReview } from '../utils/reviewPendingStore';
import type { PendingReview } from '../utils/reviewPendingStore';

export interface ReviewRecord { questionId: number; rating: SrsRating; nextReviewAt: string; interval: number; reviewedAt: string }

/** Daily Review session.
 *  - One logical SRS review per card, with a frozen idempotency key + payload.
 *  - A card may only be rated after its full question content loaded and the
 *    answer was revealed.
 *  - Unacknowledged submissions are kept (owner-scoped) so a retry reuses the
 *    same key instead of creating a second review. */
export function useSrsReviewSession(owner: string, batchSize = 20) {
  const [phase, setPhase] = useState<'loading' | 'error' | 'active' | 'empty' | 'completed'>('loading');
  const [error, setError] = useState('');
  const [cards, setCards] = useState<SrsDueReview[]>([]);
  const [index, setIndex] = useState(0);
  const [records, setRecords] = useState<ReviewRecord[]>([]);
  const [unconfirmed, setUnconfirmed] = useState<PendingReview[]>(() => readPendingReviews(owner));
  const [saving, setSaving] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [questionError, setQuestionError] = useState('');
  const [questionLoading, setQuestionLoading] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [questionAttempt, setQuestionAttempt] = useState(0);
  const [batchAttempt, setBatchAttempt] = useState(0);
  const busy = useRef(false); const alive = useRef(true);
  const indexRef = useRef(0); const cardsRef = useRef<SrsDueReview[]>([]);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const finish = useCallback(async () => {
    setPhase('completed'); setFinishedAt(Date.now());
    try {
      const stats = await hubApi.srsStatistics();
      if (alive.current) setRemaining(stats.totalDue);
    } catch { if (alive.current) setRemaining(null); }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setPhase('loading'); setError('');
    setCards([]); setIndex(0); indexRef.current = 0; cardsRef.current = [];
    setRecords([]); setRemaining(null); setFinishedAt(null); setStartedAt(Date.now());
    setQuestion(null); setQuestionError(''); setRevealed(false);
    setUnconfirmed(readPendingReviews(owner));
    busy.current = false; setSaving(false);
    hubApi.srsDue(1, batchSize, controller.signal).then(page => {
      if (!alive.current) return;
      const seen = new Set<number>();
      const items = page.items.filter(item => { if (seen.has(item.questionId)) return false; seen.add(item.questionId); return true; });
      cardsRef.current = items; setCards(items);
      setPhase(items.length ? 'active' : 'empty');
    }).catch((e: unknown) => {
      if (!alive.current || controller.signal.aborted) return;
      setError(normalizeApiError(e).message); setPhase('error');
    });
    return () => { controller.abort(); };
  }, [owner, batchSize, batchAttempt]);

  const currentId = cards[index]?.questionId ?? null;

  useEffect(() => {
    setQuestion(null); setQuestionError(''); setRevealed(false);
    if (currentId === null) { setQuestionLoading(false); return; }
    const controller = new AbortController(); let active = true;
    setQuestionLoading(true);
    hubApi.srsQuestion(currentId, controller.signal).then(full => {
      if (!active) return;
      const issue = full.id !== currentId ? 'The review question does not match this card.' : questionIssue(full);
      if (issue) { setQuestionError(issue); return; }
      setQuestion(full);
    }).catch((e: unknown) => {
      if (!active || controller.signal.aborted) return;
      setQuestionError(normalizeApiError(e).message);
    }).finally(() => { if (active) setQuestionLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [currentId, questionAttempt]);

  const goNext = useCallback(() => {
    const next = indexRef.current + 1;
    indexRef.current = next;
    setIndex(next);
    if (next >= cardsRef.current.length) void finish();
  }, [finish]);

  const submit = useCallback(async (request: PendingReview, advanceAfter: boolean) => {
    if (busy.current) return;
    busy.current = true; setSaving(true); setError('');
    try {
      const response = await hubApi.srsReview(request.questionId, request.rating, request.key);
      const data = response.data;
      if (!response.success || !data || data.questionId !== request.questionId) throw new Error(i18n.t('The server did not confirm this review.'));
      if (!alive.current) return;
      removePendingReview(owner, request.questionId);
      setUnconfirmed(readPendingReviews(owner));
      setRecords(previous => previous.some(record => record.questionId === request.questionId)
        ? previous
        : [...previous, { questionId: request.questionId, rating: request.rating, nextReviewAt: data.nextReviewAt, interval: data.interval, reviewedAt: data.lastReviewedAt ?? new Date().toISOString() }]);
      notifyDueReviewChanged();
      if (advanceAfter) goNext();
    } catch (e: unknown) {
      const message = e instanceof Error && !('isAxiosError' in e) ? e.message : normalizeApiError(e).message;
      if (alive.current) {
        // The write may or may not have committed. Keep the same key + payload.
        upsertPendingReview(owner, { ...request, lastError: message, createdAt: request.createdAt || new Date().toISOString() });
        setUnconfirmed(readPendingReviews(owner));
        setError(message);
      }
    } finally {
      busy.current = false;
      if (alive.current) setSaving(false);
    }
  }, [goNext, owner]);

  const rate = useCallback((rating: SrsRating) => {
    const card = cardsRef.current[indexRef.current];
    if (busy.current || !card || !question || !revealed) return;
    if (unconfirmed.some(item => item.questionId === card.questionId)) return;
    void submit({ questionId: card.questionId, rating, key: newClientKey(), createdAt: new Date().toISOString(), lastError: '' }, true);
  }, [question, revealed, submit, unconfirmed]);

  const retry = useCallback(() => {
    const card = cardsRef.current[indexRef.current];
    const item = unconfirmed.find(entry => card && entry.questionId === card.questionId);
    if (item) void submit(item, true);
  }, [submit, unconfirmed]);

  const retryPending = useCallback((item: PendingReview) => { void submit(item, false); }, [submit]);

  const discardPending = useCallback((questionId: number) => {
    removePendingReview(owner, questionId);
    setUnconfirmed(readPendingReviews(owner));
  }, [owner]);

  const reveal = useCallback(() => { if (question && !questionError) setRevealed(true); }, [question, questionError]);
  const hide = useCallback(() => setRevealed(false), []);
  const skipCard = useCallback(() => { if (busy.current || !questionError) return; setError(''); goNext(); }, [goNext, questionError]);
  const retryQuestion = useCallback(() => setQuestionAttempt(value => value + 1), []);
  const restart = useCallback(() => setBatchAttempt(value => value + 1), []);
  const reload = useCallback(() => setBatchAttempt(value => value + 1), []);

  return {
    phase, error, cards, index, records, unconfirmed, saving, remaining, startedAt, finishedAt,
    current: cards[index] ?? null, question, questionError, questionLoading, revealed,
    rate, reveal, hide, retry, retryPending, discardPending, skipCard, retryQuestion, restart, reload,
    busy: saving,
  };
}
