import { useState, useEffect } from 'react';
import { roomApi, type CreateRoomPayload } from '../../../api/roomApi';
import axiosClient from '../../../api/axiosClient';

interface Props {
  onClose: () => void;
  onCreated: (roomCode: string) => void;
}

interface QuizSetOption {
  id: number;
  title: string;
  difficultyLabel?: string;
  category?: { name: string };
}

export default function CreateRoomModal({ onClose, onCreated }: Props) {
  const [quizSets, setQuizSets] = useState<QuizSetOption[]>([]);
  const [form, setForm] = useState<CreateRoomPayload>({
    title: '',
    quizSetId: 0,
    gameMode: 'Casual',
    questionCount: 10,
    timePerQuestion: 30,
    maxPlayers: 10,
    isPublic: true,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    axiosClient.get('/api/QuizSets/public')
      .then(r => setQuizSets(r.data))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    console.log("1. Đã bấm Submit!"); // Check xem hàm có được gọi không
    e.preventDefault();

    if (!form.title.trim() || !form.quizSetId) {
      console.log("2. Validate thất bại:", form); // Check dữ liệu đầu vào
      setError('Please fill in title and select a quiz set.');
      return;
    }

    setIsLoading(true);
    setError('');
    console.log("3. Đang gửi dữ liệu đi:", form);

    try {
      const room = await roomApi.createRoom(form);

      console.log("4. API trả về:---------------------------------------------", room); // Check dữ liệu trả về từ API
      console.log("4. Tạo phòng thành công! Room Code:", room.roomCode);
      onCreated(room.roomCode);

            console.log("4. Tạo phòng thành công! Room 32333333333333333333333333333333:", room.roomCode);

    } catch (err: any) {
      console.error("5. Lỗi API rồi mày ơi:", err);
      setError(err?.response?.data?.message || 'Failed to create room.');
    } finally {
      setIsLoading(false);
      console.log("6. Kết thúc luồng xử lý.");
    }
};

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Create Room</h2>
          <button className="modal-close" onClick={onClose}>
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

        <form onSubmit={handleSubmit} className="modal-form">
          {/* Title */}
          <div className="modal-field">
            <label>Room Title</label>
            <input
              type="text"
              placeholder="e.g. Science Masters"
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              disabled={isLoading}
            />
          </div>

          {/* Quiz Set */}
          <div className="modal-field">
            <label>Quiz Set</label>
            <select
              value={form.quizSetId}
              onChange={e => setForm(f => ({ ...f, quizSetId: +e.target.value }))}
              disabled={isLoading}
            >
              <option value={0}>-- Select a quiz set --</option>
              {quizSets.map(q => (
                <option key={q.id} value={q.id}>
                  {q.title} {q.category ? `(${q.category.name})` : ''} {q.difficultyLabel ? `· ${q.difficultyLabel}` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Row: Questions + Time */}
          <div className="modal-row">
            <div className="modal-field">
              <label>Questions</label>
              <input
                type="number"
                min={5} max={50}
                value={form.questionCount}
                onChange={e => setForm(f => ({ ...f, questionCount: +e.target.value }))}
                disabled={isLoading}
              />
            </div>
            <div className="modal-field">
              <label>Secs / Question</label>
              <input
                type="number"
                min={10} max={120}
                value={form.timePerQuestion}
                onChange={e => setForm(f => ({ ...f, timePerQuestion: +e.target.value }))}
                disabled={isLoading}
              />
            </div>
            <div className="modal-field">
              <label>Max Players</label>
              <input
                type="number"
                min={2} max={50}
                value={form.maxPlayers}
                onChange={e => setForm(f => ({ ...f, maxPlayers: +e.target.value }))}
                disabled={isLoading}
              />
            </div>
          </div>

          {/* Visibility toggles */}
          <div className="modal-toggles">
            <button
              type="button"
              className={`modal-toggle-btn ${form.isPublic ? 'active' : ''}`}
              onClick={() => setForm(f => ({ ...f, isPublic: true }))}
            >
              <span className="material-symbols-outlined">public</span>
              Public
            </button>
            <button
              type="button"
              className={`modal-toggle-btn ${!form.isPublic ? 'active' : ''}`}
              onClick={() => setForm(f => ({ ...f, isPublic: false }))}
            >
              <span className="material-symbols-outlined">lock</span>
              Private
            </button>
          </div>

          <button type="submit" className="modal-submit" disabled={isLoading}>
            {isLoading ? <span className="auth-spinner" /> : 'Create Room'}
          </button>
        </form>
      </div>
    </div>
  );
}