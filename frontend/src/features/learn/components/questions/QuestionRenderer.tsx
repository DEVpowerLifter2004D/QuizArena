import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import type { Question } from '../../types/learn.types';
import { QuestionImage } from './QuestionImage';
import styles from '../../styles/Learn.module.css';

export function correctKeys(question: Question): string[] { return question.options.filter(o => o.isCorrect).map(o => o.key.trim().toUpperCase()).sort(); }
export function isCorrectSelection(question: Question, selection: readonly string[]): boolean { const actual = [...new Set(selection.map(k => k.trim().toUpperCase()))].sort(); const expected = correctKeys(question); return expected.length > 0 && expected.length === actual.length && expected.every((k, i) => actual[i] === k); }
export function questionIssue(q: Question): string | null {
  if (!Number.isSafeInteger(q.id) || q.id <= 0 || !q.isApproved) return i18n.t('An unapproved or invalid question was returned.');
  if (!['MultipleChoice', 'MultipleCorrect', 'TrueFalse'].includes(q.questionType) || !q.questionText?.trim()) return i18n.t('A question has unsupported content or type.');
  if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 8 || q.options.some(o => !o.key?.trim() || !o.text?.trim()) || new Set(q.options.map(o => o.key.trim().toUpperCase())).size !== q.options.length) return i18n.t('A question has invalid or duplicate answer options.');
  const correct = q.options.filter(o => o.isCorrect).length;
  if ((q.questionType === 'TrueFalse' && q.options.length !== 2) || (q.questionType === 'MultipleCorrect' ? correct < 2 : correct !== 1)) return i18n.t('A question has an invalid correct-answer configuration.');
  return null;
}
export function QuestionContent({ question }: { question: Question }) { return <><p className={styles.questionText}>{question.questionText}</p><QuestionImage url={question.imageUrl} /></>; }
export function ExplanationPanel({ text }: { text: string | null }) {
  const { t } = useTranslation();
  return text?.trim() ? <div className={styles.explanation}><h3>{t('Why this answer?')}</h3><p>{text}</p></div> : null;
}
export function QuestionRenderer({ question, selected, onChange, reveal = false, readOnly = false }: { question: Question; selected: readonly string[]; onChange?: (keys: string[]) => void; reveal?: boolean; readOnly?: boolean }) {
  const { t } = useTranslation();
  const group = useId(); const multi = question.questionType === 'MultipleCorrect';
  const long = question.options.some(o => o.text.length > 100 || o.text.includes('\n') || o.imageUrl);
  return <div className={styles.questionRenderer}><QuestionContent question={question} />
    <fieldset className={styles.answerFieldset}><legend>{multi ? t('Select all correct answers') : question.questionType === 'TrueFalse' ? t('Choose True or False') : t('Choose one answer')}</legend>
      <div className={`${styles.answerGrid} ${long ? styles.verticalAnswers : ''}`}>{[...question.options].sort((a, b) => a.displayOrder - b.displayOrder).map(option => {
        const checked = selected.includes(option.key); const status = reveal ? option.isCorrect ? 'correct' : checked ? 'incorrect' : undefined : undefined;
        return <div key={option.key} className={styles.answerOption} data-selected={checked} data-status={status}>
          <label><input type={multi ? 'checkbox' : 'radio'} name={group} value={option.key} checked={checked} disabled={readOnly} onChange={() => onChange?.(multi ? checked ? selected.filter(k => k !== option.key) : [...selected, option.key] : [option.key])} />
            <span className={styles.answerKey}>{option.key}</span><span className={styles.answerText}>{option.text}</span>
            {reveal && (option.isCorrect || checked) && <span className={styles.answerBadge} data-kind={option.isCorrect ? (checked ? 'correct' : 'expected') : 'incorrect'}>
              {option.isCorrect ? (checked ? t('✓ Your answer') : t('✓ Correct answer')) : t('✗ Your answer')}
            </span>}
          </label>
          <QuestionImage url={option.imageUrl} alt={t('Image for answer {{key}}', { key: option.key })} />
        </div>;
      })}</div>
    </fieldset>
    {reveal && <ExplanationPanel text={question.explanationText} />}
  </div>;
}
