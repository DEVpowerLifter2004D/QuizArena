import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppSelector } from '@/features/auth/store/hooks';
import { normalizeApiError } from '@/shared/api/apiError';
import { learnApi } from '../api/learn.api';
import type { Category, Question, QuizInput, QuizSet, QuizSetDetail } from '../types/learn.types';
import { useLearnResource } from '../hooks/useLearnResource';
import { LearnEmpty, LearnError, LearnLoading } from '../components/LearnStates';
import { LearnDialog } from '../components/dialogs/LearnDialog';
import { QuestionEditor } from '../components/editor/QuestionEditor';
import { learnRoutes, parseQuizId } from '../utils/learnRoutes';
import styles from '../styles/Learn.module.css';
export function QuizEditorPage() {
  const { quizSetId } = useParams(); const id = parseQuizId(quizSetId); const creating = quizSetId === undefined; const userId = useAppSelector(s => s.auth.user?.id);
  const detail = useLearnResource(useCallback((signal: AbortSignal) => creating ? Promise.resolve(null) : id ? learnApi.detail(id, signal) : Promise.reject(new Error('Invalid quiz ID')), [creating, id]));
  const categories = useLearnResource(learnApi.categories);
  if (!creating && !id) return <div className={styles.learn}><LearnEmpty title="Invalid quiz address.">Open your quiz from the library.</LearnEmpty></div>;
  if (detail.loading) return <div className={styles.learn}><LearnLoading label="Preparing the quiz editor…" /></div>;
  if (detail.error) return <div className={styles.learn}><LearnError message={detail.error.message} retry={detail.retry} /></div>;
  if (!creating && (!detail.data || detail.data.creatorId !== userId)) return <div className={styles.learn}><LearnEmpty title="This editor belongs to the quiz owner.">You can explore the quiz from its details page.</LearnEmpty><Link to={learnRoutes.library}>Return to Library</Link></div>;
  return <QuizEditorForm key={id ?? 'new'} initial={detail.data} categories={categories.data ?? []} categoryError={categories.error?.message} retryCategories={categories.retry} />;
}
function QuizEditorForm({ initial, categories, categoryError, retryCategories }: { initial: QuizSetDetail | null; categories: Category[]; categoryError?: string; retryCategories: () => void }) {
  const navigate = useNavigate(); const userId = useAppSelector(s => s.auth.user?.id);
  const [quiz, setQuiz] = useState<QuizSet | null>(initial); const [questions, setQuestions] = useState(initial?.questions ?? []);
  const [form, setForm] = useState<QuizInput>({ title: initial?.title ?? '', description: initial?.description ?? '', categoryId: initial?.categoryId ?? null, isPublic: initial?.isPublic ?? false });
  const original = useRef(JSON.stringify(form)); const dirty = JSON.stringify(form) !== original.current;
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [fields, setFields] = useState<Record<string, string>>({});
  const [uncertain, setUncertain] = useState<{ input: QuizInput; before: number[] } | null>(null); const [candidate, setCandidate] = useState<QuizSet | null>(null);
  const [editor, setEditor] = useState<{ question: Question | null } | null>(null); const [deleting, setDeleting] = useState<Question | null>(null); const [leaving, setLeaving] = useState<string | null>(null); const lock = useRef(false); const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { const warn = (e: BeforeUnloadEvent) => { if (dirty || uncertain) { e.preventDefault(); e.returnValue = ''; } }; window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn); }, [dirty, uncertain]);
  const refreshQuestions = async () => { if (!quiz) return []; const fresh = await learnApi.detail(quiz.id); if (alive.current) setQuestions(fresh.questions); return fresh.questions; };
  const reconcile = async () => { if (!uncertain || lock.current) return; lock.current = true; setBusy(true); try { const list = await learnApi.my(); if (!alive.current) return; const found = list.filter(q => !uncertain.before.includes(q.id) && q.title === uncertain.input.title && (q.description ?? '') === uncertain.input.description && q.categoryId === uncertain.input.categoryId && q.isPublic === uncertain.input.isPublic); if (found.length === 1) { setCandidate(found[0]); setMessage('A matching new quiz is present. Open it to inspect and continue.'); } else setError(found.length ? 'Multiple matching quizzes exist. Inspect My Quiz Sets before taking another action.' : 'The create request is still unconfirmed. Check My Quiz Sets later; no duplicate create request has been sent.'); } catch (e: unknown) { if (alive.current) setError(normalizeApiError(e).message); } finally { lock.current = false; if (alive.current) setBusy(false); } };
  const save = async () => {
    if (lock.current || uncertain) return;
    const errors: Record<string, string> = {}; if (!form.title.trim() || form.title.length > 100) errors.title = 'Title requires 1–100 characters.'; if (form.description.length > 500) errors.description = 'Description must fit the 500-character database limit.';
    setFields(errors); if (Object.keys(errors).length) return;
    lock.current = true; setBusy(true); setError(''); setMessage(''); const input = { ...form, title: form.title.trim() }; let before: number[] | null = null;
    try {
      if (!quiz) { before = (await learnApi.my()).map(q => q.id); if (!alive.current) return; }
      const saved = quiz ? await learnApi.update(quiz.id, input) : await learnApi.create(input);
      if (!alive.current) return; original.current = JSON.stringify(input); setForm(input); setQuiz(saved); setMessage('Quiz information saved. Questions are saved separately.');
      if (!quiz) navigate(learnRoutes.edit(saved.id), { replace: true });
    } catch (e: unknown) { if (!alive.current) return; const normalized = normalizeApiError(e); setError(normalized.message); setFields(normalized.fieldErrors); if (!quiz && before && (normalized.isNetworkError || (normalized.status ?? 0) >= 500)) setUncertain({ input, before }); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  };
  const remove = async () => { if (!deleting || lock.current) return; lock.current = true; setBusy(true); setError(''); try { await learnApi.deleteQuestion(deleting.id); if (!alive.current) return; setQuestions(list => list.filter(q => q.id !== deleting.id)); setDeleting(null); setMessage('Question deleted.'); } catch (e: unknown) { if (alive.current) setError(normalizeApiError(e).message); } finally { lock.current = false; if (alive.current) setBusy(false); } };
  const guard = (event: MouseEvent, to: string) => { if (dirty || uncertain) { event.preventDefault(); setLeaving(to); } };
  return <div className={styles.learn}><Link className={styles.backLink} to={learnRoutes.library} onClick={e => guard(e, learnRoutes.library)}>← Back to Library</Link>
    <div className={styles.pageToolbar}><div><p className={styles.eyebrow}>MAKE KNOWLEDGE YOUR OWN</p><h1>{quiz ? 'Edit your quiz' : 'Create a quiz'}</h1><p className={styles.muted}>{uncertain ? 'Create response unconfirmed' : dirty ? 'Unsaved changes' : quiz ? 'Quiz information saved' : 'New quiz · not saved'}</p></div>{quiz && <Link className={styles.secondary} to={learnRoutes.details(quiz.id)} onClick={e => guard(e, learnRoutes.details(quiz.id))}>View quiz</Link>}</div>
    {message && <p className={styles.success} role="status">{message}</p>}{error && <LearnError message={error} />}{categoryError && <LearnError message="Categories are unavailable." retry={retryCategories} />}
    <div className={styles.editorGrid}><form className={styles.panel} onSubmit={e => { e.preventDefault(); void save(); }}><h2>Basic information</h2><fieldset className={styles.formFields} disabled={busy || Boolean(uncertain)}>
      <label>Title <span>{form.title.length}/100</span><input required maxLength={100} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} aria-invalid={Boolean(fields.title)} />{fields.title && <small role="alert">{fields.title}</small>}</label>
      <label>Description <span>{form.description.length}/500</span><textarea rows={6} maxLength={500} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />{fields.description && <small role="alert">{fields.description}</small>}</label>
              <label>Category<select value={form.categoryId ?? ''} onChange={e => setForm(f => ({ ...f, categoryId: e.target.value ? Number(e.target.value) : null }))}><option value="" disabled={Boolean(initial?.categoryId)}>No category</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>{initial?.categoryId && <p className={styles.small}>A saved category cannot be cleared later.</p>}
        <label className={styles.checkLabel}><input type="checkbox" checked={form.isPublic} onChange={e => setForm(f => ({ ...f, isPublic: e.target.checked }))} />List this quiz publicly</label><p className={styles.small}>Public quizzes appear in Explore Quizzes. Only approved questions can be used for learning.</p>
    </fieldset><div className={styles.actions}>{uncertain ? <button type="button" className={styles.secondary} disabled={busy} onClick={() => void reconcile()}>Reconcile create request</button> : <button type="submit" className={styles.primary} disabled={busy}>{busy ? 'Saving…' : quiz ? 'Save quiz information' : 'Create quiz'}</button>}{candidate && <Link className={styles.primary} to={learnRoutes.edit(candidate.id)}>Open matching quiz</Link>}</div></form>
    <section className={styles.panel}><div className={styles.pageToolbar}><h2>Questions <span className={styles.count}>{questions.length}</span></h2><button type="button" className={styles.secondary} disabled={!quiz || busy || Boolean(uncertain)} onClick={() => setEditor({ question: null })}>+ Add Question</button></div>
      {!quiz ? <LearnEmpty title="First, give your quiz a home.">Save the basic information before adding questions. Each question saves independently.</LearnEmpty> : questions.length === 0 ? <LearnEmpty title="Your first question starts here.">New questions will remain drafts until approved by an administrator.</LearnEmpty> : <ol className={styles.questionList}>{questions.map((q, i) => <li key={q.id}><div><p className={styles.small}>Question {i + 1} · {q.questionType}</p><strong>{q.questionText}</strong><span className={styles.badge} data-status={q.isApproved ? 'approved' : 'draft'}>{q.isApproved ? 'Approved' : 'Draft'}</span></div>{q.userId === userId ? <div className={styles.actions}><button type="button" className={styles.textLink} disabled={busy} onClick={() => setEditor({ question: q })}>Edit</button><button type="button" className={styles.dangerLink} disabled={busy} onClick={() => { setError(''); setDeleting(q); }}>Delete</button></div> : <p className={styles.small}>Only this question’s creator can edit or delete it.</p>}</li>)}</ol>}
    </section></div>
    {editor && quiz && <QuestionEditor quizId={quiz.id} categoryId={quiz.categoryId} categories={categories} question={editor.question} onClose={() => setEditor(null)} reconcile={refreshQuestions} onSaved={() => { setEditor(null); setMessage('Question save confirmed. Reloading the question list…'); void refreshQuestions().then(() => { if (alive.current) setMessage('Question saved. Its current approval status is shown below.'); }).catch((e: unknown) => { if (alive.current) setError(`The save succeeded, but refreshing the list failed. ${normalizeApiError(e).message}`); }); }} />}
    {leaving && <LearnDialog title="Discard unsaved changes?" onClose={() => setLeaving(null)}><p className={styles.body}>Your unsaved quiz changes will be lost.{uncertain ? ' An earlier create request is unconfirmed and may already exist in My Quiz Sets.' : ''}</p><div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => setLeaving(null)}>Keep editing</button><button type="button" className={styles.danger} onClick={() => { const to = leaving; setLeaving(null); navigate(to); }}>Discard &amp; leave</button></div></LearnDialog>}
    {deleting && <LearnDialog title="Delete this question permanently?" busy={busy} onClose={() => setDeleting(null)}><p className={styles.body}>This deletes the question itself, its options and its quiz association. This is not a detach action. Existing learning references may prevent deletion.</p><p className={styles.preserveText}>{deleting.questionText}</p><div className={styles.actions}><button type="button" className={styles.secondary} disabled={busy} onClick={() => setDeleting(null)}>Keep question</button><button type="button" className={styles.danger} disabled={busy} onClick={() => void remove()}>Delete question</button></div></LearnDialog>}
  </div>;
}
