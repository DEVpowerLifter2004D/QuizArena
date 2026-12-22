import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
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
  const { t } = useTranslation();
  const owner = useLearnOwner();
  const userId = useAppSelector(state => state.auth.user?.id);
  if (!userId) return <div className={`${styles.learn} ${styles.sessionContent}`}><LearnEmpty title={t('Sign in to review.')}>{t('Daily Review belongs to your own account.')}</LearnEmpty><Link to={learnRoutes.review}>{t('Back to Daily Review')}</Link></div>;
  return <ReviewWorkspace key={owner} owner={owner} />;
}

function PendingPanel({ items, busy, onRetry, onDiscard }: { items: PendingReview[]; busy: boolean; onRetry: (item: PendingReview) => void; onDiscard: (questionId: number) => void }) {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  return <section className={styles.panel} aria-labelledby="unconfirmed-title">
    <div><h2 id="unconfirmed-title">{t('Unconfirmed reviews')}</h2><p className={styles.muted}>{t('These requests were sent but no response arrived. A retry reuses the original key and rating, so a saved review is replayed instead of counted twice.')}</p></div>
    <ul className={styles.dataList}>{items.map(item => <li key={item.questionId} className={styles.dataRow}>
      <div><strong>{t('Question #{{id}}', { id: item.questionId })}</strong><p className={styles.small}>{t('Rating {{rating}} · sent {{date}}', { rating: ratingLabel(item.rating), date: formatDateTime(item.createdAt) })}{item.lastError ? ` · ${localize(item.lastError)}` : ''}</p></div>
      <div className={styles.actions}>
        <button type="button" className={styles.secondary} disabled={busy} onClick={() => onRetry(item)}>{t('Retry with the same key')}</button>
        <button type="button" className={styles.textLink} disabled={busy} onClick={() => onDiscard(item.questionId)}>{t('Discard local record')}</button>
      </div>
    </li>)}</ul>
    <p className={styles.small}>{t('Discarding only removes the local record. It does not undo a review the server already saved.')}</p>
  </section>;
}

function ReviewWorkspace({ owner }: { owner: string }) {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  const navigate = useNavigate();
  const session = useSrsReviewSession(owner);
  const [exitOpen, setExitOpen] = useState(false);
  const [selfCheck, setSelfCheck] = useState<string[]>([]);
  useEffect(() => { setSelfCheck([]); }, [session.current?.questionId]);
  const total = session.cards.length;
  const duration = session.finishedAt ? Math.max(0, Math.round((session.finishedAt - session.startedAt) / 1000)) : 0;

  if (session.phase === 'loading') return <div className={`${styles.learn} ${styles.sessionContent}`}><LearnLoading label={t('Preparing your due reviews…')} /></div>;
  if (session.phase === 'error') return <div className={`${styles.learn} ${styles.sessionContent}`}><LearnError message={session.error || t('Your review queue could not be loaded.')} retry={session.reload} /><Link to={learnRoutes.review}>{t('Back to Daily Review')}</Link></div>;
  if (session.phase === 'empty') return <div className={`${styles.learn} ${styles.sessionContent}`}><LearnEmpty title={t('No cards are due.')}>{t('Nothing needs review right now. Explore quizzes to add fresh knowledge.')}</LearnEmpty><div className={styles.actions}><Link className={styles.primary} to={learnRoutes.library}>{t('Explore quizzes')}</Link><Link className={styles.secondary} to={learnRoutes.review}>{t('Back to Daily Review')}</Link></div></div>;

  if (session.phase === 'completed') {
    const counts = RATINGS.map(item => ({ rating: item.rating, count: session.records.filter(record => record.rating === item.rating).length }));
    const unique = new Set(session.records.map(record => record.questionId)).size;
    return <div className={`${styles.learn} ${styles.sessionContent}`}><div className={styles.results}>
      <section className={styles.resultHero}><div><p className={styles.eyebrow}>{t('DAILY REVIEW · SESSION COMPLETE')}</p><h1>{t('Knowledge, held a little longer.')}</h1><p>{t('Every confirmed rating was saved as its own review event. The server owns the next review date.')}</p></div><Mascot mascotId="memo" className={styles.resultMascot} /></section>
      <div className={styles.persistence} role="status" data-status={session.unconfirmed.length ? 'error' : session.records.length ? 'saved' : 'idle'}>
        {session.records.length > 0 && <><strong>{t('Reviews saved to your learning history.')}</strong><span>{t('count.question', { count: unique })} · {t('learn.confirmedReviews', { count: session.records.length })}</span></>}
        {session.records.length === 0 && <><strong>{t('No review action was confirmed.')}</strong><span>{t('Nothing is counted as reviewed on this screen.')}</span></>}
        {session.unconfirmed.length > 0 && <span>{t('learn.unconfirmedActions', { count: session.unconfirmed.length })}</span>}
      </div>
      <div className={styles.resultGrid}>
        <div className={styles.resultStat}><span>{t('Cards reviewed')}</span><strong>{unique}</strong></div>
        <div className={styles.resultStat}><span>{t('Session duration')}</span><strong>{durationLabel(duration)}</strong></div>
        {counts.map(item => <div key={item.rating} className={styles.resultStat} data-tone={item.rating.toLowerCase()}><span>{ratingLabel(item.rating)}</span><strong>{item.count}</strong></div>)}
      </div>
      {session.unconfirmed.length > 0 && <PendingPanel items={session.unconfirmed} busy={session.busy} onRetry={session.retryPending} onDiscard={session.discardPending} />}
      <div className={styles.actions}>
        <Link className={styles.primary} to={learnRoutes.review}>{t('Back to Daily Review')}</Link>
        <Link className={styles.secondary} to={`${learnRoutes.review}?tab=history`}>{t('View Review History')}</Link>
        {session.remaining !== null && session.remaining > 0 && <button type="button" className={styles.secondary} onClick={session.restart}>{t('Review remaining due cards ({{remaining}})', { remaining: session.remaining })}</button>}
        <Link className={styles.textLink} to="/home">{t('Back to Home')}</Link>
      </div>
    </div></div>;
  }

  const card = session.current;
  if (!card) return <div className={`${styles.learn} ${styles.sessionContent}`}><LearnError message={t('This review card is no longer available.')} retry={session.reload} /></div>;
  const pendingForCard = session.unconfirmed.find(item => item.questionId === card.questionId) ?? null;
  const canRate = Boolean(session.question) && session.revealed && !session.busy && !pendingForCard;
  const reviewed = new Set(session.records.map(record => record.questionId)).size;
  return <LearningLayout title={t('Daily Review')} label={t('Daily Review')} timer={null} onExit={() => setExitOpen(true)}>
    <div className={styles.reviewStage}>
      <div className={styles.sessionProgress}>
        <div className={styles.progressMeta}>
          <span>{t('Card {{current}} of {{total}}', { current: session.index + 1, total })}</span>
          <span>{t('{{reviewed}} reviewed', { reviewed })}</span>
        </div>
        <progress max={total} value={reviewed} aria-label={t('{{reviewed}} of {{total}} reviews confirmed', { reviewed, total })} />
      </div>
      {session.unconfirmed.some(item => item.questionId !== card.questionId) && <PendingPanel items={session.unconfirmed.filter(item => item.questionId !== card.questionId)} busy={session.busy} onRetry={session.retryPending} onDiscard={session.discardPending} />}
      <div className={styles.flashcardStack}>
        <section className={styles.flashcard} aria-label={t('Daily Review card')}>
          <div className={styles.reviewCardTop}>
            <p className={styles.eyebrow}>{session.revealed ? t('ANSWER SIDE') : t('QUESTION SIDE')}</p>
            <div className={styles.chips}>
              {card.categoryName && <span>{card.categoryName}</span>}
              <span>{t('{{level}} difficulty', { level: difficultyLabel(card.difficulty) })}</span>
              <span>{card.isOverdue ? t('Overdue') : t('Due now')}</span>
            </div>
          </div>
          {(session.questionLoading || session.questionError) && <h1>{card.questionText}</h1>}
          {session.questionLoading && <LearnLoading label={t('Loading the full question…')} />}
          {!session.questionLoading && session.questionError && <>
            <LearnError message={t('The full question could not be loaded. Ratings stay locked because the answer cannot be shown. {{error}}', { error: localize(session.questionError) })} retry={session.retryQuestion} />
            <div className={styles.actions}><button type="button" className={styles.secondary} onClick={session.skipCard}>{t('Skip this card without rating')}</button><button type="button" className={styles.textLink} onClick={() => setExitOpen(true)}>{t('Leave Daily Review')}</button></div>
          </>}
          {!session.questionLoading && !session.questionError && session.question && <>
            <QuestionRenderer question={session.question} selected={selfCheck} onChange={setSelfCheck} reveal={session.revealed} readOnly={session.revealed} />
            {session.revealed
              ? <div className={styles.actions}><button type="button" className={styles.textLink} onClick={session.hide}>{t('Hide answer')}</button></div>
              : <button type="button" className={styles.primary} onClick={session.reveal}>{t('Reveal answer')}</button>}
          </>}
          <p className={styles.small}>{dueLabel(card.nextReviewAt, card.isOverdue)}</p>
        </section>
      </div>

      {pendingForCard && <div className={styles.notice}>
        {t('An earlier rating for this card was not confirmed. It may already be saved. Retry the same request before rating again.')}{pendingForCard.lastError ? ` ${pendingForCard.lastError}` : ''}
        <div className={styles.actions}><button type="button" className={styles.secondary} disabled={session.busy} onClick={session.retry}>{t('Retry the same review')}</button><button type="button" className={styles.textLink} disabled={session.busy} onClick={() => session.discardPending(card.questionId)}>{t('Discard local record')}</button></div>
      </div>}
      {session.error && !pendingForCard && <LearnError message={session.error} />}

      {session.revealed && session.question
        ? <section className={styles.ratingSection} aria-labelledby="review-rating-title">
          <h2 id="review-rating-title">{t('How well did you remember?')}</h2>
          <div className={styles.ratingBar} role="group" aria-label={t('Rate your recall')}>
            {RATINGS.map(item => <button key={item.rating} type="button" className={styles.ratingButton} data-rating={item.rating}
              disabled={!canRate} onClick={() => session.rate(item.rating)} title={t('{{rating}} — {{hint}}', { rating: ratingLabel(item.rating), hint: t(item.hint) })} aria-describedby="review-rating-title">
              <strong>{ratingLabel(item.rating)}</strong><span>{t(item.hint)}</span>
            </button>)}
          </div>
          {!canRate && !session.busy && pendingForCard && <p className={styles.small} role="status">{t('Rating stays locked until the earlier request is confirmed.')}</p>}
          {session.busy && <p className={styles.small} role="status">{t('Saving this review…')}</p>}
        </section>
        : <p className={`${styles.small} ${styles.ratingHint}`}>{t('Reveal the answer to rate your recall.')}</p>}

    </div>

    {exitOpen && <LearnDialog title={t('Leave Daily Review?')} onClose={() => setExitOpen(false)}>
      <p className={styles.body}>{t('learn.confirmedSoFar', { count: session.records.length })}{session.unconfirmed.length > 0 ? ` ${t('learn.requestsPending', { count: session.unconfirmed.length })}` : ''} {t('Unsent cards stay due.')}</p>
      <div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => setExitOpen(false)}>{t('Keep reviewing')}</button><button type="button" className={styles.danger} onClick={() => navigate(learnRoutes.review)}>{t('Leave Daily Review')}</button></div>
    </LearnDialog>}
  </LearningLayout>;
}
