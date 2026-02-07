


// features/quiz/components/QuizSetForm.tsx
import React from 'react';
import { useForm } from 'react-hook-form';
import type { CreateQuizSetDto, QuizSetDto } from '../Quizset.types';
import styles from '../../../styles/QuizSetForm.module.scss';

interface QuizSetFormProps {
  initialData?: QuizSetDto;
  onSubmit: (data: CreateQuizSetDto) => Promise<void>;
  isLoading?: boolean;
}

export const QuizSetForm: React.FC<QuizSetFormProps> = ({
  initialData,
  onSubmit,
  isLoading = false,
}) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateQuizSetDto>({
    defaultValues: initialData
      ? {
          title: initialData.title,
          description: initialData.description || '',
          categoryId: initialData.categoryId,
          isPublic: initialData.isPublic,
        }
      : {
          title: '',
          description: '',
          categoryId: 1,
          isPublic: false,
        },
  });

  return (
    <form className={styles.form} onSubmit={handleSubmit(onSubmit)}>
      {/* Title */}
      <div className={styles.formGroup}>
        <label htmlFor="title">Tên Bộ Quiz</label>
        <input
          id="title"
          type="text"
          placeholder="VD: Lịch sử Việt Nam cơ bản"
          {...register('title', {
            required: 'Vui lòng nhập tên bộ quiz',
            minLength: {
              value: 3,
              message: 'Tên phải có ít nhất 3 ký tự',
            },
          })}
          disabled={isLoading}
        />
        {errors.title && <p className={styles.error}>{errors.title.message}</p>}
      </div>

      {/* Description */}
      <div className={styles.formGroup}>
        <label htmlFor="description" className="optional">
          Mô Tả
        </label>
        <textarea
          id="description"
          placeholder="Mô tả ngắn gọn về bộ quiz của bạn..."
          {...register('description')}
          disabled={isLoading}
        />
        <p className={styles.helperText}>
          Giúp người chơi hiểu rõ hơn về nội dung của bộ quiz
        </p>
      </div>

      {/* Category & Public Toggle */}
      <div className={styles.formRow}>
        <div className={styles.formGroup}>
          <label htmlFor="categoryId">Danh Mục</label>
          <select
            id="categoryId"
            {...register('categoryId', { valueAsNumber: true })}
            disabled={isLoading}
          >
            <option value={1}>Tổng hợp</option>
            <option value={2}>Khoa học</option>
            <option value={3}>Lịch sử</option>
            <option value={4}>Địa lý</option>
            <option value={5}>Văn học</option>
            <option value={6}>Giải trí</option>
          </select>
        </div>

        <div className={styles.formGroup}>
          <label className="optional">Chế Độ</label>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              {...register('isPublic')}
              disabled={isLoading}
            />
            <span>🌐 Công khai cho mọi người</span>
          </label>
        </div>
      </div>

      {/* Actions */}
      <div className={styles.formActions}>
        <button
          type="submit"
          className={styles.btnSubmit}
          disabled={isLoading}
        >
          {isLoading ? 'Đang xử lý...' : initialData ? 'Cập Nhật' : 'Tạo Bộ Quiz'}
        </button>
      </div>
    </form>
  );
};