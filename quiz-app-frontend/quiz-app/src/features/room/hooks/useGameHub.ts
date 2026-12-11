// hooks/useGameHub.ts
import { useEffect, useRef, useState, useCallback } from 'react';
import * as signalR from '@microsoft/signalr';
import {
  normalizeGameSnapshot,
  normalizeRoomDto,
  type GameQuestionDto,
  type GameResultDto,
  type LeaderboardEntryDto,
  type PowerUpResultDto,
  type RevealDto,
  type RoomDto,
  type RoomGameSnapshotDto,
  type SubmitAnswerPayload,
  type SubmitAnswerResultDto,
} from '../../../api/roomApi';

export interface ChatMessage {
  userId: number;
  username: string;
  avatarUrl?: string;
  message: string;
  timestamp: string;
}

/** Server event sent when a question opens (also used for automatic advance). */
export interface QuestionStartedPayload {
  roomId: number;
  matchId: string;
  questionIndex: number;
  totalQuestions: number;
  question: GameQuestionDto;
  startedAt: string;
  deadlineAt: string;
  serverTime: string;
  timePerQuestion: number;
}

/** @deprecated Legacy alias kept for unused components. */
export type NextQuestionPayload = QuestionStartedPayload;
/** @deprecated Legacy alias kept for unused components. */
export interface AllPlayersAnsweredPayload {
  questionId: number;
  roomId: number;
}

export interface QuestionRevealedPayload {
  roomId: number;
  matchId: string;
  questionIndex: number;
  questionId: number;
  correctOptionKeys: string[];
  explanationText?: string | null;
  results: {
    userId: number;
    answered: boolean;
    chosenOptionKeys: string[];
    isCorrect: boolean;
    pointsAwarded: number;
    totalScore: number;
  }[];
  leaderboard: LeaderboardEntryDto[];
  revealAt: string;
  advanceAt: string;
}

export interface LeaderboardUpdatedPayload {
  roomId: number;
  matchId: string;
  leaderboard: LeaderboardEntryDto[];
  rival?: LeaderboardEntryDto | null;
}

export interface GameFinishedPayload {
  roomId: number;
  matchId: string;
  results: GameResultDto[];
  leaderboard: LeaderboardEntryDto[];
}

export interface PlayerConnectionChangedPayload {
  userId: number;
  status: string;
}

export interface AnswerSubmittedPayload {
  roomId: number;
  matchId?: string;
  questionId: number;
  userId: number;
  accepted?: boolean;
}

export interface HostChangedPayload {
  userId: number;
  username: string;
  previousHostId?: number;
}

export interface AnswerRejectedPayload {
  questionId: number;
  code: string;
  message?: string | null;
}

export interface MatchAbortedPayload {
  roomId: number;
  matchId: string;
  status: string;
  abortReason: string;
  message: string;
}

export interface UseGameHubOptions {
  onPlayerJoined?: () => void;
  onRoomUpdated?: (room: RoomDto) => void;
  onKickedFromRoom?: (roomCode: string) => void;
  onGameStarted?: (room?: RoomDto) => void;
  onQuestionStarted?: (payload: QuestionStartedPayload) => void;
  onQuestionRevealed?: (payload: QuestionRevealedPayload) => void;
  onLeaderboardUpdated?: (payload: LeaderboardUpdatedPayload) => void;
  onGameFinished?: (payload: GameFinishedPayload) => void;
  onRoomSnapshot?: (snapshot: RoomGameSnapshotDto) => void;
  onRoomReset?: (room: RoomDto) => void;
  onPlayerConnectionChanged?: (payload: PlayerConnectionChangedPayload) => void;
  onAnswerSubmitted?: (payload: AnswerSubmittedPayload) => void;
  onHostChanged?: (payload: HostChangedPayload) => void;
  onAnswerRejected?: (payload: AnswerRejectedPayload) => void;
  onFiftyFiftyApplied?: (payload: PowerUpResultDto) => void;
  onDoublePointsArmed?: (payload: PowerUpResultDto) => void;
  onPowerUpRejected?: (payload: PowerUpResultDto) => void;
  onMatchAborted?: (payload: MatchAbortedPayload) => void;
  resolveAvatarUrl?: (userId: number) => string | undefined;
}

/**
 * Gameplay events are dispatched to whichever component is currently mounted
 * (WaitingRoom or GameplayRoom). The SignalR connection itself is owned by
 * useGameHub and survives the Waiting -> Playing transition.
 */
export interface GameplayHandlers {
  onQuestionStarted?: (payload: QuestionStartedPayload) => void;
  onQuestionRevealed?: (payload: QuestionRevealedPayload) => void;
  onLeaderboardUpdated?: (payload: LeaderboardUpdatedPayload) => void;
  onGameFinished?: (payload: GameFinishedPayload) => void;
  onRoomSnapshot?: (snapshot: RoomGameSnapshotDto) => void;
  onMatchAborted?: (payload: MatchAbortedPayload) => void;
  onFiftyFiftyApplied?: (payload: PowerUpResultDto) => void;
  onDoublePointsArmed?: (payload: PowerUpResultDto) => void;
  onPowerUpRejected?: (payload: PowerUpResultDto) => void;
  onAnswerRejected?: (payload: AnswerRejectedPayload) => void;
  onAnswerSubmitted?: (payload: AnswerSubmittedPayload) => void;
}

export interface RoomHub {
  messages: ChatMessage[];
  isConnected: boolean;
  chatRateLimited: boolean;
  sendMessage: (message: string) => Promise<void>;
  submitAnswer: (command: SubmitAnswerPayload) => Promise<SubmitAnswerResultDto>;
  useFiftyFifty: (questionId: number) => Promise<PowerUpResultDto>;
  useDoublePoints: (questionId: number) => Promise<PowerUpResultDto>;
  getGameState: () => Promise<RoomGameSnapshotDto>;
  reconnectRoom: () => Promise<RoomGameSnapshotDto>;
  /** Subscribe gameplay event handlers; returns an unsubscribe function. */
  subscribeGameplay: (handlers: GameplayHandlers) => () => void;
}

const HUB_URL = `${import.meta.env.VITE_API_BASE_URL || 'https://localhost:7219'}/gamehub`;

export function useGameHub(roomCode: string | undefined, options: UseGameHubOptions = {}): RoomHub {
  const connectionRef = useRef<signalR.HubConnection | null>(null);
  const optionsRef = useRef(options);
  const gameplayRef = useRef<GameplayHandlers>({});
  const startPromiseRef = useRef<Promise<void> | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [chatRateLimited, setChatRateLimited] = useState(false);
  const rateLimitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  const subscribeGameplay = useCallback((handlers: GameplayHandlers) => {
    gameplayRef.current = handlers;
    return () => {
      gameplayRef.current = {};
    };
  }, []);

  useEffect(() => {
    if (!roomCode) return;

    let mounted = true;

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(HUB_URL, {
        accessTokenFactory: () => localStorage.getItem('token') ?? '',
      })
      .withAutomaticReconnect()
      .build();

    connection.on('NewMessage', (msg: ChatMessage) => {
      setMessages(prev => [
        ...prev,
        {
          ...msg,
          avatarUrl: msg.avatarUrl ?? optionsRef.current.resolveAvatarUrl?.(msg.userId),
        },
      ]);
    });

    connection.on('PlayerJoined', (username: string) => {
      setMessages(prev => [...prev, {
        userId: 0,
        username: 'System',
        message: `${username} joined the room`,
        timestamp: new Date().toISOString(),
      }]);
      optionsRef.current.onPlayerJoined?.();
    });

    connection.on('PlayerLeft', (username: string) => {
      setMessages(prev => [...prev, {
        userId: 0,
        username: 'System',
        message: `${username} left the room`,
        timestamp: new Date().toISOString(),
      }]);
    });

    connection.on('RoomUpdated', (room: RoomDto) => {
      optionsRef.current.onRoomUpdated?.(normalizeRoomDto(room));
    });

    connection.on('KickedFromRoom', (kickedRoomCode: string) => {
      optionsRef.current.onKickedFromRoom?.(kickedRoomCode);
    });

    connection.on('GameStarted', (room?: RoomDto) => {
      optionsRef.current.onGameStarted?.(room ? normalizeRoomDto(room) : room);
    });

    connection.on('QuestionStarted', (payload: QuestionStartedPayload) => {
      optionsRef.current.onQuestionStarted?.(payload);
      gameplayRef.current.onQuestionStarted?.(payload);
    });

    connection.on('QuestionAdvanced', (payload: QuestionStartedPayload) => {
      optionsRef.current.onQuestionStarted?.(payload);
      gameplayRef.current.onQuestionStarted?.(payload);
    });

    connection.on('QuestionRevealed', (payload: QuestionRevealedPayload) => {
      optionsRef.current.onQuestionRevealed?.(payload);
      gameplayRef.current.onQuestionRevealed?.(payload);
    });

    connection.on('LeaderboardUpdated', (payload: LeaderboardUpdatedPayload) => {
      optionsRef.current.onLeaderboardUpdated?.(payload);
      gameplayRef.current.onLeaderboardUpdated?.(payload);
    });

    connection.on('GameFinished', (payload: GameFinishedPayload) => {
      optionsRef.current.onGameFinished?.(payload);
      gameplayRef.current.onGameFinished?.(payload);
    });

    connection.on('RoomSnapshot', (snapshot: RoomGameSnapshotDto) => {
      const normalized = normalizeGameSnapshot(snapshot);
      optionsRef.current.onRoomSnapshot?.(normalized);
      gameplayRef.current.onRoomSnapshot?.(normalized);
    });

    connection.on('RoomReset', (room: RoomDto) => {
      optionsRef.current.onRoomReset?.(normalizeRoomDto(room));
    });

    connection.on('PlayerConnectionChanged', (payload: PlayerConnectionChangedPayload) => {
      optionsRef.current.onPlayerConnectionChanged?.(payload);
    });

    connection.on('AnswerSubmitted', (payload: AnswerSubmittedPayload) => {
      optionsRef.current.onAnswerSubmitted?.(payload);
      gameplayRef.current.onAnswerSubmitted?.(payload);
    });

    connection.on('HostChanged', (payload: HostChangedPayload) => {
      setMessages(prev => [...prev, {
        userId: 0,
        username: 'System',
        message: `${payload.username} is now the host`,
        timestamp: new Date().toISOString(),
      }]);
      optionsRef.current.onHostChanged?.(payload);
    });

    connection.on('ChatRateLimited', () => {
      setChatRateLimited(true);
      if (rateLimitTimerRef.current) window.clearTimeout(rateLimitTimerRef.current);
      rateLimitTimerRef.current = window.setTimeout(() => setChatRateLimited(false), 2500);
    });

    connection.on('AnswerRejected', (payload: AnswerRejectedPayload) => {
      optionsRef.current.onAnswerRejected?.(payload);
      gameplayRef.current.onAnswerRejected?.(payload);
    });

    connection.on('FiftyFiftyApplied', (payload: PowerUpResultDto) => {
      optionsRef.current.onFiftyFiftyApplied?.(payload);
      gameplayRef.current.onFiftyFiftyApplied?.(payload);
    });

    connection.on('DoublePointsArmed', (payload: PowerUpResultDto) => {
      optionsRef.current.onDoublePointsArmed?.(payload);
      gameplayRef.current.onDoublePointsArmed?.(payload);
    });

    connection.on('PowerUpRejected', (payload: PowerUpResultDto) => {
      optionsRef.current.onPowerUpRejected?.(payload);
      gameplayRef.current.onPowerUpRejected?.(payload);
    });

    connection.on('MatchAborted', (payload: MatchAbortedPayload) => {
      optionsRef.current.onMatchAborted?.(payload);
      gameplayRef.current.onMatchAborted?.(payload);
    });

    connection.onreconnected(async () => {
      if (!mounted) return;
      setIsConnected(true);
      try {
        await connection.invoke('ReconnectRoom', roomCode);
      } catch (err) {
        console.error('SignalR rejoin room error:', err);
      }
    });

    connection.onreconnecting(() => {
      if (!mounted) return;
      setIsConnected(false);
    });

    connection.onclose(() => {
      if (!mounted) return;
      setIsConnected(false);
    });

    const startConnection = async () => {
      try {
        await connection.start();
        if (!mounted) {
          await connection.stop();
          return;
        }
        setIsConnected(true);
        await connection.invoke('JoinRoom', roomCode);
      } catch (err) {
        if (mounted) {
          console.error('SignalR connect error:', err);
        }
      }
    };

    startPromiseRef.current = startConnection();
    connectionRef.current = connection;

    return () => {
      mounted = false;
      // React StrictMode mounts this effect twice. The cleanup must stop the
      // connection created by THIS effect only: using the shared refs here can
      // stop the second connection while its start is still in flight, which
      // makes SignalR throw "Failed to start the HttpConnection before stop()".
      const ownConnection = connection;
      const ownStart = startPromiseRef.current;
      const stopConnection = async () => {
        try {
          if (ownStart) await ownStart;
        } catch {
          // start errors are already logged in startConnection
        }
        try {
          await ownConnection.stop();
        } catch {
          // connection already stopped/never started
        }
        if (connectionRef.current === ownConnection) {
          connectionRef.current = null;
        }
        if (startPromiseRef.current === ownStart) {
          startPromiseRef.current = null;
        }
      };
      void stopConnection();

      if (rateLimitTimerRef.current) {
        window.clearTimeout(rateLimitTimerRef.current);
        rateLimitTimerRef.current = null;
      }
    };
  }, [roomCode]);

  const sendMessage = useCallback(async (message: string) => {
    if (!connectionRef.current || !roomCode) return;
    await connectionRef.current.invoke('SendMessage', roomCode, message);
  }, [roomCode]);

  const submitAnswer = useCallback(async (command: SubmitAnswerPayload) => {
    if (!connectionRef.current) throw new Error('Not connected');
    return connectionRef.current.invoke<SubmitAnswerResultDto>('SubmitAnswer', command);
  }, []);

  const useFiftyFifty = useCallback(async (questionId: number) => {
    if (!connectionRef.current) throw new Error('Not connected');
    return connectionRef.current.invoke<PowerUpResultDto>('UseFiftyFifty', questionId);
  }, []);

  const useDoublePoints = useCallback(async (questionId: number) => {
    if (!connectionRef.current) throw new Error('Not connected');
    return connectionRef.current.invoke<PowerUpResultDto>('UseDoublePoints', questionId);
  }, []);

  const getGameState = useCallback(async () => {
    if (!connectionRef.current) throw new Error('Not connected');
    const snapshot = await connectionRef.current.invoke<RoomGameSnapshotDto>('GetGameState');
    return normalizeGameSnapshot(snapshot);
  }, []);

  const reconnectRoom = useCallback(async () => {
    if (!connectionRef.current || !roomCode) throw new Error('Not connected');
    const snapshot = await connectionRef.current.invoke<RoomGameSnapshotDto>('ReconnectRoom', roomCode);
    return normalizeGameSnapshot(snapshot);
  }, [roomCode]);

  return {
    messages,
    isConnected,
    chatRateLimited,
    sendMessage,
    submitAnswer,
    useFiftyFifty,
    useDoublePoints,
    getGameState,
    reconnectRoom,
    subscribeGameplay,
  };
}
