import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import {
  roomApi,
  type GameResultDto,
  type PlayerAnswerReviewDto,
  type QuestionForGameDto,
  type RoomDto,
  type RoomPlayerDto,
} from '../../../api/roomApi';
import { useGameHub, type AllPlayersAnsweredPayload, type NextQuestionPayload } from '../hooks/useGameHub';
import styles from './GameplayRoom.module.css';

type GamePhase = 'loading' | 'question' | 'transition' | 'results' | 'review';
type CompletionReason = 'answered' | 'timer' | 'starting' | 'finished';

interface GameplayRoomProps {
  roomCode: string;
  initialRoom: RoomDto;
  justStarted?: boolean;
  onRoomReset?: (room: RoomDto) => void;
}

interface RankedPlayer extends RoomPlayerDto {
  rank: number;
  isCurrentUser: boolean;
}

const DEFAULT_TIME_LIMIT = 30;

function getApiErrorMessage(err: unknown, fallback: string) {
  return (err as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;
}

function getDifficultyLabel(difficulty?: number) {
  if (difficulty === 3) return 'Hard';
  if (difficulty === 2) return 'Medium';
  return 'Easy';
}

function getDifficultyClass(difficulty?: number) {
  if (difficulty === 3) return styles.difficultyHard;
  if (difficulty === 2) return styles.difficultyMedium;
  return styles.difficultyEasy;
}

function getInitials(username: string) {
  return username
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase())
    .join('') || '?';
}

function formatScore(score: number) {
  return new Intl.NumberFormat('en-US').format(score);
}

function formatAccuracy(value: number) {
  const percent = value <= 1 ? value * 100 : value;
  return `${Math.round(percent)}%`;
}

function resolveTotalQuestions(room: RoomDto, questions: QuestionForGameDto[], payloadTotal?: number) {
  const candidates = [payloadTotal, room.questionCount, questions.length]
    .filter((value): value is number => typeof value === 'number' && value > 0);

  return candidates.length > 0 ? Math.min(...candidates) : 1;
}

function mergeQuestionPayload(payload: NextQuestionPayload, questions: QuestionForGameDto[]): QuestionForGameDto {
  const fullQuestion = questions.find(question => question.id === payload.question.id);

  return {
    id: payload.question.id,
    questionText: payload.question.questionText,
    imageUrl: payload.question.imageUrl ?? fullQuestion?.imageUrl,
    difficulty: payload.question.difficulty ?? fullQuestion?.difficulty ?? 1,
    questionType: payload.question.questionType ?? fullQuestion?.questionType ?? 'MultipleChoice',
    options: [...(payload.question.options ?? fullQuestion?.options ?? [])].sort(
      (a, b) => a.displayOrder - b.displayOrder,
    ),
  };
}

export default function GameplayRoom({ roomCode, initialRoom, justStarted = false, onRoomReset }: GameplayRoomProps) {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.auth.user);

  const [phase, setPhase] = useState<GamePhase>('loading');
  const [room, setRoom] = useState<RoomDto>(initialRoom);
  const [questions, setQuestions] = useState<QuestionForGameDto[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<QuestionForGameDto | null>(null);
  const [currentIndex, setCurrentIndex] = useState(initialRoom.currentQuestionIndex ?? 0);
  const [totalQuestions, setTotalQuestions] = useState(initialRoom.questionCount || 1);
  const [timePerQuestion, setTimePerQuestion] = useState(initialRoom.timePerQuestion || DEFAULT_TIME_LIMIT);
  const [timeLeft, setTimeLeft] = useState(initialRoom.timePerQuestion || DEFAULT_TIME_LIMIT);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [answerError, setAnswerError] = useState('');
  const [actionError, setActionError] = useState('');
  const [transitionTargetIndex, setTransitionTargetIndex] = useState(0);
  const [transitionCount, setTransitionCount] = useState(3);
  const [syncMessage, setSyncMessage] = useState('Syncing arena state...');
  const [results, setResults] = useState<GameResultDto[]>([]);
  const [isResultsLoading, setIsResultsLoading] = useState(false);
  const [reviewAnswers, setReviewAnswers] = useState<PlayerAnswerReviewDto[]>([]);
  const [isReviewLoading, setIsReviewLoading] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const roomRef = useRef(room);
  const questionsRef = useRef(questions);
  const phaseRef = useRef(phase);
  const currentQuestionRef = useRef(currentQuestion);
  const currentIndexRef = useRef(currentIndex);
  const totalQuestionsRef = useRef(totalQuestions);
  const timePerQuestionRef = useRef(timePerQuestion);
  const questionStartedAtRef = useRef(Date.now());
  const completedQuestionRef = useRef<number | null>(null);
  const transitionKeyRef = useRef('');
  const finishingRef = useRef(false);
  const isHostRef = useRef(false);
  const isConnectedRef = useRef(false);
  const publishedQuestionIndexRef = useRef<number | null>(null);

  const isHost = room.hostId === user?.id;

  useEffect(() => {
    roomRef.current = room;
    isHostRef.current = room.hostId === user?.id;
  }, [room, user?.id]);

  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    currentQuestionRef.current = currentQuestion;
  }, [currentQuestion]);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    totalQuestionsRef.current = totalQuestions;
  }, [totalQuestions]);

  useEffect(() => {
    timePerQuestionRef.current = timePerQuestion;
  }, [timePerQuestion]);

  const leaderboard = useMemo<RankedPlayer[]>(() => {
    return [...(room.players ?? [])]
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return new Date(a.joinedAt ?? 0).getTime() - new Date(b.joinedAt ?? 0).getTime();
      })
      .map((player, index) => ({
        ...player,
        rank: index + 1,
        isCurrentUser: player.userId === user?.id,
      }));
  }, [room.players, user?.id]);

  const currentPlayer = leaderboard.find(player => player.userId === user?.id);
  const timerPercent = Math.max(0, Math.min(100, (timeLeft / Math.max(1, timePerQuestion)) * 100));
  const timerDashOffset = 176 - (176 * timerPercent) / 100;

  const loadResults = useCallback(async (roomId = roomRef.current.id) => {
    try {
      setIsResultsLoading(true);
      setActionError('');
      setPhase('results');
      const data = await roomApi.getResults(roomId);
      setResults([...data].sort((a, b) => a.finalRank - b.finalRank));
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Failed to load final results.'));
    } finally {
      setIsResultsLoading(false);
    }
  }, []);

  const activateQuestion = useCallback((
    question: QuestionForGameDto,
    questionIndex: number,
    questionTotal: number,
    limit: number,
  ) => {
    completedQuestionRef.current = null;
    transitionKeyRef.current = '';
    questionStartedAtRef.current = Date.now();

    setCurrentQuestion(question);
    setCurrentIndex(questionIndex);
    setTotalQuestions(questionTotal);
    setTimePerQuestion(limit);
    setTimeLeft(limit);
    setSelectedKey(null);
    setHasSubmitted(false);
    setIsSubmitting(false);
    setAnswerError('');
    setSyncMessage('Question live.');
    setPhase('question');
    setRoom(prev => ({ ...prev, currentQuestionIndex: questionIndex }));
  }, []);

  const beginTransition = useCallback((targetIndex: number, reason: CompletionReason) => {
    const questionId = currentQuestionRef.current?.id;
    const transitionKey = `${questionId ?? 'start'}:${targetIndex}:${reason}`;

    if (phaseRef.current === 'transition' && transitionKeyRef.current === transitionKey) return;

    transitionKeyRef.current = transitionKey;
    publishedQuestionIndexRef.current = null;
    setTransitionTargetIndex(targetIndex);
    setTransitionCount(3);
    setHasSubmitted(true);
    setAnswerError('');

    if (reason === 'answered') {
      setSyncMessage('All answers locked. Preparing next question...');
    } else if (reason === 'timer') {
      setSyncMessage('Time expired. Syncing all players...');
    } else if (reason === 'finished') {
      setSyncMessage('Final scores are being verified...');
    } else {
      setSyncMessage('Players are entering the arena...');
    }

    setPhase('transition');
  }, []);

  const completeCurrentQuestion = useCallback((reason: CompletionReason) => {
    const question = currentQuestionRef.current;
    if (!question || completedQuestionRef.current === question.id) return;

    completedQuestionRef.current = question.id;
    const nextIndex = currentIndexRef.current + 1;
    beginTransition(nextIndex, nextIndex >= totalQuestionsRef.current ? 'finished' : reason);
  }, [beginTransition]);

  const finishGame = useCallback(async () => {
    if (finishingRef.current) return;

    finishingRef.current = true;
    setSyncMessage('Publishing final results...');
    setActionError('');

    try {
      await roomApi.finishGame(roomRef.current.id);
    } catch (err) {
      finishingRef.current = false;
      setActionError(getApiErrorMessage(err, 'Failed to finish the match.'));
    }
  }, []);

  const handleNextQuestion = useCallback((payload: NextQuestionPayload) => {
    const questionList = questionsRef.current;
    const questionTotal = resolveTotalQuestions(roomRef.current, questionList, payload.totalQuestions);

    if (payload.questionIndex >= questionTotal) {
      if (isHostRef.current) void finishGame();
      return;
    }

    const mergedQuestion = mergeQuestionPayload(payload, questionList);
    const limit = payload.timePerQuestion || roomRef.current.timePerQuestion || DEFAULT_TIME_LIMIT;
    activateQuestion(mergedQuestion, payload.questionIndex, questionTotal, limit);
  }, [activateQuestion, finishGame]);

  const handleAllPlayersAnswered = useCallback((payload: AllPlayersAnsweredPayload) => {
    const questionId = Number(
      payload.questionId ?? (payload as unknown as { QuestionId?: number }).QuestionId,
    );

    if (questionId && questionId !== currentQuestionRef.current?.id) return;
    completeCurrentQuestion('answered');
  }, [completeCurrentQuestion]);

  const handleGameFinished = useCallback((finishedRoom?: RoomDto) => {
    if (finishedRoom) setRoom(finishedRoom);
    void loadResults(finishedRoom?.id ?? roomRef.current.id);
  }, [loadResults]);

  const handleRoomReset = useCallback((resetRoom: RoomDto) => {
    setRoom(resetRoom);
    onRoomReset?.(resetRoom);
  }, [onRoomReset]);

  const { isConnected, requestNextQuestion } = useGameHub(roomCode, {
    onNextQuestion: handleNextQuestion,
    onLeaderboardUpdated: setRoom,
    onRoomUpdated: updatedRoom => {
      setRoom(updatedRoom);
      if (updatedRoom.status === 'Finished') {
        void loadResults(updatedRoom.id);
      }
      if (updatedRoom.status === 'Waiting') {
        onRoomReset?.(updatedRoom);
      }
    },
    onAllPlayersAnswered: handleAllPlayersAnswered,
    onGameFinished: handleGameFinished,
    onRoomReset: handleRoomReset,
    onAllQuestionsFinished: () => {
      if (isHostRef.current) void finishGame();
    },
    onKickedFromRoom: kickedRoomCode => {
      if (kickedRoomCode === roomCode) navigate('/arena', { replace: true });
    },
  });

  useEffect(() => {
    isConnectedRef.current = isConnected;
  }, [isConnected]);

  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      try {
        setPhase('loading');
        setActionError('');

        const [freshRoom, fetchedQuestions] = await Promise.all([
          roomApi.getRoomByCode(roomCode),
          roomApi.getQuestions(initialRoom.id),
        ]);

        if (cancelled) return;

        const limitedQuestions = fetchedQuestions
          .slice(0, freshRoom.questionCount || fetchedQuestions.length)
          .map(question => ({
            ...question,
            options: [...question.options].sort((a, b) => a.displayOrder - b.displayOrder),
          }));
        const questionTotal = resolveTotalQuestions(freshRoom, limitedQuestions);

        setRoom(freshRoom);
        setQuestions(limitedQuestions);
        setTotalQuestions(questionTotal);
        setTimePerQuestion(freshRoom.timePerQuestion || DEFAULT_TIME_LIMIT);

        if (freshRoom.status === 'Finished') {
          await loadResults(freshRoom.id);
          return;
        }

        if (limitedQuestions.length === 0) {
          setActionError('This room does not have any playable questions.');
          setPhase('results');
          return;
        }

        if (justStarted) {
          beginTransition(0, 'starting');
          return;
        }

        const safeIndex = Math.min(
          Math.max(0, freshRoom.currentQuestionIndex ?? 0),
          Math.max(0, questionTotal - 1),
        );

        activateQuestion(
          limitedQuestions[safeIndex],
          safeIndex,
          questionTotal,
          freshRoom.timePerQuestion || DEFAULT_TIME_LIMIT,
        );
      } catch (err) {
        if (!cancelled) {
          setActionError(getApiErrorMessage(err, 'Failed to load gameplay.'));
          setPhase('results');
        }
      }
    };

    void boot();

    return () => {
      cancelled = true;
    };
  }, [activateQuestion, beginTransition, initialRoom.id, justStarted, loadResults, roomCode]);

  useEffect(() => {
    if (phase !== 'question' || !currentQuestion) return;

    questionStartedAtRef.current = Date.now();
    setTimeLeft(timePerQuestion);

    const timerId = window.setInterval(() => {
      const elapsedMs = Date.now() - questionStartedAtRef.current;
      const remaining = Math.max(0, Math.ceil((timePerQuestion * 1000 - elapsedMs) / 1000));
      setTimeLeft(remaining);

      if (remaining <= 0) {
        window.clearInterval(timerId);
        completeCurrentQuestion('timer');
      }
    }, 250);

    return () => window.clearInterval(timerId);
  }, [completeCurrentQuestion, currentQuestion, phase, timePerQuestion]);

  useEffect(() => {
    if (phase !== 'transition') return;

    setTransitionCount(3);
    let nextCount = 3;

    const timerId = window.setInterval(() => {
      nextCount -= 1;
      setTransitionCount(Math.max(0, nextCount));

      if (nextCount <= 0) {
        window.clearInterval(timerId);

        if (transitionTargetIndex >= totalQuestionsRef.current) {
          if (isHostRef.current) {
            void finishGame();
          } else {
            setSyncMessage('Waiting for host to publish results...');
          }
          return;
        }

        if (isHostRef.current) {
          if (!isConnectedRef.current) {
            setActionError('Realtime connection is not ready. Reconnecting before next question.');
            return;
          }

          setSyncMessage('Broadcasting next question...');
          publishedQuestionIndexRef.current = transitionTargetIndex;
          void requestNextQuestion(transitionTargetIndex);
        } else {
          setSyncMessage('Waiting for next question...');
        }
      }
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [finishGame, phase, requestNextQuestion, transitionTargetIndex]);

  useEffect(() => {
    if (
      phase !== 'transition' ||
      transitionCount > 0 ||
      !isConnected ||
      !isHost ||
      transitionTargetIndex >= totalQuestions ||
      publishedQuestionIndexRef.current === transitionTargetIndex
    ) {
      return;
    }

    setActionError('');
    setSyncMessage('Broadcasting next question...');
    publishedQuestionIndexRef.current = transitionTargetIndex;
    void requestNextQuestion(transitionTargetIndex);
  }, [isConnected, isHost, phase, requestNextQuestion, totalQuestions, transitionCount, transitionTargetIndex]);

  const handleSelectAnswer = async (optionKey: string) => {
    if (!currentQuestion || hasSubmitted || isSubmitting || timeLeft <= 0) return;

    const limit = timePerQuestionRef.current;
    const elapsedMs = Date.now() - questionStartedAtRef.current;
    const secondsLeft = Math.max(1, Math.min(limit, Math.ceil((limit * 1000 - elapsedMs) / 1000)));
    const timeSpent = Math.max(0, limit - secondsLeft);

    setSelectedKey(optionKey);
    setIsSubmitting(true);
    setAnswerError('');

    try {
      await roomApi.submitAnswer(room.id, {
        questionId: currentQuestion.id,
        chosenAnswer: optionKey,
        secondsLeft,
        timeSpent,
      });
      setHasSubmitted(true);
    } catch (err) {
      const message = getApiErrorMessage(err, 'Failed to submit answer.');
      if (message.toLowerCase().includes('roi') || message.toLowerCase().includes('already')) {
        setHasSubmitted(true);
      } else {
        setSelectedKey(null);
        setAnswerError(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReviewAnswers = async () => {
    try {
      setPhase('review');
      setIsReviewLoading(true);
      setActionError('');
      const answers = await roomApi.getMyAnswers(room.id);
      setReviewAnswers(answers);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Failed to load answer review.'));
    } finally {
      setIsReviewLoading(false);
    }
  };

  const handlePlayAgain = async () => {
    if (!isHost || isResetting) return;

    try {
      setIsResetting(true);
      setActionError('');
      const resetRoom = await roomApi.resetRoom(room.id);
      onRoomReset?.(resetRoom);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Failed to reset room.'));
    } finally {
      setIsResetting(false);
    }
  };

  const renderAvatar = (player: { username: string; avatarUrl?: string | null }, className: string) => (
    <div className={className}>
      {player.avatarUrl ? (
        <img src={player.avatarUrl} alt={player.username} />
      ) : (
        <span>{getInitials(player.username)}</span>
      )}
    </div>
  );

  const renderLeaderboard = (compact = false) => (
    <div className={compact ? styles.miniLeaderboard : styles.leaderboardList}>
      {leaderboard.slice(0, compact ? 5 : 8).map(player => (
        <div
          key={player.userId}
          className={`${styles.leaderboardRow} ${player.isCurrentUser ? styles.leaderboardRowCurrent : ''}`}
        >
          <span className={styles.rankNumber}>{String(player.rank).padStart(2, '0')}</span>
          {renderAvatar(player, styles.leaderboardAvatar)}
          <div className={styles.leaderboardIdentity}>
            <span className={styles.leaderboardName}>
              {player.username}
              {player.isCurrentUser && <small>YOU</small>}
            </span>
            <span className={styles.leaderboardScore}>{formatScore(player.score)} pts</span>
          </div>
          {player.rank === 1 && (
            <span className={`${styles.materialIcon} ${styles.goldIcon}`}>military_tech</span>
          )}
        </div>
      ))}
    </div>
  );

  const renderLoadingScreen = () => (
    <div className={styles.centerStage}>
      <div className={styles.loadingPanel}>
        <div className={styles.spinner} />
        <p>Loading live arena...</p>
        {actionError && <span>{actionError}</span>}
      </div>
    </div>
  );

  const renderTransitionScreen = () => {
    const nextQuestionNumber = transitionTargetIndex + 1;
    const isFinalSync = transitionTargetIndex >= totalQuestions;

    return (
      <div className={styles.transitionStage}>
        <div className={styles.transitionHero}>
          <p className={styles.kicker}>{isFinalSync ? 'Final Sync' : 'Prepare for Battle'}</p>
          <h1>{isFinalSync ? 'Final Results Incoming' : `Get Ready For Question ${nextQuestionNumber}`}</h1>
          <div className={styles.countdownRing}>
            <svg viewBox="0 0 160 160" aria-hidden="true">
              <circle cx="80" cy="80" r="70" />
              <circle cx="80" cy="80" r="70" className={styles.countdownProgress} />
            </svg>
            <div className={styles.countdownBubble}>{transitionCount || 1}</div>
          </div>
          <div className={styles.syncLine}>
            <span />
            <p>{syncMessage}</p>
          </div>
        </div>

        <section className={styles.transitionBoard}>
          <div className={styles.panelHeader}>
            <div>
              <span className={styles.materialIcon}>local_fire_department</span>
              <h2>Point Streaks</h2>
            </div>
            <small>Live standings</small>
          </div>
          {renderLeaderboard(true)}
        </section>
      </div>
    );
  };

  const renderQuestionScreen = () => {
    if (!currentQuestion) return renderLoadingScreen();

    const disabled = hasSubmitted || isSubmitting || timeLeft <= 0;
    const difficultyLabel = getDifficultyLabel(currentQuestion.difficulty);

    return (
      <>
        <header className={styles.gameHeader}>
          <div className={styles.brandCluster}>
            <strong>QuizArena</strong>
            <span />
            <p>Question {currentIndex + 1} / {totalQuestions}</p>
          </div>

          <div className={styles.timerWrap} aria-label={`${timeLeft} seconds left`}>
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r="28" />
              <circle
                cx="32"
                cy="32"
                r="28"
                style={{ strokeDashoffset: timerDashOffset }}
                className={timeLeft <= 5 ? styles.timerDanger : undefined}
              />
            </svg>
            <span>{timeLeft}</span>
          </div>

          <div className={styles.scoreCluster}>
            <small>Score</small>
            <strong>{formatScore(currentPlayer?.score ?? 0)}</strong>
          </div>
        </header>

        <main className={styles.questionLayout}>
          <section className={styles.questionColumn}>
            <div className={styles.questionCard}>
              {currentQuestion.imageUrl && (
                <div className={styles.questionImage}>
                  <img src={currentQuestion.imageUrl} alt="" />
                  <span className={`${styles.difficultyBadge} ${getDifficultyClass(currentQuestion.difficulty)}`}>
                    {difficultyLabel}
                  </span>
                </div>
              )}

              <div className={styles.questionBody}>
                {!currentQuestion.imageUrl && (
                  <span className={`${styles.difficultyBadge} ${getDifficultyClass(currentQuestion.difficulty)}`}>
                    {difficultyLabel}
                  </span>
                )}
                <p>{room.quizSet?.title ?? room.quizSetTitle ?? room.title}</p>
                <h1>{currentQuestion.questionText}</h1>
              </div>
            </div>

            <div className={styles.answerGrid}>
              {currentQuestion.options.slice(0, 4).map(option => {
                const selected = selectedKey === option.key;

                return (
                  <button
                    type="button"
                    key={option.id}
                    className={`${styles.answerCard} ${selected ? styles.answerSelected : ''}`}
                    onClick={() => void handleSelectAnswer(option.key)}
                    disabled={disabled}
                  >
                    <span className={styles.answerKey}>{option.key}</span>
                    <span className={styles.answerText}>{option.text}</span>
                    {selected && <span className={`${styles.materialIcon} ${styles.answerCheck}`}>check_circle</span>}
                  </button>
                );
              })}
            </div>

            {(hasSubmitted || isSubmitting || answerError) && (
              <div className={`${styles.answerStatus} ${answerError ? styles.answerStatusError : ''}`}>
                <span className={styles.materialIcon}>{answerError ? 'error' : 'hourglass_top'}</span>
                <p>
                  {answerError
                    ? answerError
                    : isSubmitting
                      ? 'Locking your answer...'
                      : 'Waiting for other players...'}
                </p>
              </div>
            )}
          </section>

          <aside className={styles.leaderboardPanel}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.materialIcon}>leaderboard</span>
                <h2>Live Rank</h2>
              </div>
              <small>{isConnected ? 'Real-time' : 'Reconnecting'}</small>
            </div>
            {renderLeaderboard()}
            <div className={styles.leaderboardFooter}>
              <div>
                <span>Progress</span>
                <strong>{Math.round(((currentIndex + 1) / totalQuestions) * 100)}%</strong>
              </div>
              <div className={styles.progressTrack}>
                <span style={{ width: `${((currentIndex + 1) / totalQuestions) * 100}%` }} />
              </div>
            </div>
          </aside>
        </main>
      </>
    );
  };

  const renderPodium = () => {
    const podium = [results[1], results[0], results[2]].filter(Boolean);

    return (
      <div className={styles.podium}>
        {podium.map(result => (
          <div
            key={result.userId}
            className={`${styles.podiumSlot} ${result.finalRank === 1 ? styles.podiumFirst : ''}`}
          >
            <div className={styles.podiumRank}>#{result.finalRank}</div>
            {renderAvatar({ username: result.username, avatarUrl: result.avatarUrl }, styles.podiumAvatar)}
            <strong>{result.username}</strong>
            <span>{formatScore(result.totalScore)} pts</span>
          </div>
        ))}
      </div>
    );
  };

  const renderResultsScreen = () => (
    <main className={styles.resultsStage}>
      <section className={styles.resultsHero}>
        <p className={styles.kicker}>Match Complete</p>
        <h1>Final Results</h1>
        {isResultsLoading ? (
          <div className={styles.loadingPanel}>
            <div className={styles.spinner} />
            <p>Calculating ranks...</p>
          </div>
        ) : (
          <>
            {results.length > 0 && renderPodium()}
            <div className={styles.resultsActions}>
              <button type="button" onClick={() => void handlePlayAgain()} disabled={!isHost || isResetting}>
                <span className={styles.materialIcon}>replay</span>
                {isResetting ? 'Resetting...' : 'Play Again'}
              </button>
              <button type="button" onClick={() => void handleReviewAnswers()}>
                <span className={styles.materialIcon}>fact_check</span>
                Review Answers
              </button>
              <button type="button" onClick={() => navigate('/arena')}>
                <span className={styles.materialIcon}>arrow_back</span>
                Back to Lobby
              </button>
            </div>
            {!isHost && <p className={styles.hostHint}>Only the host can reset this room for Play Again.</p>}
          </>
        )}
        {actionError && <p className={styles.actionError}>{actionError}</p>}
      </section>

      <section className={styles.finalRanking}>
        <div className={styles.panelHeader}>
          <div>
            <span className={styles.materialIcon}>workspace_premium</span>
            <h2>Final Ranking</h2>
          </div>
          <small>{results.length} players</small>
        </div>

        <div className={styles.resultRows}>
          {results.map(result => (
            <div key={result.userId} className={styles.resultRow}>
              <span className={styles.resultRank}>{result.finalRank}</span>
              {renderAvatar({ username: result.username, avatarUrl: result.avatarUrl }, styles.resultAvatar)}
              <div className={styles.resultIdentity}>
                <strong>{result.username}</strong>
                <span>{formatAccuracy(result.accuracyRate)} accuracy</span>
              </div>
              <strong className={styles.resultScore}>{formatScore(result.totalScore)}</strong>
            </div>
          ))}
        </div>
      </section>
    </main>
  );

  const renderReviewScreen = () => (
    <main className={styles.reviewStage}>
      <header className={styles.reviewHeader}>
        <button type="button" onClick={() => setPhase('results')}>
          <span className={styles.materialIcon}>arrow_back</span>
          Results
        </button>
        <div>
          <p className={styles.kicker}>Answer Review</p>
          <h1>Your Match Breakdown</h1>
        </div>
      </header>

      {isReviewLoading ? (
        <div className={styles.loadingPanel}>
          <div className={styles.spinner} />
          <p>Loading your answers...</p>
        </div>
      ) : (
        <div className={styles.reviewList}>
          {reviewAnswers.map((answer, index) => (
            <article key={`${answer.questionId}-${index}`} className={styles.reviewCard}>
              <div className={styles.reviewCardTop}>
                <span>Question {index + 1}</span>
                <strong className={answer.isCorrect ? styles.correctText : styles.wrongText}>
                  {answer.isCorrect ? 'Correct' : 'Missed'}
                </strong>
              </div>
              <h2>{answer.questionText}</h2>
              <div className={styles.reviewOptions}>
                {answer.allOptions.map(option => {
                  const isChosen = option.key === answer.chosenOptionKey;
                  const isCorrect = option.key === answer.correctOptionKey;

                  return (
                    <div
                      key={option.id}
                      className={`${styles.reviewOption} ${isCorrect ? styles.reviewOptionCorrect : ''} ${isChosen && !isCorrect ? styles.reviewOptionWrong : ''}`}
                    >
                      <span>{option.key}</span>
                      <p>{option.text}</p>
                    </div>
                  );
                })}
              </div>
              {answer.explanationText && <p className={styles.explanation}>{answer.explanationText}</p>}
              <small>Answered in {answer.timeSpent}s</small>
            </article>
          ))}
        </div>
      )}
    </main>
  );

  const root = (
    <div className={styles.root}>
      <div className={styles.backdrop} />
      <div className={styles.gridGlow} />
      {phase === 'loading' && renderLoadingScreen()}
      {phase === 'transition' && renderTransitionScreen()}
      {phase === 'question' && renderQuestionScreen()}
      {phase === 'results' && renderResultsScreen()}
      {phase === 'review' && renderReviewScreen()}
    </div>
  );

  return createPortal(root, document.body);
}
