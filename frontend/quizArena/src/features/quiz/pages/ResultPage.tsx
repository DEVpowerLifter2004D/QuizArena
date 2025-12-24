// src/features/quiz/pages/ResultPage.tsx
import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../auth/auth.context';
import styles from '../../../styles/ResultPage.module.scss';

interface PlayerResult {
  userId: number;
  username: string;
  score: number;
  correctAnswers: number;
  totalQuestions: number;
  rank: number;
}

export default function ResultPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [myResult, setMyResult] = useState<PlayerResult | null>(null);
  const [leaderboard, setLeaderboard] = useState<PlayerResult[]>([]);

  useEffect(() => {
    loadResults();
  }, [roomId]);

  const loadResults = async () => {
    try {
      // Mock data - replace with API call
      const mockMyResult: PlayerResult = {
        userId: user?.id || 1,
        username: user?.username || 'You',
        score: 850,
        correctAnswers: 8,
        totalQuestions: 10,
        rank: 1
      };

      const mockLeaderboard: PlayerResult[] = [
        mockMyResult,
        {
          userId: 2,
          username: 'Player2',
          score: 720,
          correctAnswers: 7,
          totalQuestions: 10,
          rank: 2
        },
        {
          userId: 3,
          username: 'Player3',
          score: 650,
          correctAnswers: 6,
          totalQuestions: 10,
          rank: 3
        }
      ];

      setMyResult(mockMyResult);
      setLeaderboard(mockLeaderboard);
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  const getRankEmoji = (rank: number) => {
    switch (rank) {
      case 1: return '🥇';
      case 2: return '🥈';
      case 3: return '🥉';
      default: return '🏅';
    }
  };

  const getPerformanceMessage = () => {
    if (!myResult) return '';
    
    const accuracy = (myResult.correctAnswers / myResult.totalQuestions) * 100;
    
    if (accuracy >= 90) return 'Xuất sắc! Bạn là thiên tài! 🌟';
    if (accuracy >= 70) return 'Tuyệt vời! Bạn rất giỏi! 🎉';
    if (accuracy >= 50) return 'Tốt lắm! Tiếp tục phát huy! 💪';
    return 'Cố gắng lên! Lần sau sẽ tốt hơn! 🚀';
  };

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>Đang tính toán kết quả...</p>
      </div>
    );
  }

  if (!myResult) {
    return (
      <div className={styles.errorContainer}>
        <p>Không tìm thấy kết quả</p>
        <button onClick={() => navigate('/lobby')}>Quay lại Lobby</button>
      </div>
    );
  }

  const accuracy = (myResult.correctAnswers / myResult.totalQuestions) * 100;

  return (
    <div className={styles.resultContainer}>
      <div className={styles.resultCard}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.rankBadge}>
            <div className={styles.rankEmoji}>{getRankEmoji(myResult.rank)}</div>
            <div className={styles.rankText}>#{myResult.rank}</div>
          </div>
          <h1 className={styles.title}>Kết quả trận đấu</h1>
          <p className={styles.message}>{getPerformanceMessage()}</p>
        </div>

        {/* My Score Section */}
        <div className={styles.myScoreSection}>
          <div className={styles.scoreCard}>
            <div className={styles.scoreLabel}>Điểm của bạn</div>
            <div className={styles.scoreValue}>{myResult.score}</div>
          </div>

          <div className={styles.statsGrid}>
            <div className={styles.statItem}>
              <div className={styles.statIcon}>✅</div>
              <div className={styles.statValue}>{myResult.correctAnswers}/{myResult.totalQuestions}</div>
              <div className={styles.statLabel}>Câu đúng</div>
            </div>
            <div className={styles.statItem}>
              <div className={styles.statIcon}>📊</div>
              <div className={styles.statValue}>{accuracy.toFixed(1)}%</div>
              <div className={styles.statLabel}>Độ chính xác</div>
            </div>
            <div className={styles.statItem}>
              <div className={styles.statIcon}>⚡</div>
              <div className={styles.statValue}>{Math.floor(myResult.score / myResult.correctAnswers)}</div>
              <div className={styles.statLabel}>Điểm TB/câu</div>
            </div>
          </div>
        </div>

        {/* Leaderboard */}
        <div className={styles.leaderboardSection}>
          <h2 className={styles.leaderboardTitle}>🏆 Bảng xếp hạng</h2>
          <div className={styles.leaderboardList}>
            {leaderboard.map((player, index) => (
              <div 
                key={player.userId}
                className={`${styles.leaderboardItem} ${
                  player.userId === user?.id ? styles.isMe : ''
                }`}
              >
                <div className={styles.playerRank}>
                  <span className={styles.rankEmoji}>{getRankEmoji(player.rank)}</span>
                  <span className={styles.rankNumber}>#{player.rank}</span>
                </div>
                
                <div className={styles.playerInfo}>
                  <div className={styles.playerName}>
                    {player.username}
                    {player.userId === user?.id && (
                      <span className={styles.youBadge}>Bạn</span>
                    )}
                  </div>
                  <div className={styles.playerStats}>
                    {player.correctAnswers}/{player.totalQuestions} câu đúng
                  </div>
                </div>

                <div className={styles.playerScore}>
                  {player.score}
                  <span className={styles.scoreLabel}>điểm</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div className={styles.actionButtons}>
          <button 
            onClick={() => navigate('/lobby')}
            className={styles.btnSecondary}
          >
            🏠 Về Lobby
          </button>
          <button 
            onClick={() => navigate('/create-room?solo=true')}
            className={styles.btnPrimary}
          >
            🔄 Chơi lại
          </button>
        </div>

        {/* Share Section */}
        <div className={styles.shareSection}>
          <p className={styles.shareText}>Chia sẻ kết quả của bạn!</p>
          <div className={styles.shareButtons}>
            <button className={styles.shareBtn}>
              📱 Facebook
            </button>
            <button className={styles.shareBtn}>
              🐦 Twitter
            </button>
            <button className={styles.shareBtn}>
              📋 Copy Link
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}