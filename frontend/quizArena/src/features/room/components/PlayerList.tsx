// src/features/room/components/PlayerList.tsx
import React from 'react';
import type { PlayerDto } from '../room.types';
import { Crown, Check, X, UserX } from 'lucide-react';
import styles from '../../../styles/room.module.scss';

interface PlayerListProps {
  players: PlayerDto[];
  hostId: number;
  currentUserId?: number;
  onKick?: (playerId: number) => void;
}

// src/features/room/components/PlayerList.tsx
// ... (các phần import giữ nguyên)

const PlayerList: React.FC<PlayerListProps> = ({ players, hostId, currentUserId, onKick }) => {
  return (
    <div className={styles.playerList}>
      <div className={styles.header}>
        <h3>PLAYERS ({players?.length || 0})</h3>
      </div>

      <div className={styles.players}>
        {players?.map((player, index) => {
          if (!player?.user) return null;

          // 🔥 ÉP KIỂU Number ĐỂ SO SÁNH CHÍNH XÁC
          const isHost = Number(player.userId) === Number(hostId);
const isMe = 
  player.userId != null && 
  currentUserId != null && 
  String(player.userId) === String(currentUserId);
            const canKick = onKick && !isHost && !isMe;

          // 🔥 DEBUG LOG CHO TỪNG PLAYER
          console.log(`🔍 Player ${player.user.username}:`, {
            playerUserId: player.userId,
            playerUserIdType: typeof player.userId,
            currentUserId,
            currentUserIdType: typeof currentUserId,
            isMe,
            isHost
          });

          return (
            <div 
              key={player.userId || index} 
              className={`${styles.playerCard} ${isMe ? styles.me : ''}`}
            >
              <div className={styles.playerInfo}>
                <div className={styles.playerAvatar}>
                  {player.user.username?.charAt(0).toUpperCase() || '?'}
                </div>
                
                <div className={styles.playerDetails}>
                  <div className={styles.playerName}>
                    {player.user.username}
                    {isMe && <span className={styles.badge}>YOU</span>}
                  </div>
                  
                  {isHost && (
                    <div className={styles.hostBadge}>
                      <Crown size={14} />
                      <span>HOST</span>
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.playerStatus}>
                {player.isReady ? (
                  <div className={styles.ready}>
                    <Check size={18} />
                    <span>Ready</span>
                  </div>
                ) : (
                  <div className={styles.notReady}>
                    <X size={18} />
                    <span>Not Ready</span>
                  </div>
                )}

                {canKick && (
                  <button 
                    className={styles.kickBtn}
                    onClick={() => onKick(player.userId)}
                    title="Kick player"
                  >
                    <UserX size={16} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
export default PlayerList;

