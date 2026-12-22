import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
import { dashboardApi } from '@/features/dashboard/api/dashboard.api';
import { useDashboardOwner, useDashboardResource } from '@/features/dashboard/hooks/useDashboardData';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { learnRoutes } from '@/features/learn/utils/learnRoutes';
import styles from './AppLayout.module.css';

export function QuizSearchDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const owner = useDashboardOwner();
  const { resource, retry } = useDashboardResource(owner, dashboardApi.publicQuizzes);
  const results = useMemo(() => resource.status === 'success' ? resource.data.filter(quiz =>
    `${quiz.title} ${quiz.creatorUsername}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) : [], [resource, query]);
  useEffect(() => {
    const previous = document.activeElement;
    const element = dialog.current;
    element?.showModal(); search.current?.focus();
    return () => { element?.close(); if (previous instanceof HTMLElement && previous.isConnected) previous.focus(); };
  }, []);
  return <dialog ref={dialog} className={styles.searchDialog} aria-labelledby="quiz-search-heading" onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => {
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.target === event.currentTarget && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) onClose();
    }}>
    <div className={styles.searchDialogHeader}><div><p className={styles.overline}>{t('FIND YOUR NEXT CHALLENGE')}</p><h2 id="quiz-search-heading">{t('Explore public quizzes')}</h2></div>
      <button type="button" className={styles.iconButton} aria-label={t('Close quiz search')} onClick={onClose}><WorkspaceIcon name="close" /></button></div>
    <label className={styles.searchField}><WorkspaceIcon name="search" size={20} /><span className={styles.visuallyHidden}>{t('Search public quiz titles or creators')}</span>
      <input ref={search} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t('Search a quiz or creator…')} /></label>
    <p className={styles.searchNote}>{t('Searches the public quiz collection. Open a quiz to choose a learning mode.')}</p>
    {resource.status === 'loading' && <p role="status" className={styles.searchState}>{t('Loading public quizzes…')}</p>}
    {resource.status === 'error' && <div role="alert" className={styles.searchState}><p>{localize(resource.error)}</p><button type="button" onClick={retry}>{t('Try again')}</button></div>}
    {resource.status === 'success' && <div className={styles.searchResults} aria-live="polite">
      {results.length === 0 ? <p className={styles.searchState}>{query.trim() ? t('No quizzes match this search.') : t('No public quizzes are available yet.')}</p> :
        <ul>{results.slice(0, 30).map(quiz => <li key={quiz.id}><div><strong>{quiz.title}</strong><p>{t('count.question', { count: quiz.questionCount })} · {quiz.creatorUsername}</p></div>
          <Link to={learnRoutes.details(quiz.id)} onClick={onClose} aria-label={t('Open {{title}} in the Quiz Library', { title: quiz.title })}><span>{t('Open quiz')}</span><WorkspaceIcon name="arrow" size={17} /></Link></li>)}</ul>}
      {results.length > 30 && <p className={styles.searchNote}>{t('Showing 30 of {{matches}} matches. Narrow your search for more specific results.', { matches: results.length })}</p>}
    </div>}
    <p className={styles.searchNote}><Link to={learnRoutes.library} onClick={onClose}>{t('Open the full Quiz Library')}</Link> {t('Search, create and manage quiz sets in the Quiz Library.')}</p>
  </dialog>;
}
