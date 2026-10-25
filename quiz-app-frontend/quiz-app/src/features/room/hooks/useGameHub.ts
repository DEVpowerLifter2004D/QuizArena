// hooks/useGameHub.ts
import { useEffect, useRef, useState, useCallback } from 'react';
import * as signalR from '@microsoft/signalr';
import { normalizeRoomDto, type OptionForGameDto, type RoomDto } from '../../../api/roomApi';

export interface ChatMessage {
  userId: number;
  username: string;
  avatarUrl?: string;
  message: string;
  timestamp: string;
}

export interface NextQuestionPayload {
  questionIndex: number;
  totalQuestions: number;
  timePerQuestion: number;
  question: {
    id: number;
    questionText: string;
    imageUrl?: string | null;
    difficulty?: number;
    questionType: string;
    options: OptionForGameDto[];
  };
}

export interface AllPlayersAnsweredPayload {
  questionId: number;
  roomId: number;
}

interface UseGameHubOptions {
  onPlayerJoined?: () => void;
  onRoomUpdated?: (room: RoomDto) => void;
  onKickedFromRoom?: (roomCode: string) => void;
  onGameStarted?: (room?: RoomDto) => void;
  onNextQuestion?: (payload: NextQuestionPayload) => void;
  onLeaderboardUpdated?: (room: RoomDto) => void;
  onAllPlayersAnswered?: (payload: AllPlayersAnsweredPayload) => void;
  onGameFinished?: (room?: RoomDto) => void;
  onRoomReset?: (room: RoomDto) => void;
  onAllQuestionsFinished?: () => void;
  resolveAvatarUrl?: (userId: number) => string | undefined;
}

const HUB_URL = `${import.meta.env.VITE_API_BASE_URL || 'https://localhost:7219'}/gamehub`;

export function useGameHub(roomCode: string | undefined, options: UseGameHubOptions = {}) {
  const connectionRef = useRef<signalR.HubConnection | null>(null);
  const optionsRef = useRef(options);
  const startPromiseRef = useRef<Promise<void> | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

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

    connection.on('NextQuestion', (payload: NextQuestionPayload) => {
      optionsRef.current.onNextQuestion?.(payload);
    });

    connection.on('LeaderboardUpdated', (room: RoomDto) => {
      optionsRef.current.onLeaderboardUpdated?.(normalizeRoomDto(room));
    });

    connection.on('AllPlayersAnswered', (payload: AllPlayersAnsweredPayload) => {
      optionsRef.current.onAllPlayersAnswered?.(payload);
    });

    connection.on('GameFinished', (room?: RoomDto) => {
      optionsRef.current.onGameFinished?.(room ? normalizeRoomDto(room) : room);
    });

    connection.on('RoomReset', (room: RoomDto) => {
      optionsRef.current.onRoomReset?.(normalizeRoomDto(room));
    });

    connection.on('AllQuestionsFinished', () => {
      optionsRef.current.onAllQuestionsFinished?.();
    });

    connection.onreconnected(async () => {
      if (!mounted) return;
      setIsConnected(true);
      try {
        await connection.invoke('JoinRoom', roomCode);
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
      const stopConnection = async () => {
        if (startPromiseRef.current) {
          await startPromiseRef.current;
          startPromiseRef.current = null;
        }
        if (connectionRef.current) {
          await connectionRef.current.stop();
          connectionRef.current = null;
        }
      };
      void stopConnection();
    };
  }, [roomCode]);

  const sendMessage = useCallback(async (message: string) => {
    if (!connectionRef.current || !roomCode) return;
    await connectionRef.current.invoke('SendMessage', roomCode, message);
  }, [roomCode]);

  const requestNextQuestion = useCallback(async (questionIndex: number) => {
    if (!connectionRef.current || !roomCode) return;
    await connectionRef.current.invoke('NextQuestion', roomCode, questionIndex);
  }, [roomCode]);

  return { messages, isConnected, sendMessage, requestNextQuestion };
}
