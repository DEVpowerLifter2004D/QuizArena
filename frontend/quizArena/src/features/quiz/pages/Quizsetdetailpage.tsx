// features/quiz/pages/QuizSetDetailPage.tsx
import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuizSetDetail } from '../useQuizSets';
import { Modal } from '../../../components/shared/Modal';
import { QuestionForm } from '../components/QuestionForm';
import type { QuestionDto } from '../Quizset.types';
import styles from '../../../styles/Quizsetdetailpage.module.scss';

// ✅ EXPORT DEFAULT
export default function QuizSetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { quizSet, isLoading, addQuestion } = useQuizSetDetail(Number(id));
  const [isAddQuestionOpen, setIsAddQuestionOpen] = useState(false);

  // ... import giữ nguyên ...

const handleAddQuestion = async (data: QuestionDto) => {
  try {
    const submitData: QuestionDto = {
      ...data,
      questionText: data.questionText?.trim() || '',
      optionA: data.optionA?.trim() || '',
      optionB: data.optionB?.trim() || '',
      optionC: data.optionC?.trim() || '',
      optionD: data.optionD?.trim() || '',
      categoryId: quizSet?.categoryId || data.categoryId || 1,
      difficulty: data.difficulty || 1,
    };

    // Bước quan trọng: chuyển correctAnswer từ "A"/"B"/... thành nội dung đáp án
    const correctContentMap: Record<string, string> = {
      A: submitData.optionA,
      B: submitData.optionB,
      C: submitData.optionC,
      D: submitData.optionD,
    };

    const selectedLetter = data.correctAnswer; // "A", "B", "C", hoặc "D"

    if (!['A', 'B', 'C', 'D'].includes(selectedLetter)) {
      alert('Đáp án đúng phải là A, B, C hoặc D');
      return;
    }

    const correctContent = correctContentMap[selectedLetter]?.trim();

    if (!correctContent) {
      alert('Đáp án đúng phải có nội dung tương ứng!');
      return;
    }

    submitData.correctAnswer = correctContent; // gửi nội dung thật

    console.log('Payload gửi đi (đã fix correctAnswer):', submitData);

    await addQuestion.mutateAsync(submitData);
    setIsAddQuestionOpen(false);
  } catch (err) {
    console.error('Lỗi submit:', err);
    alert('Có lỗi khi thêm câu hỏi');
  }
};

// ... phần render giữ nguyên ...

  if (isLoading) return <div style={{ color: '#fff', padding: '100px 40px' }}>Đang tải...</div>;
  if (!quizSet) return <div style={{ color: '#fff', padding: '100px 40px' }}>Không tìm thấy bộ quiz</div>;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>{quizSet.title}</h1>
          <p className={styles.description}>{quizSet.description}</p>
          <div className={styles.meta}>
            <span>👤 {quizSet.creatorUsername}</span>
            <span>📊 {quizSet.questions?.length || 0} câu hỏi</span>
          </div>
        </div>
        <button className={styles.btnAdd} onClick={() => setIsAddQuestionOpen(true)}>
          + Thêm Câu Hỏi
        </button>
      </div>

      <div className={styles.questions}>
        {quizSet.questions?.map((q, idx) => (
          <div key={q.id} className={styles.questionCard}>
            <div className={styles.qNumber}>Câu {idx + 1}</div>
            <h3>{q.questionText}</h3>
            <div className={styles.options}>
              <div className={q.correctAnswer === 'A' ? styles.optionCorrect : styles.option}>
                A. {q.optionA}
              </div>
              <div className={q.correctAnswer === 'B' ? styles.optionCorrect : styles.option}>
                B. {q.optionB}
              </div>
              <div className={q.correctAnswer === 'C' ? styles.optionCorrect : styles.option}>
                C. {q.optionC}
              </div>
              <div className={q.correctAnswer === 'D' ? styles.optionCorrect : styles.option}>
                D. {q.optionD}
              </div>
            </div>
            <div className={styles.difficulty}>
              Độ khó: {['Dễ', 'Trung bình', 'Khó'][q.difficulty - 1]}
            </div>
          </div>
        ))}
      </div>

      <Modal
        isOpen={isAddQuestionOpen}
        onClose={() => setIsAddQuestionOpen(false)}
        title="Thêm Câu Hỏi Mới"
        size="lg"
      >
        <QuestionForm onSubmit={handleAddQuestion} isLoading={addQuestion.isPending} />
      </Modal>
    </div>
  );
}