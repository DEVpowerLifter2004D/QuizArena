import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr';
import { API_BASE_URL } from '@/shared/config/env';

/* ── Learning notification connection ──
   One persistent, account-scoped SignalR connection for the whole authenticated
   app. It is started by LearningNotificationBridge (mounted once in AppLayout),
   not by the bell or individual pages. */

export const DUE_REVIEW_PUSHED_EVENT = 'DueReviewCountChanged';
const HUB_URL = `${API_BASE_URL}/hubs/learning-notifications`;

type PushListener = (payload: { count: number; revision: number }) => void;
type StatusListener = (connected: boolean) => void;

const pushListeners = new Set<PushListener>();
const statusListeners = new Set<StatusListener>();

let connection: HubConnection | null = null;
let ownerKey = '';
let connected = false;
let stopTimer: number | null = null;
let mounts = 0;

export function isLearningRealtimeConnected(): boolean {
  return connected && connection?.state === HubConnectionState.Connected;
}

export function onDueReviewPushed(listener: PushListener): () => void {
  pushListeners.add(listener);
  return () => { pushListeners.delete(listener); };
}

export function onRealtimeStatus(listener: StatusListener): () => void {
  statusListeners.add(listener);
  listener(isLearningRealtimeConnected());
  return () => { statusListeners.delete(listener); };
}

function setConnected(next: boolean) {
  if (connected === next) return;
  connected = next;
  statusListeners.forEach(listener => listener(next));
}

async function disposeConnection() {
  const current = connection;
  connection = null;
  ownerKey = '';
  setConnected(false);
  if (!current) return;
  current.off(DUE_REVIEW_PUSHED_EVENT);
  try { await current.stop(); } catch { /* already closed */ }
}

/**
 * Start (or reuse) the connection for the signed-in account.
 * Safe to call on every mount and in React StrictMode.
 */
export async function startLearningNotifications(token: string, userId: number): Promise<void> {
  if (stopTimer !== null) { window.clearTimeout(stopTimer); stopTimer = null; }

  const nextOwner = `${userId}:${token.slice(-16)}`;
  if (ownerKey === nextOwner && connection && connection.state !== HubConnectionState.Disconnected) return;

  await disposeConnection();
  ownerKey = nextOwner;

  const next = new HubConnectionBuilder()
    .withUrl(HUB_URL, {
      accessTokenFactory: () => token,
      withCredentials: false,
    })
    .withAutomaticReconnect([0, 2000, 5000, 10000, 20000])
    .configureLogging(LogLevel.Warning)
    .build();

  next.on(DUE_REVIEW_PUSHED_EVENT, (payload: { count?: unknown; revision?: unknown }) => {
    if (typeof payload?.count !== 'number') return;
    const revision = typeof payload.revision === 'number' ? payload.revision : Date.now();
    pushListeners.forEach(listener => listener({ count: payload.count as number, revision }));
  });
  next.onreconnecting(() => setConnected(false));
  next.onreconnected(() => { setConnected(true); void next.invoke('GetDueCount').catch(() => undefined); });
  next.onclose(() => setConnected(false));

  connection = next;
  try {
    await next.start();
    setConnected(true);
    // The server also publishes on connect; this is an extra reconciliation for
    // negotiation races and for reconnects that reuse the same connection.
    await next.invoke('GetDueCount').catch(() => undefined);
  } catch {
    setConnected(false);
  }
}

/** Released by the bridge on unmount; delayed so StrictMode remounts stay silent. */
export function releaseLearningNotifications(): void {
  if (stopTimer !== null) return;
  stopTimer = window.setTimeout(() => {
    stopTimer = null;
    void disposeConnection();
  }, 300);
}

/** Hard stop on sign-out or account change. */
export function stopLearningNotifications(): void {
  if (stopTimer !== null) { window.clearTimeout(stopTimer); stopTimer = null; }
  void disposeConnection();
}

export function retainLearningNotifications(): void {
  mounts += 1;
}

export function dropLearningNotifications(): void {
  mounts = Math.max(0, mounts - 1);
  if (mounts === 0) releaseLearningNotifications();
}
