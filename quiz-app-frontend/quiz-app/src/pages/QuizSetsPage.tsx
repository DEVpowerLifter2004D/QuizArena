import { type FormEvent, type MouseEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import AppLayout from '../components/layout/AppLayout';
import type { RootState } from '../store';
import {
  quizSetApi,
  type CategoryDto,
  type CreateQuizSetDto,
  type QuestionDto,
  type QuestionOptionDto,
  type QuizSetDetailDto,
  type QuizSetDto,
} from '../api/quizSetApi';

type QuizSetTab = 'public' | 'my' | 'practice';
type QuestionType = 'MultipleChoice' | 'TrueFalse' | 'MultipleCorrect';

interface QuizSetFormState {
  title: string;
  description: string;
  categoryId: number | null;
  isPublic: boolean;
}

interface QuestionFormState {
  id?: number;
  questionText: string;
  imageUrl: string;
  explanationText: string;
  categoryId: number | null;
  quizSetId: number | null;
  difficulty: number;
  questionType: QuestionType;
  options: QuestionOptionDto[];
}

interface RandomFormState {
  categoryId: number | null;
  difficulty: number | null;
  count: number;
}

const OPTION_KEYS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const QUESTION_TYPES: Array<{ value: QuestionType; label: string }> = [
  { value: 'MultipleChoice', label: 'Single Choice' },
  { value: 'MultipleCorrect', label: 'Multiple Choice' },
  { value: 'TrueFalse', label: 'True / False' },
];
const DIFFICULTIES = [
  { value: 1, label: 'Easy' },
  { value: 2, label: 'Medium' },
  { value: 3, label: 'Hard' },
];

const emptyQuizSetForm: QuizSetFormState = {
  title: '',
  description: '',
  categoryId: null,
  isPublic: false,
};

const makeOption = (index: number, text = '', isCorrect = false): QuestionOptionDto => ({
  key: OPTION_KEYS[index] ?? String(index + 1),
  text,
  isCorrect,
  displayOrder: index + 1,
});

const defaultQuestionForm = (categoryId: number | null = null, quizSetId: number | null = null): QuestionFormState => ({
  questionText: '',
  imageUrl: '',
  explanationText: '',
  categoryId,
  quizSetId,
  difficulty: 1,
  questionType: 'MultipleChoice',
  options: [
    makeOption(0, '', true),
    makeOption(1),
    makeOption(2),
    makeOption(3),
  ],
});

const getQuestionCount = (quizSet: QuizSetDto) =>
  quizSet.totalQuestions ?? quizSet.questionCount ?? 0;

const getCategoryName = (quizSet: QuizSetDto) =>
  quizSet.categoryName ?? quizSet.category?.name ?? 'No category';

const getCreatorName = (quizSet: QuizSetDto) =>
  quizSet.creatorUsername ?? quizSet.creator?.username ?? 'Unknown';

const getDifficultyLabel = (quizSet: QuizSetDto | QuizSetDetailDto) =>
  quizSet.difficultyLabel ?? inferDifficultyFromQuestions('questions' in quizSet ? quizSet.questions : []);

const inferDifficultyFromQuestions = (questions: QuestionDto[] = []) => {
  if (!questions.length) return 'Mixed';
  const average = questions.reduce((sum, q) => sum + (q.difficulty || 1), 0) / questions.length;
  if (average < 1.5) return 'Easy';
  if (average < 2.5) return 'Medium';
  return 'Hard';
};

const trimOrNull = (value: string) => {
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
};

const resequenceOptions = (options: QuestionOptionDto[]) =>
  options.map((option, index) => ({
    ...option,
    key: OPTION_KEYS[index] ?? String(index + 1),
    displayOrder: index + 1,
  }));

const optionMatchesCorrectAnswer = (option: QuestionOptionDto, correctAnswer?: string) => {
  if (!correctAnswer) return false;
  const normalized = correctAnswer.trim().toLowerCase();
  return option.key.toLowerCase() === normalized || option.text.trim().toLowerCase() === normalized;
};

const normalizeQuestionOptions = (question: QuestionDto): QuestionOptionDto[] => {
  if (question.options?.length) {
    return resequenceOptions(
      [...question.options]
        .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0))
        .map((option, index) => ({
          ...option,
          key: option.key || OPTION_KEYS[index],
          isCorrect: Boolean(option.isCorrect) || optionMatchesCorrectAnswer(option, question.correctAnswer),
          displayOrder: option.displayOrder || index + 1,
        })),
    );
  }

  const legacyOptions = [
    question.optionA,
    question.optionB,
    question.optionC,
    question.optionD,
  ]
    .map((text, index) => makeOption(index, text ?? '', false))
    .filter(option => option.text.trim().length > 0);

  return legacyOptions.map(option => ({
    ...option,
    isCorrect: optionMatchesCorrectAnswer(option, question.correctAnswer),
  }));
};

const questionToFormState = (
  question: QuestionDto,
  fallbackCategoryId: number | null = null,
  fallbackQuizSetId: number | null = null,
): QuestionFormState => {
  const normalizedOptions = normalizeQuestionOptions(question);
  const hasCorrect = normalizedOptions.some(option => option.isCorrect);
  const options = hasCorrect
    ? normalizedOptions
    : normalizedOptions.map((option, index) => ({ ...option, isCorrect: index === 0 }));

  return {
    id: question.id,
    questionText: question.questionText ?? '',
    imageUrl: question.imageUrl ?? '',
    explanationText: question.explanationText ?? '',
    categoryId: question.categoryId ?? fallbackCategoryId,
    quizSetId: question.quizSetId ?? fallbackQuizSetId,
    difficulty: question.difficulty || 1,
    questionType: (question.questionType as QuestionType) || 'MultipleChoice',
    options: options.length ? resequenceOptions(options) : defaultQuestionForm(fallbackCategoryId, fallbackQuizSetId).options,
  };
};

const buildQuestionPayload = (form: QuestionFormState, forcedQuizSetId?: number | null): QuestionDto => {
  const options = resequenceOptions(form.options)
    .map(option => ({
      ...option,
      text: option.text.trim(),
      imageUrl: option.imageUrl ?? null,
    }))
    .filter(option => option.text.length > 0);

  const firstCorrect = options.find(option => option.isCorrect) ?? options[0];

  return {
    id: form.id,
    categoryId: form.categoryId,
    quizSetId: forcedQuizSetId ?? form.quizSetId,
    questionText: form.questionText.trim(),
    imageUrl: trimOrNull(form.imageUrl),
    explanationText: trimOrNull(form.explanationText),
    difficulty: form.difficulty,
    questionType: form.questionType,
    options,
    optionA: options[0]?.text ?? '',
    optionB: options[1]?.text ?? '',
    optionC: options[2]?.text ?? '',
    optionD: options[3]?.text ?? '',
    correctAnswer: firstCorrect?.text ?? '',
  };
};

const validateQuestionForm = (form: QuestionFormState) => {
  const options = form.options.filter(option => option.text.trim().length > 0);
  const correctCount = options.filter(option => option.isCorrect).length;
  const texts = options.map(o => o.text.trim().toLowerCase());
  const hasDuplicates = texts.length !== new Set(texts).size;

  if (!form.questionText.trim()) return 'Question text is required.';
  if (options.length < 2) return 'Add at least two options.';
  if (form.options.some(option => !option.text.trim())) return 'Remove empty options or fill them in.';
  if (hasDuplicates) return 'Duplicate options are not allowed.';
  if (form.questionType === 'TrueFalse' && correctCount !== 1) return 'Select exactly one correct answer.';
  if (form.questionType === 'MultipleCorrect' && correctCount < 1) return 'Choose at least one correct option.';
  if (form.questionType === 'MultipleChoice' && correctCount !== 1) return 'Select exactly one correct answer.';
  return null;
};

const getErrorMessage = (error: unknown) => {
  const err = error as {
    message?: string;
    response?: {
      data?: {
        message?: string;
        title?: string;
        errors?: Record<string, string[]>;
      } | string;
    };
  };
  const data = err.response?.data;
  if (typeof data === 'string') return data;
  if (data?.message) return data.message;
  if (data?.title) return data.title;
  if (data?.errors) return Object.values(data.errors).flat().join(' ');
  return err.message ?? 'Something went wrong.';
};

function DifficultyBadge({ difficulty }: { difficulty: string }) {
  return (
    <span className={`qs-difficulty qs-difficulty--${difficulty.toLowerCase()}`}>
      {difficulty}
    </span>
  );
}

function StatusBadge({ isPublic }: { isPublic: boolean }) {
  return (
    <span className={`qs-status ${isPublic ? 'qs-status--public' : 'qs-status--private'}`}>
      <span className="material-symbols-outlined">{isPublic ? 'public' : 'lock'}</span>
      {isPublic ? 'Public' : 'Private'}
    </span>
  );
}

interface QuizSetCardProps {
  quizSet: QuizSetDto;
  selected?: boolean;
  canManage?: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onAddQuestion: () => void;
}

function QuizSetCard({
  quizSet,
  selected,
  canManage,
  onSelect,
  onEdit,
  onDelete,
  onAddQuestion,
}: QuizSetCardProps) {
  const handleButtonClick = (event: MouseEvent, action: () => void) => {
    event.stopPropagation();
    action();
  };

  return (
    <article
      className={`qs-card ${selected ? 'qs-card--selected' : ''}`}
      onClick={onSelect}
    >
      <div className="qs-card-top">
        <span className="qs-category-pill">{getCategoryName(quizSet)}</span>
        <StatusBadge isPublic={quizSet.isPublic} />
      </div>
      <h3>{quizSet.title}</h3>
      <p>{quizSet.description || 'No description yet.'}</p>
      <div className="qs-card-meta">
        <span>
          <span className="material-symbols-outlined">quiz</span>
          {getQuestionCount(quizSet)} questions
        </span>
        <span>
          <span className="material-symbols-outlined">person</span>
          {getCreatorName(quizSet)}
        </span>
        <DifficultyBadge difficulty={getDifficultyLabel(quizSet)} />
      </div>
      {canManage && (
        <div className="qs-card-actions">
          <button type="button" onClick={event => handleButtonClick(event, onAddQuestion)}>
            <span className="material-symbols-outlined">add</span>
            Add
          </button>
          <button type="button" onClick={event => handleButtonClick(event, onEdit)}>
            <span className="material-symbols-outlined">edit</span>
            Edit
          </button>
          <button type="button" className="qs-danger-link" onClick={event => handleButtonClick(event, onDelete)}>
            <span className="material-symbols-outlined">delete</span>
            Delete
          </button>
        </div>
      )}
    </article>
  );
}

interface QuizSetModalProps {
  title: string;
  categories: CategoryDto[];
  initialValue: QuizSetFormState;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (form: QuizSetFormState) => Promise<void>;
}

function QuizSetModal({ title, categories, initialValue, isSaving, onClose, onSubmit }: QuizSetModalProps) {
  const [form, setForm] = useState<QuizSetFormState>(initialValue);
  const [formError, setFormError] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.title.trim()) {
      setFormError('Title is required.');
      return;
    }
    setFormError('');
    await onSubmit(form);
  };

  return (
    <div className="qs-modal-overlay" role="dialog" aria-modal="true">
      <div className="qs-modal">
        <div className="qs-modal-header">
          <h2>{title}</h2>
          <button type="button" className="qs-icon-btn" onClick={onClose} aria-label="Close">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        <form className="qs-form" onSubmit={handleSubmit}>
          {formError && <div className="qs-form-error">{formError}</div>}
          <label>
            <span>Title</span>
            <input
              value={form.title}
              onChange={event => setForm(prev => ({ ...prev, title: event.target.value }))}
              maxLength={100}
              disabled={isSaving}
              autoFocus
            />
          </label>
          <label>
            <span>Description</span>
            <textarea
              value={form.description}
              onChange={event => setForm(prev => ({ ...prev, description: event.target.value }))}
              rows={3}
              disabled={isSaving}
            />
          </label>
          <div className="qs-form-row">
            <label>
              <span>Category</span>
              <select
                value={form.categoryId ?? ''}
                onChange={event => setForm(prev => ({
                  ...prev,
                  categoryId: event.target.value ? Number(event.target.value) : null,
                }))}
                disabled={isSaving}
              >
                <option value="">No category</option>
                {categories.map(category => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </label>
            <label className="qs-check-label">
              <input
                type="checkbox"
                checked={form.isPublic}
                onChange={event => setForm(prev => ({ ...prev, isPublic: event.target.checked }))}
                disabled={isSaving}
              />
              <span>Public quiz set</span>
            </label>
          </div>
          <div className="qs-modal-actions">
            <button type="button" className="qs-btn qs-btn--ghost" onClick={onClose} disabled={isSaving}>
              Cancel
            </button>
            <button type="submit" className="qs-btn qs-btn--primary" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface QuestionModalProps {
  title: string;
  categories: CategoryDto[];
  initialValue: QuestionFormState;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (form: QuestionFormState) => Promise<void>;
}

function QuestionModal({ title, categories, initialValue, isSaving, onClose, onSubmit }: QuestionModalProps) {
  const [form, setForm] = useState<QuestionFormState>(initialValue);
  const [formError, setFormError] = useState('');
  const [optionErrors, setOptionErrors] = useState<Record<number, string>>({});
  const [bulkText, setBulkText] = useState('');
  const [showBulk, setShowBulk] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const isSingle = form.questionType === 'MultipleChoice';
  const isMultiple = form.questionType === 'MultipleCorrect';
  const isTrueFalse = form.questionType === 'TrueFalse';
  const minOptions = isTrueFalse ? 2 : 2;

  const setQuestionType = (questionType: QuestionType) => {
    if (questionType === 'TrueFalse') {
      setForm(prev => ({
        ...prev,
        questionType,
        options: [
          makeOption(0, 'True', true),
          makeOption(1, 'False', false),
        ],
      }));
      return;
    }
    setForm(prev => {
      const base = prev.options.length >= 2 ? prev.options : [makeOption(0, '', true), makeOption(1)];
      return { ...prev, questionType, options: resequenceOptions(base) };
    });
  };

  const updateOption = (index: number, text: string) => {
    setForm(prev => ({
      ...prev,
      options: prev.options.map((opt, i) => i === index ? { ...opt, text } : opt),
    }));
    setOptionErrors(prev => {
      const next = { ...prev };
      delete next[index];
      return next;
    });
  };

  const toggleCorrect = (index: number) => {
    setForm(prev => ({
      ...prev,
      options: prev.options.map((opt, i) => ({
        ...opt,
        isCorrect: isMultiple
          ? i === index ? !opt.isCorrect : opt.isCorrect
          : i === index,
      })),
    }));
  };

  const addOption = () => {
    setForm(prev => ({
      ...prev,
      options: [...prev.options, makeOption(prev.options.length)],
    }));
  };

  const removeOption = (index: number) => {
    setForm(prev => {
      if (prev.options.length <= minOptions) return prev;
      const next = prev.options.filter((_, i) => i !== index);
      const hasCorrect = next.some(o => o.isCorrect);
      return {
        ...prev,
        options: resequenceOptions(next).map((o, i) => ({
          ...o,
          isCorrect: hasCorrect ? o.isCorrect : i === 0,
        })),
      };
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isTrueFalse && form.options.length < 10) {
        addOption();
        setTimeout(() => inputRefs.current[form.options.length]?.focus(), 0);
      }
    }
    if (e.key === 'Backspace' && !form.options[index].text && form.options.length > minOptions) {
      removeOption(index);
      setTimeout(() => {
        const focusIdx = Math.min(index, form.options.length - 2);
        inputRefs.current[focusIdx]?.focus();
      }, 0);
    }
  };

  const confirmBulk = () => {
    const lines = bulkText.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) return;
    const newOptions = lines.map((text, i) => makeOption(i, text, false));
    setForm(prev => ({ ...prev, options: newOptions }));
    setShowBulk(false);
    setBulkText('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateQuestionForm(form);
    if (err) {
      setFormError(err);
      return;
    }
    setFormError('');
    await onSubmit(form);
  };

  return (
    <div className="qs-modal-overlay" role="dialog" aria-modal="true">
      <div className="qs-modal qs-modal--wide">
        <div className="qs-modal-header">
          <h2>{title}</h2>
          <button type="button" className="qs-icon-btn" onClick={onClose} aria-label="Close">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        <form className="qs-form" onSubmit={handleSubmit}>
          {formError && <div className="qs-form-error">{formError}</div>}

          <label>
            <span>Question text</span>
            <textarea
              value={form.questionText}
              onChange={e => setForm(p => ({ ...p, questionText: e.target.value }))}
              rows={2}
              maxLength={1000}
              disabled={isSaving}
              autoFocus
            />
          </label>

          <div className="qs-form-row qs-form-row--thirds">
            <label>
              <span>Category</span>
              <select value={form.categoryId ?? ''} onChange={e => setForm(p => ({ ...p, categoryId: e.target.value ? Number(e.target.value) : null }))} disabled={isSaving}>
                <option value="">No category</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label>
              <span>Difficulty</span>
              <select value={form.difficulty} onChange={e => setForm(p => ({ ...p, difficulty: Number(e.target.value) }))} disabled={isSaving}>
                {DIFFICULTIES.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
              </select>
            </label>
            <label>
              <span>Question type</span>
              <select value={form.questionType} onChange={e => setQuestionType(e.target.value as QuestionType)} disabled={isSaving}>
                {QUESTION_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </label>
          </div>

          <div className="qs-form-row">
            <label>
              <span>Image URL</span>
              <input value={form.imageUrl} onChange={e => setForm(p => ({ ...p, imageUrl: e.target.value }))} disabled={isSaving} />
            </label>
            <label>
              <span>Explanation</span>
              <input value={form.explanationText} onChange={e => setForm(p => ({ ...p, explanationText: e.target.value }))} disabled={isSaving} />
            </label>
          </div>

          <div className="qs-options-editor">
            <div className="qs-options-header">
              <span>Options</span>
              <div style={{ display: 'flex', gap: 6 }}>
                {!isTrueFalse && (
                  <button type="button" className="qs-small-btn" onClick={() => setShowBulk(true)} disabled={isSaving}>
                    <span className="material-symbols-outlined">playlist_add</span>
                    Bulk Add
                  </button>
                )}
                {!isTrueFalse && form.options.length < 10 && (
                  <button type="button" className="qs-small-btn" onClick={addOption} disabled={isSaving}>
                    <span className="material-symbols-outlined">add</span>
                    Add option
                  </button>
                )}
              </div>
            </div>

            <div className="qs-option-rows">
              {form.options.map((option, index) => (
                <div key={`${option.key}-${index}`} className="qs-option-row qs-option-row--new">
                  <label className={`qs-option-select ${option.isCorrect ? 'qs-option-select--active' : ''}`}>
                    <input
                      type={isMultiple ? 'checkbox' : 'radio'}
                      name="correct-option"
                      checked={option.isCorrect}
                      onChange={() => toggleCorrect(index)}
                      disabled={isSaving}
                    />
                    <span className="material-symbols-outlined">
                      {isMultiple ? (option.isCorrect ? 'check_box' : 'check_box_outline_blank') : (option.isCorrect ? 'radio_button_checked' : 'radio_button_unchecked')}
                    </span>
                  </label>
                  <span className="qs-option-key">{option.key}</span>
                  <input
                    ref={el => { inputRefs.current[index] = el; }}
                    value={option.text}
                    onChange={e => updateOption(index, e.target.value)}
                    onKeyDown={e => handleKeyDown(e, index)}
                    placeholder={isTrueFalse ? '' : `Option ${option.key}`}
                    disabled={isSaving || isTrueFalse}
                    className={optionErrors[index] ? 'qs-input--error' : ''}
                  />
                  {!isTrueFalse && form.options.length > minOptions && (
                    <button
                      type="button"
                      className="qs-icon-btn qs-icon-btn--danger"
                      onClick={() => removeOption(index)}
                      disabled={isSaving}
                      aria-label={`Remove option ${option.key}`}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 16 }}>close</span>
                    </button>
                  )}
                  {isTrueFalse && <div style={{ width: 34 }} />}
                </div>
              ))}
            </div>
          </div>

          <div className="qs-modal-actions">
            <button type="button" className="qs-btn qs-btn--ghost" onClick={onClose} disabled={isSaving}>
              Cancel
            </button>
            <button type="submit" className="qs-btn qs-btn--primary" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save question'}
            </button>
          </div>
        </form>

        {showBulk && (
          <div className="qs-modal-overlay" role="dialog" aria-modal="true" style={{ zIndex: 300 }}>
            <div className="qs-modal" style={{ maxWidth: 420 }}>
              <div className="qs-modal-header">
                <h2>Bulk Add Options</h2>
                <button type="button" className="qs-icon-btn" onClick={() => setShowBulk(false)} aria-label="Close">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <p style={{ color: 'rgba(255,255,255,0.45)', fontSize: 12, marginBottom: 8 }}>
                Paste each option on a new line:
              </p>
              <textarea
                value={bulkText}
                onChange={e => setBulkText(e.target.value)}
                rows={6}
                style={{
                  width: '100%',
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: 8,
                  color: '#fff',
                  padding: 10,
                  outline: 'none',
                  fontSize: 13,
                  resize: 'vertical',
                }}
                placeholder={"Java\nPython\nHTML\nCSS"}
                autoFocus
              />
              <div className="qs-modal-actions" style={{ marginTop: 12 }}>
                <button type="button" className="qs-btn qs-btn--ghost" onClick={() => setShowBulk(false)}>Cancel</button>
                <button type="button" className="qs-btn qs-btn--primary" onClick={confirmBulk}>
                  <span className="material-symbols-outlined">check</span>
                  Confirm
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface QuestionListProps {
  questions: QuestionDto[];
  canManage?: boolean;
  onEdit?: (question: QuestionDto) => void;
  onDelete?: (question: QuestionDto) => void;
}

function QuestionList({ questions, canManage, onEdit, onDelete }: QuestionListProps) {
  if (!questions.length) {
    return (
      <div className="qs-empty">
        <span className="material-symbols-outlined">quiz</span>
        <p>No questions found.</p>
      </div>
    );
  }

  return (
    <div className="qs-question-list">
      {questions.map((question, index) => {
        const options = normalizeQuestionOptions(question);
        const difficulty = DIFFICULTIES.find(item => item.value === question.difficulty)?.label ?? 'Easy';
        return (
          <article key={question.id ?? `${question.questionText}-${index}`} className="qs-question-card">
            <div className="qs-question-head">
              <div>
                <span className="qs-question-number">Question {index + 1}</span>
                <h3>{question.questionText}</h3>
              </div>
              <div className="qs-question-actions">
                <DifficultyBadge difficulty={difficulty} />
                {canManage && question.id && (
                  <>
                    <button type="button" className="qs-icon-btn" onClick={() => onEdit?.(question)} aria-label="Edit question">
                      <span className="material-symbols-outlined">edit</span>
                    </button>
                    <button type="button" className="qs-icon-btn qs-icon-btn--danger" onClick={() => onDelete?.(question)} aria-label="Delete question">
                      <span className="material-symbols-outlined">delete</span>
                    </button>
                  </>
                )}
              </div>
            </div>
            {question.imageUrl && (
              <img className="qs-question-image" src={question.imageUrl} alt="" />
            )}
            <div className="qs-option-list">
              {options.map(option => (
                <div key={`${question.id}-${option.key}`} className={`qs-option-view ${option.isCorrect ? 'qs-option-view--correct' : ''}`}>
                  <span>{option.key}.</span>
                  <p>{option.text}</p>
                  {option.isCorrect && <span className="material-symbols-outlined">check_circle</span>}
                </div>
              ))}
            </div>
            {question.explanationText && (
              <p className="qs-explanation">{question.explanationText}</p>
            )}
          </article>
        );
      })}
    </div>
  );
}

export default function QuizSetsPage() {
  const { user } = useSelector((state: RootState) => state.auth);

  const [activeTab, setActiveTab] = useState<QuizSetTab>('public');
  const [publicQuizSets, setPublicQuizSets] = useState<QuizSetDto[]>([]);
  const [myQuizSets, setMyQuizSets] = useState<QuizSetDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [selectedQuizSet, setSelectedQuizSet] = useState<QuizSetDetailDto | null>(null);
  const [selectedQuizSetQuestions, setSelectedQuizSetQuestions] = useState<QuestionDto[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<number | 'all'>('all');
  const [flashcardPractice, setFlashcardPractice] = useState<{
    title: string;
    questions: QuestionDto[];
    initialIndex: number;
  } | null>(null);

  const startFlashcardPractice = (quizSet: QuizSetDto | QuizSetDetailDto, questions: QuestionDto[]) => {
    if (!questions.length) {
      setError('This quiz set has no questions.');
      return;
    }
    const shuffled = [...questions].sort(() => Math.random() - 0.5);
    setFlashcardPractice({ title: quizSet.title, questions: shuffled, initialIndex: 0 });
  };

  const [isLoading, setIsLoading] = useState(false);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const cursorRef = useRef<{ public: number | null; my: number | null; questions: number | null }>({
    public: null, my: null, questions: null,
  });
  const hasMoreRef = useRef<{ public: boolean; my: boolean; questions: boolean }>({
    public: true, my: true, questions: true,
  });
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const [showQuizSetModal, setShowQuizSetModal] = useState(false);
  const [editingQuizSet, setEditingQuizSet] = useState<QuizSetDto | null>(null);
  const [questionModal, setQuestionModal] = useState<{
    title: string;
    initialValue: QuestionFormState;
    quizSetId?: number | null;
    mode: 'add-to-set' | 'edit';
  } | null>(null);

  const filteredPublicQuizSets = useMemo(
    () => filterQuizSets(publicQuizSets, search, categoryFilter),
    [publicQuizSets, search, categoryFilter],
  );

  const filteredMyQuizSets = useMemo(
    () => filterQuizSets(myQuizSets, search, categoryFilter),
    [myQuizSets, search, categoryFilter],
  );

  const selectedCanManage = Boolean(
    selectedQuizSet?.creatorId && user?.id && selectedQuizSet.creatorId === user.id,
  ) || myQuizSets.some(quizSet => quizSet.id === selectedQuizSet?.id);

  const practiceQuizSets = useMemo(() => {
    const map = new Map<number, QuizSetDto>();
    for (const qs of publicQuizSets) if (qs.id) map.set(qs.id, qs);
    for (const qs of myQuizSets) if (qs.id) map.set(qs.id, qs);
    return Array.from(map.values());
  }, [publicQuizSets, myQuizSets]);

  useEffect(() => {
    void loadInitialData();
  }, []);

  async function loadInitialData() {
    setIsLoading(true);
    setError('');
    cursorRef.current = { public: null, my: null, questions: null };
    hasMoreRef.current = { public: true, my: true, questions: true };
    try {
      const [publicResult, myResult, categoryData] = await Promise.all([
        quizSetApi.getPublicQuizSetsCursor(null, 20),
        quizSetApi.getMyQuizSetsCursor(null, 20),
        quizSetApi.getCategories(),
      ]);
      setPublicQuizSets(publicResult.items);
      cursorRef.current.public = publicResult.nextCursor;
      hasMoreRef.current.public = publicResult.hasMore;
      setMyQuizSets(myResult.items);
      cursorRef.current.my = myResult.nextCursor;
      hasMoreRef.current.my = myResult.hasMore;
      setCategories(categoryData.filter(category => category.isActive !== false));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }

  async function loadQuizSets() {
    setIsLoading(true);
    setError('');
    cursorRef.current = { public: null, my: null, questions: null };
    hasMoreRef.current = { public: true, my: true, questions: true };
    try {
      const [publicResult, myResult] = await Promise.all([
        quizSetApi.getPublicQuizSetsCursor(null, 20),
        quizSetApi.getMyQuizSetsCursor(null, 20),
      ]);
      setPublicQuizSets(publicResult.items);
      cursorRef.current.public = publicResult.nextCursor;
      hasMoreRef.current.public = publicResult.hasMore;
      setMyQuizSets(myResult.items);
      cursorRef.current.my = myResult.nextCursor;
      hasMoreRef.current.my = myResult.hasMore;
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }

  async function loadMoreQuizSets() {
    const key = activeTab === 'public' ? 'public' : 'my';
    if (isLoadingMore || !hasMoreRef.current[key]) return;
    setIsLoadingMore(true);
    try {
      const cursor = cursorRef.current[key];
      const fetchFn = activeTab === 'public'
        ? quizSetApi.getPublicQuizSetsCursor
        : quizSetApi.getMyQuizSetsCursor;
      const result = await fetchFn(cursor, 20);
      const setter = activeTab === 'public' ? setPublicQuizSets : setMyQuizSets;
      setter(prev => {
        const existingIds = new Set(prev.map(q => q.id));
        const newItems = result.items.filter(q => !existingIds.has(q.id));
        return [...prev, ...newItems];
      });
      cursorRef.current[key] = result.nextCursor;
      hasMoreRef.current[key] = result.hasMore;
    } catch {
      // silently ignore load-more errors
    } finally {
      setIsLoadingMore(false);
    }
  }

  async function loadMoreQuestions() {
    if (isDetailLoading || !hasMoreRef.current.questions || !selectedQuizSet) return;
    setIsDetailLoading(true);
    try {
      const cursor = cursorRef.current.questions;
      const result = await quizSetApi.getQuizSetQuestionsCursor(selectedQuizSet.id, cursor, 20);
      setSelectedQuizSetQuestions(prev => {
        const existingIds = new Set(prev.map(q => q.id));
        const newItems = result.items.filter(q => q.id && !existingIds.has(q.id));
        return [...prev, ...newItems];
      });
      cursorRef.current.questions = result.nextCursor;
      hasMoreRef.current.questions = result.hasMore;
    } catch {
      // silently ignore
    } finally {
      setIsDetailLoading(false);
    }
  }

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting) {
          if (activeTab === 'public' || activeTab === 'my') {
            void loadMoreQuizSets();
          }
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [activeTab, isLoadingMore, selectedQuizSet]);

  async function selectQuizSet(quizSetId: number) {
    setIsDetailLoading(true);
    setError('');
    cursorRef.current.questions = null;
    hasMoreRef.current.questions = true;
    try {
      const [detail, questionsResult] = await Promise.all([
        quizSetApi.getQuizSetDetail(quizSetId),
        quizSetApi.getQuizSetQuestionsCursor(quizSetId, null, 20),
      ]);
      setSelectedQuizSet(detail);
      setSelectedQuizSetQuestions(questionsResult.items);
      cursorRef.current.questions = questionsResult.nextCursor;
      hasMoreRef.current.questions = questionsResult.hasMore;
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsDetailLoading(false);
    }
  }

  async function refreshSelectedQuizSet(quizSetId = selectedQuizSet?.id) {
    if (!quizSetId) return;
    setIsDetailLoading(true);
    cursorRef.current.questions = null;
    hasMoreRef.current.questions = true;
    try {
      const [detail, questionsResult] = await Promise.all([
        quizSetApi.getQuizSetDetail(quizSetId),
        quizSetApi.getQuizSetQuestionsCursor(quizSetId, null, 20),
      ]);
      setSelectedQuizSet(detail);
      setSelectedQuizSetQuestions(questionsResult.items);
      cursorRef.current.questions = questionsResult.nextCursor;
      hasMoreRef.current.questions = questionsResult.hasMore;
    } catch {
      // ignore
    } finally {
      setIsDetailLoading(false);
    }
  }

  const openCreateQuizSet = () => {
    setEditingQuizSet(null);
    setShowQuizSetModal(true);
  };

  const openEditQuizSet = (quizSet: QuizSetDto) => {
    setEditingQuizSet(quizSet);
    setShowQuizSetModal(true);
  };

  const openAddQuestion = (quizSet: QuizSetDto | QuizSetDetailDto) => {
    setQuestionModal({
      title: `Add question to ${quizSet.title}`,
      initialValue: defaultQuestionForm(quizSet.categoryId ?? null, quizSet.id),
      quizSetId: quizSet.id,
      mode: 'add-to-set',
    });
  };

  const openEditQuestion = (question: QuestionDto) => {
    setQuestionModal({
      title: 'Edit question',
      initialValue: questionToFormState(question, selectedQuizSet?.categoryId ?? null, selectedQuizSet?.id ?? null),
      quizSetId: question.quizSetId ?? selectedQuizSet?.id ?? null,
      mode: 'edit',
    });
  };

  const closeQuizSetModal = () => {
    setShowQuizSetModal(false);
    setEditingQuizSet(null);
  };

  const handleSaveQuizSet = async (form: QuizSetFormState) => {
    setIsSaving(true);
    setError('');
    setNotice('');
    const payload: CreateQuizSetDto = {
      title: form.title.trim(),
      description: trimOrNull(form.description),
      categoryId: form.categoryId,
      isPublic: form.isPublic,
      isAIGenerated: false,
    };

    try {
      if (editingQuizSet) {
        const updated = await quizSetApi.updateQuizSet(editingQuizSet.id, payload);
        setNotice('Quiz set updated.');
        if (selectedQuizSet?.id === editingQuizSet.id) {
          await refreshSelectedQuizSet(updated.id);
        }
      } else {
        const created = await quizSetApi.createQuizSet(payload);
        setNotice('Quiz set created.');
        await selectQuizSet(created.id);
        setActiveTab('my');
      }
      closeQuizSetModal();
      await loadQuizSets();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteQuizSet = async (quizSet: QuizSetDto) => {
    if (!window.confirm(`Delete "${quizSet.title}"?`)) return;
    setIsSaving(true);
    setError('');
    setNotice('');
    try {
      await quizSetApi.deleteQuizSet(quizSet.id);
      if (selectedQuizSet?.id === quizSet.id) setSelectedQuizSet(null);
      setNotice('Quiz set deleted.');
      await loadQuizSets();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveQuestion = async (form: QuestionFormState) => {
    if (!questionModal) return;
    setIsSaving(true);
    setError('');
    setNotice('');
    const payload = buildQuestionPayload(form, questionModal.quizSetId);

    try {
      if (questionModal.quizSetId && form.id) {
        await quizSetApi.updateQuestion(form.id, payload);
        if (selectedQuizSet) await refreshSelectedQuizSet(selectedQuizSet.id);
        setNotice('Question updated.');
      } else if (questionModal.quizSetId) {
        await quizSetApi.addQuestionToQuizSet(questionModal.quizSetId, payload);
        await refreshSelectedQuizSet(questionModal.quizSetId);
        setNotice('Question added to quiz set.');
      } else if (form.id) {
        await quizSetApi.updateQuestion(form.id, payload);
        setNotice('Question updated.');
      } else {
        await quizSetApi.createQuestion(payload);
        setNotice('Question created.');
      }
      await loadQuizSets();
      setQuestionModal(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteQuestion = async (question: QuestionDto) => {
    if (!question.id || !window.confirm('Delete this question?')) return;
    setIsSaving(true);
    setError('');
    setNotice('');
    try {
      await quizSetApi.deleteQuestion(question.id);
      if (selectedQuizSet) await refreshSelectedQuizSet(selectedQuizSet.id);
      await loadQuizSets();
      setNotice('Question deleted.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const quizSetModalInitialValue: QuizSetFormState = editingQuizSet
    ? {
      title: editingQuizSet.title,
      description: editingQuizSet.description ?? '',
      categoryId: editingQuizSet.categoryId ?? null,
      isPublic: editingQuizSet.isPublic,
    }
    : emptyQuizSetForm;

  const activeQuizSets = activeTab === 'my' ? filteredMyQuizSets : filteredPublicQuizSets;
  const canManageList = activeTab === 'my';

  return (
    <AppLayout>
      <div className="qs-page">
        <div className="qs-header">
          <div>
            <h1>Quiz Sets</h1>
            <p>Browse public sets, manage your own sets, and maintain question content.</p>
          </div>
          <div className="qs-header-actions">
            <button type="button" className="qs-btn qs-btn--ghost" onClick={() => void loadInitialData()} disabled={isLoading}>
              <span className="material-symbols-outlined">refresh</span>
              Refresh
            </button>
            <button type="button" className="qs-btn qs-btn--primary" onClick={openCreateQuizSet}>
              <span className="material-symbols-outlined">add</span>
              New quiz set
            </button>
          </div>
        </div>

        <div className="qs-tabs">
          {[
            ['public', 'Public sets', 'public'],
            ['my', 'My sets', 'folder_managed'],
            ['practice', 'Flashcard Practice', 'auto_stories'],
          ].map(([value, label, icon]) => (
            <button
              key={value}
              type="button"
              className={activeTab === value ? 'active' : ''}
              onClick={() => setActiveTab(value as QuizSetTab)}
            >
              <span className="material-symbols-outlined">{icon}</span>
              {label}
            </button>
          ))}
        </div>

        {error && <div className="qs-alert qs-alert--error">{error}</div>}
        {notice && <div className="qs-alert qs-alert--success">{notice}</div>}

        {(activeTab === 'public' || activeTab === 'my') && (
          <div className="qs-layout">
            <aside className="qs-list-pane">
              <div className="qs-toolbar">
                <label className="qs-search">
                  <span className="material-symbols-outlined">search</span>
                  <input
                    value={search}
                    onChange={event => setSearch(event.target.value)}
                    placeholder="Search title"
                  />
                </label>
                <select
                  value={categoryFilter}
                  onChange={event => setCategoryFilter(event.target.value === 'all' ? 'all' : Number(event.target.value))}
                >
                  <option value="all">All categories</option>
                  {categories.map(category => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </div>

              {isLoading ? (
                <div className="qs-skeleton-stack">
                  <div />
                  <div />
                  <div />
                </div>
              ) : activeQuizSets.length ? (
                <div className="qs-card-list">
                  {activeQuizSets.map(quizSet => (
                    <QuizSetCard
                      key={quizSet.id}
                      quizSet={quizSet}
                      selected={selectedQuizSet?.id === quizSet.id}
                      canManage={canManageList}
                      onSelect={() => void selectQuizSet(quizSet.id)}
                      onEdit={() => openEditQuizSet(quizSet)}
                      onDelete={() => void handleDeleteQuizSet(quizSet)}
                      onAddQuestion={() => openAddQuestion(quizSet)}
                    />
                  ))}
                  <div ref={sentinelRef} style={{ height: 1 }} />
                  {isLoadingMore && (
                    <div className="qs-skeleton-stack"><div /><div /><div /></div>
                  )}
                </div>
              ) : (
                <div className="qs-empty">
                  <span className="material-symbols-outlined">folder_off</span>
                  <p>No quiz sets found.</p>
                </div>
              )}
            </aside>

            <section className="qs-detail-pane">
              {isDetailLoading ? (
                <div className="qs-detail-loading">Loading detail...</div>
              ) : selectedQuizSet ? (
                <>
                  <div className="qs-detail-header">
                    <div>
                      <div className="qs-detail-kicker">{getCategoryName(selectedQuizSet)}</div>
                      <h2>{selectedQuizSet.title}</h2>
                      <p>{selectedQuizSet.description || 'No description yet.'}</p>
                      <div className="qs-detail-meta">
                        <span>{getQuestionCount(selectedQuizSet)} questions</span>
                        <DifficultyBadge difficulty={getDifficultyLabel(selectedQuizSet)} />
                        <StatusBadge isPublic={selectedQuizSet.isPublic} />
                        <span>Creator: {getCreatorName(selectedQuizSet)}</span>
                      </div>
                    </div>
                    <div className="qs-detail-actions">
                      <button type="button" className="qs-btn qs-btn--primary" onClick={() => {
                        startFlashcardPractice(selectedQuizSet, selectedQuizSetQuestions);
                      }}>
                        <span className="material-symbols-outlined">playing_cards</span>
                        Practice
                      </button>
                      {selectedCanManage && (
                        <>
                          <button type="button" className="qs-btn qs-btn--ghost" onClick={() => openAddQuestion(selectedQuizSet)}>
                            <span className="material-symbols-outlined">add</span>
                            Add question
                          </button>
                          <button type="button" className="qs-btn qs-btn--ghost" onClick={() => openEditQuizSet(selectedQuizSet)}>
                            <span className="material-symbols-outlined">edit</span>
                            Edit set
                          </button>
                          <button type="button" className="qs-btn qs-btn--danger" onClick={() => void handleDeleteQuizSet(selectedQuizSet)}>
                            <span className="material-symbols-outlined">delete</span>
                            Delete set
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <QuestionList
                    questions={selectedQuizSetQuestions}
                    canManage={selectedCanManage}
                    onEdit={openEditQuestion}
                    onDelete={question => void handleDeleteQuestion(question)}
                  />
                  {hasMoreRef.current.questions && (
                    <div ref={sentinelRef} style={{ height: 1 }} />
                  )}
                  {isDetailLoading && (
                    <div className="qs-skeleton-stack" style={{ marginTop: 8 }}>
                      <div /><div />
                    </div>
                  )}
                </>
              ) : (
                <div className="qs-empty qs-empty--detail">
                  <span className="material-symbols-outlined">view_list</span>
                  <p>Select a quiz set to view questions.</p>
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'practice' && (
          <FlashcardPractice
            quizSets={practiceQuizSets}
            isLoadingQuizSets={isLoading}
            onRefresh={() => void loadQuizSets()}
          />
        )}
      </div>

      {showQuizSetModal && (
        <QuizSetModal
          title={editingQuizSet ? 'Edit quiz set' : 'Create quiz set'}
          categories={categories}
          initialValue={quizSetModalInitialValue}
          isSaving={isSaving}
          onClose={closeQuizSetModal}
          onSubmit={handleSaveQuizSet}
        />
      )}

      {questionModal && (
        <QuestionModal
          title={questionModal.title}
          categories={categories}
          initialValue={questionModal.initialValue}
          isSaving={isSaving}
          onClose={() => setQuestionModal(null)}
          onSubmit={handleSaveQuestion}
        />
      )}

      {flashcardPractice && (
        <div className="qs-modal-overlay" role="dialog" aria-modal="true" style={{ zIndex: 1000 }}>
          <div className="qs-modal" style={{ maxWidth: 700, minHeight: 500 }}>
            <div className="qs-modal-header">
              <h2>Practice: {flashcardPractice.title}</h2>
              <button type="button" className="qs-icon-btn" onClick={() => setFlashcardPractice(null)} aria-label="Close">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <FlashcardDeck
              questions={flashcardPractice.questions}
              initialIndex={flashcardPractice.initialIndex}
              onClose={() => setFlashcardPractice(null)}
            />
          </div>
        </div>
      )}

      <style>{quizSetPageCSS}</style>
    </AppLayout>
  );
}

interface FlashcardPracticeProps {
  quizSets: QuizSetDto[];
  isLoadingQuizSets: boolean;
  onRefresh: () => void;
}

function FlashcardPractice({ quizSets, isLoadingQuizSets, onRefresh }: FlashcardPracticeProps) {
  const [step, setStep] = useState<'select' | 'practice' | 'results'>('select');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [questions, setQuestions] = useState<QuestionDto[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [slideDir, setSlideDir] = useState<'left' | 'right' | null>(null);
  const [slideReady, setSlideReady] = useState(false);
  const [cardKey, setCardKey] = useState(0);
  const animatingRef = useRef(false);

  useEffect(() => {
    if (slideDir) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setSlideReady(true);
        });
      });
    } else {
      setSlideReady(false);
    }
  }, [slideDir]);

  const filteredSets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quizSets.filter(s =>
      !q || s.title.toLowerCase().includes(q) ||
      (s.categoryName ?? '').toLowerCase().includes(q)
    );
  }, [quizSets, search]);

  const selectedSet = quizSets.find(s => s.id === selectedId);

  const handleStart = async () => {
    if (!selectedId) return;
    setIsLoading(true);
    try {
      const data = await quizSetApi.getPracticeQuestions(selectedId);
      const shuffled = [...data].sort(() => Math.random() - 0.5);
      setQuestions(shuffled);
      setIndex(0);
      setFlipped(false);
      setAnswers([]);
      setStep('practice');
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnswer = (known: boolean) => {
    if (animatingRef.current) return;
    setAnswers(prev => [...prev, known]);
    if (index < questions.length - 1) {
      animatingRef.current = true;
      setSlideDir('left');
    } else {
      setStep('results');
    }
  };

  const goPrev = () => {
    if (animatingRef.current || index <= 0) return;
    animatingRef.current = true;
    setSlideDir('right');
  };

  const handleSlideEnd = () => {
    if (!animatingRef.current || !slideDir) return;
    animatingRef.current = false;
    if (slideDir === 'left') {
      setIndex(i => i + 1);
    } else {
      setIndex(i => i - 1);
    }
    setFlipped(false);
    setSlideDir(null);
    setCardKey(k => k + 1);
  };

  const handlePracticeAgain = () => {
    const shuffled = [...questions].sort(() => Math.random() - 0.5);
    setQuestions(shuffled);
    setIndex(0);
    setFlipped(false);
    setAnswers([]);
    setStep('practice');
  };

  const question = questions[index];
  const correctCount = answers.filter(Boolean).length;
  const totalAnswered = answers.length;
  const accuracy = totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;
  const correctOption = question?.options?.find(o => o.isCorrect);
  const options = question?.options?.filter(o => o.text.trim()) ?? [];
  const difficultyLabel = DIFFICULTIES.find(d => d.value === (question?.difficulty ?? 1))?.label ?? 'Easy';

  if (step === 'practice' && questions.length > 0) {
    return (
      <section className="qs-full-pane qs-practice-full">
        <div className="qs-practice-deck">
          <div className="qs-practice-top">
            <div className="qs-practice-progress">
              <span className="qs-progress-label">Question <strong>{index + 1}</strong> of {questions.length}</span>
              <div className="qs-practice-bar">
                <div style={{ width: `${((index + 1) / questions.length) * 100}%` }} />
              </div>
            </div>
            <div className="qs-live-stats">
              <span className="qs-live-stat qs-live-stat--known">
                <span className="material-symbols-outlined">check_circle</span>
                {correctCount}
              </span>
              <span className="qs-live-stat qs-live-stat--unknown">
                <span className="material-symbols-outlined">cancel</span>
                {totalAnswered - correctCount}
              </span>
              {totalAnswered > 0 && (
                <span className="qs-live-stat">{accuracy}%</span>
              )}
            </div>
          </div>

          {slideDir ? (
            <div className={`qs-slide-wrap ${slideReady ? `qs-slide-out--${slideDir}` : ''}`} onTransitionEnd={slideReady ? handleSlideEnd : undefined}>
              <div className="qs-flashcard-wrap">
                <div className={`qs-flashcard-scene ${flipped ? 'flipped' : ''}`} onClick={() => setFlipped(f => !f)}>
                  <div className="qs-flashcard-inner">
                    <div className="qs-flashcard-face qs-flashcard-front">
                      <span className="material-symbols-outlined qs-card-icon">lightbulb</span>
                      <p className="qs-card-text">{question.questionText}</p>
                      {question.imageUrl && <img src={question.imageUrl} alt="" className="qs-card-img" />}
                      <div className="qs-card-options qs-active-options">
                        {options.map((opt, i) => (
                          <div key={i} className="qs-co-option">
                            <span className="qs-co-key">{opt.key}.</span>
                            <span>{opt.text}</span>
                          </div>
                        ))}
                      </div>
                      <p className="qs-card-tap">Tap card to reveal answer</p>
                    </div>
                    <div className="qs-flashcard-face qs-flashcard-back">
                      <span className="material-symbols-outlined" style={{ fontSize: 48, color: 'rgba(34,197,94,0.8)', marginBottom: 8 }}>check_circle</span>
                      <p className="qs-card-answer">{correctOption ? correctOption.text : 'No correct answer defined'}</p>
                      {question.explanationText && (
                        <p className="qs-card-explain">{question.explanationText}</p>
                      )}
                      <div className="qs-card-options">
                        {options.map((opt, i) => (
                          <div key={i} className={`qs-co-option ${opt.isCorrect ? 'qs-co-option--correct' : ''}`}>
                            <span className="qs-co-key">{opt.key}.</span>
                            <span>{opt.text}</span>
                            {opt.isCorrect && <span className="material-symbols-outlined" style={{ fontSize: 18, marginLeft: 'auto' }}>check</span>}
                          </div>
                        ))}
                      </div>
                      <span className="qs-card-diff">Difficulty: {difficultyLabel}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="qs-card-actions-row">
                <button className="qs-btn qs-btn--known" disabled><span className="material-symbols-outlined">check_circle</span> I Know</button>
                <button className="qs-btn qs-btn--unknown" disabled><span className="material-symbols-outlined">cancel</span> I Don't Know</button>
              </div>
            </div>
          ) : (
            <div key={cardKey} className="qs-slide-wrap qs-card-enter">
              <div className="qs-flashcard-wrap">
                <div className={`qs-flashcard-scene ${flipped ? 'flipped' : ''}`} onClick={() => setFlipped(f => !f)}>
                  <div className="qs-flashcard-inner">
                    <div className="qs-flashcard-face qs-flashcard-front">
                      <span className="material-symbols-outlined qs-card-icon">lightbulb</span>
                      <p className="qs-card-text">{question.questionText}</p>
                      {question.imageUrl && <img src={question.imageUrl} alt="" className="qs-card-img" />}
                      <div className="qs-card-options qs-active-options">
                        {options.map((opt, i) => (
                          <div key={i} className="qs-co-option">
                            <span className="qs-co-key">{opt.key}.</span>
                            <span>{opt.text}</span>
                          </div>
                        ))}
                      </div>
                      <p className="qs-card-tap">Tap card to reveal answer</p>
                    </div>
                    <div className="qs-flashcard-face qs-flashcard-back">
                      <span className="material-symbols-outlined" style={{ fontSize: 48, color: 'rgba(34,197,94,0.8)', marginBottom: 8 }}>check_circle</span>
                      <p className="qs-card-answer">{correctOption ? correctOption.text : 'No correct answer defined'}</p>
                      {question.explanationText && (
                        <p className="qs-card-explain">{question.explanationText}</p>
                      )}
                      <div className="qs-card-options">
                        {options.map((opt, i) => (
                          <div key={i} className={`qs-co-option ${opt.isCorrect ? 'qs-co-option--correct' : ''}`}>
                            <span className="qs-co-key">{opt.key}.</span>
                            <span>{opt.text}</span>
                            {opt.isCorrect && <span className="material-symbols-outlined" style={{ fontSize: 18, marginLeft: 'auto' }}>check</span>}
                          </div>
                        ))}
                      </div>
                      <span className="qs-card-diff">Difficulty: {difficultyLabel}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="qs-card-actions-row">
                <button className="qs-btn qs-btn--known" onClick={() => handleAnswer(true)} disabled={!flipped}>
                  <span className="material-symbols-outlined">check_circle</span> I Know
                </button>
                <button className="qs-btn qs-btn--unknown" onClick={() => handleAnswer(false)} disabled={!flipped}>
                  <span className="material-symbols-outlined">cancel</span> I Don't Know
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    );
  }

  if (step === 'results') {
    return (
      <section className="qs-full-pane qs-practice-full">
        <div className="qs-results">
          <span className="material-symbols-outlined qs-results-icon">rating</span>
          <h2 className="qs-results-title">Practice Complete!</h2>
          <div className="qs-results-stats">
            <div className="qs-stat-card qs-stat-card--correct">
              <span className="qs-stat-value">{correctCount}</span>
              <span className="qs-stat-label">Correct</span>
            </div>
            <div className="qs-stat-card qs-stat-card--wrong">
              <span className="qs-stat-value">{totalAnswered - correctCount}</span>
              <span className="qs-stat-label">Wrong</span>
            </div>
            <div className="qs-stat-card">
              <span className="qs-stat-value">{accuracy}%</span>
              <span className="qs-stat-label">Accuracy</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 16, marginTop: 32 }}>
            <button className="qs-btn qs-btn--primary" onClick={handlePracticeAgain} style={{ padding: '16px 36px', fontSize: 15, fontWeight: 700 }}>
              <span className="material-symbols-outlined">refresh</span>
              Practice Again
            </button>
            <button className="qs-btn qs-btn--ghost" onClick={() => setStep('select')} style={{ padding: '16px 36px', fontSize: 15, fontWeight: 700 }}>
              <span className="material-symbols-outlined">arrow_back</span>
              Back to Sets
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="qs-full-pane qs-practice-full">
      <div className="qs-pane-header">
        <div>
          <h2>Flashcard Practice</h2>
          <p>Select a quiz set and study its questions as flashcards.</p>
        </div>
        <button type="button" className="qs-btn qs-btn--ghost" onClick={onRefresh} disabled={isLoadingQuizSets}>
          <span className="material-symbols-outlined">refresh</span>
          Refresh
        </button>
      </div>

      <div className="qs-practice-select">
        <label className="qs-search" style={{ flex: 1 }}>
          <span className="material-symbols-outlined">search</span>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search quiz sets..."
          />
        </label>
        <div style={{ display: 'flex', gap: 8, alignItems: 'end' }}>
          <select
            value={selectedId ?? ''}
            onChange={e => setSelectedId(e.target.value ? Number(e.target.value) : null)}
            style={{
              minWidth: 260,
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: 8,
              color: '#fff',
              padding: '10px 11px',
              outline: 'none',
              fontSize: 13,
            }}
          >
            <option value="">Choose a quiz set...</option>
            {filteredSets.map(qs => (
              <option key={qs.id} value={qs.id}>
                {qs.title}{qs.categoryName ? ` (${qs.categoryName})` : ''} — {getQuestionCount(qs)} questions
              </option>
            ))}
          </select>
          <button
            className="qs-btn qs-btn--primary"
            onClick={handleStart}
            disabled={!selectedId || isLoading}
            style={{ padding: '10px 20px', marginBottom: 0 }}
          >
            <span className="material-symbols-outlined">playing_cards</span>
            {isLoading ? 'Loading...' : 'Start Practice'}
          </button>
        </div>
      </div>

      {isLoadingQuizSets && (
        <div className="qs-detail-loading">Loading quiz sets...</div>
      )}

      {filteredSets.length === 0 && !isLoadingQuizSets && (
        <div className="qs-empty" style={{ flex: 1 }}>
          <span className="material-symbols-outlined" style={{ fontSize: 56 }}>auto_stories</span>
          <p style={{ fontSize: 16 }}>No quiz sets found. Create or explore public sets first!</p>
        </div>
      )}

      {filteredSets.length > 0 && !isLoadingQuizSets && (
        <div className="qs-practice-set-list">
          {filteredSets.slice(0, 20).map(qs => (
            <div
              key={qs.id}
              className={`qs-practice-set-card ${selectedId === qs.id ? 'selected' : ''}`}
              onClick={() => setSelectedId(qs.id)}
            >
              <div className="qs-practice-set-top">
                <span className="qs-category-pill">{getCategoryName(qs)}</span>
                <StatusBadge isPublic={qs.isPublic} />
              </div>
              <h3>{qs.title}</h3>
              <p>{qs.description || 'No description'}</p>
              <div className="qs-card-meta">
                <span><span className="material-symbols-outlined">quiz</span>{getQuestionCount(qs)} questions</span>
                <span><span className="material-symbols-outlined">person</span>{getCreatorName(qs)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function FlashcardDeck({ questions, initialIndex, onClose }: {
  questions: QuestionDto[];
  initialIndex: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(initialIndex);
  const [flipped, setFlipped] = useState(false);
  const question = questions[index];

  const goNext = () => {
    if (index < questions.length - 1) {
      setIndex(i => i + 1);
      setFlipped(false);
    }
  };

  const goPrev = () => {
    if (index > 0) {
      setIndex(i => i - 1);
      setFlipped(false);
    }
  };

  if (!question) {
    return <div className="qs-detail-loading">No questions.</div>;
  }

  const correctOption = question.options?.find(o => o.isCorrect);
  const options = question.options?.filter(o => o.text.trim()) ?? [];
  const difficulty = DIFFICULTIES.find(d => d.value === question.difficulty)?.label ?? 'Easy';

  return (
    <div style={{ padding: '24px 0' }}>
      <div style={{ textAlign: 'center', marginBottom: 16, color: 'rgba(255,255,255,0.4)', fontSize: 13 }}>
        {index + 1} / {questions.length}
      </div>

      <div
        onClick={() => setFlipped(f => !f)}
        style={{
          minHeight: 280,
          background: 'linear-gradient(135deg, rgba(255,77,61,0.15), rgba(255,107,61,0.1))',
          border: '1px solid rgba(255,77,61,0.25)',
          borderRadius: 16,
          padding: 32,
          cursor: 'pointer',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          textAlign: 'center',
          transition: 'all 0.3s',
          userSelect: 'none',
        }}
      >
        {!flipped ? (
          <>
            <span className="material-symbols-outlined" style={{ fontSize: 32, color: 'rgba(255,77,61,0.5)', marginBottom: 16 }}>
              lightbulb
            </span>
            <p style={{ fontSize: 20, lineHeight: 1.5, fontWeight: 600, marginBottom: 8 }}>{question.questionText}</p>
            {question.imageUrl && <img src={question.imageUrl} alt="" style={{ maxHeight: 150, borderRadius: 8, marginTop: 8 }} />}
            <p style={{ marginTop: 16, fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>Tap to reveal answer</p>
          </>
        ) : (
          <>
            <span className="material-symbols-outlined" style={{ fontSize: 32, color: 'rgba(34,197,94,0.6)', marginBottom: 16 }}>
              check_circle
            </span>
            <p style={{ fontSize: 20, lineHeight: 1.5, fontWeight: 600, color: '#22c55e', marginBottom: 16 }}>
              {correctOption ? correctOption.text : 'No correct answer defined'}
            </p>
            {question.explanationText && (
              <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.6)', lineHeight: 1.5, maxWidth: 500 }}>
                {question.explanationText}
              </p>
            )}
            <div style={{ marginTop: 16, width: '100%', maxWidth: 400 }}>
              {options.map((opt, i) => (
                <div key={i} style={{
                  padding: '8px 12px',
                  marginBottom: 4,
                  borderRadius: 8,
                  fontSize: 14,
                  background: opt.isCorrect ? 'rgba(34,197,94,0.15)' : 'rgba(255,255,255,0.05)',
                  border: `1px solid ${opt.isCorrect ? 'rgba(34,197,94,0.3)' : 'rgba(255,255,255,0.08)'}`,
                  color: opt.isCorrect ? '#22c55e' : 'rgba(255,255,255,0.5)',
                }}>
                  <span style={{ fontWeight: 700, marginRight: 8 }}>{opt.key}.</span>
                  {opt.text}
                  {opt.isCorrect && <span className="material-symbols-outlined" style={{ fontSize: 16, marginLeft: 8, verticalAlign: 'middle' }}>check</span>}
                </div>
              ))}
            </div>
            <span style={{ marginTop: 12, fontSize: 11, color: 'rgba(255,77,61,0.4)' }}>
              Difficulty: {difficulty}
            </span>
          </>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20 }}>
        <button className="qs-btn qs-btn--ghost" onClick={goPrev} disabled={index === 0} style={{ minWidth: 100 }}>
          <span className="material-symbols-outlined">chevron_left</span>
          Previous
        </button>
        <button className="qs-btn qs-btn--primary" onClick={onClose} style={{ minWidth: 100 }}>
          <span className="material-symbols-outlined">close</span>
          Exit
        </button>
        <button className="qs-btn qs-btn--ghost" onClick={goNext} disabled={index >= questions.length - 1} style={{ minWidth: 100 }}>
          Next
          <span className="material-symbols-outlined">chevron_right</span>
        </button>
      </div>
    </div>
  );
}

function filterQuizSets(quizSets: QuizSetDto[], search: string, categoryFilter: number | 'all') {
  const normalizedSearch = search.trim().toLowerCase();
  return quizSets.filter(quizSet => {
    const matchesSearch = !normalizedSearch || quizSet.title.toLowerCase().includes(normalizedSearch);
    const matchesCategory = categoryFilter === 'all' || quizSet.categoryId === categoryFilter;
    return matchesSearch && matchesCategory;
  });
}

const quizSetPageCSS = `
.qs-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
  height: 100%;
  min-height: 0;
}
.qs-header,
.qs-pane-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(255,255,255,0.08);
}
.qs-header h1,
.qs-pane-header h2 {
  font-size: 28px;
  font-weight: 900;
  color: #fff;
  letter-spacing: -0.5px;
}
.qs-header p,
.qs-pane-header p {
  margin-top: 4px;
  font-size: 13px;
  color: rgba(255,255,255,0.45);
}
.qs-header-actions,
.qs-detail-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.qs-btn {
  border: 1px solid rgba(255,255,255,0.14);
  border-radius: 8px;
  padding: 9px 12px;
  font-size: 13px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: all 0.2s;
}
.qs-btn .material-symbols-outlined { font-size: 17px; }
.qs-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.qs-btn--primary {
  background: linear-gradient(135deg,#FF4D3D,#FF6B3D);
  color: #fff;
  border-color: rgba(255,77,61,0.5);
}
.qs-btn--primary:hover:not(:disabled) { filter: brightness(1.1); }
.qs-btn--ghost {
  background: rgba(255,255,255,0.06);
  color: rgba(255,255,255,0.78);
}
.qs-btn--ghost:hover:not(:disabled) {
  color: #fff;
  border-color: rgba(255,255,255,0.3);
}
.qs-btn--danger {
  background: rgba(248,113,113,0.12);
  color: #fca5a5;
  border-color: rgba(248,113,113,0.28);
}
.qs-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.qs-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: rgba(255,255,255,0.48);
  border: 1px solid rgba(255,255,255,0.1);
  background: rgba(11,16,32,0.55);
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 13px;
  font-weight: 700;
}
.qs-tabs button.active,
.qs-tabs button:hover {
  color: #fff;
  border-color: rgba(255,77,61,0.45);
  background: rgba(255,77,61,0.12);
}
.qs-tabs .material-symbols-outlined { font-size: 17px; }
.qs-alert {
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 13px;
  font-weight: 600;
}
.qs-alert--error {
  color: #fecaca;
  background: rgba(239,68,68,0.12);
  border: 1px solid rgba(239,68,68,0.28);
}
.qs-alert--success {
  color: #bbf7d0;
  background: rgba(34,197,94,0.12);
  border: 1px solid rgba(34,197,94,0.26);
}
.qs-layout {
  display: grid;
  grid-template-columns: minmax(300px, 380px) minmax(0, 1fr);
  gap: 16px;
  min-height: 0;
  flex: 1;
}
.qs-list-pane,
.qs-detail-pane,
.qs-full-pane {
  background: rgba(11,16,32,0.76);
  backdrop-filter: blur(18px);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 12px;
  min-height: 0;
}
.qs-list-pane {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: hidden;
}
.qs-detail-pane,
.qs-full-pane {
  padding: 18px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(255,255,255,0.12) transparent;
}
.qs-full-pane {
  flex: 1;
  min-height: 0;
}
.qs-toolbar {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}
.qs-toolbar--wide {
  grid-template-columns: minmax(240px, 1fr) 220px;
  margin: 16px 0;
}
.qs-search {
  position: relative;
}
.qs-search .material-symbols-outlined {
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 18px;
  color: rgba(255,255,255,0.35);
}
.qs-search input {
  padding-left: 34px;
}
.qs-toolbar input,
.qs-toolbar select,
.qs-form input,
.qs-form textarea,
.qs-form select,
.qs-random-form input,
.qs-random-form select {
  width: 100%;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 8px;
  color: #fff;
  padding: 10px 11px;
  outline: none;
  font-size: 13px;
}
.qs-toolbar input:focus,
.qs-toolbar select:focus,
.qs-form input:focus,
.qs-form textarea:focus,
.qs-form select:focus,
.qs-random-form input:focus,
.qs-random-form select:focus {
  border-color: rgba(255,77,61,0.55);
}
.qs-toolbar select option,
.qs-form select option,
.qs-random-form select option {
  background: #0B1020;
  color: #fff;
}
.qs-card-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
  padding-right: 2px;
  scrollbar-width: thin;
  scrollbar-color: rgba(255,255,255,0.12) transparent;
}
.qs-card {
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 10px;
  padding: 14px;
  background: rgba(255,255,255,0.045);
  transition: border-color 0.2s, transform 0.2s, background 0.2s;
  cursor: pointer;
}
.qs-card:hover,
.qs-card--selected {
  border-color: rgba(255,77,61,0.45);
  background: rgba(255,77,61,0.08);
}
.qs-card:hover { transform: translateY(-1px); }
.qs-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 9px;
}
.qs-card h3 {
  font-size: 16px;
  line-height: 1.25;
  color: #fff;
  margin-bottom: 5px;
}
.qs-card p {
  font-size: 12px;
  color: rgba(255,255,255,0.48);
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.qs-category-pill {
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  font-weight: 700;
  color: #c4b5fd;
  background: rgba(255,77,61,0.12);
  border: 1px solid rgba(255,77,61,0.28);
  border-radius: 6px;
  padding: 3px 7px;
}
.qs-status {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 700;
  border-radius: 6px;
  padding: 3px 7px;
}
.qs-status .material-symbols-outlined { font-size: 13px; }
.qs-status--public {
  color: #bbf7d0;
  background: rgba(34,197,94,0.12);
  border: 1px solid rgba(34,197,94,0.24);
}
.qs-status--private {
  color: #fed7aa;
  background: rgba(249,115,22,0.12);
  border: 1px solid rgba(249,115,22,0.26);
}
.qs-card-meta,
.qs-detail-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 11px;
  color: rgba(255,255,255,0.48);
  font-size: 12px;
}
.qs-card-meta span,
.qs-detail-meta span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.qs-card-meta .material-symbols-outlined { font-size: 15px; }
.qs-difficulty {
  display: inline-flex;
  align-items: center;
  border-radius: 6px;
  padding: 3px 7px;
  border: 1px solid rgba(255,255,255,0.14);
  font-size: 11px;
  font-weight: 800;
}
.qs-difficulty--easy { color: #86efac; border-color: rgba(34,197,94,0.3); background: rgba(34,197,94,0.08); }
.qs-difficulty--medium { color: #fde68a; border-color: rgba(245,158,11,0.34); background: rgba(245,158,11,0.08); }
.qs-difficulty--hard { color: #fca5a5; border-color: rgba(239,68,68,0.34); background: rgba(239,68,68,0.08); }
.qs-difficulty--mixed { color: #ffb38f; border-color: rgba(255,138,77,0.34); background: rgba(255,138,77,0.08); }
.qs-card-actions {
  display: flex;
  gap: 6px;
  margin-top: 12px;
  flex-wrap: wrap;
}
.qs-card-actions button,
.qs-small-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: rgba(255,255,255,0.72);
  background: rgba(255,255,255,0.07);
  border: 1px solid rgba(255,255,255,0.11);
  border-radius: 7px;
  padding: 6px 8px;
  font-size: 12px;
  font-weight: 700;
}
.qs-card-actions button:hover,
.qs-small-btn:hover {
  color: #fff;
  border-color: rgba(255,255,255,0.24);
}
.qs-card-actions .material-symbols-outlined,
.qs-small-btn .material-symbols-outlined {
  font-size: 15px;
}
.qs-danger-link {
  color: #fca5a5 !important;
}
.qs-detail-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  padding-bottom: 18px;
  border-bottom: 1px solid rgba(255,255,255,0.08);
  margin-bottom: 16px;
}
.qs-detail-kicker {
  font-size: 11px;
  color: #c4b5fd;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin-bottom: 4px;
}
.qs-detail-header h2 {
  color: #fff;
  font-size: 24px;
  line-height: 1.15;
  margin-bottom: 6px;
}
.qs-detail-header p {
  color: rgba(255,255,255,0.5);
  font-size: 13px;
}
.qs-question-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.qs-question-card {
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 10px;
  background: rgba(255,255,255,0.04);
  padding: 14px;
}
.qs-question-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
  margin-bottom: 12px;
}
.qs-question-number {
  display: block;
  font-size: 11px;
  color: rgba(255,255,255,0.35);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-weight: 800;
  margin-bottom: 3px;
}
.qs-question-card h3 {
  font-size: 16px;
  line-height: 1.35;
  color: #fff;
}
.qs-question-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.qs-icon-btn {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  color: rgba(255,255,255,0.65);
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.qs-icon-btn:hover {
  color: #fff;
  border-color: rgba(255,255,255,0.25);
}
.qs-icon-btn .material-symbols-outlined { font-size: 18px; }
.qs-icon-btn--danger {
  color: #fca5a5;
  border-color: rgba(239,68,68,0.18);
}
.qs-question-image {
  width: 100%;
  max-height: 240px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.09);
  margin-bottom: 12px;
}
.qs-option-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.qs-option-view {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 8px 10px;
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 8px;
  background: rgba(0,0,0,0.18);
}
.qs-option-view span:first-child {
  font-size: 12px;
  color: rgba(255,255,255,0.42);
  font-weight: 800;
}
.qs-option-view p {
  font-size: 13px;
  color: rgba(255,255,255,0.72);
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.qs-option-view--correct {
  border-color: rgba(34,197,94,0.38);
  background: rgba(34,197,94,0.1);
}
.qs-option-view--correct p,
.qs-option-view--correct span:first-child,
.qs-option-view--correct .material-symbols-outlined {
  color: #bbf7d0;
}
.qs-option-view .material-symbols-outlined { font-size: 17px; }
.qs-explanation {
  margin-top: 12px;
  color: rgba(255,255,255,0.55);
  font-size: 13px;
  border-left: 2px solid rgba(255,77,61,0.45);
  padding-left: 10px;
}
.qs-empty,
.qs-detail-loading {
  min-height: 220px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: rgba(255,255,255,0.36);
  gap: 8px;
  text-align: center;
}
.qs-empty .material-symbols-outlined { font-size: 42px; }
.qs-empty p,
.qs-detail-loading {
  font-size: 14px;
  font-weight: 700;
}
.qs-empty--detail {
  height: 100%;
}
.qs-skeleton-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.qs-skeleton-stack div {
  height: 150px;
  border-radius: 10px;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.06);
  animation: qsPulse 1.4s ease-in-out infinite;
}
@keyframes qsPulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
}
.qs-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 22px;
  background: rgba(0,0,0,0.72);
  backdrop-filter: blur(5px);
}
.qs-modal {
  width: min(520px, 100%);
  max-height: min(88vh, 860px);
  overflow-y: auto;
  border-radius: 14px;
  background: rgba(11,16,32,0.96);
  border: 1px solid rgba(255,255,255,0.14);
  box-shadow: 0 24px 70px rgba(0,0,0,0.45);
  padding: 22px;
}
.qs-modal--wide {
  width: min(780px, 100%);
}
.qs-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 18px;
}
.qs-modal-header h2 {
  color: #fff;
  font-size: 20px;
  font-weight: 800;
}
.qs-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.qs-form label,
.qs-random-form label {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.qs-form label > span,
.qs-random-form label > span,
.qs-options-header {
  color: rgba(255,255,255,0.55);
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}
.qs-form textarea {
  resize: vertical;
  min-height: 86px;
}
.qs-form-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.qs-form-row--thirds {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.qs-check-label {
  justify-content: flex-end;
  min-height: 64px;
}
.qs-check-label input {
  width: auto;
  accent-color: #FF4D3D;
}
.qs-check-label {
  flex-direction: row !important;
  align-items: center;
}
.qs-check-label span {
  text-transform: none !important;
  letter-spacing: 0 !important;
  color: rgba(255,255,255,0.72) !important;
  font-size: 13px !important;
}
.qs-form-error {
  color: #fecaca;
  background: rgba(239,68,68,0.1);
  border: 1px solid rgba(239,68,68,0.25);
  border-radius: 8px;
  padding: 9px 11px;
  font-size: 13px;
  font-weight: 600;
}
.qs-options-editor {
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 10px;
  padding: 12px;
  background: rgba(255,255,255,0.035);
}
.qs-options-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}
.qs-option-rows {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.qs-option-row--new {
  display: grid;
  grid-template-columns: 36px 34px minmax(0, 1fr) 34px;
  gap: 8px;
  align-items: center;
}
.qs-option-select {
  display: flex !important;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.1);
  cursor: pointer;
  transition: all 0.15s;
}
.qs-option-select:hover {
  border-color: rgba(255,77,61,0.3);
  background: rgba(255,77,61,0.08);
}
.qs-option-select--active {
  border-color: rgba(34,197,94,0.35);
  background: rgba(34,197,94,0.1);
}
.qs-option-select input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.qs-option-select .material-symbols-outlined {
  font-size: 20px;
  color: rgba(255,255,255,0.25);
}
.qs-option-select--active .material-symbols-outlined {
  color: #86efac;
}
.qs-option-key {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #c4b5fd;
  background: rgba(255,77,61,0.12);
  border: 1px solid rgba(255,77,61,0.22);
  font-size: 13px;
  font-weight: 900;
}
.qs-option-correct {
  display: flex !important;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 34px;
  border-radius: 8px;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  cursor: pointer;
}
.qs-option-correct input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.qs-option-correct .material-symbols-outlined {
  font-size: 18px;
  color: rgba(255,255,255,0.28);
}
.qs-option-correct:has(input:checked) {
  background: rgba(34,197,94,0.14);
  border-color: rgba(34,197,94,0.38);
}
.qs-option-correct:has(input:checked) .material-symbols-outlined {
  color: #86efac;
}
.qs-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 4px;
}
.qs-random-form {
  display: grid;
  grid-template-columns: minmax(180px, 1fr) 180px 110px auto;
  gap: 12px;
  align-items: end;
  margin: 16px 0;
}
@media (max-width: 1100px) {
  .qs-layout {
    grid-template-columns: 1fr;
  }
  .qs-list-pane {
    max-height: 460px;
  }
}
@media (max-width: 760px) {
  .qs-header,
  .qs-pane-header,
  .qs-detail-header {
    align-items: stretch;
    flex-direction: column;
  }
  .qs-toolbar--wide,
  .qs-form-row,
  .qs-form-row--thirds,
  .qs-option-list,
  .qs-random-form {
    grid-template-columns: 1fr;
  }
  .qs-option-row {
    grid-template-columns: 32px 32px minmax(0, 1fr) 32px;
  }
}
.qs-practice-full {
  display: flex;
  flex-direction: column;
  gap: 0;
  flex: 1;
  min-height: 0;
}
/* ── Select step ── */
.qs-practice-select {
  display: flex;
  gap: 12px;
  align-items: start;
  flex-wrap: wrap;
  padding: 0 0 8px;
}
.qs-practice-set-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 10px;
  overflow-y: auto;
  flex: 1;
  min-height: 0;
  padding-right: 4px;
}
.qs-practice-set-card {
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 10px;
  padding: 14px;
  background: rgba(255,255,255,0.045);
  cursor: pointer;
  transition: all 0.2s;
}
.qs-practice-set-card:hover {
  border-color: rgba(255,77,61,0.35);
  background: rgba(255,77,61,0.06);
}
.qs-practice-set-card.selected {
  border-color: rgba(255,77,61,0.55);
  background: rgba(255,77,61,0.1);
  box-shadow: 0 0 20px rgba(255,77,61,0.15);
}
.qs-practice-set-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.qs-practice-set-card h3 {
  font-size: 15px;
  color: #fff;
  margin-bottom: 4px;
}
.qs-practice-set-card p {
  font-size: 12px;
  color: rgba(255,255,255,0.45);
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
/* ── Practice / deck ── */
.qs-practice-deck {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
}
.qs-practice-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.qs-practice-progress {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}
.qs-progress-label {
  font-size: 13px;
  color: rgba(255,255,255,0.5);
  font-weight: 600;
}
.qs-progress-label strong {
  color: #c4b5fd;
  font-weight: 800;
}
.qs-practice-bar {
  height: 5px;
  background: rgba(255,255,255,0.08);
  border-radius: 6px;
  overflow: hidden;
}
.qs-practice-bar div {
  height: 100%;
  background: linear-gradient(90deg,#FF4D3D,#FF8A4D);
  border-radius: 6px;
  transition: width 0.3s ease;
}
.qs-live-stats {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-shrink: 0;
}
.qs-live-stat {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  font-weight: 800;
  color: rgba(255,255,255,0.4);
}
.qs-live-stat .material-symbols-outlined { font-size: 18px; }
.qs-live-stat--known { color: #86efac; }
.qs-live-stat--unknown { color: #fca5a5; }
/* ── 3D Flip Card ── */
.qs-flashcard-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
  padding: 0;
}
.qs-flashcard-scene {
  width: 100%;
  max-width: min(960px, 82vw);
  height: 55vh;
  min-height: 460px;
  max-height: 680px;
  perspective: 2000px;
  cursor: pointer;
}
.qs-flashcard-inner {
  position: relative;
  width: 100%;
  height: 100%;
  transition: transform 0.5s ease;
  transform-style: preserve-3d;
}
.qs-flashcard-scene.flipped .qs-flashcard-inner {
  transform: rotateX(180deg);
}
.qs-flashcard-face {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  border-radius: 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 44px 40px;
  border: 1px solid rgba(255,77,61,0.25);
  background: linear-gradient(145deg,rgba(255,77,61,0.18),rgba(255,107,61,0.06));
  overflow-y: auto;
  box-shadow: 0 8px 50px rgba(255,77,61,0.12), inset 0 1px 0 rgba(255,255,255,0.05);
}
.qs-flashcard-back {
  transform: rotateX(180deg);
  background: linear-gradient(145deg,rgba(12,18,38,0.98),rgba(25,22,65,0.95));
  border-color: rgba(34,197,94,0.25);
  box-shadow: 0 8px 50px rgba(34,197,94,0.1), inset 0 1px 0 rgba(255,255,255,0.04);
}
.qs-flashcard-face:hover {
  border-color: rgba(255,77,61,0.5);
  box-shadow: 0 12px 60px rgba(255,77,61,0.2), inset 0 1px 0 rgba(255,255,255,0.06);
}
.qs-flashcard-back:hover {
  border-color: rgba(34,197,94,0.4);
  box-shadow: 0 12px 60px rgba(34,197,94,0.15), inset 0 1px 0 rgba(255,255,255,0.04);
}
.qs-card-icon {
  font-size: 56px;
  color: rgba(255,77,61,0.3);
  margin-bottom: 24px;
  filter: drop-shadow(0 0 20px rgba(255,77,61,0.15));
}
.qs-card-text {
  font-size: 28px;
  line-height: 1.5;
  font-weight: 700;
  color: #fff;
  max-width: 720px;
}
.qs-card-img {
  max-height: 200px;
  border-radius: 14px;
  margin-top: 16px;
  max-width: 100%;
  object-fit: contain;
  box-shadow: 0 4px 20px rgba(0,0,0,0.3);
}
.qs-card-tap {
  margin-top: 32px;
  font-size: 14px;
  color: rgba(255,255,255,0.2);
  font-weight: 600;
  animation: qsPulse 1.6s ease-in-out infinite;
  letter-spacing: 0.04em;
}
.qs-active-options {
  margin-top: 18px;
}
.qs-card-answer {
  font-size: 34px;
  line-height: 1.4;
  font-weight: 800;
  color: #22c55e;
  margin-bottom: 12px;
  text-shadow: 0 0 30px rgba(34,197,94,0.2);
}
.qs-card-explain {
  font-size: 16px;
  color: rgba(255,255,255,0.55);
  line-height: 1.7;
  max-width: 580px;
  margin-bottom: 16px;
}
.qs-card-options {
  width: 100%;
  max-width: 660px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 10px;
}
.qs-co-option {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border-radius: 12px;
  font-size: 16px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.08);
  color: rgba(255,255,255,0.6);
  text-align: left;
  transition: all 0.15s;
}
.qs-co-option--correct {
  background: rgba(34,197,94,0.15);
  border-color: rgba(34,197,94,0.35);
  color: #bbf7d0;
  box-shadow: 0 0 20px rgba(34,197,94,0.06);
}
.qs-co-key {
  font-weight: 800;
  color: rgba(255,255,255,0.35);
  flex-shrink: 0;
}
.qs-co-option--correct .qs-co-key {
  color: #86efac;
}
.qs-card-diff {
  font-size: 12px;
  color: rgba(255,77,61,0.4);
}
/* ── Slide transitions ── */
.qs-slide-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
  min-height: 0;
  transition: transform 0.35s ease, opacity 0.35s ease;
}
.qs-slide-out--left {
  transform: translateX(-110%);
  opacity: 0;
}
.qs-slide-out--right {
  transform: translateX(110%);
  opacity: 0;
}
.qs-card-enter {
  animation: qsCardEnter 0.3s ease;
}
@keyframes qsCardEnter {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
/* ── Know / Don't Know buttons ── */
.qs-card-actions-row {
  display: flex;
  justify-content: center;
  gap: 14px;
  padding-top: 6px;
}
.qs-btn--known {
  background: linear-gradient(135deg,rgba(34,197,94,0.2),rgba(34,197,94,0.08));
  color: #86efac;
  border: 1px solid rgba(34,197,94,0.35);
  padding: 16px 52px;
  font-size: 16px;
  font-weight: 800;
  border-radius: 14px;
  box-shadow: 0 0 24px rgba(34,197,94,0.06);
}
.qs-btn--known:hover:not(:disabled) {
  background: linear-gradient(135deg,rgba(34,197,94,0.35),rgba(34,197,94,0.15));
  border-color: rgba(34,197,94,0.6);
  box-shadow: 0 0 36px rgba(34,197,94,0.18);
  transform: translateY(-2px);
}
.qs-btn--unknown {
  background: linear-gradient(135deg,rgba(239,68,68,0.2),rgba(239,68,68,0.08));
  color: #fca5a5;
  border: 1px solid rgba(239,68,68,0.35);
  padding: 16px 52px;
  font-size: 16px;
  font-weight: 800;
  border-radius: 14px;
  box-shadow: 0 0 24px rgba(239,68,68,0.06);
}
.qs-btn--unknown:hover:not(:disabled) {
  background: linear-gradient(135deg,rgba(239,68,68,0.35),rgba(239,68,68,0.15));
  border-color: rgba(239,68,68,0.6);
  box-shadow: 0 0 36px rgba(239,68,68,0.18);
  transform: translateY(-2px);
}
.qs-btn--known:disabled,
.qs-btn--unknown:disabled {
  opacity: 0.3;
  cursor: not-allowed;
  transform: none !important;
  box-shadow: none !important;
}
`;
