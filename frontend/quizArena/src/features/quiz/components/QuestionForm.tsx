// features/quiz/components/QuestionForm.tsx
import React from 'react';
import { useForm } from 'react-hook-form';
import type { QuestionDto } from '../Quizset.types';
import styles from '../../../styles/QuizSetForm.module.scss';

interface QuestionFormProps {
  onSubmit: (data: QuestionDto) => Promise<void>;
  isLoading?: boolean;
  categoryId?: number; // ✅ THÊM PROP ĐỂ NHẬN CATEGORY TỪ QUIZSET
  categoryName?: string; // ✅ THÊM TÊN CATEGORY ĐỂ HIỂN THỊ
}

export const QuestionForm: React.FC<QuestionFormProps> = ({
  onSubmit,
  isLoading = false,
  categoryId, // ✅ NHẬN CATEGORY TỪ PARENT
  categoryName,
}) => {
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<QuestionDto>({
    defaultValues: {
      questionText: '',
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
      correctAnswer: 'A',
      difficulty: 1,
      categoryId: categoryId || 1, // ✅ SỬ DỤNG CATEGORY TỪ QUIZSET
    },
  });

  const handleFormSubmit = async (data: QuestionDto) => {
    const selectedLetter = data.correctAnswer;
    const correctAnswerText = data[`option${selectedLetter}` as keyof QuestionDto] as string;
    
    const payload: QuestionDto = {
      ...data,
      questionText: data.questionText.trim(),
      optionA: data.optionA.trim(),
      optionB: data.optionB.trim(),
      optionC: data.optionC?.trim() || '',
      optionD: data.optionD?.trim() || '',
      correctAnswer: correctAnswerText.trim(),
      categoryId: categoryId || data.categoryId, // ✅ ƯU TIÊN CATEGORY TỪ QUIZSET
    };
    
    console.log('📤 Submitting question with correctAnswer:', payload.correctAnswer);
    
    await onSubmit(payload);
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit(handleFormSubmit)}>
      {/* Question Text */}
      <div className={styles.formGroup}>
        <label htmlFor="questionText">Câu Hỏi</label>
        <textarea
          id="questionText"
          placeholder="Nhập nội dung câu hỏi của bạn..."
          {...register('questionText', {
            required: 'Vui lòng nhập câu hỏi',
            minLength: {
              value: 10,
              message: 'Câu hỏi phải có ít nhất 10 ký tự',
            },
          })}
          disabled={isLoading}
          rows={3}
        />
        {errors.questionText && (
          <p className={styles.error}>{errors.questionText.message}</p>
        )}
      </div>

      <div className={styles.sectionDivider}></div>

      {/* Options Grid */}
      <div className={styles.optionsGrid}>
        <div className={styles.formGroup}>
          <label htmlFor="optionA">Đáp án A *</label>
          <input
            id="optionA"
            type="text"
            placeholder="Nhập đáp án A..."
            {...register('optionA', {
              required: 'Vui lòng nhập đáp án A',
            })}
            disabled={isLoading}
          />
          {errors.optionA && <p className={styles.error}>{errors.optionA.message}</p>}
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="optionB">Đáp án B *</label>
          <input
            id="optionB"
            type="text"
            placeholder="Nhập đáp án B..."
            {...register('optionB', {
              required: 'Vui lòng nhập đáp án B',
            })}
            disabled={isLoading}
          />
          {errors.optionB && <p className={styles.error}>{errors.optionB.message}</p>}
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="optionC">Đáp án C *</label>
          <input
            id="optionC"
            type="text"
            placeholder="Nhập đáp án C..."
            {...register('optionC', {
              required: 'Vui lòng nhập đáp án C',
            })}
            disabled={isLoading}
          />
          {errors.optionC && <p className={styles.error}>{errors.optionC.message}</p>}
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="optionD">Đáp án D *</label>
          <input
            id="optionD"
            type="text"
            placeholder="Nhập đáp án D..."
            {...register('optionD', {
              required: 'Vui lòng nhập đáp án D',
            })}
            disabled={isLoading}
          />
          {errors.optionD && <p className={styles.error}>{errors.optionD.message}</p>}
        </div>
      </div>

      <div className={styles.sectionDivider}></div>

      {/* Đáp Án Đúng */}
      <div className={styles.formGroup}>
        <label>Đáp Án Đúng *</label>
        <div className={styles.radioGroup}>
          {['A', 'B', 'C', 'D'].map((letter) => (
            <label
              key={letter}
              className={`${styles.radioOption} ${
                watch('correctAnswer') === letter ? styles.selected : ''
              }`}
            >
              <input
                type="radio"
                value={letter}
                {...register('correctAnswer', {
                  required: 'Vui lòng chọn đáp án đúng',
                })}
                disabled={isLoading}
              />
              <span>
                {letter}: {(watch(`option${letter}` as keyof QuestionDto) as string | undefined)?.trim() || '(chưa nhập)'}
              </span>
            </label>
          ))}
        </div>
        {errors.correctAnswer && (
          <p className={styles.error}>{errors.correctAnswer.message}</p>
        )}
      </div>

      {/* ✅ HIỂN THỊ CATEGORY (DISABLED - KHÔNG CHO CHỈNH SỬA) */}
      {categoryId && categoryName && (
        <div className={styles.formGroup}>
          <label>Danh Mục</label>
          <input
            type="text"
            value={`📁 ${categoryName}`}
            disabled
            style={{ 
              backgroundColor: '#f5f5f5', 
              cursor: 'not-allowed',
              fontWeight: 500 
            }}
          />
          <p className={styles.helperText}>
            Danh mục được kế thừa từ bộ quiz
          </p>
        </div>
      )}

      {/* Difficulty */}
      <div className={styles.formGroup}>
        <label htmlFor="difficulty">Độ Khó</label>
        <select
          id="difficulty"
          {...register('difficulty', { valueAsNumber: true })}
          disabled={isLoading}
        >
          <option value={1}>⭐ Dễ</option>
          <option value={2}>⭐⭐ Trung bình</option>
          <option value={3}>⭐⭐⭐ Khó</option>
        </select>
        <p className={styles.helperText}>
          Giúp hệ thống điều chỉnh điểm số phù hợp
        </p>
      </div>

      {/* Actions */}
      <div className={styles.formActions}>
        <button
          type="submit"
          className={styles.btnSubmit}
          disabled={isLoading}
        >
          {isLoading ? 'Đang thêm...' : '✓ Thêm Câu Hỏi'}
        </button>
      </div>
    </form>
  );
};