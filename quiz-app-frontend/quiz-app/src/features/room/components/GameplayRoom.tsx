import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import {
  roomApi,
  type GameResultDto,
  type LeaderboardEntryDto,
  type PlayerAnswerReviewDto,
  type QuestionForGameDto,
  type RevealDto,
  type RoomDto,
  type RoomGameSnapshotDto,
} from '../../../api/roomApi';
import type { RoomHub } from '../hooks/useGameHub';
import MatchResults, { type MatchStats } from './MatchResults';
import MatchWaitingScreen from './MatchWaitingScreen';
import PodiumScreen from './PodiumScreen';
import type { ResultRow } from './roomUiTypes';

const BACKGROUND_MUSIC_URL = '/videos/FASSounds%20-%20Leisure.mp3';

type GameplayRoomProps = {
  roomCode: string;
  initialRoom: RoomDto;
  hub: RoomHub;
  justStarted?: boolean;
  onRoomReset?: (room: RoomDto) => void;
};

/**
 * Parse a server timestamp defensively. ASP.NET serialises DateTime values
 * without an offset when Kind is Unspecified, so treat those as UTC instead of
 * letting the browser interpret them as local time.
 */
function parseServerDate(value?: string | null): number | null {
  if (!value) return null;
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
  const ms = Date.parse(hasZone ? value : `${value}Z`);
  return Number.isNaN(ms) ? null : ms;
}

function parseServerTime(value: string | null | undefined, fallback: number): number {
  return parseServerDate(value) ?? fallback;
}

function toQuestion(payload: {
  question: {
    id: number;
    questionText: string;
    imageUrl?: string | null;
    difficulty: number;
    questionType: string;
    options: { id: number; key: string; text: string; displayOrder: number; imageUrl?: string | null }[];
  };
  questionIndex: number;
  totalQuestions: number;
}): QuestionForGameDto {
  return {
    id: payload.question.id,
    questionText: payload.question.questionText,
    imageUrl: payload.question.imageUrl ?? null,
    difficulty: payload.question.difficulty,
    questionType: payload.question.questionType,
    options: [...(payload.question.options ?? [])].sort(
      (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0),
    ),
  };
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('en-US').format(value);
}

function formatRank(value: number | null | undefined) {
  return `#${String(value ?? '--').padStart(2, '0')}`;
}

function readableType(value: string | undefined) {
  if (!value) return 'QUESTION';
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').toUpperCase();
}

function apiErrorMessage(err: unknown, fallback: string) {
  const data = (err as { response?: { data?: { error?: string; message?: string } } })?.response?.data;
  return data?.error || data?.message || fallback;
}

/** jsdom and some browsers do not return a promise from play(). */
function safePlay(audio: HTMLAudioElement) {
  try {
    const result = audio.play() as unknown;
    if (result && typeof (result as Promise<void>).catch === 'function') {
      (result as Promise<void>).catch(() => undefined);
    }
  } catch {
    /* autoplay blocked - a gesture will retry */
  }
}

function initials(name: string) {
  return (name || '?').split(' ').filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || '?';
}

export default function GameplayRoom({
  roomCode,
  initialRoom,
  hub,
  justStarted = false,
  onRoomReset,
}: GameplayRoomProps) {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.auth.user);

  const [room, setRoom] = useState<RoomDto>(initialRoom);
  const [phase, setPhase] = useState<string>(
    initialRoom.status === 'Aborted' ? 'Aborted' : initialRoom.status === 'Finished' ? 'Finished' : 'Pending',
  );
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [question, setQuestion] = useState<QuestionForGameDto | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(initialRoom.questionCount || 1);
  const [timePerQuestion, setTimePerQuestion] = useState(initialRoom.timePerQuestion || 30);
  const [deadlineAtClient, setDeadlineAtClient] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);

  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [submittedKeys, setSubmittedKeys] = useState<string[]>([]);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [reveal, setReveal] = useState<RevealDto | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntryDto[]>([]);
  const [myScore, setMyScore] = useState(0);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [results, setResults] = useState<GameResultDto[] | null>(null);
  const [abortedMessage, setAbortedMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const [fiftyFiftyUsed, setFiftyFiftyUsed] = useState(false);
  const [eliminatedKeys, setEliminatedKeys] = useState<string[]>([]);
  const [doublePointsUsed, setDoublePointsUsed] = useState(false);
  const [doublePointsTarget, setDoublePointsTarget] = useState<number | null>(null);
  const [doublePointsTargetRound, setDoublePointsTargetRound] = useState<number | null>(null);
  const [doublePointsFinal, setDoublePointsFinal] = useState(false);
  const [showFinalDoubleWarning, setShowFinalDoubleWarning] = useState(false);

  const [answeredUserIds, setAnsweredUserIds] = useState<number[]>([]);
  const [myAnswers, setMyAnswers] = useState<PlayerAnswerReviewDto[] | null>(null);
  const [showPodium, setShowPodium] = useState(false);

  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [resultNotice, setResultNotice] = useState('');
  const [isResetting, setIsResetting] = useState(false);

  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const submittedRef = useRef(false);
  const deadlineRef = useRef<number | null>(null);
  const eventSeqRef = useRef(0);
  const currentIndexRef = useRef(-1);
  const currentQuestionIdRef = useRef<number | null>(null);
  const revealedQuestionIdRef = useRef<number | null>(null);
  const fiftyPendingRef = useRef(false);
  const doublePendingRef = useRef(false);

  const { subscribeGameplay } = hub;

  const resetForQuestion = useCallback(() => {
    submittedRef.current = false;
    setHasSubmitted(false);
    setSelectedKeys([]);
    setSubmittedKeys([]);
    setSubmitting(false);
    setReveal(null);
    setEliminatedKeys([]);
    setShowFinalDoubleWarning(false);
    setNotice('');
    setAnsweredUserIds([]);
  }, []);

  const applySnapshot = useCallback((snapshot: RoomGameSnapshotDto) => {
    setRoom(snapshot.room);
    setPhase(snapshot.phase);
    setReveal(snapshot.reveal ?? null);
    revealedQuestionIdRef.current = snapshot.reveal?.questionId ?? null;
    setResults(snapshot.results ?? null);
    setLeaderboard(snapshot.leaderboard ?? []);
    setMyScore(snapshot.me?.score ?? 0);
    setMyRank(snapshot.me?.rank ?? null);
    setAbortedMessage(snapshot.phase === 'Aborted' ? snapshot.message ?? null : null);

    if (snapshot.question) {
      setQuestion({
        id: snapshot.question.id,
        questionText: snapshot.question.questionText,
        imageUrl: snapshot.question.imageUrl ?? null,
        difficulty: snapshot.question.difficulty,
        questionType: snapshot.question.questionType,
        options: [...(snapshot.question.options ?? [])].sort(
          (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0),
        ),
      });
      setQuestionIndex(snapshot.question.index);
      setTotalQuestions(snapshot.question.total || snapshot.room.questionCount || 1);
      currentIndexRef.current = snapshot.question.index;
      currentQuestionIdRef.current = snapshot.question.id;
      if (snapshot.phase !== 'Revealed') {
        revealedQuestionIdRef.current = null;
      }
    } else {
      setQuestion(null);
    }

    const timing = snapshot.timing;
    setTimePerQuestion(timing?.timePerQuestion ?? snapshot.room.timePerQuestion ?? 30);
    if (timing?.deadlineAt) {
      const serverNow = parseServerDate(timing.serverTime) ?? Date.now();
      const offset = Date.now() - serverNow;
      const deadline = (parseServerDate(timing.deadlineAt) ?? serverNow) + offset;
      deadlineRef.current = deadline;
      setDeadlineAtClient(deadline);
      setRemainingMs(Math.max(0, deadline - Date.now()));
    } else {
      deadlineRef.current = null;
      setDeadlineAtClient(null);
      setRemainingMs(0);
    }

    const answer = snapshot.me?.answer;
    if (answer && answer.answered && answer.accepted) {
      submittedRef.current = true;
      setHasSubmitted(true);
      setSubmittedKeys(answer.chosenOptionKeys ?? []);
      setSelectedKeys(answer.chosenOptionKeys ?? []);
      if (snapshot.me?.userId) {
        setAnsweredUserIds(previous =>
          previous.includes(snapshot.me.userId) ? previous : [...previous, snapshot.me.userId],
        );
      }
    } else {
      submittedRef.current = false;
      setHasSubmitted(false);
      setSubmittedKeys([]);
      setSelectedKeys([]);
    }

    const fifty = snapshot.me?.powerUps?.fiftyFifty;
    setFiftyFiftyUsed(fifty?.used ?? false);
    setEliminatedKeys(
      fifty && fifty.questionId === snapshot.question?.id ? fifty.eliminatedKeys ?? [] : [],
    );

    const double = snapshot.me?.powerUps?.doublePoints;
    setDoublePointsUsed(double?.used ?? false);
    setDoublePointsTarget(double?.targetQuestionId ?? null);
    setDoublePointsFinal(double?.isFinalQuestion ?? false);
  }, []);

  // Initial server snapshot. Never derive gameplay from local state.
  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      const seqAtStart = eventSeqRef.current;
      try {
        const snapshot = await roomApi.getGameState(initialRoom.id);
        if (cancelled) return;

        // A live game event arrived while the snapshot request was in flight.
        // The event is newer than the snapshot, so applying the snapshot now
        // would rewind the question/phase.
        if (eventSeqRef.current !== seqAtStart) return;

        applySnapshot(snapshot);
      } catch (err) {
        if (cancelled) return;

        const status = (err as { response?: { status?: number } })?.response?.status;
        const code = (err as { response?: { data?: { code?: string } } })?.response?.data?.code;

        if (initialRoom.status === 'Aborted') {
          setAbortedMessage('The match was aborted because the server restarted.');
          setPhase('Aborted');
        } else if (status === 409 || code === 'MatchStateUnavailable') {
          // An Active match in the database without in-memory state means the
          // server restarted. Never pretend this is a finished match.
          setAbortedMessage(
            'This match is no longer available on the server and cannot be resumed. No ranking or rewards were applied.',
          );
          setPhase('Aborted');
        } else {
          try {
            const fallbackResults = await roomApi.getResults(initialRoom.id);
            if (cancelled) return;
            setResults(fallbackResults);
            setPhase('Finished');
          } catch {
            if (cancelled) return;
            setLoadError(
              (err as { response?: { data?: { error?: string } } })?.response?.data?.error
                ?? 'Could not load the match state.',
            );
          }
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void boot();
    return () => {
      cancelled = true;
    };
  }, [initialRoom.id, initialRoom.status, applySnapshot]);

  // Gameplay events are dispatched by the shared SignalR connection.
  useEffect(() => {
    return subscribeGameplay({
      onQuestionStarted: payload => {
        eventSeqRef.current += 1;

        // Duplicate/stale guard: QuestionAdvanced and QuestionStarted can both
        // describe the same question, and a retried event must not reset the
        // player's current selection.
        if (payload.questionIndex < currentIndexRef.current) return;
        if (
          payload.questionIndex === currentIndexRef.current
          && currentQuestionIdRef.current === payload.question.id
        ) {
          return;
        }

        currentIndexRef.current = payload.questionIndex;
        currentQuestionIdRef.current = payload.question.id;
        revealedQuestionIdRef.current = null;

        resetForQuestion();
        setQuestion(toQuestion(payload));
        setQuestionIndex(payload.questionIndex);
        setTotalQuestions(payload.totalQuestions || room.questionCount || 1);
        setTimePerQuestion(payload.timePerQuestion || room.timePerQuestion || 30);
        setPhase('Open');

        const serverNow = parseServerTime(payload.serverTime, Date.now());
        const offset = Date.now() - serverNow;
        const deadline = (parseServerDate(payload.deadlineAt) ?? serverNow) + offset;
        deadlineRef.current = deadline;
        setDeadlineAtClient(deadline);
        setRemainingMs(Math.max(0, deadline - Date.now()));
      },

      onQuestionRevealed: payload => {
        eventSeqRef.current += 1;

        if (revealedQuestionIdRef.current === payload.questionId) return;
        revealedQuestionIdRef.current = payload.questionId;

        const nextReveal: RevealDto = {
          questionId: payload.questionId,
          questionIndex: payload.questionIndex,
          correctOptionKeys: payload.correctOptionKeys ?? [],
          explanationText: payload.explanationText ?? null,
          results: payload.results ?? [],
          revealAt: payload.revealAt,
          advanceAt: payload.advanceAt,
        };

        setReveal(nextReveal);
        setPhase('Revealed');
        setLeaderboard(payload.leaderboard ?? []);
        deadlineRef.current = null;
        setDeadlineAtClient(null);
        setRemainingMs(0);
        submittedRef.current = true;
        setHasSubmitted(true);
        setSubmitting(false);

        const mine = payload.results?.find(result => result.userId === user?.id);
        if (mine) setMyScore(mine.totalScore);
        const myEntry = payload.leaderboard?.find(entry => entry.userId === user?.id);
        if (myEntry) setMyRank(myEntry.rank);
      },

      onLeaderboardUpdated: payload => {
        eventSeqRef.current += 1;
        setLeaderboard(payload.leaderboard ?? []);
        const mine = payload.leaderboard?.find(entry => entry.userId === user?.id);
        if (mine) {
          setMyScore(mine.points);
          setMyRank(mine.rank);
        }
      },

      onGameFinished: payload => {
        eventSeqRef.current += 1;
        setResults(payload.results ?? []);
        setLeaderboard(payload.leaderboard ?? []);
        setPhase('Finished');
        setReveal(null);
        setDeadlineAtClient(null);
        setRemainingMs(0);
        // The podium only plays for players who watched the match end live;
        // a reconnect into a finished room goes straight to the results.
        setShowPodium(true);
        const mine = payload.results?.find(result => result.userId === user?.id);
        if (mine) {
          setMyScore(mine.totalScore);
          setMyRank(mine.finalRank);
        }
      },

      onRoomSnapshot: snapshot => applySnapshot(snapshot),

      onMatchAborted: payload => {
        eventSeqRef.current += 1;
        setAbortedMessage(payload.message);
        setPhase('Aborted');
        setDeadlineAtClient(null);
        setRemainingMs(0);
      },

      onFiftyFiftyApplied: payload => {
        setFiftyFiftyUsed(true);
        setEliminatedKeys(payload.eliminatedKeys ?? []);
        if (payload.alreadyUsed && payload.message) setNotice(payload.message);
      },

      onDoublePointsArmed: payload => {
        setDoublePointsUsed(true);
        setDoublePointsTarget(payload.targetQuestionId ?? null);
        setDoublePointsFinal(payload.isFinalQuestion);
        if (payload.applied) setDoublePointsTargetRound(currentIndexRef.current + 2);
        if (payload.isFinalQuestion) {
          setNotice('Double Points was armed on the final question. The charge is consumed and no multiplier applies.');
        } else if (payload.applied) {
          setNotice('Double Points armed for the next question.');
        } else if (payload.message) {
          setNotice(payload.message);
        }
      },

      onPowerUpRejected: payload => {
        if (payload.message) setNotice(payload.message);
      },

      onAnswerRejected: payload => {
        if (payload.message) setNotice(payload.message);
        submittedRef.current = false;
        setHasSubmitted(false);
        setSubmittedKeys([]);
        setSelectedKeys([]);
        setSubmitting(false);
      },

      onAnswerSubmitted: payload => {
        if (payload.accepted === false) return;
        setAnsweredUserIds(previous =>
          previous.includes(payload.userId) ? previous : [...previous, payload.userId],
        );
      },
    });
  }, [subscribeGameplay, applySnapshot, resetForQuestion, user?.id, room.questionCount, room.timePerQuestion]);

  // Server-authoritative countdown: the client only renders the remaining time.
  useEffect(() => {
    if (phase !== 'Open' && phase !== 'Closing') return;

    const tick = () => {
      const deadline = deadlineRef.current;
      setRemainingMs(deadline ? Math.max(0, deadline - Date.now()) : 0);
    };

    tick();
    const interval = window.setInterval(tick, 200);
    return () => window.clearInterval(interval);
  }, [phase, deadlineAtClient]);

  // Finished snapshots sometimes arrive through REST before the results event.
  useEffect(() => {
    if (phase !== 'Finished' || results) return;

    let cancelled = false;
    roomApi
      .getResults(room.id)
      .then(data => {
        if (!cancelled) setResults(data);
      })
      .catch(() => {
        /* leaderboard still renders from the snapshot */
      });

    return () => {
      cancelled = true;
    };
  }, [phase, results, room.id]);

  // Personal stats for the results summary (avg time, correct count, max streak).
  useEffect(() => {
    if (phase !== 'Finished' || myAnswers) return;

    let cancelled = false;
    roomApi
      .getMyAnswers(room.id)
      .then(data => {
        if (!cancelled) setMyAnswers(data ?? []);
      })
      .catch(() => {
        /* stats degrade to accuracy-only if the review endpoint fails */
      });

    return () => {
      cancelled = true;
    };
  }, [phase, myAnswers, room.id]);

  const ensureMusic = useCallback(() => {
    if (musicAudioRef.current) return musicAudioRef.current;
    try {
      const audio = new Audio(BACKGROUND_MUSIC_URL);
      audio.loop = true;
      audio.volume = 0.35;
      audio.preload = 'auto';
      musicAudioRef.current = audio;
      return audio;
    } catch {
      return null;
    }
  }, []);

  const stopMusic = useCallback(() => {
    const audio = musicAudioRef.current;
    if (!audio) return;
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      /* noop */
    }
  }, []);

  // Music is part of the match: start with gameplay, stop and rewind on finish.
  // If the browser blocks autoplay, retry on the next pointer/key gesture.
  useEffect(() => {
    const isMatchActive = !isLoading && phase !== 'Finished' && phase !== 'Aborted';
    if (!isMatchActive) {
      stopMusic();
      return;
    }

    const audio = ensureMusic();
    if (!audio) return;
    if (audio.paused) safePlay(audio);

    const retry = () => {
      if (!audio.paused) return;
      safePlay(audio);
    };

    window.addEventListener('pointerdown', retry);
    window.addEventListener('keydown', retry);
    return () => {
      window.removeEventListener('pointerdown', retry);
      window.removeEventListener('keydown', retry);
    };
  }, [phase, isLoading, ensureMusic, stopMusic]);

  useEffect(() => () => {
    stopMusic();
  }, [stopMusic]);

  // Browser navigation guard while the match is live.
  useEffect(() => {
    if (phase === 'Finished' || phase === 'Aborted') return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = 'You are in a live match. Leave anyway?';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [phase]);

  const isOpen = phase === 'Open' || phase === 'Closing';
  const isExpired = isOpen && remainingMs <= 0;
  const isMultiSelect = question?.questionType === 'MultipleCorrect';
  const canAnswer = isOpen && !isExpired && !hasSubmitted && !submitting;

  const submitAnswer = useCallback(
    async (keys: string[]) => {
      if (!question || submittedRef.current || !keys.length) return;
      if (!isOpen || remainingMs <= 0) {
        setNotice('Time is up. Answers are no longer accepted.');
        return;
      }

      submittedRef.current = true;
      setHasSubmitted(true);
      setSelectedKeys(keys);
      setSubmittedKeys(keys);
      setSubmitting(true);
      setNotice('');

      try {
        const result = await hub.submitAnswer({
          questionId: question.id,
          chosenOptionKeys: keys,
        });

        if (!result.accepted && !result.duplicate) {
          setNotice(result.message || 'Answer rejected.');
          submittedRef.current = false;
          setHasSubmitted(false);
          setSubmittedKeys([]);
          setSelectedKeys([]);
        } else if (user?.id) {
          // Count ourselves immediately; the server AnswerSubmitted echo dedupes.
          setAnsweredUserIds(previous =>
            previous.includes(user.id) ? previous : [...previous, user.id],
          );
        }
      } catch {
        setNotice('Could not submit your answer. Check your connection.');
        submittedRef.current = false;
        setHasSubmitted(false);
      } finally {
        setSubmitting(false);
      }
    },
    [question, isOpen, remainingMs, hub],
  );

  const toggleOption = useCallback(
    (key: string) => {
      if (!question || !canAnswer) return;
      if (eliminatedKeys.includes(key)) return;

      if (!isMultiSelect) {
        void submitAnswer([key]);
        return;
      }

      setSelectedKeys(previous =>
        previous.includes(key) ? previous.filter(existing => existing !== key) : [...previous, key],
      );
    },
    [question, canAnswer, eliminatedKeys, isMultiSelect, submitAnswer],
  );

  const handleFiftyFifty = useCallback(async () => {
    if (!question || fiftyFiftyUsed || !canAnswer || fiftyPendingRef.current) return;
    fiftyPendingRef.current = true;
    setNotice('');
    try {
      const result = await hub.useFiftyFifty(question.id);
      if (result.applied || result.alreadyUsed) {
        setFiftyFiftyUsed(true);
        setEliminatedKeys(result.eliminatedKeys ?? []);
      }
      if (!result.applied && result.message) setNotice(result.message);
    } catch {
      setNotice('Could not use 50:50.');
    } finally {
      fiftyPendingRef.current = false;
    }
  }, [question, fiftyFiftyUsed, canAnswer, hub]);

  const activateDoublePoints = useCallback(async () => {
    if (!question || doublePointsUsed || !canAnswer || doublePendingRef.current) return;
    doublePendingRef.current = true;
    setNotice('');
    try {
      const result = await hub.useDoublePoints(question.id);
      if (result.applied || result.alreadyUsed) {
        setDoublePointsUsed(true);
        setDoublePointsTarget(result.targetQuestionId ?? null);
        setDoublePointsFinal(result.isFinalQuestion);
        if (result.applied) setDoublePointsTargetRound(currentIndexRef.current + 2);
      }
      if (result.applied && result.isFinalQuestion) {
        setNotice('Double Points was armed on the final question. The charge is consumed and no multiplier applies.');
      } else if (!result.applied && result.message) {
        setNotice(result.message);
      }
    } catch {
      setNotice('Could not use Double Points.');
    } finally {
      doublePendingRef.current = false;
    }
  }, [question, doublePointsUsed, canAnswer, hub]);

  const handleDoublePoints = useCallback(() => {
    if (!question || doublePointsUsed || !canAnswer) return;

    // OQ-08: warn before confirming on the final question because the charge
    // is consumed without a multiplier.
    if (questionIndex + 1 >= totalQuestions) {
      setShowFinalDoubleWarning(true);
      return;
    }

    void activateDoublePoints();
  }, [question, doublePointsUsed, canAnswer, questionIndex, totalQuestions, activateDoublePoints]);

  const handleExit = useCallback(() => {
    if (phase === 'Finished' || phase === 'Aborted') {
      navigate('/arena', { replace: true });
      return;
    }
    setNotice('You cannot leave a match in progress. You can reconnect from the Arena if you disconnect.');
  }, [phase, navigate]);

  const handlePlayAgain = useCallback(async () => {
    if (isResetting) return;
    if (room.hostId !== user?.id) {
      setResultNotice('Only the room host can restart this match.');
      return;
    }

    setIsResetting(true);
    setResultNotice('');
    try {
      const resetRoom = await roomApi.resetRoom(room.id);
      onRoomReset?.(resetRoom);
    } catch (err) {
      setResultNotice(apiErrorMessage(err, 'Could not restart the match.'));
    } finally {
      setIsResetting(false);
    }
  }, [isResetting, onRoomReset, room.hostId, room.id, user?.id]);

  const secondsLeft = Math.max(0, Math.ceil(remainingMs / 1000));
  const timerPercent = Math.max(
    0,
    Math.min(100, (remainingMs / Math.max(1, timePerQuestion * 1000)) * 100),
  );

  const myRankText = formatRank(myRank);
  const myIndex = leaderboard.findIndex(entry => entry.userId === user?.id);
  const rivalEntry = myIndex > 0 ? leaderboard[myIndex - 1] ?? null : null;

  const isOptionCorrect = (key: string) => reveal?.correctOptionKeys.includes(key) ?? false;
  const isOptionChosen = (key: string) =>
    submittedKeys.includes(key) || selectedKeys.includes(key) || (reveal
      ? reveal.results.some(result => result.userId === user?.id && result.chosenOptionKeys.includes(key))
      : false);

  const optionDisabled = (key: string) => {
    if (reveal) return true;
    if (eliminatedKeys.includes(key)) return true;
    return !canAnswer;
  };

  // ----- Finished: podium celebration, then final results + chat -----
  if (phase === 'Finished') {
    const finalResults = [...(results ?? [])].sort((a, b) => a.finalRank - b.finalRank);
    const myResult = finalResults.find(result => result.userId === user?.id);
    const finalRank = myResult?.finalRank ?? myRank ?? null;
    const totalScore = myResult?.totalScore ?? myScore;

    const rows: ResultRow[] = finalResults.length > 0
      ? finalResults.map(result => ({
        userId: result.userId,
        username: result.username,
        avatarUrl: result.avatarUrl,
        score: result.totalScore,
        rank: result.finalRank,
        accuracy: Math.round((result.accuracyRate ?? 0) * 100),
      }))
      : leaderboard.map(entry => ({
        userId: entry.userId,
        username: entry.username,
        avatarUrl: entry.avatarUrl,
        score: entry.points,
        rank: entry.rank,
        accuracy: null,
      }));

    // The podium only plays for players who watched the match end live;
    // reconnecting into a finished room goes straight to the results.
    if (showPodium && rows.length > 0) {
      return createPortal(
        <PodiumScreen rows={rows} onDone={() => setShowPodium(false)} />,
        document.body,
      );
    }

    const review = myAnswers ?? [];
    const correctCount = review.length > 0 ? review.filter(answer => answer.isCorrect).length : null;
    const avgTimeSec = review.length > 0
      ? review.reduce((sum, answer) => sum + (answer.timeSpent ?? 0), 0) / review.length
      : null;
    let maxStreak = 0;
    let currentStreak = 0;
    review.forEach(answer => {
      if (answer.isCorrect) {
        currentStreak += 1;
        maxStreak = Math.max(maxStreak, currentStreak);
      } else {
        currentStreak = 0;
      }
    });

    const accuracy = myResult
      ? Math.round((myResult.accuracyRate ?? 0) * 100)
      : correctCount !== null && totalQuestions > 0
        ? Math.round((correctCount / totalQuestions) * 100)
        : null;

    const stats: MatchStats = {
      totalScore,
      rank: finalRank,
      accuracy,
      avgTimeSec,
      maxStreak: review.length > 0 ? maxStreak : null,
      correctCount,
      totalQuestions: totalQuestions || room.questionCount || review.length,
    };

    return (
      <MatchResults
        roomCode={roomCode}
        rows={rows}
        stats={stats}
        myUserId={user?.id}
        messages={hub.messages}
        chatRateLimited={hub.chatRateLimited}
        onSendMessage={message => void hub.sendMessage(message)}
        onPlayAgain={() => void handlePlayAgain()}
        isResetting={isResetting}
        isHost={room.hostId === user?.id}
        notice={resultNotice}
        onViewReview={() => navigate(`/room/${roomCode}/review`)}
        onBackToArena={() => navigate('/arena', { replace: true })}
      />
    );
  }

  // ----- Aborted screen -----
  if (phase === 'Aborted') {
    return createPortal(
      <div
        className="fixed inset-0 z-[80] flex flex-col items-center justify-center overflow-y-auto px-6 text-white"
        style={{
          fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
          backgroundColor: '#0d0a09',
          backgroundImage:
            'radial-gradient(900px 420px at 50% 0%, rgba(255,77,28,0.14), transparent 65%), linear-gradient(180deg, #1a0f0a 0%, #100b09 55%, #0d0a09 100%)',
        }}
      >
        <div className="w-full max-w-md text-center">
          <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.3em] text-red-400">Match interrupted</p>
          <h1 className="mb-3 text-2xl font-extrabold uppercase tracking-wide">MATCH ABORTED</h1>
          <p className="mb-8 text-sm text-slate-400">
            {abortedMessage ?? 'The match was interrupted and cannot be resumed. No ranking or rewards were applied.'}
          </p>
          <button
            onClick={() => navigate('/arena', { replace: true })}
            className="w-full rounded-xl bg-gradient-to-r from-[#f97316] to-[#fb923c] py-3 text-sm font-extrabold uppercase tracking-wider text-black"
          >
            BACK TO ARENA
          </button>
        </div>
      </div>,
      document.body,
    );
  }

  if (isLoading && !question) {
    return createPortal(
      <div
        className="fixed inset-0 z-[80] flex flex-col items-center justify-center gap-4 text-white"
        style={{ background: '#0d0a09', fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif" }}
      >
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#f97316] border-t-transparent" />
        <p className="font-mono text-sm text-slate-400">
          {justStarted ? 'Match starting...' : 'Synchronising match state...'}
        </p>
        {loadError && <p className="max-w-sm text-center text-xs text-red-400">{loadError}</p>}
      </div>,
      document.body,
    );
  }

  // Live spectator mode: this player has answered (or timed out) while the
  // synchronized loop waits for the remaining players before the reveal.
  const showSpectator = !isLoading && isOpen && !reveal && !!question && (hasSubmitted || isExpired);
  if (showSpectator) {
    return (
      <MatchWaitingScreen
        rank={myRank}
        score={myScore}
        questionNumber={Math.min(questionIndex + 1, totalQuestions)}
        totalQuestions={totalQuestions}
        answeredCount={Math.min(
          answeredUserIds.length,
          Math.max(leaderboard.length, 1),
        )}
        answeredUserIds={answeredUserIds}
        leaderboard={leaderboard}
        myUserId={user?.id}
        myAnswered={hasSubmitted}
        messages={hub.messages}
        chatRateLimited={hub.chatRateLimited}
        onSendMessage={message => void hub.sendMessage(message)}
      />
    );
  }

  const statusLabel = reveal
    ? 'ANSWER REVEALED'
    : isExpired
      ? 'TIME UP'
      : hasSubmitted
        ? 'ANSWER LOCKED'
        : submitting
          ? 'SUBMITTING…'
          : 'AWAITING ANSWER';

  const progressSegments = Array.from(
    { length: Math.min(Math.max(totalQuestions, 1), 12) },
    (_, index) => index,
  );

  const difficultyLabel = (question?.difficulty ?? 0) >= 3
    ? 'HARD'
    : (question?.difficulty ?? 0) >= 2
      ? 'MEDIUM'
      : 'EASY';

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex h-[100dvh] w-screen select-none flex-col overflow-hidden text-white antialiased"
      style={{
        fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
        backgroundColor: '#0d0a09',
      }}
    >
      <div
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          backgroundImage:
            'radial-gradient(700px 320px at 50% 0%, rgba(255,77,28,0.16), transparent 65%), linear-gradient(180deg, #1a0f0a 0%, #100b09 55%, #0d0a09 100%)',
        }}
      />

      <header className="relative z-20 w-full flex-none border-b border-white/10 bg-[#0d0a09]/85 px-3 py-2.5 backdrop-blur-md sm:px-4 lg:px-7">
        <div className="mx-auto flex max-w-[1780px] items-center justify-between gap-2 sm:gap-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-r from-[#FF5E36] to-[#ff8a3d] font-display text-sm font-black text-black shadow-lg shadow-[#FF5E36]/30">
                Q
              </div>
              <span className="hidden font-display text-lg font-black tracking-wider text-white sm:inline">
                QUIZ<span className="text-[#FF5E36]">_ARENA</span>
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-md border border-white/10 bg-[#121212] px-2 py-1 font-mono text-[11px]">
              <span className={`h-2 w-2 rounded-full ${hub.isConnected ? 'bg-[#22c55e]' : 'animate-pulse bg-[#ef4444]'}`} />
              <span className="text-[#9b9188]">ROOM:</span>
              <span className="truncate font-bold tracking-widest text-[#ff8a3d]">{roomCode}</span>
            </div>

            <span className="hidden items-center gap-1.5 rounded-full border border-[#FF5E36]/30 bg-[#FF5E36]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF5E36] md:inline-flex">
              <span className="h-1.5 w-1.5 animate-ping rounded-full bg-[#FF5E36]" />
              LIVE MATCH
            </span>
          </div>

          <div className="hidden flex-col items-center lg:flex">
            <div className="mb-1 flex items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#9b9188]">MATCH PROGRESS</span>
              <span className="rounded border border-white/5 bg-white/10 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                ROUND {Math.min(questionIndex + 1, totalQuestions)} / {totalQuestions}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {progressSegments.map(index => (
                <span
                  key={index}
                  className={`h-1.5 rounded-full ${
                    index < questionIndex
                      ? 'w-6 bg-[#22c55e]'
                      : index === questionIndex
                        ? 'h-2 w-8 rounded-full bg-gradient-to-r from-[#FF5E36] to-[#ff8a3d] ring-1 ring-[#FF5E36]'
                        : 'w-6 bg-white/10'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 md:gap-4">
            <div className="text-right leading-none">
              <span className="block font-mono text-[9px] uppercase tracking-wider text-[#9b9188]">TOTAL SCORE</span>
              <span className="font-display text-base font-black text-white">
                {formatNumber(myScore)} <span className="text-[10px] text-[#FF5E36]">PTS</span>
              </span>
            </div>
            <div className="flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-1">
              <span className="font-mono text-[10px] text-[#9b9188]">RANK:</span>
              <span className="font-display text-xs font-black text-[#ff8a3d]">{myRankText}</span>
            </div>
            <button
              type="button"
              onClick={handleExit}
              title="Leave Match"
              className="flex h-7 items-center justify-center rounded-md border border-[#FF5E36]/20 bg-[#FF5E36]/10 px-2.5 font-mono text-[11px] font-bold text-[#FF5E36] transition-colors hover:bg-[#FF5E36]/20"
            >
              EXIT
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-4 lg:px-7">
        <div className="mx-auto grid w-full max-w-[1780px] grid-cols-1 items-start gap-3 lg:min-h-full lg:grid-cols-12 lg:items-stretch lg:gap-4">
          {/* Left sidebar: room intel - pushed below the arena on mobile */}
          <aside className="order-3 flex flex-col gap-3 lg:order-none lg:col-span-3">
            <section className="rounded-xl border border-white/[0.08] bg-[#121212] p-3 shadow-lg">
              <div className="mb-2 flex items-center justify-between border-b border-white/[0.06] pb-2">
                <h3 className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#d8d0c8]">
                  <span className="h-3 w-1.5 rounded-sm bg-[#FF5E36]" /> ROOM INFO &amp; SETTINGS
                </h3>
                <span className={`flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] font-medium ${
                  hub.isConnected
                    ? 'border-[#22c55e]/25 bg-[#22c55e]/10 text-[#22c55e]'
                    : 'border-[#ef4444]/30 bg-[#ef4444]/10 text-[#ef4444]'
                }`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${hub.isConnected ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}`} />
                  {hub.isConnected ? 'LIVE' : 'OFFLINE'}
                </span>
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-[#9b9188]">Game Mode:</span>
                  <span className="font-bold text-white">{room.gameMode ?? 'Casual'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9b9188]">Round Length:</span>
                  <span className="font-mono text-[#d8d0c8]">{totalQuestions} rounds</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9b9188]">Time Limit:</span>
                  <span className="font-mono text-[#d8d0c8]">{timePerQuestion}s / question</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9b9188]">Lobby Capacity:</span>
                  <span className="font-mono font-bold text-white">{leaderboard.length} / {room.maxPlayers || 6} Players</span>
                </div>
              </div>
            </section>

            {rivalEntry && (
              <section className="rounded-xl border border-[#FF5E36]/25 bg-gradient-to-br from-[#121212] via-[#1a110e] to-[#121212] p-3 shadow-lg">
                <div className="mb-2 flex items-center justify-between border-b border-white/[0.06] pb-1.5">
                  <span className="flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-white">
                    <span className="text-[#FF5E36]">▚</span> LIVE RIVAL INTEL
                  </span>
                  <span className="rounded bg-[#FF5E36]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#ff8a3d]">
                    YOU {myRankText}
                  </span>
                </div>
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between font-mono">
                    <span className="text-[#9b9188]">Ahead of you:</span>
                    <span className="max-w-[130px] truncate font-bold text-white">{rivalEntry.username}</span>
                  </div>
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-[#9b9188]">Rival Rank:</span>
                    <span className="font-bold text-[#ffb37a]">{formatRank(rivalEntry.rank)}</span>
                  </div>
                  <div className="rounded border border-[#FF5E36]/20 bg-black/40 p-1.5 font-mono text-[10px] leading-snug text-[#d8d0c8]">
                    <span className="font-bold text-[#ff8a3d]">Overtake:</span> score{' '}
                    <strong className="font-bold text-white">{formatNumber(Math.max(0, rivalEntry.points - myScore))} PTS</strong>{' '}
                    to take the lead.
                  </div>
                </div>
              </section>
            )}

            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#121212] px-3 py-2 font-mono text-[10px] text-[#9b9188]">
              <span className="font-bold uppercase tracking-wider text-[#6f6862]">SHORTCUTS</span>
              <div className="flex items-center gap-2">
                <span>
                  <kbd className="rounded bg-white/10 px-1 py-0.5 font-bold text-white">1-4</kbd> Pick
                </span>
                <span>
                  <kbd className="rounded bg-white/10 px-1 py-0.5 font-bold text-white">Z/X</kbd> Power
                </span>
              </div>
            </div>
          </aside>

          {/* Center arena */}
          <section className="order-1 flex min-w-0 flex-col gap-3 lg:order-none lg:col-span-6 lg:h-full">
            <div className="flex flex-none items-center justify-center py-1">
              <div className="relative flex h-16 w-16 items-center justify-center rounded-full border border-[#FF5E36]/50 bg-[#121212]">
                <svg className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" fill="transparent" r="42" stroke="rgba(255,255,255,0.08)" strokeWidth="6" />
                  <circle
                    cx="50"
                    cy="50"
                    fill="transparent"
                    r="42"
                    stroke={reveal ? '#22c55e' : isExpired ? '#ef4444' : secondsLeft <= 5 ? '#ef4444' : secondsLeft <= 10 ? '#fbbf24' : '#FF5E36'}
                    strokeDasharray="264"
                    strokeDashoffset={264 - (264 * timerPercent) / 100}
                    strokeLinecap="round"
                    strokeWidth="6"
                  />
                </svg>
                <div className="flex flex-col items-center">
                  <span className="font-display text-xl font-black tracking-tighter text-white">
                    {reveal ? '✓' : secondsLeft}
                  </span>
                  <span className="-mt-0.5 font-mono text-[7px] font-bold uppercase tracking-widest text-[#ff8a3d]">
                    {reveal ? 'DONE' : 'SEC'}
                  </span>
                </div>
              </div>
            </div>

            <article className="relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121212] p-4 shadow-2xl backdrop-blur-sm md:p-5">
              <div className="absolute left-0 right-0 top-0 h-1 bg-gradient-to-r from-[#FF5E36] via-[#ff8a3d] to-transparent" />
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-[#FF5E36]/25 bg-[#FF5E36]/10 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#ff8a3d]">
                      {readableType(question?.questionType)}
                    </span>
                    <span className="rounded border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#d8d0c8]">
                      {difficultyLabel}
                    </span>
                    {isMultiSelect && (
                      <span className="rounded border border-sky-400/30 bg-sky-400/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-300">
                        MULTI-SELECT
                      </span>
                    )}
                    {question && doublePointsTarget !== null && doublePointsTarget === question.id && (
                      <span className="rounded border border-[#fbbf24]/40 bg-[#fbbf24]/15 px-2 py-0.5 font-mono text-[11px] font-bold text-[#fbbf24]">
                        ×2 ĐIỂM ÁP DỤNG
                      </span>
                    )}
                  </div>
                  <span className={`font-mono text-[10px] font-bold ${
                    reveal ? 'text-[#22c55e]' : isExpired ? 'text-[#ef4444]' : hasSubmitted ? 'text-[#22c55e]' : 'text-[#9b9188]'
                  }`}>
                    {statusLabel}
                  </span>
                </div>

                <h2 className="mb-3.5 font-display text-base font-bold leading-snug text-white md:text-lg lg:text-xl">
                  {question?.questionText ?? 'Waiting for the next question…'}
                </h2>

                {question?.imageUrl && (
                  <div className="mb-3 w-full overflow-hidden rounded-xl border border-white/[0.1] shadow-lg">
                    <img src={question.imageUrl} alt="" className="max-h-56 w-full object-cover" />
                  </div>
                )}

                <div id="dynamic-content-area" className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {(question?.options ?? []).map((option, index) => {
                    const eliminated = eliminatedKeys.includes(option.key);
                    const chosen = isOptionChosen(option.key);
                    const correct = reveal ? isOptionCorrect(option.key) : false;
                    const wrongChosen = !!reveal && chosen && !correct;
                    const disabled = optionDisabled(option.key);

                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => toggleOption(option.key)}
                        disabled={disabled}
                        className={`relative rounded-xl border-2 p-3.5 text-left transition-all ${
                          correct
                            ? 'border-[#22c55e] bg-[#22c55e]/10'
                            : wrongChosen
                              ? 'border-[#ef4444] bg-[#ef4444]/10'
                              : chosen
                                ? 'border-[#FF5E36] bg-gradient-to-r from-[#FF5E36]/20 to-neutral-900 shadow-[0_0_24px_-6px_rgba(255,94,54,0.5)]'
                                : 'border-white/[0.08] bg-white/[0.03] hover:border-[#FF5E36]/60'
                        } ${eliminated ? 'cursor-not-allowed border-white/[0.04] opacity-40' : ''} ${
                          disabled && !eliminated ? 'cursor-default' : ''
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between">
                          <span className={`flex h-6 w-6 items-center justify-center rounded border border-white/10 font-display text-xs font-black ${
                            correct
                              ? 'bg-[#22c55e] text-black'
                              : chosen
                                ? 'bg-[#FF5E36] text-black'
                                : 'bg-white/10 text-neutral-300'
                          }`}>
                            {option.key || String.fromCharCode(65 + index)}
                          </span>
                          <span className="font-mono text-[11px] text-[#6f6862]">
                            {eliminated ? 'REMOVED' : correct ? 'CORRECT' : `[Key ${index + 1}]`}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-neutral-200">{option.text}</p>
                      </button>
                    );
                  })}
                </div>

                {reveal && (() => {
                  const myReveal = reveal.results.find(result => result.userId === user?.id);
                  const doubledThisRound =
                    !!myReveal?.isCorrect
                    && doublePointsTarget !== null
                    && doublePointsTarget === reveal.questionId;
                  return (
                    <div className="mt-3 rounded-xl border border-[#22c55e]/30 bg-[#22c55e]/[0.06] p-3">
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                        <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#22c55e]">
                          Correct answer: {reveal.correctOptionKeys.join(', ')}
                        </p>
                        {myReveal && (
                          <p className="font-mono text-[11px] font-bold">
                            {!myReveal.answered ? (
                              <span className="text-[#9b9188]">Chưa trả lời · +0 PTS</span>
                            ) : myReveal.isCorrect ? (
                              <span className="text-[#22c55e]">
                                +{formatNumber(myReveal.pointsAwarded)} PTS
                                {doubledThisRound && <span className="text-[#fbbf24]"> (×2)</span>}
                              </span>
                            ) : (
                              <span className="text-[#ef4444]">+0 PTS · Sai rồi</span>
                            )}
                          </p>
                        )}
                      </div>
                      {reveal.explanationText && (
                        <p className="text-xs leading-relaxed text-[#d8d0c8]">{reveal.explanationText}</p>
                      )}
                      <p className="mt-2 font-mono text-[10px] text-[#9b9188]">
                        Next question advances automatically in a few seconds.
                      </p>
                    </div>
                  );
                })()}

                {isMultiSelect && !hasSubmitted && canAnswer && selectedKeys.length > 0 && (
                  <div className="mt-3 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => void submitAnswer(selectedKeys)}
                      className="rounded-lg bg-gradient-to-r from-[#FF5E36] to-[#ff8a3d] px-4 py-2 font-display text-xs font-black uppercase tracking-wider text-black shadow-lg shadow-[#FF5E36]/30 transition-all hover:brightness-110"
                    >
                      CONFIRM ANSWER
                    </button>
                  </div>
                )}

                {notice && (
                  <div className="mt-3 rounded-lg border border-[#fb923c]/30 bg-[#fb923c]/10 px-3 py-2 font-mono text-[11px] text-[#ffd0a8]">
                    {notice}
                  </div>
                )}

                <div className="mt-3 flex flex-none flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3 text-xs text-[#9b9188]">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] text-[#9b9188]">Press:</span>
                    {Array.from({ length: Math.min(6, question?.options?.length ?? 4) }, (_, index) => (
                      <kbd key={index} className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        {index + 1}
                      </kbd>
                    ))}
                    <span className="text-[11px] text-[#6f6862]">{isMultiSelect ? 'multi-select' : 'or click'}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-[#22c55e]">
                    <span className={`h-2 w-2 rounded-full ${hasSubmitted || reveal ? 'bg-[#22c55e]' : 'animate-pulse bg-[#22c55e]'}`} />
                    {hasSubmitted || reveal ? 'ANSWER LOCKED' : 'PENDING'}
                  </div>
                </div>
              </div>
            </article>

            <section className="rounded-xl border border-white/[0.08] bg-[#121212] p-3 shadow-lg">
              <div className="mb-2 flex items-center justify-between border-b border-white/[0.06] pb-1.5">
                <h3 className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#d8d0c8]">
                  <span className="h-3 w-1.5 rounded-sm bg-amber-500" /> TACTICAL POWER-UPS
                </h3>
                <span className="font-mono text-[9px] text-[#9b9188]">HOTKEYS [Z, X]</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleFiftyFifty()}
                  disabled={fiftyFiftyUsed || !canAnswer}
                  className={`relative flex flex-col items-center justify-center rounded-lg border p-2 text-center transition-all ${
                    fiftyFiftyUsed || !canAnswer
                      ? 'cursor-not-allowed border-white/[0.06] bg-white/[0.01] opacity-50'
                      : 'border-[#FF5E36]/30 bg-white/[0.03] hover:border-[#FF5E36] hover:bg-[#FF5E36]/10'
                  }`}
                >
                  <span className="absolute right-1 top-1 rounded bg-[#FF5E36]/20 px-1 font-mono text-[8px] font-bold text-[#FF5E36]">[Z]</span>
                  <span className="font-display text-xs font-black text-[#FF5E36]">50:50</span>
                  <span className="mt-0.5 font-mono text-[8px] text-[#9b9188]">
                    {fiftyFiftyUsed ? 'Đã dùng' : '1 Ready'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDoublePoints()}
                  disabled={doublePointsUsed || !canAnswer}
                  className={`relative flex flex-col items-center justify-center rounded-lg border p-2 text-center transition-all ${
                    doublePointsUsed || !canAnswer
                      ? 'cursor-not-allowed border-white/[0.06] bg-white/[0.01] opacity-50'
                      : 'border-[#ff8a3d]/40 bg-[#ff8a3d]/10 hover:border-[#ff8a3d]'
                  }`}
                >
                  <span className="absolute right-1 top-1 rounded bg-[#ff8a3d]/20 px-1 font-mono text-[8px] font-bold text-[#ff8a3d]">[X]</span>
                  <span className="font-display text-xs font-black text-[#ff8a3d]">2X PTS</span>
                  <span className="mt-0.5 font-mono text-[8px] text-[#9b9188]">
                    {doublePointsUsed
                      ? doublePointsFinal
                        ? 'Đã dùng (câu cuối)'
                        : question && doublePointsTarget === question.id
                          ? '×2 cho câu này!'
                          : doublePointsTargetRound
                            ? `×2 Round ${doublePointsTargetRound}`
                            : '×2 cho câu tiếp theo'
                      : '1 Ready'}
                  </span>
                </button>
              </div>

              {eliminatedKeys.length > 0 && (
                <p className="mt-2 font-mono text-[10px] text-[#9b9188]">
                  50:50 removed: {eliminatedKeys.join(', ')}
                </p>
              )}

              {showFinalDoubleWarning && (
                <div className="mt-2 rounded-lg border border-[#fb923c]/40 bg-[#fb923c]/10 p-2.5">
                  <p className="font-mono text-[10px] leading-snug text-[#ffd0a8]">
                    This is the final question. Activating Double Points consumes the charge and will NOT double any points. Continue?
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowFinalDoubleWarning(false);
                        void activateDoublePoints();
                      }}
                      className="rounded bg-[#fb923c] px-2 py-1 text-[10px] font-extrabold uppercase text-black"
                    >
                      Use anyway
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowFinalDoubleWarning(false)}
                      className="rounded bg-white/10 px-2 py-1 font-mono text-[10px] uppercase text-[#d8d0c8]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </section>
          </section>

          {/* Right sidebar: live leaderboard */}
          <aside className="order-2 lg:order-none lg:col-span-3">
            <section className="flex flex-col rounded-xl border border-white/[0.08] bg-[#121212] p-3.5 shadow-lg lg:h-full">
              <div className="mb-2 flex flex-none items-center justify-between border-b border-white/[0.06] pb-2">
                <h3 className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#d8d0c8]">
                  <span className="h-3 w-1.5 rounded-sm bg-[#ff8a3d]" /> LIVE LEADERBOARD
                </h3>
                <span className="rounded border border-[#FF5E36]/20 bg-[#FF5E36]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#FF5E36]">
                  REALTIME
                </span>
              </div>
              <div className="flex-1 space-y-1.5 overflow-y-auto">
                {leaderboard.length === 0 && (
                  <p className="px-1 py-6 text-center text-xs text-[#9b9188]">
                    Waiting for players to join the match…
                  </p>
                )}
                {leaderboard.map(entry => {
                  const isMe = entry.userId === user?.id;
                  return (
                    <div
                      key={entry.userId}
                      className={`flex items-center justify-between rounded-lg p-2 ${
                        isMe
                          ? 'border border-[#FF5E36]/50 bg-[#FF5E36]/10 shadow-sm shadow-[#FF5E36]/20'
                          : 'border border-white/[0.05] bg-white/[0.02]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className={`w-4 flex-none text-center font-display text-xs font-black ${
                          entry.rank === 1 ? 'text-[#ff8a3d]' : entry.rank === 2 ? 'text-[#FF5E36]' : 'text-[#9b9188]'
                        }`}>
                          {String(entry.rank).padStart(2, '0')}
                        </span>
                        <div className={`flex h-6 w-6 flex-none items-center justify-center overflow-hidden rounded text-xs font-bold text-black ${
                          entry.rank === 1
                            ? 'bg-gradient-to-tr from-amber-600 to-yellow-500'
                            : entry.rank === 2
                              ? 'bg-gradient-to-tr from-[#FF5E36] to-[#ff8a3d]'
                              : 'bg-neutral-800 text-neutral-200'
                        }`}>
                          {entry.avatarUrl
                            ? <img src={entry.avatarUrl} alt="" className="h-full w-full object-cover" />
                            : initials(entry.username)}
                        </div>
                        <div className="min-w-0 leading-tight">
                          <div className="truncate text-xs font-bold text-white">
                            {entry.username}
                            {isMe && (
                              <span className="ml-1 rounded bg-[#FF5E36] px-1 font-mono text-[8px] font-black text-black">
                                YOU
                              </span>
                            )}
                          </div>
                          <span className={`font-mono text-[8px] ${entry.connectionStatus === 'Online' ? 'text-[#22c55e]' : 'text-[#fbbf24]'}`}>
                            {entry.connectionStatus === 'Online' ? 'online' : entry.connectionStatus}
                          </span>
                        </div>
                      </div>
                      <div className="flex-none text-right">
                        <span className="font-display text-xs font-black text-white">{formatNumber(entry.points)}</span>
                        <span className="block font-mono text-[8px] text-[#6f6862]">PTS</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </aside>
        </div>
      </main>

      <footer className="relative z-20 flex w-full flex-none flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] bg-[#0d0a09] px-3 py-2 text-xs text-[#9b9188] sm:px-4 lg:px-7">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${hub.isConnected ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}`} />
            {hub.isConnected ? 'Connected' : 'Reconnecting'}
          </span>
        </div>
        <div className="flex items-center gap-4 font-mono text-[11px]">
          <span>
            Round <span className="font-bold text-[#FF5E36]">{Math.min(questionIndex + 1, totalQuestions)}</span> / {totalQuestions}
          </span>
        </div>
      </footer>
    </div>,
    document.body,
  );
}
