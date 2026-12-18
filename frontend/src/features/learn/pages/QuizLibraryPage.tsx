import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Mascot } from '@/shared/components/ui/Mascot';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { useAppSelector } from '@/features/auth/store/hooks';
import { normalizeApiError } from '@/shared/api/apiError';
import { learnApi } from '../api/learn.api';
import { hubApi } from '../api/hub.api';
import { useLearnResource } from '../hooks/useLearnResource';
import { useQuizLibrary } from '../hooks/useQuizLibrary';
import { QuizCard } from '../components/library/QuizCard';
import { LearnDialog } from '../components/dialogs/LearnDialog';
import { HubTabs } from '../components/hub/HubTabs';
import { LearnEmpty, LearnError, LearnLoading } from '../components/LearnStates';
import type { QuizSet } from '../types/learn.types';
import { learnRoutes } from '../utils/learnRoutes';
import styles from '../styles/Learn.module.css';

export function QuizLibraryPage() {
  const [params] = useSearchParams(); const mine = params.get('tab') === 'my';
  const userId = useAppSelector(s => s.auth.user?.id); const library = useQuizLibrary(mine); const categories = useLearnResource(learnApi.categories);
  const statistics = useLearnResource(useCallback((signal: AbortSignal) => hubApi.srsStatistics(signal), []));
  const [query, setQuery] = useState(''); const [category, setCategory] = useState(''); const [sort, setSort] = useState('newest');
  const [deleting, setDeleting] = useState<QuizSet | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const lock = useRef(false);
  const results = useMemo(() => library.items.filter(q => (!category || q.categoryId === Number(category)) && `${q.title} ${q.description ?? ''} ${q.creatorUsername}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
    .sort((a, b) => sort === 'title' ? a.title.localeCompare(b.title) : sort === 'questions' ? b.questionCount - a.questionCount : Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id - a.id), [library.items, query, category, sort]);
  const remove = async () => { if (!deleting || lock.current) return; lock.current = true; setBusy(true); setError(''); try { await learnApi.deleteQuiz(deleting.id); setDeleting(null); library.refresh(); } catch (e: unknown) { setError(normalizeApiError(e).message); } finally { lock.current = false; setBusy(false); } };
  const due = statistics.data?.totalDue ?? null;
  return <div className={styles.learn}>
    <HubTabs />
    <section className={styles.libraryBanner}><div><p className={styles.eyebrow}>LEARNING HUB</p><h1>Learn. Remember. Master.</h1><p>Discover new knowledge and strengthen what you’ve learned.</p>
      <div className={styles.actions} style={{ marginTop: 18 }}>
        <Link className={styles.primary} to={learnRoutes.review}>Daily Review{due !== null ? ` · ${due} due` : ''} <WorkspaceIcon name="review" size={18} /></Link>
        <Link className={styles.secondary} to={learnRoutes.smartPractice}>Smart Practice</Link>
      </div>
    </div><Mascot mascotId="quizzy" className={styles.bannerMascot} /></section>
    <div className={styles.pageToolbar}><div><h2>{mine ? 'My quiz sets' : 'Explore quizzes'}</h2><p className={styles.muted}>{mine ? 'Your own collections and their questions.' : 'Public collections you can learn from today.'}</p></div><Link className={styles.primary} to={learnRoutes.create}>+ Create Quiz</Link></div>
    <div className={styles.filters}><label>Search quizzes<input type="search" value={query} placeholder="Title, description or creator" onChange={e => setQuery(e.target.value)} /></label><label>Category<select value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{categories.data?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Sort by<select value={sort} onChange={e => setSort(e.target.value)}><option value="newest">Newest first</option><option value="title">Title A–Z</option><option value="questions">Question count</option></select></label></div>
    {categories.error && <LearnError message="Categories could not be loaded. You can still browse quizzes." retry={categories.retry} />}
    <p className={styles.muted}>{library.items.length} quizzes loaded. Load more to see more.</p>
    {library.error && <LearnError message={library.error} retry={library.loadMore} />}
    <div className={styles.quizGrid}>{results.map(quiz => <QuizCard key={quiz.id} quiz={quiz} mine={mine && quiz.creatorId === userId} onDelete={() => { setError(''); setDeleting(quiz); }} />)}</div>
    {library.loading && <LearnLoading />}
    {!library.loading && !library.error && results.length === 0 && <LearnEmpty title={library.items.length ? 'No loaded quizzes match.' : mine ? 'Make room for your first quiz.' : 'No quizzes here yet.'}>{library.items.length ? 'Try a different search, or load more quizzes.' : mine ? 'Create a quiz, add questions and prepare them for approval.' : 'Check back when a public quiz is available.'}</LearnEmpty>}
    {!library.loading && library.hasMore && !library.error && <button type="button" className={styles.secondary} onClick={library.loadMore}>Load more quizzes</button>}
    {!library.loading && !library.hasMore && library.items.length > 0 && <p className={styles.small}>You’ve reached the end of this collection.</p>}
    {deleting && <LearnDialog title="Delete this quiz?" busy={busy} onClose={() => setDeleting(null)}><p className={styles.body}>This permanently deletes “{deleting.title}” and its questions. Saved learning history may prevent deletion.</p>{error && <LearnError message={error} />}<div className={styles.actions}><button type="button" className={styles.secondary} disabled={busy} onClick={() => setDeleting(null)}>Keep quiz</button><button type="button" className={styles.danger} disabled={busy} onClick={() => void remove()}>{busy ? 'Deleting…' : 'Delete quiz and questions'}</button></div></LearnDialog>}
  </div>;
}
