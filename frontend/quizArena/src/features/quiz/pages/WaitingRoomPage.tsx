// src/features/quiz/pages/WaitingRoomPage.tsx
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { quizApi } from '../quiz.api';
import type { RoomDto } from '../quiz.types';
import { useAuth } from '../../auth/auth.context';
import styles from '../../../styles/WaitingRoom.module.scss';
import connection, { startSignalRConnection } from '../../../services/signalr';
export default function WaitingRoomPage() {
  const { roomCode } = useParams<{ roomCode: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [room, setRoom] = useState<RoomDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
useEffect(() => {
  startSignalRConnection();

  const loadInitialRoom = async () => {
    try {
      const data = await quizApi.getRoomByCode(roomCode!);
      setRoom(data);
      setLoading(false);
    } catch (err) {
      setError('Không tìm thấy phòng');
      setLoading(false);
    }
  };

  loadInitialRoom();

  // SignalR events
  connection.on('RoomUpdated', (updatedRoom: RoomDto) => {
    setRoom(updatedRoom);
  });
connection.on('GameStarted', (updatedRoom: RoomDto) => {
  navigate(`/game/${updatedRoom.id}`);
});
  // Join group
  connection.invoke('JoinRoom', roomCode);

  return () => {
    connection.invoke('LeaveRoom', roomCode);
    connection.off('RoomUpdated');
    connection.off('GameStarted');
  };
}, [roomCode, navigate]);

  const loadRoom = async () => {
    try {
      // Fetch room by joining (or create a separate getRoomByCode API)
      // For now, we'll need to get room ID first
      // You might want to add GET /Rooms/code/{roomCode} to your API
      
      // Temporary: Try to join to get room data
      const data = await quizApi.joinRoom(roomCode!);
      setRoom(data);
      setLoading(false);
      
      // Check if game started
      if (data.status === 'InProgress') {
        navigate(`/game/${data.id}`);
      }
    } catch (err: any) {
      console.error('Load room error:', err);
      setError(err.response?.data?.message || 'Không thể tải thông tin phòng');
      setLoading(false);
    }
  };

  const handleStart = async () => {
  if (!room) return;
  
  try {
    const updatedRoom = await quizApi.startGame(room.id);
    // SignalR sẽ tự nhận GameStarted từ backend → navigate tự động
    // Không cần navigate ở đây nữa
  } catch (err: any) {
    alert(err.response?.data?.message || 'Chỉ host mới được bắt đầu game');
  }
};
  const handleCopyCode = () => {
    if (room) {
      navigator.clipboard.writeText(room.roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleLeaveRoom = () => {
    navigate('/lobby');
  };

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>Đang tải phòng...</p>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className={styles.errorContainer}>
        <div className={styles.errorIcon}>❌</div>
        <h2>Lỗi</h2>
        <p>{error || `Không tìm thấy phòng ${roomCode}`}</p>
        <button onClick={() => navigate('/lobby')} className={styles.btnBack}>
          Quay lại Lobby
        </button>
      </div>
    );
  }

  const isHost = user?.id === room.hostId;

  return (
    <div className={styles.waitingContainer}>
      <div className={styles.waitingCard}>
        {/* Header */}
        <div className={styles.header}>
          <h1 className={styles.title}>Phòng chờ</h1>
          <div className={styles.roomCodeSection}>
            <div className={styles.roomCodeLabel}>Mã phòng:</div>
            <div className={styles.roomCode}>{room.roomCode}</div>
            <button 
              className={styles.btnCopy}
              onClick={handleCopyCode}
            >
              {copied ? '✓ Đã copy' : '📋 Copy'}
            </button>
          </div>
        </div>

        {/* Room Info */}
        <div className={styles.roomInfo}>
          <div className={styles.infoCard}>
            <div className={styles.infoIcon}>🎯</div>
            <div className={styles.infoContent}>
              <div className={styles.infoLabel}>Chế độ</div>
              <div className={styles.infoValue}>
                {room.isSoloMode ? 'Solo' : 'Multiplayer'}
              </div>
            </div>
          </div>

          <div className={styles.infoCard}>
            <div className={styles.infoIcon}>📚</div>
            <div className={styles.infoContent}>
              <div className={styles.infoLabel}>Danh mục</div>
              <div className={styles.infoValue}>
                {room.quizSetTitle || 'Random'}
              </div>
            </div>
          </div>

          <div className={styles.infoCard}>
            <div className={styles.infoIcon}>❓</div>
            <div className={styles.infoContent}>
              <div className={styles.infoLabel}>Số câu hỏi</div>
              <div className={styles.infoValue}>{room.questionCount}</div>
            </div>
          </div>

          <div className={styles.infoCard}>
            <div className={styles.infoIcon}>⏱️</div>
            <div className={styles.infoContent}>
              <div className={styles.infoLabel}>Thời gian/câu</div>
              <div className={styles.infoValue}>{room.timePerQuestion}s</div>
            </div>
          </div>
        </div>

        {/* Players Section */}
        <div className={styles.playersSection}>
          <div className={styles.playersHeader}>
            <h3>Người chơi</h3>
            <div className={styles.playersCount}>
              <span className={styles.current}>{room.currentPlayers}</span>
              <span className={styles.separator}>/</span>
              <span className={styles.max}>{room.maxPlayers}</span>
            </div>
          </div>

          <div className={styles.playersList}>
            <div className={styles.playerCard}>
              <div className={styles.playerAvatar}>👑</div>
              <div className={styles.playerInfo}>
                <div className={styles.playerName}>{room.hostUsername}</div>
                <div className={styles.playerRole}>Host</div>
              </div>
            </div>
            
            {/* Mock other players - replace with real data when available */}
            {Array.from({ length: room.currentPlayers - 1 }).map((_, i) => (
              <div key={i} className={styles.playerCard}>
                <div className={styles.playerAvatar}>👤</div>
                <div className={styles.playerInfo}>
                  <div className={styles.playerName}>Player {i + 1}</div>
                  <div className={styles.playerRole}>Người chơi</div>
                </div>
              </div>
            ))}
          </div>

          {room.currentPlayers < room.maxPlayers && (
            <div className={styles.waitingMessage}>
              <div className={styles.waitingIcon}>⏳</div>
              <p>Đang chờ thêm người chơi...</p>
            </div>
          )}
        </div>

        {/* Status & Actions */}
        <div className={styles.statusSection}>
          {isHost ? (
            <>
              <div className={styles.hostMessage}>
                <span className={styles.hostIcon}>👑</span>
                Bạn là chủ phòng. Nhấn "Bắt đầu" khi sẵn sàng!
              </div>
              <div className={styles.actionButtons}>
                <button 
                  onClick={handleLeaveRoom}
                  className={styles.btnLeave}
                >
                  ❌ Đóng phòng
                </button>
                <button 
                  onClick={handleStart}
                  className={styles.btnStart}
                  disabled={room.currentPlayers < 1}
                >
                  🚀 Bắt đầu game
                </button>
              </div>
            </>
          ) : (
            <>
              <div className={styles.waitingForHost}>
                <div className={styles.pulseAnimation}></div>
                <p>Đang chờ host bắt đầu game...</p>
              </div>
              <button 
                onClick={handleLeaveRoom}
                className={styles.btnLeave}
              >
                ❌ Rời phòng
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}