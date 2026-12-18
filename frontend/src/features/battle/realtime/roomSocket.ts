import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr';
import { API_BASE_URL } from '@/shared/config/env';
import type { RoomSocketStatus } from '../types/battle.types';

/* ── Room-scoped GameHub connection ──
   One connection for the active Room Battle. The waiting room and the live
   match share it across route changes; it is torn down with a short delay so
   React StrictMode remounts do not churn the transport. */

const HUB_URL = `${API_BASE_URL}/gamehub`;

const SERVER_EVENTS = [
  'RoomSnapshot',
  'RoomUpdated',
  'RoomReset',
  'PlayerJoined',
  'PlayerLeft',
  'GameStarted',
  'QuestionStarted',
  'AnswerSubmitted',
  'AnswerRejected',
  'QuestionRevealed',
  'LeaderboardUpdated',
  'QuestionAdvanced',
  'GameFinished',
  'PlayerConnectionChanged',
  'FiftyFiftyApplied',
  'DoublePointsArmed',
  'PowerUpRejected',
  'NewMessage',
  'ChatRateLimited',
  'KickedFromRoom',
  'HostChanged',
] as const;

export type RoomEventListener = (event: string, payload: unknown) => void;
type StatusListener = (status: RoomSocketStatus) => void;

interface ActiveSocket {
  key: string;
  roomId: number;
  roomCode: string;
  token: string;
  userId: number;
  connection: HubConnection;
  joined: boolean;
}

let active: ActiveSocket | null = null;
let status: RoomSocketStatus = 'lost';
let stopTimer: number | null = null;

const roomListeners = new Set<RoomEventListener>();
const statusListeners = new Set<StatusListener>();

function setStatus(next: RoomSocketStatus): void {
  if (status === next) return;
  status = next;
  statusListeners.forEach(listener => { try { listener(next); } catch { /* UI listener must not break the transport */ } });
}

function dispatch(event: string, payload: unknown): void {
  roomListeners.forEach(listener => { try { listener(event, payload); } catch { /* isolate listener failures */ } });
}

export function getRoomStatus(): RoomSocketStatus {
  return status;
}

export function addRoomListener(listener: RoomEventListener): () => void {
  roomListeners.add(listener);
  return () => { roomListeners.delete(listener); };
}

export function addRoomStatusListener(listener: StatusListener): () => void {
  statusListeners.add(listener);
  listener(status);
  return () => { statusListeners.delete(listener); };
}

async function disposeSocket(socket: ActiveSocket): Promise<void> {
  if (active === socket) active = null;
  socket.joined = false;
  for (const event of SERVER_EVENTS) socket.connection.off(event);
  try { await socket.connection.stop(); } catch { /* already stopped */ }
}

async function disposeActive(): Promise<void> {
  const socket = active;
  active = null;
  setStatus('lost');
  if (socket) await disposeSocket(socket);
}

export interface StartRoomSocketOptions {
  roomId: number;
  roomCode: string;
  token: string;
  userId: number;
}

/**
 * Start (or reuse) the single connection for this account + room.
 * Rejects when the server refuses room membership; the page maps that error.
 */
export async function startRoomSocket(options: StartRoomSocketOptions): Promise<void> {
  if (stopTimer !== null) { window.clearTimeout(stopTimer); stopTimer = null; }

  const key = `${options.userId}:${options.roomId}:${options.token.slice(-16)}`;
  if (active && active.key === key) {
    if (active.joined && active.connection.state === HubConnectionState.Connected) return;
    if (active.connection.state === HubConnectionState.Connected && !active.joined) {
      await active.connection.invoke('JoinRoom', active.roomCode);
      active.joined = true;
      setStatus('connected');
      return;
    }
  }

  await disposeActive();
  setStatus('connecting');

  const connection = new HubConnectionBuilder()
    .withUrl(HUB_URL, { accessTokenFactory: () => options.token, withCredentials: false })
    .withAutomaticReconnect([0, 2000, 5000, 10000, 20000])
    .configureLogging(LogLevel.Warning)
    .build();

  const socket: ActiveSocket = {
    key,
    roomId: options.roomId,
    roomCode: options.roomCode,
    token: options.token,
    userId: options.userId,
    connection,
    joined: false,
  };

  for (const event of SERVER_EVENTS) connection.on(event, (payload: unknown) => dispatch(event, payload));

  connection.onreconnecting(() => { if (active === socket) setStatus('reconnecting'); });
  connection.onreconnected(() => {
    if (active !== socket) return;
    socket.joined = false;
    setStatus('connected');
    // The server returns the authoritative snapshot after a reconnect.
    void socket.connection.invoke('ReconnectRoom', socket.roomCode)
      .then(() => { socket.joined = true; })
      .catch(() => { socket.joined = false; });
  });
  connection.onclose(() => {
    if (active === socket) { socket.joined = false; setStatus('lost'); }
  });

  active = socket;
  try {
    await connection.start();
    await connection.invoke('JoinRoom', options.roomCode);
    socket.joined = true;
    setStatus('connected');
  } catch (error) {
    await disposeSocket(socket);
    setStatus('lost');
    throw error;
  }
}

export async function invokeRoom(method: string, ...args: unknown[]): Promise<unknown> {
  const socket = active;
  if (!socket || !socket.joined || socket.connection.state !== HubConnectionState.Connected) {
    throw new Error('socket-not-connected');
  }
  return socket.connection.invoke(method, ...args);
}

export function isRoomSocketLive(): boolean {
  return Boolean(active?.joined && active.connection.state === HubConnectionState.Connected);
}

/** Unmount-safe release: a route change into gameplay reuses the connection. */
export function releaseRoomSocket(): void {
  if (stopTimer !== null) return;
  stopTimer = window.setTimeout(() => {
    stopTimer = null;
    void disposeActive();
  }, 250);
}

/** Intentional departure or sign-out. */
export function stopRoomSocket(): void {
  if (stopTimer !== null) { window.clearTimeout(stopTimer); stopTimer = null; }
  void disposeActive();
}
