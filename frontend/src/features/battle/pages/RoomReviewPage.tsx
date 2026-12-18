import { Component, useCallback, useMemo, useState } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { useResource } from '@/shared/hooks/useResource';
import { QuestionRenderer } from '@/features/learn/components/questions/QuestionRenderer';
import learnStyles from '@/features/learn/styles/Learn.module.css';
import type { Question, QuestionType } from '@/features/learn/types/learn.types';
import { battleApi } from '../api/battle.api';
import { quizLabel } from '../utils/battleFormat';
import type { BattleOption, PlayerAnswerReview } from '../types/battle.types';
import styles from '../styles/Battle.module.css';

type Filter = 'all' | 'correct' | 'incorrect' | 'unanswered';

const FILTERS: ReadonlyArray<{ id: Filter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'correct', label: 'Correct' },
  { id: 'incorrect', label: 'Incorrect' },
  { id: 'unanswered', label: 'Unanswered' },
];

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];
}

function normalizeOptions(value: unknown): BattleOption[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((option): option is Partial<BattleOption> => Boolean(option) && typeof option === 'object')
    .map(option => ({
      id: Number(option.id) || 0,
      key: typeof option.key === 'string' ? option.key : '',
      text: typeof option.text === 'string' ? option.text : '',
      imageUrl: typeof option.imageUrl === 'string' ? option.imageUrl : null,
      displayOrder: Number(option.displayOrder) || 0,
    }))
    .filter(option => option.key.trim().length > 0);
}

/** Runtime DTOs may come from an older backend build. Normalize every field so
 *  a missing optional property can never throw and blank the review page. */
function normalizeReview(raw: PlayerAnswerReview, index: number): PlayerAnswerReview {
  const options = normalizeOptions(raw.allOptions);
  const chosen = asStringArray(raw.chosenOptionKeys);
  const correct = asStringArray(raw.correctOptionKeys);
  const fallbackChosen = typeof raw.chosenOptionKey === 'string' ? raw.chosenOptionKey.trim() : '';
  const fallbackCorrect = typeof raw.correctOptionKey === 'string' ? raw.correctOptionKey.trim() : '';
  const chosenKeys = chosen.length > 0 ? chosen : fallbackChosen ? [fallbackChosen] : [];
  const correctKeys = correct.length > 0 ? correct : fallbackCorrect ? [fallbackCorrect] : [];
  const answered = chosenKeys.length > 0;

  return {
    questionId: Number(raw.questionId) || index + 1,
    questionText: typeof raw.questionText === 'string' && raw.questionText.trim()
      ? raw.questionText
      : 'Question text is not available for this match.',
    questionImageUrl: typeof raw.questionImageUrl === 'string' ? raw.questionImageUrl : null,
    explanationText: typeof raw.explanationText === 'string' ? raw.explanationText : null,
    chosenOptionKey: chosenKeys[0] ?? '',
    chosenOptionText: typeof raw.chosenOptionText === 'string' && raw.chosenOptionText.trim() ? raw.chosenOptionText : '-',
    chosenOptionKeys: chosenKeys.map(key => options.find(option => option.key.toUpperCase() === key.toUpperCase())?.key ?? key),
    correctOptionKey: correctKeys[0] ?? '',
    correctOptionText: typeof raw.correctOptionText === 'string' ? raw.correctOptionText : '',
    correctOptionKeys: correctKeys.map(key => options.find(option => option.key.toUpperCase() === key.toUpperCase())?.key ?? key),
    isCorrect: Boolean(raw.isCorrect),
    answerStatus: typeof raw.answerStatus === 'string' && raw.answerStatus.trim()
      ? raw.answerStatus
      : answered ? 'Answered' : 'Unanswered',
    pointsAwarded: Number.isFinite(raw.pointsAwarded) ? raw.pointsAwarded : 0,
    timeSpent: Number.isFinite(raw.timeSpent) ? raw.timeSpent : 0,
    allOptions: options,
  };
}

function answerIsUnanswered(answer: PlayerAnswerReview): boolean {
  const status = (answer.answerStatus ?? '').toLowerCase();
  return status === 'timeout' || status === 'unanswered'
    || (answer.chosenOptionKeys.length === 0 && !answer.chosenOptionKey);
}

function toReviewQuestion(answer: PlayerAnswerReview): Question {
  const correct = new Set(answer.correctOptionKeys.map(key => key.toUpperCase()));
  const keys = answer.allOptions.map(option => option.key.trim().toUpperCase());
  const trueFalse = keys.length === 2 && keys.every(key => key === 'TRUE' || key === 'FALSE');
  const type: QuestionType = trueFalse ? 'TrueFalse' : correct.size > 1 ? 'MultipleCorrect' : 'MultipleChoice';
  return {
    id: answer.questionId,
    userId: 0,
    quizSetId: null,
    categoryId: null,
    questionText: answer.questionText,
    imageUrl: answer.questionImageUrl,
    explanationText: answer.explanationText,
    questionType: type,
    difficulty: 0,
    isApproved: true,
    options: answer.allOptions
      .map(option => ({
        id: option.id,
        questionId: answer.questionId,
        key: option.key,
        text: option.text,
        imageUrl: option.imageUrl ?? null,
        isCorrect: correct.has(option.key.toUpperCase()),
        displayOrder: option.displayOrder,
      }))
      .sort((a, b) => a.displayOrder - b.displayOrder),
  };
}

export function RoomReviewPage() {
  const { roomId: roomIdParam } = useParams();
  const [searchParams] = useSearchParams();
  const matchId = searchParams.get('matchId');
  const roomId = Number(roomIdParam);
  const [filter, setFilter] = useState<Filter>('all');

  return <ReviewBoundary roomId={roomId}>
    <ReviewContent roomId={roomId} matchId={matchId} filter={filter} setFilter={setFilter} />
  </ReviewBoundary>;
}

function ReviewContent({ roomId, matchId, filter, setFilter }: {
  roomId: number;
  matchId: string | null;
  filter: Filter;
  setFilter: (filter: Filter) => void;
}) {
  const loadAnswers = useCallback(
    (signal: AbortSignal) => battleApi.myAnswers(roomId, matchId, signal),
    [roomId, matchId],
  );
  const loadRoom = useCallback((signal: AbortSignal) => battleApi.room(roomId, signal), [roomId]);
  const answers = useResource(`battle-review:${roomId}:${matchId ?? 'latest'}`, loadAnswers);
  const room = useResource(`battle-review-room:${roomId}`, loadRoom);

  const all = useMemo(
    () => (Array.isArray(answers.resource.data) ? answers.resource.data.map(normalizeReview) : []),
    [answers.resource.data],
  );

  const counts = useMemo(() => ({
    all: all.length,
    correct: all.filter(answer => answer.isCorrect && !answerIsUnanswered(answer)).length,
    incorrect: all.filter(answer => !answer.isCorrect && !answerIsUnanswered(answer)).length,
    unanswered: all.filter(answerIsUnanswered).length,
  }), [all]);

  const visible = useMemo(() => {
    if (filter === 'all') return all;
    if (filter === 'correct') return all.filter(answer => answer.isCorrect && !answerIsUnanswered(answer));
    if (filter === 'incorrect') return all.filter(answer => !answer.isCorrect && !answerIsUnanswered(answer));
    return all.filter(answerIsUnanswered);
  }, [all, filter]);

  const points = all.reduce((total, answer) => total + answer.pointsAwarded, 0);
  const resultsHref = `/battle/rooms/${roomId}/results${matchId ? `?matchId=${encodeURIComponent(matchId)}` : ''}`;

  if (!Number.isFinite(roomId)) {
    return <ReviewShell>
      <div className={styles.emptyState}>
        <span className={styles.emptyIcon}><WorkspaceIcon name="info" size={26} /></span>
        <strong>That review link is not valid</strong>
        <Link className={styles.primaryAction} to="/battle">Back to Battle Arena</Link>
      </div>
    </ReviewShell>;
  }

  return <ReviewShell>
    <header className={styles.reviewHeader}>
      <div>
        <Link className={styles.backLink} to={resultsHref}><WorkspaceIcon name="arrow" size={17} />Final standings</Link>
        <p className={styles.eyebrow}>ANSWER REVIEW</p>
        <h1>Your answers, with context</h1>
        <p className={styles.pageLead}>
          {room.resource.data ? `${quizLabel(room.resource.data.quizSetId, room.resource.data.quizSetTitle)} · ` : ''}
          {room.resource.data?.title || 'Room Battle'}
          {matchId ? ` · Match ${matchId.slice(0, 8)}` : ''}
        </p>
      </div>
      <div className={styles.reviewSummary}>
        <div><span>Questions</span><strong>{all.length}</strong></div>
        <div><span>Correct</span><strong>{counts.correct}</strong></div>
        <div><span>Incorrect</span><strong>{counts.incorrect}</strong></div>
        <div><span>Unanswered</span><strong>{counts.unanswered}</strong></div>
        <div><span>Points</span><strong>{points.toLocaleString()}</strong></div>
      </div>
    </header>

    {answers.resource.status === 'loading' && <div className={styles.playLoading} role="status"><span className={styles.spinner} />Loading your answers…</div>}

    {answers.resource.status === 'error' && <div className={styles.playError}>
      <span className={styles.emptyIcon}><WorkspaceIcon name="info" size={26} /></span>
      <h2>Your answers could not be loaded</h2>
      <p>{answers.resource.error}</p>
      <div className={styles.headerActions}>
        <button type="button" className={styles.secondaryAction} onClick={answers.retry}>Try again</button>
        <Link className={styles.secondaryAction} to={resultsHref}>Back to standings</Link>
      </div>
    </div>}

    {answers.resource.status === 'success' && <>
      <div className={styles.reviewFilters} role="tablist" aria-label="Filter answers">
        {FILTERS.map(item => <button key={item.id} type="button" role="tab" aria-selected={filter === item.id} data-active={filter === item.id}
          onClick={() => setFilter(item.id)}>
          {item.label}<span>{counts[item.id]}</span>
        </button>)}
      </div>

      {visible.length === 0 && <div className={styles.emptyState}>
        <span className={styles.emptyIcon}><WorkspaceIcon name="review" size={26} /></span>
        <strong>{all.length === 0 ? 'No answer record for this match' : `No ${filter} answers`}</strong>
        <p>{all.length === 0 ? 'The server did not record any answers for this battle.' : 'Switch the filter to see the rest of your answers.'}</p>
      </div>}

      <ol className={styles.reviewList}>
        {visible.map(answer => {
          const position = all.indexOf(answer);
          const unanswered = answerIsUnanswered(answer);
          const totalTime = answer.timeSpent > 100 ? answer.timeSpent / 1000 : answer.timeSpent;
          return <li key={`${answer.questionId}:${position}`} className={styles.reviewCard}>
            <div className={styles.reviewCardTop}>
              <span className={styles.reviewNumber}>Q{position + 1}</span>
              <span className={styles.reviewStatus} data-status={unanswered ? 'unanswered' : answer.isCorrect ? 'correct' : 'incorrect'}>
                {unanswered ? 'Unanswered' : answer.isCorrect ? 'Correct' : 'Incorrect'}
              </span>
              <span className={styles.reviewMeta}>
                <span><WorkspaceIcon name="spark" size={14} />{answer.pointsAwarded.toLocaleString()} pts</span>
                {totalTime > 0 && <span><WorkspaceIcon name="clock" size={14} />{totalTime.toFixed(1)}s</span>}
              </span>
            </div>

            {answer.allOptions.length > 0
              ? <div className={learnStyles.learn}>
                  <QuestionRenderer question={toReviewQuestion(answer)} selected={unanswered ? [] : answer.chosenOptionKeys} reveal readOnly />
                </div>
              : <div className={styles.reviewFallback}>
                  <p className={styles.reviewFallbackText}>{answer.questionText}</p>
                  {answer.explanationText?.trim() && <p className={styles.reviewExplanation}>{answer.explanationText}</p>}
                </div>}

            <dl className={styles.keyComparison}>
              <div>
                <dt>Your answer</dt>
                <dd>{unanswered ? 'No answer' : answer.chosenOptionKeys.length ? answer.chosenOptionKeys.join(', ') : answer.chosenOptionKey || 'No answer'}</dd>
              </div>
              <div>
                <dt>Correct answer{answer.correctOptionKeys.length === 1 ? '' : 's'}</dt>
                <dd>{answer.correctOptionKeys.length ? answer.correctOptionKeys.join(', ') : answer.correctOptionKey || '—'}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{answer.answerStatus}{unanswered ? '' : ` · ${answer.pointsAwarded.toLocaleString()} points`}</dd>
              </div>
            </dl>
          </li>;
        })}
      </ol>
    </>}

    <div className={styles.resultsActions}>
      <Link className={styles.primaryAction} to={resultsHref}>Back to standings</Link>
      <Link className={styles.secondaryAction} to="/battle/rooms">All rooms</Link>
      <Link className={styles.textAction} to="/battle">Battle Arena</Link>
    </div>
  </ReviewShell>;
}

function ReviewShell({ children }: { children: ReactNode }) {
  return <div className={styles.reviewShell}><div className={styles.resultsContainer}>{children}</div></div>;
}

class ReviewBoundary extends Component<{ roomId: number; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Room review render failed', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <div className={styles.reviewShell}>
      <div className={styles.resultsContainer}>
        <div className={styles.playError}>
          <span className={styles.emptyIcon}><WorkspaceIcon name="info" size={26} /></span>
          <h2>The answer review could not be displayed</h2>
          <p>Your result is still safe. Reload the review or return to the final standings.</p>
          <div className={styles.headerActions}>
            <button type="button" className={styles.primaryAction} onClick={() => window.location.reload()}>Reload review</button>
            {Number.isFinite(this.props.roomId) && <Link className={styles.secondaryAction} to={`/battle/rooms/${this.props.roomId}/results`}>Back to standings</Link>}
          </div>
        </div>
      </div>
    </div>;
  }
}
