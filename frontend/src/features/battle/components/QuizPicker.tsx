import { useCallback, useMemo, useState } from 'react';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { useResource } from '@/shared/hooks/useResource';
import { battleApi } from '../api/battle.api';
import { approvedCount } from '../utils/battleFormat';
import type { QuizSummary } from '../types/battle.types';
import styles from '../styles/Battle.module.css';

export type QuizTab = 'mine' | 'public';

/** Shared quiz library state for Create Room and Edit Room Settings.
 *  "My quizzes" is always the authenticated user's own library, so a newly
 *  transferred host immediately sees their own eligible quizzes. */
export function useQuizPicker(initialSelection: number | null = null) {
  const [tab, setTab] = useState<QuizTab>('mine');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(initialSelection);

  const loadQuizzes = useCallback(
    (signal: AbortSignal) => (tab === 'mine' ? battleApi.myQuizzes(signal) : battleApi.publicQuizzes(signal)),
    [tab],
  );
  const quizzes = useResource(`battle-quiz-list:${tab}`, loadQuizzes);

  const loadDetail = useCallback(
    (signal: AbortSignal) => (selectedId ? battleApi.quizDetail(selectedId, signal) : Promise.resolve(null)),
    [selectedId],
  );
  const detail = useResource(`battle-quiz-detail:${selectedId ?? 'none'}`, loadDetail);

  const selectedQuiz = detail.resource.data ?? null;
  const approved = selectedQuiz ? approvedCount(selectedQuiz) : null;

  const visible = useMemo(() => {
    const list = quizzes.resource.data ?? [];
    const needle = query.trim().toLowerCase();
    return needle
      ? list.filter(quiz =>
          [quiz.title, quiz.creatorUsername, quiz.categoryName]
            .some(value => (value ?? '').toLowerCase().includes(needle)))
      : list;
  }, [quizzes.resource.data, query]);

  return {
    tab,
    setTab,
    query,
    setQuery,
    selectedId,
    setSelectedId,
    quizzes,
    detail,
    selectedQuiz,
    approved,
    visible,
  };
}

export type QuizPickerState = ReturnType<typeof useQuizPicker>;

export function QuizPickerPanel({
  picker,
  onSelect,
  emptyMine = 'You have no quizzes yet. Create one in Learn first.',
}: {
  picker: QuizPickerState;
  onSelect?: (quiz: QuizSummary) => void;
  emptyMine?: string;
}) {
  const { tab, setTab, query, setQuery, selectedId, setSelectedId, quizzes, visible } = picker;

  return <>
    <div className={styles.segmented} role="tablist" aria-label="Quiz source">
      <button type="button" role="tab" aria-selected={tab === 'mine'} data-active={tab === 'mine'} onClick={() => setTab('mine')}>My quizzes</button>
      <button type="button" role="tab" aria-selected={tab === 'public'} data-active={tab === 'public'} onClick={() => setTab('public')}>Public quizzes</button>
    </div>
    <label className={styles.searchField}>
      <WorkspaceIcon name="search" size={18} />
      <span className={styles.srOnly}>Search quizzes</span>
      <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search quizzes" />
    </label>

    {quizzes.resource.status === 'loading' && <div className={styles.loadingState} role="status"><span className={styles.spinner} />Loading quizzes…</div>}
    {quizzes.resource.status === 'error' && <div className={styles.inlineError} role="alert"><span>{quizzes.resource.error}</span><button type="button" onClick={quizzes.retry}>Retry</button></div>}
    {quizzes.resource.status === 'success' && visible.length === 0 && <p className={styles.inlineEmpty}>{tab === 'mine' ? emptyMine : 'No public quizzes match your search.'}</p>}
    {quizzes.resource.status === 'success' && visible.length > 0 && <ul className={styles.quizPickList}>
      {visible.map(quiz => <li key={quiz.id}>
        <button type="button" className={styles.quizPick} data-selected={selectedId === quiz.id}
          onClick={() => { setSelectedId(quiz.id); onSelect?.(quiz); }} aria-pressed={selectedId === quiz.id}>
          <span className={styles.pickRadio} aria-hidden="true">{selectedId === quiz.id ? <WorkspaceIcon name="check" size={14} /> : null}</span>
          <span className={styles.pickBody}>
            <strong>{quiz.title}</strong>
            <span>{quiz.categoryName || 'Uncategorised'} · by {quiz.creatorUsername}</span>
          </span>
          <span className={styles.pickMeta}>{quiz.questionCount} total</span>
        </button>
      </li>)}
    </ul>}
  </>;
}
