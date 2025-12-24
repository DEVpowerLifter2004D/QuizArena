// src/features/quiz/pages/GamePage.tsx
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { quizApi } from '../quiz.api';
import { useAuth } from '../../auth/auth.context';
import styles from '../../../styles/GamePage.module.scss';

interface Question {
  id: number;
  questionText: string;
  options: string[];
  correctAnswer: string;
}

export default function GamePage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [isAnswered, setIsAnswered] = useState(false);
  const [loading, setLoading] = useState(true);

  // Mock questions - replace with API data
  const [questions] = useState<Question[]>([
    {
      id: 1,
      questionText: 'Thủ đô của Việt Nam là gì?',
      options: ['Hà Nội', 'Hồ Chí Minh', 'Đà Nẵng', 'Huế'],
      correctAnswer: 'Hà Nội'
    },
    {
      id: 2,
      questionText: 'Năm Việt Nam thống nhất là?',
      options: ['1945', '1954', '1975', '1986'],
      correctAnswer: '1975'
    },
    // Add more questions...
  ]);

  useEffect(() => {
    // Load game data
    loadGame();
  }, [roomId]);

  useEffect(() => {
    if (timeLeft > 0 && !isAnswered) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      return () => clearTimeout(timer);
    } else if (timeLeft === 0 && !isAnswered) {
      handleTimeout();
    }
  }, [timeLeft, isAnswered]);

  const loadGame = async () => {
    try {
      // Load game data from API
      // const room = await quizApi.getRoom(Number(roomId));
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  const handleAnswerSelect = async (answer: string) => {
    if (isAnswered) return;

    setSelectedAnswer(answer);
    setIsAnswered(true);

    // Submit answer to API
    try {
      await quizApi.submitAnswer(Number(roomId), {
        questionId: questions[currentQuestion].id,
        chosenAnswer: answer
      });

      // Calculate score
      if (answer === questions[currentQuestion].correctAnswer) {
        const points = Math.floor((timeLeft / 30) * 100);
        setScore(score + points);
      }

      // Move to next question after 2 seconds
      setTimeout(() => {
        if (currentQuestion < questions.length - 1) {
          setCurrentQuestion(currentQuestion + 1);
          setTimeLeft(30);
          setSelectedAnswer(null);
          setIsAnswered(false);
        } else {
          // Game finished
          navigate(`/result/${roomId}`);
        }
      }, 2000);
    } catch (err) {
      console.error('Submit answer error:', err);
    }
  };

  const handleTimeout = () => {
    setIsAnswered(true);
    setTimeout(() => {
      if (currentQuestion < questions.length - 1) {
        setCurrentQuestion(currentQuestion + 1);
        setTimeLeft(30);
        setSelectedAnswer(null);
        setIsAnswered(false);
      } else {
        navigate(`/result/${roomId}`);
      }
    }, 2000);
  };

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>Đang tải câu hỏi...</p>
      </div>
    );
  }

  const question = questions[currentQuestion];
  const progress = ((currentQuestion + 1) / questions.length) * 100;
  const timePercent = (timeLeft / 30) * 100;

  return (
    <div className={styles.gameContainer}>
      <div className={styles.gameCard}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.progressSection}>
            <div className={styles.questionCounter}>
              Câu {currentQuestion + 1}/{questions.length}
            </div>
            <div className={styles.progressBar}>
              <div 
                className={styles.progressFill}
                style={{ width: `${progress}%` }}
              ></div>
            </div>
          </div>

          <div className={styles.scoreSection}>
            <div className={styles.scoreLabel}>Điểm</div>
            <div className={styles.scoreValue}>{score}</div>
          </div>
        </div>

        {/* Timer */}
        <div className={styles.timerSection}>
          <div className={styles.timerCircle}>
            <svg className={styles.timerSvg} viewBox="0 0 100 100">
              <circle
                className={styles.timerBg}
                cx="50"
                cy="50"
                r="45"
              />
              <circle
                className={styles.timerProgress}
                cx="50"
                cy="50"
                r="45"
                style={{
                  strokeDashoffset: 283 - (283 * timePercent) / 100
                }}
              />
            </svg>
            <div className={styles.timerText}>
              {timeLeft}
            </div>
          </div>
        </div>

        {/* Question */}
        <div className={styles.questionSection}>
          <h2 className={styles.questionText}>{question.questionText}</h2>
        </div>

        {/* Answers */}
        <div className={styles.answersGrid}>
          {question.options.map((option, index) => {
            let answerClass = styles.answerCard;
            
            if (isAnswered) {
              if (option === question.correctAnswer) {
                answerClass += ` ${styles.correct}`;
              } else if (option === selectedAnswer) {
                answerClass += ` ${styles.incorrect}`;
              } else {
                answerClass += ` ${styles.disabled}`;
              }
            } else if (selectedAnswer === option) {
              answerClass += ` ${styles.selected}`;
            }

            return (
              <button
                key={index}
                className={answerClass}
                onClick={() => handleAnswerSelect(option)}
                disabled={isAnswered}
              >
                <div className={styles.answerLetter}>
                  {String.fromCharCode(65 + index)}
                </div>
                <div className={styles.answerText}>{option}</div>
                {isAnswered && option === question.correctAnswer && (
                  <div className={styles.answerIcon}>✓</div>
                )}
                {isAnswered && option === selectedAnswer && option !== question.correctAnswer && (
                  <div className={styles.answerIcon}>✗</div>
                )}
              </button>
            );
          })}
        </div>

        {/* Result Message */}
        {isAnswered && (
          <div className={styles.resultMessage}>
            {selectedAnswer === question.correctAnswer ? (
              <div className={styles.correctMessage}>
                <span className={styles.resultIcon}>🎉</span>
                <span>Chính xác! +{Math.floor((timeLeft / 30) * 100)} điểm</span>
              </div>
            ) : (
              <div className={styles.incorrectMessage}>
                <span className={styles.resultIcon}>😔</span>
                <span>Sai rồi! Đáp án đúng là: {question.correctAnswer}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}