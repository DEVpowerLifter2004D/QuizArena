import { useCallback, useEffect, useRef, useState } from 'react';
import * as signalR from '@microsoft/signalr';
import type {
  AnswerResultPayload,
  MatchFoundPayload,
  MatchResultPayload,
  NextQuestionPayload,
  QuickMatchChatMessage,
  RecoveryPayload,
} from '../types/quickmatch.types';

interface UseQuickMatchHubOptions {
  onMatchFound?: (payload: MatchFoundPayload) => void;
  onNextQuestion?: (payload: NextQuestionPayload) => void;
  onAnswerResult?: (payload: AnswerResultPayload) => void;
  onOpponentAnswered?: () => void;
  onMatchResult?: (payload: MatchResultPayload) => void;
  onOpponentLeft?: () => void;
  onChatMessage?: (message: QuickMatchChatMessage) => void;
  onRematchRequested?: () => void;
  onRematchStarted?: () => void;
  onRecovery?: (payload: RecoveryPayload) => void;
}

const HUB_URL = `${import.meta.env.VITE_API_BASE_URL ?? 'https://localhost:7219'}/quickmatchhub`;

export function useQuickMatchHub(options: UseQuickMatchHubOptions = {}) {
  const connectionRef = useRef<signalR.HubConnection | null>(null);
  const optionsRef = useRef(options);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  useEffect(() => {
    const connection = new signalR.HubConnectionBuilder()
      .withUrl(HUB_URL, {
        accessTokenFactory: () => localStorage.getItem('token') ?? '',
      })
      .withAutomaticReconnect()
      .build();

    connection.on('MatchFound', (payload: MatchFoundPayload) => optionsRef.current.onMatchFound?.(payload));
    connection.on('NextQuestion', (payload: NextQuestionPayload) => optionsRef.current.onNextQuestion?.(payload));
    connection.on('AnswerResult', (payload: AnswerResultPayload) => optionsRef.current.onAnswerResult?.(payload));
    connection.on('OpponentAnswered', () => optionsRef.current.onOpponentAnswered?.());
    connection.on('MatchResult', (payload: MatchResultPayload) => optionsRef.current.onMatchResult?.(payload));
    connection.on('OpponentLeft', () => optionsRef.current.onOpponentLeft?.());
    connection.on('ChatMessage', (message: QuickMatchChatMessage) => optionsRef.current.onChatMessage?.(message));
    connection.on('RematchRequested', () => optionsRef.current.onRematchRequested?.());
    connection.on('RematchStarted', () => optionsRef.current.onRematchStarted?.());
    connection.on('MatchRecovered', (payload: RecoveryPayload) => optionsRef.current.onRecovery?.(payload));

    connection.onreconnecting(() => setIsConnected(false));
    connection.onreconnected(() => setIsConnected(true));
    connection.onclose(() => setIsConnected(false));

    connection.start()
      .then(() => setIsConnected(true))
      .catch(err => console.error('QuickMatch SignalR connect error:', err));

    connectionRef.current = connection;

    return () => {
      void connection.stop();
      connectionRef.current = null;
      setIsConnected(false);
    };
  }, []);

  const joinQueue = useCallback(async (topicId: number) => {
    await connectionRef.current?.invoke('JoinQueue', topicId);
  }, []);

  const leaveQueue = useCallback(async () => {
    await connectionRef.current?.invoke('LeaveQueue');
  }, []);

  const submitAnswer = useCallback(
    async (matchId: string, questionIndex: number, chosenOptionKey: string | null, secondsLeft: number, timeSpent: number) => {
      await connectionRef.current?.invoke('SubmitAnswer', matchId, questionIndex, chosenOptionKey, secondsLeft, timeSpent);
    },
    [],
  );

  const requestRematch = useCallback(async (matchId: string) => {
    await connectionRef.current?.invoke('RequestRematch', matchId);
  }, []);

  const cancelRematch = useCallback(async (matchId: string) => {
    await connectionRef.current?.invoke('CancelRematch', matchId);
  }, []);

  const sendQuickChat = useCallback(async (matchId: string, message: string) => {
    await connectionRef.current?.invoke('SendQuickChat', matchId, message);
  }, []);

  const leaveMatch = useCallback(async (matchId: string) => {
    await connectionRef.current?.invoke('LeaveMatch', matchId);
  }, []);

  const recoverMatch = useCallback(async () => {
    await connectionRef.current?.invoke('RecoverMatch');
  }, []);

  return {
    isConnected,
    joinQueue,
    leaveQueue,
    submitAnswer,
    requestRematch,
    cancelRematch,
    sendQuickChat,
    leaveMatch,
    recoverMatch,
  };
}

export default useQuickMatchHub;