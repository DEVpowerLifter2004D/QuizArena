import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/features/auth/store/hooks';
import { LearningLayout } from '@/layouts/LearningLayout/LearningLayout';
import { Mascot } from '@/shared/components/ui/Mascot';
import { useLearnOwner } from '../hooks/useLearnResource';
import { useSrsReviewSession } from '../hooks/useSrsReviewSession';
import { LearnEmpty, LearnError, LearnLoading } from '../components/LearnStates';
import { LearnDialog } from '../components/dialogs/LearnDialog';
import { QuestionRenderer } from '../components/questions/QuestionRenderer';
import type { SrsRating } from '../types/hub.types';
import type { PendingReview } from '../utils/reviewPendingStore';
import { learnRoutes } from '../utils/learnRoutes';
import { dueLabel, difficultyLabel, durationLabel, formatDateTime, ratingLabel } from '../utils/hubFormat';
import styles from '../styles/Learn.module.css';

const RATINGS: readonly { rating: SrsRating; hint: string }[] = [
  { rating: 'AGAIN', hint: 'Forgot' },
  { rating: 'HARD', hint: 'With effort' },
  { rating: 'GOOD', hint: 'Remembered' },
  { rating: 'EASY', hint: 'Very easy' },
];

export function ReviewSessionPage() {
  const owner = useLearnOwner();
  const userId = useAppSelector(state => state.auth.user?.id);
  if (!userId) return <div className={`${styles.learn} ${styles.sessionContent}`}><LearnEmpty title="Sign in to review.">Daily Review belongs to your own account.</LearnEmpty><Link to={learnRoutes.review}>Back to Daily Review</Link></div>;
  return <ReviewWorkspace key={owner} owner={owner} />;
}

function PendingPanel({ items, busy, onRetry, onDiscard }: { items: PendingReview[]; busy: boolean; onRetry: (item: PendingReview) => void; onDiscard: (questionId: number) => void }) {
  return <section className={styles.panel} aria-labelledby="unconfirmed-title">
    <div><h2 id="unconfirmed-title">Unconfirmed reviews</h2><p className={styles.muted}>These requests were sent but no response arrived. A retry reuses the original key and rating, so a saved review is replayed instead of counted twice.</p></div>
    <ul className={styles.dataList}>{items.map(item => <li key={item.questionId} className={styles.dataRow}>
      <div><strong>Question #{item.questionId}</strong><p className={styles.small}>Rating {ratingLabel(item.rating)} · sent {formatDateTime(item.createdAt)}{item.lastError ? ` · ${item.lastError}` : ''}</p></div>
      <div className={styles.actions}>
        <button type="button" className={styles.secondary} disabled={busy} onClick={() => onRetry(item)}>Retry with the same key</button>
        <button type="button" className={styles.textLink} disabled={busy} onClick={() => onDiscard(item.questionId)}>Discard local record</button>
      </div>
    </li>)}</ul>
    <p className={styles.small}>Discarding only removes the local record. It does not undo a review the server already saved.</p>
  </section>;
}

function ReviewWorkspace({ owner }: { owner: string }) {
  const navigate = useNavigate();
  const session = useSrsReviewSession(owner);
  const [exitOpen, setExitOpen] = useState(false);
  const [selfCheck, setSelfCheck] = useState<string[]>([]);
  useEffect(() => { setSelfCheck([]); }, [session.current?.questionId]);
  const total = session.cards.length;
  const duration = session.finishedAt ? Math.max(0, Math.round((session.finishedAt - session.startedAt) / 1000)) : 0;

  if (session.phase === 'loading') return <div className={`${styles.learn} ${styles.sessionContent}`}><LearnLoading label="Preparing your due reviews…" /></div>;
  if (session.phase === 'error') return <div className={`${styles.learn} ${styles.sessionContent}`}><LearnError message={session.error || 'Your review queue could not be loaded.'} retry={session.reload} /><Link to={learnRoutes.review}>Back to Daily Review</Link></div>;
  if (session.phase === 'empty') return <div className={`${styles.learn} ${styles.sessionContent}`}><LearnEmpty title="No cards are due.">Nothing needs review right now. Explore quizzes to add fresh knowledge.</LearnEmpty><div className={styles.actions}><Link className={styles.primary} to={learnRoutes.library}>Explore quizzes</Link><Link className={styles.secondary} to={learnRoutes.review}>Back to Daily Review</Link></div></div>;

  if (session.phase === 'completed') {
    const counts = RATINGS.map(item => ({ rating: item.rating, count: session.records.filter(record => record.rating === item.rating).length }));
    const unique = new Set(session.records.map(record => record.questionId)).size;
    return <div className={`${styles.learn} ${styles.sessionContent}`}><div className={styles.results}>
      <section className={styles.resultHero}><div><p className={styles.eyebrow}>DAILY REVIEW · SESSION COMPLETE</p><h1>Knowledge, held a little longer.</h1><p>Every confirmed rating was saved as its own review event. The server owns the next review date.</p></div><Mascot mascotId="memo" className={styles.resultMascot} /></section>
      <div className={styles.persistence} role="status" data-status={session.unconfirmed.length ? 'error' : session.records.length ? 'saved' : 'idle'}>
        {session.records.length > 0 && <><strong>Reviews saved to your learning history.</strong><span>{unique} question{unique === 1 ? '' : 's'} · {session.records.length} confirmed review action{session.records.length === 1 ? '' : 's'}</span></>}
        {session.records.length === 0 && <><strong>No review action was confirmed.</strong><span>Nothing is counted as reviewed on this screen.</span></>}
        {session.unconfirmed.length > 0 && <span>{session.unconfirmed.length} review action{session.unconfirmed.length === 1 ? '' : 's'} not confirmed. The server may already have saved them.</span>}
      </div>
      <div className={styles.resultGrid}>
        <div className={styles.resultStat}><span>Cards reviewed</span><strong>{unique}</strong></div>
        <div className={styles.resultStat}><span>Session duration</span><strong>{durationLabel(duration)}</strong></div>
        {counts.map(item => <div key={item.rating} className={styles.resultStat} data-tone={item.rating.toLowerCase()}><span>{ratingLabel(item.rating)}</span><strong>{item.count}</strong></div>)}
      </div>
      {session.unconfirmed.length > 0 && <PendingPanel items={session.unconfirmed} busy={session.busy} onRetry={session.retryPending} onDiscard={session.discardPending} />}
      <div className={styles.actions}>
        <Link className={styles.primary} to={learnRoutes.review}>Back to Daily Review</Link>
        <Link className={styles.secondary} to={`${learnRoutes.review}?tab=history`}>View Review History</Link>
        {session.remaining !== null && session.remaining > 0 && <button type="button" className={styles.secondary} onClick={session.restart}>Review remaining due cards ({session.remaining})</button>}
        <Link className={styles.textLink} to="/home">Back to Home</Link>
      </div>
    </div></div>;
  }

  const card = session.current;
  if (!card) return <div className={`${styles.learn} ${styles.sessionContent}`}><LearnError message="This review card is no longer available." retry={session.reload} /></div>;
  const pendingForCard = session.unconfirmed.find(item => item.questionId === card.questionId) ?? null;
  const canRate = Boolean(session.question) && session.revealed && !session.busy && !pendingForCard;
  const reviewed = new Set(session.records.map(record => record.questionId)).size;
  return <LearningLayout title="Daily Review" label="Daily Review" timer={null} onExit={() => setExitOpen(true)}>
    <div className={styles.reviewStage}>
      <div className={styles.sessionProgress}>
        <div className={styles.progressMeta}>
          <span>Card {session.index + 1} of {total}</span>
          <span>{reviewed} reviewed</span>
        </div>
        <progress max={total} value={reviewed} aria-label={`${reviewed} of ${total} reviews confirmed`} />
      </div>
      {session.unconfirmed.some(item => item.questionId !== card.questionId) && <PendingPanel items={session.unconfirmed.filter(item => item.questionId !== card.questionId)} busy={session.busy} onRetry={session.retryPending} onDiscard={session.discardPending} />}
      <div className={styles.flashcardStack}>
        <section className={styles.flashcard} aria-label="Daily Review card">
          <div className={styles.reviewCardTop}>
            <p className={styles.eyebrow}>{session.revealed ? 'ANSWER SIDE' : 'QUESTION SIDE'}</p>
            <div className={styles.chips}>
              {card.categoryName && <span>{card.categoryName}</span>}
              <span>{difficultyLabel(card.difficulty)} difficulty</span>
              <span>{card.isOverdue ? 'Overdue' : 'Due now'}</span>
            </div>
          </div>
          {(session.questionLoading || session.questionError) && <h1>{card.questionText}</h1>}
          {session.questionLoading && <LearnLoading label="Loading the full question…" />}
          {!session.questionLoading && session.questionError && <>
            <LearnError message={`The full question could not be loaded. Ratings stay locked because the answer cannot be shown. ${session.questionError}`} retry={session.retryQuestion} />
            <div className={styles.actions}><button type="button" className={styles.secondary} onClick={session.skipCard}>Skip this card without rating</button><button type="button" className={styles.textLink} onClick={() => setExitOpen(true)}>Leave Daily Review</button></div>
          </>}
          {!session.questionLoading && !session.questionError && session.question && <>
            <QuestionRenderer question={session.question} selected={selfCheck} onChange={setSelfCheck} reveal={session.revealed} readOnly={session.revealed} />
            {session.revealed
              ? <div className={styles.actions}><button type="button" className={styles.textLink} onClick={session.hide}>Hide answer</button></div>
              : <button type="button" className={styles.primary} onClick={session.reveal}>Reveal answer</button>}
          </>}
          <p className={styles.small}>{dueLabel(card.nextReviewAt, card.isOverdue)}</p>
        </section>
      </div>

      {pendingForCard && <div className={styles.notice}>
        An earlier rating for this card was not confirmed. It may already be saved. Retry the same request before rating again.{pendingForCard.lastError ? ` ${pendingForCard.lastError}` : ''}
        <div className={styles.actions}><button type="button" className={styles.secondary} disabled={session.busy} onClick={session.retry}>Retry the same review</button><button type="button" className={styles.textLink} disabled={session.busy} onClick={() => session.discardPending(card.questionId)}>Discard local record</button></div>
      </div>}
      {session.error && !pendingForCard && <LearnError message={session.error} />}

      {session.revealed && session.question
        ? <section className={styles.ratingSection} aria-labelledby="review-rating-title">
          <h2 id="review-rating-title">How well did you remember?</h2>
          <div className={styles.ratingBar} role="group" aria-label="Rate your recall">
            {RATINGS.map(item => <button key={item.rating} type="button" className={styles.ratingButton} data-rating={item.rating}
              disabled={!canRate} onClick={() => session.rate(item.rating)} title={`${ratingLabel(item.rating)} — ${item.hint}`} aria-describedby="review-rating-title">
              <strong>{ratingLabel(item.rating)}</strong><span>{item.hint}</span>
            </button>)}
          </div>
          {!canRate && !session.busy && pendingForCard && <p className={styles.small} role="status">Rating stays locked until the earlier request is confirmed.</p>}
          {session.busy && <p className={styles.small} role="status">Saving this review…</p>}
        </section>
        : <p className={`${styles.small} ${styles.ratingHint}`}>Reveal the answer to rate your recall.</p>}

    </div>

    {exitOpen && <LearnDialog title="Leave Daily Review?" onClose={() => setExitOpen(false)}>
      <p className={styles.body}>{session.records.length} review{session.records.length === 1 ? '' : 's'} confirmed so far.{session.unconfirmed.length > 0 ? ` ${session.unconfirmed.length} request${session.unconfirmed.length === 1 ? '' : 's'} not confirmed; they stay available for retry.` : ''} Unsent cards stay due.</p>
      <div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => setExitOpen(false)}>Keep reviewing</button><button type="button" className={styles.danger} onClick={() => navigate(learnRoutes.review)}>Leave Daily Review</button></div>
    </LearnDialog>}
  </LearningLayout>;
}
