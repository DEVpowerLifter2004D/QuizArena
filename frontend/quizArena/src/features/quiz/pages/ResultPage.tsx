// src/features/quiz/pages/ResultPage.tsx
import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { roomApi } from '../../room/room.api';
import type { RoomDto } from '../../room/room.types';
import styles from '../../../styles/result.module.scss';
import { Trophy, Medal, Award, Home, RotateCcw } from 'lucide-react';
import { useAuth } from '../../auth/auth.context';

const ResultPage: React.FC = () => {
  const { roomCode } = useParams<{ roomCode: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [room, setRoom] = useState<RoomDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    if (!roomCode) {
      navigate('/lobby');
      return;
    }
    loadResults();
  }, [roomCode]);

  const loadResults = async () => {
    try {
      const data = await roomApi.getRoomByCode(roomCode!);
      console.log('✅ Results loaded:', data);
      setRoom(data);
    } catch (error: any) {
      console.error('❌ Failed to load results:', error);
      alert('Failed to load results');
      navigate('/lobby');
    } finally {
      setLoading(false);
    }
  };

  // 🔥 HÀM XỬ LÝ PLAY AGAIN
  const handlePlayAgain = async () => {
    if (!room) return;

    const isHost = user?.id === room.hostId;
    
    if (!isHost) {
      // 🔥 NON-HOST CHỈ NAVIGATE VỀ PHÒNG CHỜ HOST RESET
      console.log('👤 Non-host navigating back to waiting room');
      navigate(`/room/${roomCode}`);
      return;
    }

    // 🔥 HOST GỌI API RESET TRƯỚC KHI NAVIGATE
    try {
      setIsResetting(true);
      console.log('🔄 Host resetting room...');
      
      await roomApi.resetRoom(room.id);
      
      console.log('✅ Room reset successfully');
      navigate(`/room/${roomCode}`);
    } catch (error: any) {
      console.error('❌ Reset failed:', error);
      alert(error.response?.data?.message || 'Failed to reset room');
    } finally {
      setIsResetting(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner} />
        <p>Loading results...</p>
      </div>
    );
  }

  if (!room) return null;

  const sortedPlayers = [...room.players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime();
  });

  const getRankIcon = (index: number) => {
    switch (index) {
      case 0:
        return <Trophy size={32} className={styles.gold} />;
      case 1:
        return <Medal size={32} className={styles.silver} />;
      case 2:
        return <Award size={32} className={styles.bronze} />;
      default:
        return <span className={styles.rankNumber}>#{index + 1}</span>;
    }
  };

  return (
    <div className={styles.resultPage}>
      <div className={styles.container}>
        {/* Header */}
        <div className={styles.header}>
          <h1 className={styles.title}>GAME RESULTS</h1>
          <p className={styles.subtitle}>{room.title}</p>
          <div className={styles.roomCode}>Room: {room.roomCode}</div>
        </div>

        {/* Winner Spotlight */}
        {sortedPlayers.length > 0 && (
          <div className={styles.winnerSpotlight}>
            <Trophy size={48} className={styles.winnerIcon} />
            <h2 className={styles.winnerTitle}>Winner!</h2>
            <div className={styles.winnerAvatar}>
              {sortedPlayers[0].user.username.charAt(0).toUpperCase()}
            </div>
            <h3 className={styles.winnerName}>{sortedPlayers[0].user.username}</h3>
            <div className={styles.winnerScore}>{sortedPlayers[0].score} points</div>
            <div className={styles.winnerStats}>
              <span>
                {sortedPlayers[0].correctAnswers || 0}/{sortedPlayers[0].totalAnswers || 0} correct
              </span>
            </div>
          </div>
        )}

        {/* Leaderboard */}
        <div className={styles.leaderboard}>
          <h3 className={styles.leaderboardTitle}>Final Rankings</h3>
          <div className={styles.playersList}>
            {sortedPlayers.map((player, index) => (
              <div 
                key={player.userId} 
                className={`${styles.playerCard} ${index === 0 ? styles.first : ''}`}
              >
                <div className={styles.rankIcon}>
                  {getRankIcon(index)}
                </div>
                
                <div className={styles.playerAvatar}>
                  {player.user.username.charAt(0).toUpperCase()}
                </div>
                
                <div className={styles.playerDetails}>
                  <div className={styles.playerName}>{player.user.username}</div>
                  <div className={styles.playerStats}>
                    {player.correctAnswers || 0}/{player.totalAnswers || 0} correct
                  </div>
                </div>
                
                <div className={styles.playerScore}>
                  <div className={styles.scoreNumber}>{player.score}</div>
                  <div className={styles.scoreLabel}>points</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className={styles.actions}>
          {/* 🔥 NÚT PLAY AGAIN GỌI handlePlayAgain */}
          <button 
            className={styles.btnSecondary}
            onClick={handlePlayAgain}
            disabled={isResetting}
          >
            <RotateCcw size={20} />
            <span>{isResetting ? 'Resetting...' : 'Play Again'}</span>
          </button>
          
          <button 
            className={styles.btnPrimary}
            onClick={() => navigate('/lobby')}
          >
            <Home size={20} />
            <span>Back to Lobby</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ResultPage;