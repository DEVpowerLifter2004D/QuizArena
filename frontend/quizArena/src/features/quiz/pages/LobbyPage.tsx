// src/features/quiz/pages/LobbyPage.tsx
import { useState, useEffect } from 'react';
import { useAuth } from '../../auth/auth.context';
import { quizApi } from '../quiz.api';
import type { RoomDto } from '../quiz.types';
import { useNavigate } from 'react-router-dom';
import styles from '../../../styles/LobbyPage.module.scss';

export default function LobbyPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [rooms, setRooms] = useState<RoomDto[]>([]);
  const [roomCode, setRoomCode] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadOpenRooms();
    // Auto refresh every 5 seconds
    const interval = setInterval(loadOpenRooms, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadOpenRooms = async () => {
    try {
      const data = await quizApi.getOpenRooms();
      setRooms(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleJoinByCode = async () => {
    if (!roomCode.trim()) return;
    setLoading(true);
    try {
      const room = await quizApi.joinRoom(roomCode.trim().toUpperCase());
      navigate(`/room/${room.roomCode}`);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Không tìm thấy phòng');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = async (code: string) => {
    try {
      const room = await quizApi.joinRoom(code);
      navigate(`/room/${room.roomCode}`);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Không thể tham gia phòng');
    }
  };

  return (
    <div className={styles.lobbyContainer}>
      <h1>Chào mừng, {user?.username}! 🎮</h1>

      {/* User Stats */}
      <div className={styles.userStats}>
        <div className={styles.statItem}>
          <div className={styles.label}>Tổng điểm</div>
          <div className={styles.value}>{user?.scoreTotal || 0}</div>
        </div>
        <div className={styles.statItem}>
          <div className={styles.label}>Số trận thắng</div>
          <div className={styles.value}>{user?.wins || 0}</div>
        </div>
        <div className={styles.statItem}>
          <div className={styles.label}>Hạng</div>
          <div className={styles.value}>{user?.rank || 'Newbie'}</div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className={styles.actionButtons}>
        <button 
          className={styles.btnPrimary}
          onClick={() => navigate('/create-room')}
        >
          🎯 Tạo phòng mới
        </button>
        <button 
          className={styles.btnSecondary}
          onClick={() => navigate('/create-room?solo=true')}
        >
          🎮 Chơi solo
        </button>
      </div>

      {/* Join Room by Code */}
      <div className={styles.joinRoomSection}>
        <h3>Tham gia phòng bằng mã</h3>
        <div className={styles.inputGroup}>
          <input
            type="text"
            placeholder="Nhập mã phòng (vd: ABC123)"
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            onKeyPress={(e) => e.key === 'Enter' && handleJoinByCode()}
            maxLength={6}
          />
          <button 
            className={styles.btnPrimary}
            onClick={handleJoinByCode} 
            disabled={loading || !roomCode.trim()}
          >
            {loading ? '⏳ Đang vào...' : '🚀 Tham gia'}
          </button>
        </div>
      </div>

      {/* Room List */}
      <div className={styles.roomListSection}>
        <h2>Phòng đang mở ({rooms.length})</h2>
        
        {rooms.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>🎪</div>
            <p>Chưa có phòng nào đang mở. Hãy tạo phòng đầu tiên!</p>
          </div>
        ) : (
          <div className={styles.roomList}>
            {rooms.map((room) => (
              <div key={room.id} className={styles.roomCard}>
                <div className={styles.roomTitle}>
                  {room.quizSetTitle || '🎲 Random Category'}
                </div>
                
                <div className={styles.roomInfo}>
                  <p>
                    <span className={styles.icon}>👤</span>
                    Host: <strong>{room.hostUsername}</strong>
                  </p>
                  <p>
                    <span className={styles.icon}>🎯</span>
                    Mã phòng: <strong>{room.roomCode}</strong>
                  </p>
                </div>

                <div className={styles.roomPlayers}>
                  <span className={styles.playersCount}>
                    {room.currentPlayers}/{room.maxPlayers}
                  </span>
                  <span className={styles.playersLabel}>người chơi</span>
                </div>

                <button onClick={() => handleJoinRoom(room.roomCode)}>
                  Tham gia ngay
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}