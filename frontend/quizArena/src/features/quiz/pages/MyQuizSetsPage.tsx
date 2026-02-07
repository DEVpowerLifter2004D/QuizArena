// features/quiz/pages/MyQuizSetsPage.tsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuizSets } from '../useQuizSets';
import { Modal } from '../../../components/shared/Modal';
import { QuizSetForm } from '../components/QuizSetForm';
import type { CreateQuizSetDto, QuizSetDto } from '../Quizset.types';
import styles from '../../../styles/MyQuizSetsPage.module.scss';

// ✅ EXPORT DEFAULT
export default function MyQuizSetsPage() {
  const navigate = useNavigate();
  const { myQuizSets, createQuizSet, updateQuizSet, deleteQuizSet } = useQuizSets();
  
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingQuizSet, setEditingQuizSet] = useState<QuizSetDto | null>(null);

  const handleCreate = async (data: CreateQuizSetDto) => {
    await createQuizSet.mutateAsync(data);
    setIsCreateModalOpen(false);
  };

  const handleUpdate = async (data: CreateQuizSetDto) => {
    if (!editingQuizSet) return;
    await updateQuizSet.mutateAsync({ id: editingQuizSet.id, dto: data });
    setEditingQuizSet(null);
  };

  const handleDelete = async (id: number) => {
    if (confirm('Bạn có chắc muốn xóa bộ quiz này?')) {
      await deleteQuizSet.mutateAsync(id);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>📝 Bộ Quiz Của Tôi</h1>
        <button className={styles.btnCreate} onClick={() => setIsCreateModalOpen(true)}>
          + Tạo Bộ Quiz Mới
        </button>
      </div>

      {myQuizSets.isLoading && <p>Đang tải...</p>}

      <div className={styles.grid}>
        {myQuizSets.data?.map((quizSet) => (
          <div key={quizSet.id} className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>{quizSet.title}</h3>
              <span className={quizSet.isPublic ? styles.badgePublic : styles.badgePrivate}>
                {quizSet.isPublic ? '🌐 Public' : '🔒 Private'}
              </span>
            </div>
            <p className={styles.description}>{quizSet.description || 'Chưa có mô tả'}</p>
            <div className={styles.meta}>
              <span>📊 {quizSet.questionCount} câu hỏi</span>
            </div>
            <div className={styles.actions}>
              <button onClick={() => navigate(`/quiz-sets/${quizSet.id}`)}>Xem chi tiết</button>
              <button onClick={() => setEditingQuizSet(quizSet)}>Sửa</button>
              <button onClick={() => handleDelete(quizSet.id)} className={styles.btnDelete}>
                Xóa
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Modal tạo mới */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Tạo Bộ Quiz Mới"
      >
        <QuizSetForm onSubmit={handleCreate} isLoading={createQuizSet.isPending} />
      </Modal>

      {/* Modal chỉnh sửa */}
      <Modal
        isOpen={!!editingQuizSet}
        onClose={() => setEditingQuizSet(null)}
        title="Chỉnh Sửa Bộ Quiz"
      >
        <QuizSetForm
          initialData={editingQuizSet || undefined}
          onSubmit={handleUpdate}
          isLoading={updateQuizSet.isPending}
        />
      </Modal>
    </div>
  );
}