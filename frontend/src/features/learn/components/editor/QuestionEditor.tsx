import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
import { normalizeApiError } from '@/shared/api/apiError';
import { learnApi } from '../../api/learn.api';
import type { Category, Question, QuestionInput, QuestionOption, QuestionType } from '../../types/learn.types';
import { LearnDialog } from '../dialogs/LearnDialog';
import { LearnError } from '../LearnStates';
import { imageSource, QuestionImage } from '../questions/QuestionImage';
import styles from '../../styles/Learn.module.css';

const option = (key: string, index: number, text = ''): QuestionOption => ({ id: 0, questionId: 0, key, text, imageUrl: null, displayOrder: index + 1, isCorrect: false });
const FILE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';
const FORM_ID = 'question-editor-form';

/** Compact image control: a single "add image" action that expands only when
 *  the author asks for it or the question already has an image. */
function ImageField({ label, purpose, value, error, onChange }: { label: string; purpose: 'question' | 'option'; value: string | null | undefined; error?: string; onChange: (value: string) => void }) {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [open, setOpen] = useState(Boolean(value));
  useEffect(() => { if (value) setOpen(true); }, [value]);
  const upload = async (file: File | undefined) => {
    if (!file || uploading) return;
    setOpen(true); setUploading(true); setUploadError('');
    try { onChange(await learnApi.uploadQuestionImage(file, purpose)); }
    catch (e: unknown) {
      const normalized = normalizeApiError(e);
      setUploadError(normalized.fieldErrors.file ?? normalized.message);
    }
    finally { setUploading(false); }
  };
  if (!open) return <div className={styles.imageCompact}>
    <button type="button" className={styles.imageAdd} onClick={() => setOpen(true)}>{t('editor.addImage', { label })}</button>
    {error && <small role="alert">{localize(error)}</small>}
  </div>;
  return <div className={styles.imageField}>
    <div className={styles.imageFieldHead}><span className={styles.imageFieldLabel}>{label}</span>
      <button type="button" className={styles.textLink} onClick={() => { onChange(''); setUploadError(''); setOpen(false); }}>{t('Remove image')}</button></div>
    <input type="text" maxLength={500} value={value ?? ''} placeholder={t('Paste an image link, or upload a file')} aria-label={t('editor.imageLinkLabel', { label })} onChange={e => onChange(e.target.value)} />
    <div className={styles.imageActions}>
      <label className={`${styles.secondary} ${styles.fileButton}`} aria-disabled={uploading}>
        {uploading ? t('Uploading…') : t('Choose a file')}
        <input className={styles.fileInput} type="file" accept={FILE_ACCEPT} disabled={uploading}
          onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; void upload(file); }} />
      </label>
      <span className={styles.small}>{t('PNG, JPEG, WebP or GIF · up to 5 MB')}</span>
    </div>
    {uploadError && <small role="alert">{localize(uploadError)}</small>}
    {error && <small role="alert">{localize(error)}</small>}
    <QuestionImage url={value} />
  </div>;
}

export function QuestionEditor({ quizId, categoryId, categories, question, onClose, onSaved, reconcile }: { quizId: number; categoryId: number | null; categories: Category[]; question: Question | null; onClose: () => void; onSaved: () => void; reconcile: () => Promise<Question[]> }) {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  const [form, setForm] = useState<QuestionInput>(() => question ? { questionText: question.questionText, explanationText: question.explanationText, imageUrl: question.imageUrl, questionType: question.questionType, categoryId: question.categoryId, difficulty: question.difficulty, options: question.options.map(o => ({ ...o })).sort((a, b) => a.displayOrder - b.displayOrder) } : { questionText: '', explanationText: '', imageUrl: '', questionType: 'MultipleChoice', categoryId, difficulty: 1, options: [option('A', 0), option('B', 1), option('C', 2), option('D', 3)] });
  const [errors, setErrors] = useState<Record<string, string>>({}); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [uncertain, setUncertain] = useState(false); const [dirty, setDirty] = useState(false); const [requestedType, setRequestedType] = useState<QuestionType | null>(null); const [discardOpen, setDiscardOpen] = useState(false); const [removing, setRemoving] = useState<{ key: string; correct: boolean } | null>(null); const lock = useRef(false);
  const update = <K extends keyof QuestionInput>(key: K, value: QuestionInput[K]) => { setForm(f => ({ ...f, [key]: value })); setDirty(true); };
  const patchOption = (key: string, patch: Partial<QuestionOption>) => { update('options', form.options.map(o => o.key === key ? { ...o, ...patch } : o)); };
  const close = () => { if (!dirty) onClose(); else setDiscardOpen(true); };
  const removeOption = (key: string) => { update('options', form.options.filter(p => p.key !== key)); setRemoving(null); };
  const canRemoveOption = form.questionType !== 'TrueFalse' && form.options.length > 2;
  useEffect(() => { const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } }; window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn); }, [dirty]);
  const validate = () => {
    const e: Record<string, string> = {};
    if (form.questionText.trim().length < 10 || form.questionText.length > 1000) e.questionText = t('Use 10–1,000 characters.');
    if ((form.explanationText?.length ?? 0) > 2000) e.explanationText = t('Use at most 2,000 characters.');
    if ((form.imageUrl?.length ?? 0) > 500 || form.imageUrl?.trim() && !imageSource(form.imageUrl)) e.imageUrl = t('Use a valid HTTP(S) image URL, up to 500 characters.');
    const texts = new Set<string>();
    form.options.forEach((o, i) => { if (!o.text.trim() || o.text.length > 500) e[`option${i}`] = t('Answer text requires 1–500 characters.'); const key = o.text.trim().toLocaleLowerCase(); if (texts.has(key)) e[`option${i}`] = t('Each answer must have unique text.'); texts.add(key); if ((o.imageUrl?.length ?? 0) > 500 || o.imageUrl?.trim() && !imageSource(o.imageUrl)) e[`image${i}`] = t('Use a valid image URL, up to 500 characters.'); });
    const correct = form.options.filter(o => o.isCorrect).length;
    if (form.questionType === 'MultipleCorrect' ? correct < 2 : correct !== 1) e.options = form.questionType === 'MultipleCorrect' ? t('Choose at least two correct answers.') : t('Choose exactly one correct answer.');
    if (form.options.length < 2 || form.options.length > 8 || form.questionType === 'TrueFalse' && form.options.length !== 2) e.options = t('Use 2–8 options; TrueFalse requires exactly two.');
    setErrors(e); return Object.keys(e).length === 0;
  };
  const save = async () => {
    if (lock.current || uncertain || !validate()) return; lock.current = true; setBusy(true); setError('');
    try { const payload = { ...form, options: form.options.map((o, i) => ({ ...o, displayOrder: i + 1 })) }; if (question) await learnApi.updateQuestion(question.id, payload); else await learnApi.addQuestion(quizId, payload); setDirty(false); onSaved(); }
    catch (e: unknown) { const normalized = normalizeApiError(e); setError(normalized.message); setErrors(prev => ({ ...prev, ...normalized.fieldErrors })); if (!question && (normalized.isNetworkError || (normalized.status ?? 0) >= 500)) setUncertain(true); }
    finally { lock.current = false; setBusy(false); }
  };
  const check = async () => { if (lock.current) return; lock.current = true; setBusy(true); try { const questions = await reconcile(); const found = questions.find(q => q.questionText.trim().toLocaleLowerCase() === form.questionText.trim().toLocaleLowerCase()); if (found) { setDirty(false); onSaved(); } else { setUncertain(false); setError(t('The refreshed list has no matching question. Check the list before retrying; the server also rejects duplicate question text.')); } } catch (e: unknown) { setError(normalizeApiError(e).message); } finally { lock.current = false; setBusy(false); } };
  const footer = <>
    <button type="button" className={styles.secondary} disabled={busy} onClick={close}>{t('Cancel')}</button>
    {uncertain
      ? <button type="button" className={styles.primary} disabled={busy} onClick={() => void check()}>{t('Check question list')}</button>
      : <button type="submit" form={FORM_ID} className={styles.primary} disabled={busy}>{busy ? t('Saving…') : question ? t('Save question') : t('Add question')}</button>}
  </>;
  return <LearnDialog title={question ? t('Edit question') : t('Add question')} wide busy={busy} onClose={close} footer={footer}>
    <form id={FORM_ID} className={`${styles.learn} ${styles.questionForm}`} onSubmit={e => { e.preventDefault(); void save(); }}>
      <p className={styles.editorNotice}>{question ? t('Edited questions need approval again.') : t('New questions start as drafts and need approval.')}</p>
      <div className={styles.questionEditorGrid}>
        <div className={styles.editorColumn}>
          <label className={styles.fieldLabel}>{t('Question text')} <span className={styles.counter}>{form.questionText.length}/1000</span><textarea required minLength={10} maxLength={1000} rows={4} value={form.questionText} onChange={e => update('questionText', e.target.value)} aria-invalid={Boolean(errors.questionText)} />{errors.questionText && <small role="alert">{localize(errors.questionText)}</small>}</label>
          <div className={styles.formRow}>
            <label>{t('Question type')}<select value={form.questionType} onChange={e => setRequestedType(e.target.value as QuestionType)}><option value="MultipleChoice">{t('Multiple choice')}</option><option value="MultipleCorrect">{t('Multiple answers')}</option><option value="TrueFalse">{t('True/False')}</option></select></label>
            <label>{t('Difficulty')}<select value={form.difficulty} onChange={e => update('difficulty', Number(e.target.value))}><option value={1}>{t('Easy')}</option><option value={2}>{t('Medium')}</option><option value={3}>{t('Hard')}</option></select></label>
            <label>{t('Category')}<select value={form.categoryId ?? ''} onChange={e => update('categoryId', e.target.value ? Number(e.target.value) : null)}><option value="">{t('No category')}</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          </div>
          <ImageField label={t('Question image')} purpose="question" value={form.imageUrl} error={errors.imageUrl} onChange={value => update('imageUrl', value)} />
          <label className={styles.fieldLabel}>{t('Explanation')} <span className={styles.counter}>{form.explanationText?.length ?? 0}/2000</span><textarea maxLength={2000} rows={3} value={form.explanationText ?? ''} onChange={e => update('explanationText', e.target.value)} />{errors.explanationText && <small role="alert">{localize(errors.explanationText)}</small>}</label>
        </div>
        <div className={styles.editorColumn}>
          <fieldset className={styles.optionEditor}>
            <legend>{t('Answer options')}</legend>
            <p className={styles.small}>{form.questionType === 'MultipleCorrect' ? t('Tick every correct answer (at least two).') : t('Choose the correct answer.')}</p>
            {form.options.map((o, i) => <div key={o.key} className={styles.optionEditorRow} data-correct={o.isCorrect ? 'true' : undefined}>
              <div className={styles.optionRow}>
                <label className={styles.correctPick} title={o.isCorrect ? t('Correct answer') : t('Mark as correct answer')}>
                  <input type={form.questionType === 'MultipleCorrect' ? 'checkbox' : 'radio'} name="correct-answer" checked={o.isCorrect} aria-label={t('editor.markAnswerCorrect', { key: o.key })}
                    onChange={() => update('options', form.options.map(p => ({ ...p, isCorrect: form.questionType === 'MultipleCorrect' ? p.key === o.key ? !p.isCorrect : p.isCorrect : p.key === o.key })))} />
                  <span>{o.key}</span>
                </label>
                <textarea className={styles.optionInput} rows={1} required maxLength={500} value={o.text} aria-label={t('editor.answerTextLabel', { key: o.key })} placeholder={t('editor.answerPlaceholder', { key: o.key })}
                  onChange={e => patchOption(o.key, { text: e.target.value })} />
                {canRemoveOption && <button type="button" className={styles.optionRemove} aria-label={t('editor.removeAnswerLabel', { key: o.key })} onClick={() => setRemoving({ key: o.key, correct: o.isCorrect })}>×</button>}
              </div>
              {errors[`option${i}`] && <small role="alert">{localize(errors[`option${i}`])}</small>}
              <div className={styles.optionMeta}>
                <ImageField label={t('editor.imageForKey', { key: o.key })} purpose="option" value={o.imageUrl} error={errors[`image${i}`]} onChange={value => patchOption(o.key, { imageUrl: value })} />
              </div>
            </div>)}
            {form.questionType !== 'TrueFalse' && form.options.length < 8 && <button type="button" className={styles.secondary} onClick={() => { const key = 'ABCDEFGH'.split('').find(k => !form.options.some(o => o.key === k)); if (key) update('options', [...form.options, option(key, form.options.length)]); }}>{t('+ Add answer option')}</button>}
            {errors.options && <p className={styles.fieldError} role="alert">{localize(errors.options)}</p>}
          </fieldset>
        </div>
      </div>
      {error && <LearnError message={error} />}{uncertain && <p className={styles.notice}>{t('The create response was not confirmed. Check the question list before sending another create request.')}</p>}
    </form>
    {discardOpen && <LearnDialog title={t('Discard unsaved changes?')} onClose={() => setDiscardOpen(false)}><p className={styles.body}>{t('Your changes to this question will be lost.')}</p><div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => setDiscardOpen(false)}>{t('Keep editing')}</button><button type="button" className={styles.danger} onClick={() => { setDiscardOpen(false); onClose(); }}>{t('Discard changes')}</button></div></LearnDialog>}
    {removing && <LearnDialog title={t('editor.removeAnswerTitle', { key: removing.key })} onClose={() => setRemoving(null)}><p className={styles.body}>{removing.correct ? t('This answer is marked correct. Removing it changes the answer configuration.') : t('This answer option will be removed from the question.')}</p><div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => setRemoving(null)}>{t('Keep answer')}</button><button type="button" className={styles.danger} onClick={() => removeOption(removing.key)}>{t('Remove answer')}</button></div></LearnDialog>}
    {requestedType && <LearnDialog title={t('Change question type?')} onClose={() => setRequestedType(null)}><p className={styles.body}>{t('This updates the correct-answer controls. TrueFalse replaces options with True and False; single-answer types keep only the first selected correct answer. Review every answer before saving.')}</p><div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => setRequestedType(null)}>{t('Keep current type')}</button><button type="button" className={styles.primary} onClick={() => { const type = requestedType; let options = form.options; if (type === 'TrueFalse') options = [{ ...option('A', 0, t('True')), isCorrect: true }, option('B', 1, t('False'))]; else if (type !== 'MultipleCorrect') { const first = options.find(o => o.isCorrect)?.key; options = options.map(o => ({ ...o, isCorrect: o.key === first })); } setForm(f => ({ ...f, questionType: type, options })); setDirty(true); setRequestedType(null); }}>{t('Change type')}</button></div></LearnDialog>}
  </LearnDialog>;
}
