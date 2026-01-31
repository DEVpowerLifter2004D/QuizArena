import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { roomApi } from '../room.api';
import type { RoomDto } from '../room.types';
import  { useGameHub } from '../../useGameHub/useGameHub.ts';
import { useAuth } from '../../auth/auth.context';
import  PlayerList from '../components/PlayerList.tsx';
import ChatBox from '../components/ChatBox.tsx';
import RoomSettings from '../components/RoomSettings.tsx';
import styles from '../../../styles/room.module.scss';
import { Crown, Users, Clock, Hash, Settings, LogOut, Play } from 'lucide-react';

const WaitingRoomPage: React.FC = () => {
  const { roomCode } = useParams<{ roomCode: string }>();
  const { user, isLoading: authLoading } = useAuth();  // ← Thêm isLoading từ context nếu có
  const navigate = useNavigate();
  
  const [room, setRoom] = useState<RoomDto | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(true);

  // SignalR connection
  const { sendMessage } = useGameHub(roomCode, {
    onRoomUpdated: (updatedRoom) => {
      console.log('Room updated:', updatedRoom);
      setRoom(updatedRoom);
    },
    onGameStarted: (gameRoom) => {
  console.log('🎮 Game started:', gameRoom);
  console.log('Full game room data:', gameRoom);
  navigate(`/game/${roomCode}`); // 🔥 BỎ COMMENT
},
    onKickedFromRoom: () => {
      alert('You have been kicked from the room');
      navigate('/lobby');
    },
    onNewMessage: (msg) => {
      setMessages((prev) => [...prev, msg]);
    },
  });

  useEffect(() => {
    if (!roomCode) {
      navigate('/lobby');
      return;
    }
    loadRoom();
  }, [roomCode]);

  const loadRoom = async () => {
    try {
      const data = await roomApi.getRoomByCode(roomCode!);
      setRoom(data);
    } catch (error: any) {
      console.error('Failed to load room:', error);
      alert(error.response?.data?.message || 'Room not found');
      navigate('/lobby');
    } finally {
      setLoading(false);
    }
  };

  const handleReady = async () => {
    if (!room || !user) return;
    
    try {
      const myPlayer = room.players.find(p => p.userId === user.id);
      await roomApi.toggleReady(room.id, !myPlayer?.isReady);
    } catch (error: any) {
      alert(error.response?.data?.message || 'Failed to toggle ready');
    }
  };

  const handleStart = async () => {
    if (!room) return;
    
    try {
      await roomApi.startGame(room.id);
      console.log('Game started successfully', { roomId: room.id });
    } catch (error: any) {
      alert(error.response?.data?.message || 'Cannot start game. Make sure all players are ready.');
    }
  };

  const handleLeave = async () => {
    if (!room) return;
    
    const confirmed = window.confirm('Are you sure you want to leave this room?');
    if (!confirmed) return;

    try {
      await roomApi.leaveRoom(room.id);
      navigate('/lobby');
    } catch (error) {
      console.error('Failed to leave room:', error);
    }
  };

  const handleKickPlayer = async (playerId: number) => {
    if (!room) return;
    
    try {
      await roomApi.kickPlayer(room.id, playerId);
    } catch (error: any) {
      alert(error.response?.data?.message || 'Failed to kick player');
    }
  };

  const handleUpdateSettings = async (settings: any) => {
    if (!room) return;
    
    try {
      await roomApi.updateRoomSettings(room.id, settings);
      setShowSettings(false);
    } catch (error: any) {
      alert(error.response?.data?.message || 'Failed to update settings');
    }
  };

  if (loading) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner}></div>
        <p>Loading room...</p>
      </div>
    );
  }
if (authLoading || !user?.id) {
  console.log('WaitingRoom: Still loading auth', { authLoading, userId: user?.id });
    return (
      <div className={styles.loading}>
        <div className={styles.spinner}></div>
        <p>Đang xác thực người dùng...</p>
      </div>
    );
  }
  const currentUserId = Number(user.id); // Ép kiểu ngay đây cho an toàn
  if (!room) {
    return null;
  }

  const isHost = Number(user?.id) === Number(room.hostId);
  const myPlayer = room.players.find(p => Number(p.userId) === Number(user?.id));
  const isReady = myPlayer?.isReady || false;
  const allReady = room.players.length > 0 && room.players.every(p => p.isReady);
 console.log('🔍 WaitingRoom Debug:', {
    userId: user?.id || 'con c hóng',
    userIdType: typeof user?.id || 'con cặc',
    hostId: room.hostId,
    hostIdType: typeof room.hostId,
    isHost,
    myPlayer,
    playersCount: room.players.length,
    allReady
  });
  return (
    <div className={styles.waitingRoom}>
      {/* Header */}
      <div className={styles.roomHeader}>
        <div className={styles.roomInfo}>
          <h1 className={styles.roomTitle}>{room.title}</h1>
          <div className={styles.roomMeta}>
            <div className={styles.metaItem}>
              <Hash size={16} />
              <span className={styles.roomCode}>{room.roomCode}</span>
            </div>
            <div className={styles.metaItem}>
              <Crown size={16} />
              <span>{room.hostUsername}</span>
            </div>
            <div className={styles.metaItem}>
              <Users size={16} />
              <span>{room.currentPlayers}/{room.maxPlayers}</span>
            </div>
            <div className={styles.metaItem}>
              <Clock size={16} />
              <span>{room.timePerQuestion}s per question</span>
            </div>
          </div>
          {room.quizSetTitle && (
            <div className={styles.quizSetBadge}>
              📚 {room.quizSetTitle}
            </div>
          )}
        </div>

        <div className={styles.roomActions}>
          {isHost && (
            <button className={styles.btnSettings} onClick={() => setShowSettings(true)}>
              <Settings size={18} />
              <span>Settings</span>
            </button>
          )}
          <button className={styles.btnLeave} onClick={handleLeave}>
            <LogOut size={18} />
            <span>Leave</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className={styles.roomContent}>
        {/* Players List */}
        <div className={styles.playersSection}>
          <PlayerList 
            players={room.players}
            hostId={room.hostId}
            currentUserId={currentUserId}
            onKick={isHost ? handleKickPlayer : undefined}
          />
        </div>

        {/* Chat Box */}
        <div className={styles.chatSection}>
          <ChatBox 
            messages={messages}
            onSendMessage={sendMessage}
            roomCode={roomCode!}
          />
        </div>
      </div>

     <div className={styles.roomControls}>
      {/* 🔥 TẤT CẢ ĐỀU CÓ NÚT READY */}
      <button 
        className={`${styles.btnReady} ${isReady ? styles.ready : ''}`}
        onClick={handleReady}
      >
        {isReady ? '✓ READY' : 'NOT READY'}
      </button>

      {/* 🔥 CHỈ HOST MỚI THẤY NÚT START */}
      {isHost && (
        <button 
          className={styles.btnStart}
          onClick={handleStart}
          disabled={!allReady}
          style={{ marginTop: '12px' }}
        >
          <Play size={20} />
          <span>{allReady ? 'START GAME' : 'WAITING...'}</span>
        </button>
      )}

      {!allReady && (
        <p className={styles.waitingText}>
          {isHost 
            ? 'All players must be ready to start'
            : 'Click READY when prepared'
          }
        </p>
      )}
    </div>

      {/* Settings Modal */}
      {showSettings && (
        <RoomSettings
          room={room}
          onClose={() => setShowSettings(false)}
          onUpdate={handleUpdateSettings}
        />
      )}
    </div>
  );
};

export default WaitingRoomPage;