// src/features/lobby/components/RoomCard.tsx
import React from 'react';
import type { RoomDto } from '../lobby.types';
import { Users, Crown, Clock, Hash } from 'lucide-react';
import styles from '../../../styles/RoomCard.module.scss';

interface RoomCardProps {
  room: RoomDto;
  onJoin: () => void;
}

const RoomCard: React.FC<RoomCardProps> = ({ room, onJoin }) => {
  const isFull = room.currentPlayers >= room.maxPlayers;

  return (
    <div className={styles.roomCard}>
      <div className={styles.header}>
        <h3 className={styles.title}>{room.title}</h3>
        <div className={styles.code}>
          <Hash size={14} />
          {room.roomCode}
        </div>
      </div>

      <div className={styles.info}>
        <div className={styles.infoItem}>
          <Crown size={16} />
          <span>{room.host?.username}</span>
        </div>
        <div className={styles.infoItem}>
          <Users size={16} />
          <span>{room.currentPlayers}/{room.maxPlayers}</span>
        </div>
        <div className={styles.infoItem}>
          <Clock size={16} />
          <span>{room.timePerQuestion}s/Q</span>
        </div>
      </div>

      {room.quizSet && (
        <div className={styles.quizSet}>
          📚 {room.quizSet.title}
        </div>
      )}

      <div className={styles.meta}>
        <span className={styles.questions}>{room.questionCount} questions</span>
        <span className={`${styles.status} ${styles[room.status.toLowerCase()]}`}>
          {room.status}
        </span>
      </div>

      <button 
        className={styles.joinBtn} 
        onClick={onJoin}
        disabled={isFull}
      >
        {isFull ? 'FULL' : 'JOIN ROOM'}
      </button>
    </div>
  );
};

export default RoomCard;