// src/features/quiz/pages/CreateRoomPage.tsx
import { useEffect, useState } from 'react';
import { quizApi } from '../quiz.api';
import type { CreateRoomRequestDto } from '../quiz.types';
import { useNavigate, useSearchParams } from 'react-router-dom';
import styles from '../../../styles/CreateRoomPage.module.scss';

export default function CreateRoomPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isSolo = searchParams.get('solo') === 'true';
const [customTitle, setCustomTitle] = useState(''); // Để lưu tên người dùng nhập
const [form, setForm] = useState<CreateRoomRequestDto>({
  title: '', // ← Để trống, sẽ computed sau
  categoryId: 1,
  quizSetId: undefined,
  questionCount: 10,
  timePerQuestion: 30,
  maxPlayers: isSolo ? 1 : 50,
  isPublic: true,
  isSoloMode: isSolo,
});

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const categories = [
    { id: 1, name: '📚 Lịch Sử', icon: '📚' },
    { id: 2, name: '🔬 Khoa Học', icon: '🔬' },
    { id: 3, name: '🌍 Địa Lý', icon: '🌍' },
    { id: 4, name: '🎬 Giải Trí', icon: '🎬' },
    { id: 5, name: '⚽ Thể Thao', icon: '⚽' },
  ];

  const generateDefaultTitle = () => {
  const catName = categories.find(c => c.id === form.categoryId)?.name || 'Random';
  const cleanName = catName.replace(/[^\w]/g, ''); // Bỏ icon
  if (isSolo) {
    return `Chơi Solo - ${cleanName}`;
  }
  // Đếm số phòng hiện tại + 1 (giả lập, hoặc lấy từ API sau)
  const roomNumber = Math.floor(Math.random() * 1000) + 1; // tạm random
  return `Phòng ${cleanName} #${roomNumber}`;
};

// Update title trong form mỗi khi category thay đổi hoặc submit
// ❌ LỖI: useEffect phụ thuộc vào form.categoryId nhưng lại set form
useEffect(() => {
  const defaultTitle = customTitle.trim() || generateDefaultTitle();
  setForm(prev => ({ ...prev, title: defaultTitle }));
}, [form.categoryId, customTitle, isSolo]); // ← Tạo infinite loop

// ✅ SỬA: Tách logic ra ngoài, chỉ update khi submit
const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  setLoading(true);
  setError('');
  
  // Tính title ngay trước khi submit
  const finalTitle = customTitle.trim() || generateDefaultTitle();
  const submitData = { ...form, title: finalTitle };
  
  try {
    const room = await quizApi.createRoom(submitData);
    navigate(`/room/${room.roomCode}`); // ← Dùng roomCode thay vì id
  } catch (err: any) {
    setError(err.response?.data?.message || 'Tạo phòng thất bại');
  } finally {
    setLoading(false);
  }
};

  return (
    <div className={styles.createRoomContainer}>
      <div className={styles.createRoomCard}>
        <div className={styles.header}>
          <h1 className={styles.title}>
            {isSolo ? '🎮 Chơi Solo' : '🎯 Tạo Phòng Mới'}
          </h1>
          <p className={styles.subtitle}>
            {isSolo 
              ? 'Thử thách bản thân với các câu hỏi thú vị'
              : 'Tạo phòng và mời bạn bè cùng thi đấu'
            }
          </p>
        </div>

        {error && (
          <div className={styles.errorMessage}>
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className={styles.form}>
          {/* Category Selection */}
          <div className={styles.formSection}>
            <label className={styles.label}>Chọn danh mục câu hỏi</label>
            <div className={styles.categoryGrid}>
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className={`${styles.categoryCard} ${
                    form.categoryId === cat.id ? styles.active : ''
                  }`}
                  onClick={() => setForm({ ...form, categoryId: cat.id })}
                >
                  <div className={styles.categoryIcon}>{cat.icon}</div>
                  <div className={styles.categoryName}>{cat.name}</div>
                </div>
              ))}
            </div>
          </div>
{/* Custom Room Title - Tùy chọn */}
<div className={styles.formSection}>
  <label className={styles.label}>Tên phòng (tùy chọn)</label>
  <input
    type="text"
    placeholder={generateDefaultTitle()}
    value={customTitle}
    onChange={(e) => setCustomTitle(e.target.value)}
    className={styles.textInput}
    maxLength={50}
  />
  <p className={styles.hint}>
    Nếu để trống sẽ tự động đặt tên như: "{generateDefaultTitle()}"
  </p>
</div>
          {/* Question Count */}
          <div className={styles.formSection}>
            <label className={styles.label}>
              Số câu hỏi: <span className={styles.value}>{form.questionCount}</span>
            </label>
            <input
              type="range"
              min="5"
              max="50"
              step="5"
              value={form.questionCount}
              onChange={(e) => setForm({ ...form, questionCount: Number(e.target.value) })}
              className={styles.slider}
            />
            <div className={styles.sliderLabels}>
              <span>5</span>
              <span>25</span>
              <span>50</span>
            </div>
          </div>

          {/* Time Per Question */}
          <div className={styles.formSection}>
            <label className={styles.label}>
              Thời gian mỗi câu: <span className={styles.value}>{form.timePerQuestion}s</span>
            </label>
            <input
              type="range"
              min="10"
              max="120"
              step="10"
              value={form.timePerQuestion}
              onChange={(e) => setForm({ ...form, timePerQuestion: Number(e.target.value) })}
              className={styles.slider}
            />
            <div className={styles.sliderLabels}>
              <span>10s</span>
              <span>60s</span>
              <span>120s</span>
            </div>
          </div>

          {/* Max Players (only for multiplayer) */}
          {!isSolo && (
            <>
              <div className={styles.formSection}>
                <label className={styles.label}>
                  Số người tối đa: <span className={styles.value}>{form.maxPlayers}</span>
                </label>
                <input
                  type="range"
                  min="2"
                  max="100"
                  step="2"
                  value={form.maxPlayers}
                  onChange={(e) => setForm({ ...form, maxPlayers: Number(e.target.value) })}
                  className={styles.slider}
                />
                <div className={styles.sliderLabels}>
                  <span>2</span>
                  <span>50</span>
                  <span>100</span>
                </div>
              </div>

              {/* Public/Private */}
              <div className={styles.formSection}>
                <label className={styles.label}>Chế độ phòng</label>
                <div className={styles.toggleGroup}>
                  <button
                    type="button"
                    className={`${styles.toggleBtn} ${form.isPublic ? styles.active : ''}`}
                    onClick={() => setForm({ ...form, isPublic: true })}
                  >
                    🌐 Công khai
                  </button>
                  <button
                    type="button"
                    className={`${styles.toggleBtn} ${!form.isPublic ? styles.active : ''}`}
                    onClick={() => setForm({ ...form, isPublic: false })}
                  >
                    🔒 Riêng tư
                  </button>
                </div>
                <p className={styles.hint}>
                  {form.isPublic 
                    ? 'Phòng sẽ hiển thị trong danh sách công khai'
                    : 'Chỉ có thể tham gia bằng mã phòng'
                  }
                </p>
              </div>
            </>
          )}

          {/* Action Buttons */}
          <div className={styles.actionButtons}>
            <button
              type="button"
              onClick={() => navigate('/lobby')}
              className={styles.btnCancel}
              disabled={loading}
            >
              ❌ Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className={styles.btnCreate}
            >
              {loading ? '⏳ Đang tạo...' : isSolo ? '🚀 Bắt đầu chơi' : '✨ Tạo phòng'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}