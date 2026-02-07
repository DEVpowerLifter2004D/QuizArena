// src/features/quiz/pages/GamePage.tsx
import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { roomApi } from '../../room/room.api';
import type { RoomDto, QuestionDto } from '../../room/room.types';
import { useGameHub } from '../../useGameHub/useGameHub';
import styles from '../../../styles/game.module.scss';
import { Clock, Users, Award } from 'lucide-react';

const GamePage: React.FC = () => {
  const { roomCode } = useParams<{ roomCode: string }>();
  const navigate = useNavigate();
  
  const [room, setRoom] = useState<RoomDto | null>(null);
  const [questions, setQuestions] = useState<QuestionDto[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isWaitingForOthers, setIsWaitingForOthers] = useState(false);

  const {} = useGameHub(roomCode, {
    onRoomUpdated: (updatedRoom) => {
      console.log('🔄 Room updated in GamePage:', updatedRoom);
      setRoom(updatedRoom);
    },
    onLeaderboardUpdated: (updatedRoom) => {
      console.log('📊 Leaderboard updated in GamePage:', updatedRoom);
      setRoom(updatedRoom);
    },
    onGameFinished: () => {
      console.log('🏁 Game finished - navigating to results');
      setTimeout(() => {
        navigate(`/result/${roomCode}`);
      }, 1500);
    },
  });

  useEffect(() => {
    if (!roomCode) {
      navigate('/lobby');
      return;
    }
    loadGameData();
  }, [roomCode]);

  useEffect(() => {
    if (loading || hasAnswered || isWaitingForOthers) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          handleTimeUp();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [loading, hasAnswered, isWaitingForOthers, currentQuestionIndex]);

  const loadGameData = async () => {
    try {
      const roomData = await roomApi.getRoomByCode(roomCode!);
      setRoom(roomData);

      const questionsData = await roomApi.getQuestions(roomData.id);
      setQuestions(questionsData);
      setTimeLeft(roomData.timePerQuestion);
    } catch (error: any) {
      console.error('Failed to load game:', error);
      alert('Failed to load game');
      navigate('/lobby');
    } finally {
      setLoading(false);
    }
  };

  const handleTimeUp = useCallback(() => {
    if (hasAnswered) return;
    setHasAnswered(true);
    
    setTimeout(() => {
      nextQuestion();
    }, 1000);
  }, [hasAnswered]);

  // 🔥 FIX: DI CHUYỂN VÀO TRONG handleAnswerSelect
  const handleAnswerSelect = async (answer: string) => {
    if (hasAnswered) return;

    setSelectedAnswer(answer);
    setHasAnswered(true);

    try {
      if (room) {
        // 🔥 LẤY CURRENTQUESTION Ở ĐÂY
        const currentQuestion = questions[currentQuestionIndex];
        
        // 🔥 LẤY TEXT CỦA ĐÁP ÁN ĐÃ CHỌN
        const chosenAnswerText = currentQuestion[`option${answer}` as keyof QuestionDto] as string;
        
        await roomApi.submitAnswer(room.id, {
          questionId: currentQuestion.id,
          chosenAnswer: chosenAnswerText, // GỬI TEXT: "Trần", "H2O"...
          secondsLeft: timeLeft,
        });
        
        console.log('✅ Answer submitted:', chosenAnswerText);
      }
    } catch (error) {
      console.error('Failed to submit answer:', error);
    }

    setTimeout(() => {
      nextQuestion();
    }, 2000);
  };

  const nextQuestion = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
      setSelectedAnswer(null);
      setHasAnswered(false);
      setTimeLeft(room?.timePerQuestion || 30);
    } else {
      setIsWaitingForOthers(true);
      console.log('⏳ All questions answered - waiting for other players...');
    }
  };

  if (loading) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner} />
        <p>Loading game...</p>
      </div>
    );
  }

  if (!room || questions.length === 0) {
    return (
      <div className={styles.loading}>
        <p>No questions available</p>
      </div>
    );
  }

  if (isWaitingForOthers) {
    return (
      <div className={styles.loading}>
        <Award size={64} className={styles.trophy} />
        <h2>You've finished!</h2>
        <p>Waiting for other players to complete...</p>
        <div className={styles.spinner} style={{ marginTop: '20px' }} />
      </div>
    );
  }

  const currentQuestion = questions[currentQuestionIndex];
  const progress = ((currentQuestionIndex + 1) / questions.length) * 100;

  // 🔥 HÀM TÌM LETTER TƯƠNG ỨNG VỚI CORRECTANSWER TEXT
  const getCorrectAnswerLetter = (): string => {
    const correctText = currentQuestion.correctAnswer.trim();
    
    if (currentQuestion.optionA.trim() === correctText) return 'A';
    if (currentQuestion.optionB.trim() === correctText) return 'B';
    if (currentQuestion.optionC.trim() === correctText) return 'C';
    if (currentQuestion.optionD.trim() === correctText) return 'D';
    
    console.warn('⚠️ Could not find matching option for:', correctText);
    return 'A';
  };

  const correctAnswerLetter = getCorrectAnswerLetter();

  return (
    <div className={styles.gamePage}>
      {/* Header */}
      <div className={styles.gameHeader}>
        <div className={styles.gameInfo}>
          <div className={styles.infoItem}>
            <Users size={18} />
            <span>{room.currentPlayers} Players</span>
          </div>
          <div className={styles.infoItem}>
            <span className={styles.roomCode}>{room.roomCode}</span>
          </div>
        </div>

        <div className={styles.progressBar}>
          <div 
            className={styles.progressFill} 
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className={styles.questionCounter}>
          Question {currentQuestionIndex + 1} of {questions.length}
        </div>
      </div>

      {/* Timer Circle */}
      <div className={styles.timerWrapper}>
        <div className={`${styles.timerCircle} ${timeLeft <= 5 ? styles.urgent : ''}`}>
          <Clock size={32} />
          <div className={styles.timeNumber}>{timeLeft}</div>
        </div>
      </div>

      {/* Question */}
      <div className={styles.questionSection}>
        <h1 className={styles.questionText}>{currentQuestion.questionText}</h1>
      </div>

      {/* Answers */}
      <div className={styles.answersGrid}>
        {['A', 'B', 'C', 'D'].map((option) => {
          const optionKey = `option${option}` as keyof QuestionDto;
          const answerText = currentQuestion[optionKey] as string;
          
          const isSelected = selectedAnswer === option;
          const isCorrectAnswer = option === correctAnswerLetter; // 🔥 SO SÁNH VỚI LETTER
          
          let answerClass = styles.answerCard;
          if (hasAnswered) {
            if (isCorrectAnswer) {
              answerClass += ` ${styles.correct}`;
            } else if (isSelected && !isCorrectAnswer) {
              answerClass += ` ${styles.wrong}`;
            } else {
              answerClass += ` ${styles.disabled}`;
            }
          }

          return (
            <button
              key={option}
              className={answerClass}
              onClick={() => handleAnswerSelect(option)}
              disabled={hasAnswered}
            >
              <div className={styles.answerLabel}>{option}</div>
              <div className={styles.answerText}>{answerText}</div>
            </button>
          );
        })}
      </div>

      {/* Feedback */}
      {hasAnswered && (
        <div className={`${styles.feedback} ${selectedAnswer === correctAnswerLetter ? styles.correct : styles.wrong}`}>
          {selectedAnswer === correctAnswerLetter ? (
            <>
              <span className={styles.feedbackEmoji}>🎉</span>
              <span className={styles.feedbackText}>Correct!</span>
            </>
          ) : (
            <>
              <span className={styles.feedbackEmoji}>❌</span>
              <span className={styles.feedbackText}>
                Wrong! Correct answer: {correctAnswerLetter} - {currentQuestion.correctAnswer}
              </span>
            </>
          )}
        </div>
      )}

      {/* Players Sidebar */}
      <div className={styles.playersSidebar}>
        <h3>LEADERBOARD</h3>
        <div className={styles.playersList}>
          {room.players
            .sort((a, b) => b.score - a.score)
            .map((player, index) => (
              <div key={player.userId} className={styles.playerItem}>
                <div className={styles.playerRank}>#{index + 1}</div>
                <div className={styles.playerAvatar}>
                  {player.user.username.charAt(0).toUpperCase()}
                </div>
                <div className={styles.playerInfo}>
                  <div className={styles.playerName}>{player.user.username}</div>
                  <div className={styles.playerScore}>{player.score} pts</div>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};

export default GamePage;