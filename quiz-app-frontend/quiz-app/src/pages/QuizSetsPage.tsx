import { type FormEvent, type MouseEvent, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import AppShell from '../components/layout/AppShell';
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

type QuizSetTab = 'public' | 'my' | 'bank' | 'practice';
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
  { value: 'MultipleChoice', label: 'Multiple choice' },
  { value: 'TrueFalse', label: 'True / False' },
  { value: 'MultipleCorrect', label: 'Multiple correct' },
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

  if (!form.questionText.trim()) return 'Question text is required.';
  if (options.length < 2) return 'Add at least two options.';
  if (form.options.some(option => !option.text.trim())) return 'Remove empty options or fill them in.';
  if (form.questionType === 'MultipleCorrect' && correctCount < 1) return 'Choose at least one correct option.';
  if (form.questionType !== 'MultipleCorrect' && correctCount !== 1) return 'Choose exactly one correct option.';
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

  const setQuestionType = (questionType: QuestionType) => {
    setForm(prev => {
      if (questionType === 'TrueFalse') {
        return {
          ...prev,
          questionType,
          options: [
            makeOption(0, prev.options[0]?.text || 'True', prev.options[0]?.isCorrect ?? true),
            makeOption(1, prev.options[1]?.text || 'False', prev.options[1]?.isCorrect ?? false),
          ],
        };
      }

      const baseOptions = prev.options.length >= 2 ? prev.options : [makeOption(0, '', true), makeOption(1)];
      return {
        ...prev,
        questionType,
        options: resequenceOptions(baseOptions),
      };
    });
  };

  const updateOption = (index: number, patch: Partial<QuestionOptionDto>) => {
    setForm(prev => ({
      ...prev,
      options: prev.options.map((option, optionIndex) =>
        optionIndex === index ? { ...option, ...patch } : option,
      ),
    }));
  };

  const toggleCorrect = (index: number, checked: boolean) => {
    setForm(prev => ({
      ...prev,
      options: prev.options.map((option, optionIndex) => ({
        ...option,
        isCorrect: prev.questionType === 'MultipleCorrect'
          ? optionIndex === index ? checked : option.isCorrect
          : optionIndex === index,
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
      const nextOptions = prev.options.filter((_, optionIndex) => optionIndex !== index);
      const hasCorrect = nextOptions.some(option => option.isCorrect);
      const normalized = resequenceOptions(nextOptions).map((option, optionIndex) => ({
        ...option,
        isCorrect: hasCorrect ? option.isCorrect : optionIndex === 0,
      }));
      return { ...prev, options: normalized };
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const validationError = validateQuestionForm(form);
    if (validationError) {
      setFormError(validationError);
      return;
    }
    setFormError('');
    await onSubmit(form);
  };

  const trueFalseMode = form.questionType === 'TrueFalse';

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
              onChange={event => setForm(prev => ({ ...prev, questionText: event.target.value }))}
              rows={3}
              maxLength={1000}
              disabled={isSaving}
              autoFocus
            />
          </label>
          <div className="qs-form-row qs-form-row--thirds">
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
            <label>
              <span>Difficulty</span>
              <select
                value={form.difficulty}
                onChange={event => setForm(prev => ({ ...prev, difficulty: Number(event.target.value) }))}
                disabled={isSaving}
              >
                {DIFFICULTIES.map(difficulty => (
                  <option key={difficulty.value} value={difficulty.value}>{difficulty.label}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Question type</span>
              <select
                value={form.questionType}
                onChange={event => setQuestionType(event.target.value as QuestionType)}
                disabled={isSaving}
              >
                {QUESTION_TYPES.map(type => (
                  <option key={type.value} value={type.value}>{type.label}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="qs-form-row">
            <label>
              <span>Image URL</span>
              <input
                value={form.imageUrl}
                onChange={event => setForm(prev => ({ ...prev, imageUrl: event.target.value }))}
                disabled={isSaving}
              />
            </label>
            <label>
              <span>Explanation</span>
              <input
                value={form.explanationText}
                onChange={event => setForm(prev => ({ ...prev, explanationText: event.target.value }))}
                disabled={isSaving}
              />
            </label>
          </div>

          <div className="qs-options-editor">
            <div className="qs-options-header">
              <span>Options</span>
              {!trueFalseMode && (
                <button type="button" className="qs-small-btn" onClick={addOption} disabled={isSaving || form.options.length >= 8}>
                  <span className="material-symbols-outlined">add</span>
                  Add option
                </button>
              )}
            </div>
            <div className="qs-option-rows">
              {form.options.map((option, index) => (
                <div key={`${option.key}-${index}`} className="qs-option-row">
                  <span className="qs-option-key">{option.key}</span>
                  <input
                    value={option.text}
                    onChange={event => updateOption(index, { text: event.target.value })}
                    placeholder={`Option ${option.key}`}
                    disabled={isSaving}
                  />
                  <label className="qs-option-correct" title="Correct answer">
                    <input
                      type={form.questionType === 'MultipleCorrect' ? 'checkbox' : 'radio'}
                      name="correct-option"
                      checked={option.isCorrect}
                      onChange={event => toggleCorrect(index, event.target.checked)}
                      disabled={isSaving}
                    />
                    <span className="material-symbols-outlined">check</span>
                  </label>
                  {!trueFalseMode && form.options.length > 2 && (
                    <button
                      type="button"
                      className="qs-icon-btn qs-icon-btn--danger"
                      onClick={() => removeOption(index)}
                      disabled={isSaving}
                      aria-label={`Remove option ${option.key}`}
                    >
                      <span className="material-symbols-outlined">remove</span>
                    </button>
                  )}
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
  const [questionBank, setQuestionBank] = useState<QuestionDto[]>([]);
  const [randomQuestions, setRandomQuestions] = useState<QuestionDto[]>([]);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<number | 'all'>('all');
  const [questionSearch, setQuestionSearch] = useState('');
  const [questionCategoryFilter, setQuestionCategoryFilter] = useState<number | 'all'>('all');
  const [randomForm, setRandomForm] = useState<RandomFormState>({ categoryId: null, difficulty: null, count: 10 });

  const [isLoading, setIsLoading] = useState(false);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [isQuestionBankLoading, setIsQuestionBankLoading] = useState(false);
  const [isRandomLoading, setIsRandomLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [showQuizSetModal, setShowQuizSetModal] = useState(false);
  const [editingQuizSet, setEditingQuizSet] = useState<QuizSetDto | null>(null);
  const [questionModal, setQuestionModal] = useState<{
    title: string;
    initialValue: QuestionFormState;
    quizSetId?: number | null;
    mode: 'add-to-set' | 'create-bank' | 'edit';
  } | null>(null);

  const filteredPublicQuizSets = useMemo(
    () => filterQuizSets(publicQuizSets, search, categoryFilter),
    [publicQuizSets, search, categoryFilter],
  );

  const filteredMyQuizSets = useMemo(
    () => filterQuizSets(myQuizSets, search, categoryFilter),
    [myQuizSets, search, categoryFilter],
  );

  const filteredQuestionBank = useMemo(() => {
    const normalizedSearch = questionSearch.trim().toLowerCase();
    return questionBank.filter(question => {
      const matchesSearch = !normalizedSearch || question.questionText.toLowerCase().includes(normalizedSearch);
      const matchesCategory = questionCategoryFilter === 'all' || question.categoryId === questionCategoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [questionBank, questionSearch, questionCategoryFilter]);

  const selectedCanManage = Boolean(
    selectedQuizSet?.creatorId && user?.id && selectedQuizSet.creatorId === user.id,
  ) || myQuizSets.some(quizSet => quizSet.id === selectedQuizSet?.id);

  useEffect(() => {
    void loadInitialData();
  }, []);

  useEffect(() => {
    if (activeTab === 'bank' && questionBank.length === 0) {
      void loadQuestionBank();
    }
  }, [activeTab]);

  async function loadInitialData() {
    setIsLoading(true);
    setError('');
    try {
      const [publicData, myData, categoryData] = await Promise.all([
        quizSetApi.getPublicQuizSets(),
        quizSetApi.getMyQuizSets(),
        quizSetApi.getCategories(),
      ]);
      setPublicQuizSets(publicData);
      setMyQuizSets(myData);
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
    try {
      const [publicData, myData] = await Promise.all([
        quizSetApi.getPublicQuizSets(),
        quizSetApi.getMyQuizSets(),
      ]);
      setPublicQuizSets(publicData);
      setMyQuizSets(myData);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }

  async function loadQuestionBank() {
    setIsQuestionBankLoading(true);
    setError('');
    try {
      const questions = await quizSetApi.getQuestions();
      setQuestionBank(questions);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsQuestionBankLoading(false);
    }
  }

  async function selectQuizSet(quizSetId: number) {
    setIsDetailLoading(true);
    setError('');
    try {
      const detail = await quizSetApi.getQuizSetDetail(quizSetId);
      setSelectedQuizSet(detail);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsDetailLoading(false);
    }
  }

  async function refreshSelectedQuizSet(quizSetId = selectedQuizSet?.id) {
    if (!quizSetId) return;
    const detail = await quizSetApi.getQuizSetDetail(quizSetId);
    setSelectedQuizSet(detail);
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

  const openCreateBankQuestion = () => {
    setQuestionModal({
      title: 'Create question',
      initialValue: defaultQuestionForm(null, null),
      quizSetId: null,
      mode: 'create-bank',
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
      if (questionModal.mode === 'add-to-set' && questionModal.quizSetId) {
        await quizSetApi.addQuestionToQuizSet(questionModal.quizSetId, payload);
        await refreshSelectedQuizSet(questionModal.quizSetId);
        setNotice('Question added to quiz set.');
      } else if (questionModal.mode === 'edit' && form.id) {
        await quizSetApi.updateQuestion(form.id, payload);
        if (selectedQuizSet) await refreshSelectedQuizSet(selectedQuizSet.id);
        if (activeTab === 'bank') await loadQuestionBank();
        setNotice('Question updated.');
      } else {
        await quizSetApi.createQuestion(payload);
        await loadQuestionBank();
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
      if (activeTab === 'bank') await loadQuestionBank();
      await loadQuizSets();
      setNotice('Question deleted.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleFetchRandomQuestions = async (event: FormEvent) => {
    event.preventDefault();
    setIsRandomLoading(true);
    setError('');
    try {
      const questions = await quizSetApi.getRandomQuestions(randomForm);
      setRandomQuestions(questions);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsRandomLoading(false);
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
    <AppShell activeNav="quizsets">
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
            ['bank', 'Question bank', 'inventory_2'],
            ['practice', 'Random practice', 'shuffle'],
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
                    {selectedCanManage && (
                      <div className="qs-detail-actions">
                        <button type="button" className="qs-btn qs-btn--primary" onClick={() => openAddQuestion(selectedQuizSet)}>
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
                      </div>
                    )}
                  </div>
                  <QuestionList
                    questions={selectedQuizSet.questions ?? []}
                    canManage={selectedCanManage}
                    onEdit={openEditQuestion}
                    onDelete={question => void handleDeleteQuestion(question)}
                  />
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

        {activeTab === 'bank' && (
          <section className="qs-full-pane">
            <div className="qs-pane-header">
              <div>
                <h2>Question Bank</h2>
                <p>{filteredQuestionBank.length} question{filteredQuestionBank.length === 1 ? '' : 's'}</p>
              </div>
              <div className="qs-header-actions">
                <button type="button" className="qs-btn qs-btn--ghost" onClick={() => void loadQuestionBank()} disabled={isQuestionBankLoading}>
                  <span className="material-symbols-outlined">refresh</span>
                  Refresh
                </button>
                <button type="button" className="qs-btn qs-btn--primary" onClick={openCreateBankQuestion}>
                  <span className="material-symbols-outlined">add</span>
                  New question
                </button>
              </div>
            </div>
            <div className="qs-toolbar qs-toolbar--wide">
              <label className="qs-search">
                <span className="material-symbols-outlined">search</span>
                <input
                  value={questionSearch}
                  onChange={event => setQuestionSearch(event.target.value)}
                  placeholder="Search questions"
                />
              </label>
              <select
                value={questionCategoryFilter}
                onChange={event => setQuestionCategoryFilter(event.target.value === 'all' ? 'all' : Number(event.target.value))}
              >
                <option value="all">All categories</option>
                {categories.map(category => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </div>
            {isQuestionBankLoading ? (
              <div className="qs-detail-loading">Loading questions...</div>
            ) : (
              <QuestionList
                questions={filteredQuestionBank}
                canManage
                onEdit={openEditQuestion}
                onDelete={question => void handleDeleteQuestion(question)}
              />
            )}
          </section>
        )}

        {activeTab === 'practice' && (
          <section className="qs-full-pane">
            <div className="qs-pane-header">
              <div>
                <h2>Random Practice</h2>
                <p>Fetch random questions by category, difficulty, and count.</p>
              </div>
            </div>
            <form className="qs-random-form" onSubmit={handleFetchRandomQuestions}>
              <label>
                <span>Category</span>
                <select
                  value={randomForm.categoryId ?? ''}
                  onChange={event => setRandomForm(prev => ({
                    ...prev,
                    categoryId: event.target.value ? Number(event.target.value) : null,
                  }))}
                >
                  <option value="">Any category</option>
                  {categories.map(category => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Difficulty</span>
                <select
                  value={randomForm.difficulty ?? ''}
                  onChange={event => setRandomForm(prev => ({
                    ...prev,
                    difficulty: event.target.value ? Number(event.target.value) : null,
                  }))}
                >
                  <option value="">Any difficulty</option>
                  {DIFFICULTIES.map(difficulty => (
                    <option key={difficulty.value} value={difficulty.value}>{difficulty.label}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Count</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={randomForm.count}
                  onChange={event => setRandomForm(prev => ({
                    ...prev,
                    count: Math.max(1, Number(event.target.value) || 1),
                  }))}
                />
              </label>
              <button type="submit" className="qs-btn qs-btn--primary" disabled={isRandomLoading}>
                <span className="material-symbols-outlined">shuffle</span>
                {isRandomLoading ? 'Loading...' : 'Fetch'}
              </button>
            </form>
            {isRandomLoading ? (
              <div className="qs-detail-loading">Loading random questions...</div>
            ) : (
              <QuestionList questions={randomQuestions} />
            )}
          </section>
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

      <style>{quizSetPageCSS}</style>
    </AppShell>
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
  font-family: 'Inter', sans-serif;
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
  background: #fff;
  color: #0b0b0d;
  border-color: #fff;
}
.qs-btn--primary:hover:not(:disabled) { background: #e8e8e8; }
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
  background: rgba(18,18,18,0.55);
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 13px;
  font-weight: 700;
}
.qs-tabs button.active,
.qs-tabs button:hover {
  color: #fff;
  border-color: rgba(180,197,255,0.45);
  background: rgba(180,197,255,0.12);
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
  background: rgba(18,18,18,0.72);
  backdrop-filter: blur(18px);
  border: 1px solid rgba(255,255,255,0.09);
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
  border-color: rgba(180,197,255,0.55);
}
.qs-toolbar select option,
.qs-form select option,
.qs-random-form select option {
  background: #16161a;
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
  border-color: rgba(180,197,255,0.45);
  background: rgba(180,197,255,0.08);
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
  color: #bfdbfe;
  background: rgba(59,130,246,0.12);
  border: 1px solid rgba(96,165,250,0.28);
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
.qs-difficulty--mixed { color: #c4b5fd; border-color: rgba(139,92,246,0.34); background: rgba(139,92,246,0.08); }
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
  color: #bfdbfe;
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
  border-left: 2px solid rgba(180,197,255,0.45);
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
  background: rgba(20,20,23,0.98);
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
  accent-color: #b4c5ff;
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
.qs-option-row {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) 38px 34px;
  gap: 8px;
  align-items: center;
}
.qs-option-key {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #bfdbfe;
  background: rgba(59,130,246,0.12);
  border: 1px solid rgba(96,165,250,0.22);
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
    grid-template-columns: 32px minmax(0, 1fr) 36px 32px;
  }
}
`;
