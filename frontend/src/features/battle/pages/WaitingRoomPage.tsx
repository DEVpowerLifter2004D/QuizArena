import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { normalizeApiError } from '@/shared/api/apiError';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { useAppSelector } from '@/features/auth/store/hooks';
import { useResource } from '@/shared/hooks/useResource';
import { battleApi, friendlyBattleError } from '../api/battle.api';
import { BattleAvatar } from '../components/BattleAvatar';
import { BattleDialog } from '../components/BattleDialog';
import { QuizPickerPanel, useQuizPicker } from '../components/QuizPicker';
import { RoomChat } from '../components/RoomChat';
import { useRoomSocket } from '../hooks/useRoomSocket';
import { invokeRoom, stopRoomSocket } from '../realtime/roomSocket';
import { connectionStatusLabel, quizLabel, roomStatusLabel } from '../utils/battleFormat';
import type { ActiveRoom, BattlePlayer, BattleRoom, ChatMessage, RoomSnapshot } from '../types/battle.types';
import styles from '../styles/Battle.module.css';

type PendingAction = { kind: 'leave' } | { kind: 'kick'; player: BattlePlayer } | { kind: 'transfer'; player: BattlePlayer };

/** Merge authoritative room payloads without letting an incomplete incremental
 *  event erase the selected quiz title the room already has. */
function mergeRoom(previous: BattleRoom | null, next: BattleRoom): BattleRoom {
  if (!previous || previous.id !== next.id) return next;
  const sameQuiz = next.quizSetId === previous.quizSetId;
  return {
    ...previous,
    ...next,
    quizSetTitle: next.quizSetTitle ?? (sameQuiz ? previous.quizSetTitle : null),
    players: Array.isArray(next.players) ? next.players : previous.players,
  };
}

function roomQuizLabel(room: BattleRoom): string {
  return quizLabel(room.quizSetId, room.quizSetTitle);
}

export function WaitingRoomPage() {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  const { roomId: roomIdParam } = useParams();
  const roomId = Number(roomIdParam);
  const navigate = useNavigate();
  const token = useAppSelector(state => state.auth.token);
  const userId = useAppSelector(state => state.auth.user?.id);

  const loadRoom = useCallback((signal: AbortSignal) => battleApi.room(roomId, signal), [roomId]);
  const rooms = useResource(`battle-room:${roomId}`, loadRoom);
  const [room, setRoom] = useState<BattleRoom | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [rateLimited, setRateLimited] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [kicked, setKicked] = useState(false);
  const [socketError, setSocketError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);
  const rateTimer = useRef<number | null>(null);
  const lastConfig = useRef<string | null>(null);

  useEffect(() => {
    const next = rooms.resource.data;
    if (next) setRoom(current => mergeRoom(current, next));
  }, [rooms.resource.data]);

  useEffect(() => () => { if (rateTimer.current !== null) window.clearTimeout(rateTimer.current); }, []);

  const isMember = Boolean(room && userId && room.players.some(player => player.userId === userId));
  const isHost = Boolean(room && userId === room.hostId);
  const [elsewhere, setElsewhere] = useState<ActiveRoom | null>(null);

  // Forward/back can restore a room page the user already left. Never rejoin:
  // resolve the authoritative current room and offer a return action instead.
  useEffect(() => {
    const needsLookup = rooms.resource.status === 'error'
      || (rooms.resource.status === 'success' && room !== null && !isMember);
    if (!needsLookup || !Number.isFinite(roomId)) return;
    let cancelled = false;
    battleApi.activeRoom()
      .then(next => {
        if (cancelled) return;
        setElsewhere(next.hasActiveRoom && next.roomId !== roomId ? next : null);
      })
      .catch(() => { /* unknown stays unknown: keep the safe no-rejoin state */ });
    return () => { cancelled = true; };
  }, [rooms.resource.status, room, isMember, roomId]);

  const configKey = room ? `${room.quizSetId}|${room.questionCount}|${room.timePerQuestion}` : '';

  useEffect(() => {
    if (!room || room.status !== 'Waiting' || isHost) {
      lastConfig.current = room?.status === 'Waiting' ? configKey : null;
      return;
    }
    if (lastConfig.current === null) {
      lastConfig.current = configKey;
      return;
    }
    if (lastConfig.current !== configKey) {
      lastConfig.current = configKey;
      setSettingsNotice('Room settings changed. Get ready again.');
    }
  }, [configKey, room?.status, isHost, room]);

  useEffect(() => {
    if (room?.status === 'Playing') navigate(`/battle/rooms/${room.id}/play`, { replace: true });
  }, [room?.status, room?.id, navigate]);

  const handleEvent = (event: string, payload: unknown) => {
    if (event === 'RoomUpdated' || event === 'RoomReset') {
      const next = payload as BattleRoom;
      if (next?.id === roomId) setRoom(current => mergeRoom(current, next));
      return;
    }
    if (event === 'RoomSnapshot') {
      const snapshot = payload as RoomSnapshot;
      if (snapshot?.room?.id !== roomId) return;
      setRoom(current => mergeRoom(current, snapshot.room));
      if (snapshot.phase === 'Open' || snapshot.phase === 'Closing' || snapshot.phase === 'Revealed') {
        navigate(`/battle/rooms/${roomId}/play`);
      }
      return;
    }
    if (event === 'GameStarted') {
      const next = payload as BattleRoom;
      if (next?.id === roomId) setRoom(current => mergeRoom(current, next));
      navigate(`/battle/rooms/${roomId}/play`);
      return;
    }
    if (event === 'HostChanged') {
      const next = payload as { userId: number; previousHostId?: number };
      setRoom(current => current ? {
        ...current,
        hostId: next.userId,
        players: current.players.map(player => player.userId === next.userId
          ? { ...player, isReady: true }
          : player.userId === next.previousHostId ? { ...player, isReady: false } : player),
      } : current);
      return;
    }
    if (event === 'KickedFromRoom') {
      setKicked(true);
      stopRoomSocket();
      return;
    }
    if (event === 'NewMessage') {
      const message = payload as ChatMessage;
      if (message && typeof message.message === 'string') setMessages(current => [...current.slice(-99), message]);
      return;
    }
    if (event === 'ChatRateLimited') {
      setRateLimited(true);
      if (rateTimer.current !== null) window.clearTimeout(rateTimer.current);
      rateTimer.current = window.setTimeout(() => setRateLimited(false), 3500);
      return;
    }
    if (event === 'PlayerConnectionChanged') {
      const change = payload as { userId: number; status: string };
      setRoom(current => current ? { ...current, players: current.players.map(player => player.userId === change.userId ? { ...player, connectionStatus: change.status } : player) } : current);
    }
  };

  const socketStatus = useRoomSocket({
    roomId: Number.isFinite(roomId) ? roomId : null,
    roomCode: room?.roomCode ?? null,
    token,
    userId: userId ?? null,
    enabled: isMember && room?.status !== 'Playing',
    onEvent: handleEvent,
    onError: error => {
      const message = error instanceof Error ? error.message : '';
      setSocketError(message.includes('NotRoomMember') || message.includes('Unauthorized')
        ? 'You are not a member of this room.'
        : 'Live updates could not connect. You can still refresh the room.');
    },
  });

  const refresh = () => { setNotice(null); rooms.retry(); };

  const toggleReady = async () => {
    if (!room || !userId) return;
    const me = room.players.find(player => player.userId === userId);
    setBusy('ready');
    setNotice(null);
    try {
      const next = await battleApi.ready(room.id, !me?.isReady);
      setRoom(current => mergeRoom(current, next));
    } catch (error) {
      setNotice(friendlyBattleError(normalizeApiError(error).message, 'Ready status could not be updated.'));
    } finally {
      setBusy(null);
    }
  };

  const startBattle = async () => {
    if (!room || !isHost) return;
    setBusy('start');
    setNotice(null);
    try {
      await battleApi.start(room.id);
      navigate(`/battle/rooms/${room.id}/play`);
    } catch (error) {
      setNotice(friendlyBattleError(normalizeApiError(error).message, 'The battle could not start. Make sure everyone is ready.'));
      rooms.retry();
    } finally {
      setBusy(null);
    }
  };

  const copyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setNotice(t('Room code: {{code}}', { code: room.roomCode }));
    }
  };

  const confirmPending = async () => {
    if (!room || !pending) return;
    setBusy('pending');
    setNotice(null);
    try {
      if (pending.kind === 'leave') {
        await battleApi.leave(room.id);
        stopRoomSocket();
        navigate('/battle/rooms');
        return;
      }
      if (pending.kind === 'kick') {
        await battleApi.kick(room.id, pending.player.userId);
        setRoom(current => current ? { ...current, players: current.players.filter(player => player.userId !== pending.player.userId) } : current);
      }
      if (pending.kind === 'transfer') {
        const next = await battleApi.transferHost(room.id, pending.player.userId);
        setRoom(current => mergeRoom(current, next));
      }
      setPending(null);
    } catch (error) {
      setNotice(friendlyBattleError(normalizeApiError(error).message, 'That action could not be completed.'));
    } finally {
      setBusy(null);
    }
  };

  const resetRoom = async () => {
    if (!room) return;
    setBusy('reset');
    setNotice(null);
    try {
      await battleApi.reset(room.id);
    } catch (error) {
      setNotice(friendlyBattleError(normalizeApiError(error).message, 'The room could not be prepared for a rematch.'));
    } finally {
      setBusy(null);
    }
  };

  const sendChat = async (message: string) => {
    if (!room) return false;
    try {
      await invokeRoom('SendMessage', room.roomCode, message);
      return true;
    } catch {
      setNotice('Chat is not connected right now. Reconnecting should restore it shortly.');
      return false;
    }
  };

  if (!Number.isFinite(roomId)) return <RoomLoadError message="That room link is not valid." />;
  if (rooms.resource.status === 'loading') return <div className={styles.page}><div className={styles.loadingState} role="status"><span className={styles.spinner} />{t('Opening the room…')}</div></div>;
  if (rooms.resource.status === 'error') return <div className={styles.page}><div className={styles.emptyState} role="alert">
    <span className={styles.emptyIcon}><WorkspaceIcon name={elsewhere ? 'door' : 'lock'} size={26} /></span>
    <strong>{elsewhere ? t("You're already in another room") : t('This room could not be opened')}</strong>
    <p>{elsewhere
      ? t('You are currently active in {{room}}. An old room link never rejoins it automatically.', { room: elsewhere.roomTitle?.trim() || t('battle.roomNumber', { id: elsewhere.roomId }) })
      : localize(rooms.resource.error)}</p>
    <div className={styles.headerActions}>
      {elsewhere?.resumePath && <Link className={styles.primaryAction} to={elsewhere.resumePath}>{t('Return to current room')}</Link>}
      <button type="button" className={styles.secondaryAction} onClick={refresh}>{t('Try again')}</button>
      <Link className={styles.secondaryAction} to="/battle/rooms">{t('Back to rooms')}</Link>
    </div>
  </div></div>;
  if (!room) return <RoomLoadError message="This room could not be found." />;

  if (kicked) return <div className={styles.page}><div className={styles.emptyState} role="alert">
    <span className={styles.emptyIcon}><WorkspaceIcon name="door" size={26} /></span>
    <strong>{t('You were removed from this room')}</strong>
    <p>{t('The host ended your place in the lobby. Your learning progress is untouched.')}</p>
    <Link className={styles.primaryAction} to="/battle/rooms">{t('Back to rooms')}</Link>
  </div></div>;

  if (!isMember) return <div className={styles.page}><div className={styles.emptyState} role="alert">
    <span className={styles.emptyIcon}><WorkspaceIcon name="lock" size={26} /></span>
    <strong>{t('You are not in this room')}</strong>
    <p>{elsewhere
      ? t('This account is currently active in {{room}}.', { room: elsewhere.roomTitle?.trim() || t('battle.roomNumber', { id: elsewhere.roomId }) })
      : t('Join with the room code, or open a public room from the browser.')}</p>
    <div className={styles.headerActions}>
      {elsewhere?.resumePath && <Link className={styles.primaryAction} to={elsewhere.resumePath}>{t('Return to current room')}</Link>}
      <Link className={elsewhere ? styles.secondaryAction : styles.primaryAction} to="/battle/rooms">{t('Find a room')}</Link>
      <Link className={styles.secondaryAction} to="/battle">{t('Battle Arena')}</Link>
    </div>
  </div></div>;

  const me = room.players.find(player => player.userId === userId);
  const everyoneReady = room.players.length > 0
    && room.players.every(player => player.userId === room.hostId || player.isReady);
  const canStart = isHost && everyoneReady && room.status === 'Waiting' && !busy;
  const canChat = socketStatus === 'connected';

  return <div className={styles.waitingPage}>
    <header className={styles.roomHeader}>
      <div className={styles.roomHeaderMain}>
        <Link className={styles.backLink} to="/battle/rooms"><WorkspaceIcon name="arrow" size={17} />{t('All rooms')}</Link>
        <div className={styles.roomTitleRow}>
          <h1>{room.title}</h1>
          <span className={styles.roomStatus} data-status={room.status}>{room.status === 'Waiting' ? t('Waiting for players') : room.status === 'Finished' ? t('Match finished') : room.status === 'Aborted' ? t('Interrupted') : roomStatusLabel(room.status)}</span>
        </div>
        <p className={styles.roomHeaderMeta}>
          <span><WorkspaceIcon name="book" size={15} />{roomQuizLabel(room)}</span>
          <span><WorkspaceIcon name={room.isPublic ? 'users' : 'lock'} size={15} />{room.isPublic ? t('Public room') : t('Private room')}</span>
          <span><WorkspaceIcon name="clock" size={15} />{t('battle.secondsPerQuestion', { seconds: room.timePerQuestion })}</span>
        </p>
      </div>
      <div className={styles.roomCodeBlock}>
        <span>{t('Room code')}</span>
        <strong>{room.roomCode}</strong>
        <button type="button" className={styles.secondaryAction} onClick={() => void copyCode()}>
          <WorkspaceIcon name={copied ? 'check' : 'copy'} size={17} />{copied ? t('Copied') : t('Copy code')}
        </button>
      </div>
    </header>

    <div className={styles.connectionStrip} data-status={socketStatus}>
      <span className={styles.connectionDot} />
      {socketStatus === 'connected' ? t('Live updates on') : socketStatus === 'connecting' ? t('Connecting to the room…') : socketStatus === 'reconnecting' ? t('Reconnecting to the room…') : t('Live updates offline')}
      <span className={styles.playerCounter}><WorkspaceIcon name="users" size={16} />{room.players.length} / {room.maxPlayers}</span>
    </div>

    {notice && <div className={styles.errorNotice} role="alert"><WorkspaceIcon name="info" size={18} /><span>{localize(notice)}</span><button type="button" onClick={() => setNotice(null)} aria-label={t('Dismiss')}><WorkspaceIcon name="close" size={16} /></button></div>}
    {settingsNotice && <div className={styles.warningNotice} role="status"><WorkspaceIcon name="info" size={18} /><span>{localize(settingsNotice)}</span><button type="button" onClick={() => setSettingsNotice(null)} aria-label={t('Dismiss')}><WorkspaceIcon name="close" size={16} /></button></div>}
    {socketError && <div className={styles.warningNotice} role="status"><WorkspaceIcon name="info" size={18} /><span>{localize(socketError)}</span></div>}

    {room.status === 'Finished' && <section className={styles.finishedPanel}>
      <span className={styles.panelIcon}><WorkspaceIcon name="trophy" size={22} /></span>
      <div><h2>{t('The match has ended')}</h2><p>{t('See the final standings and your answer review.')} {isHost ? t('Prepare a rematch when everyone is ready.') : t('The host can prepare a rematch.')}</p></div>
      <div className={styles.headerActions}>
        <Link className={styles.primaryAction} to={`/battle/rooms/${room.id}/results`}>{t('View results')}</Link>
        {isHost && <button type="button" className={styles.secondaryAction} disabled={busy === 'reset'} onClick={() => void resetRoom()}>{busy === 'reset' ? t('Preparing…') : t('Prepare rematch')}</button>}
      </div>
    </section>}

    {room.status === 'Aborted' && <section className={styles.finishedPanel} data-tone="coral">
      <span className={styles.panelIcon}><WorkspaceIcon name="info" size={22} /></span>
      <div><h2>{t('The battle was interrupted')}</h2><p>{t('The server could not keep this match running. No result was fabricated.')} {isHost ? t('You can prepare the room for a new match.') : t('The host can prepare the room for a new match.')}</p></div>
      <div className={styles.headerActions}>
        {isHost && <button type="button" className={styles.primaryAction} disabled={busy === 'reset'} onClick={() => void resetRoom()}>{busy === 'reset' ? t('Preparing…') : t('Prepare new match')}</button>}
        <Link className={styles.secondaryAction} to="/battle/rooms">{t('Back to rooms')}</Link>
      </div>
    </section>}

    {room.status === 'Waiting' && <>
      <div className={styles.lobbyGrid}>
        <section className={styles.rosterPanel} aria-labelledby="players-title">
          <div className={styles.panelHeading}>
            <span className={styles.panelIcon}><WorkspaceIcon name="users" size={18} /></span>
            <div><h2 id="players-title">{t('Players')}</h2><p>{everyoneReady ? t('Everyone is ready.') : t('The host is always ready. Other players ready up before the start.')}</p></div>
          </div>
          <ul className={styles.rosterList}>
            {room.players.map(player => {
              const playerIsHost = player.userId === room.hostId;
              return <li key={player.userId} className={styles.rosterRow} data-you={player.userId === userId}>
                <BattleAvatar name={player.username} url={player.avatarUrl} size={44} tone={playerIsHost ? 'mint' : 'violet'} />
                <div className={styles.rosterIdentity}>
                  <strong>{player.username}{player.userId === userId ? ` ${t('(You)')}` : ''}</strong>
                  <span>
                    {playerIsHost && <em className={styles.hostTag}><WorkspaceIcon name="crown" size={13} />{t('Host')}</em>}
                    <span className={styles.connection} data-status={player.connectionStatus}>{connectionStatusLabel(player.connectionStatus)}</span>
                  </span>
                </div>
                <span className={styles.readyBadge} data-ready={playerIsHost || player.isReady}>{playerIsHost || player.isReady ? t('Ready') : t('Not ready')}</span>
                {isHost && !playerIsHost && <div className={styles.rosterActions}>
                  <button type="button" className={styles.miniAction} onClick={() => setPending({ kind: 'transfer', player })}>{t('Transfer host')}</button>
                  <button type="button" className={styles.miniDanger} onClick={() => setPending({ kind: 'kick', player })}>{t('Remove')}</button>
                </div>}
              </li>;
            })}
          </ul>

          <div className={styles.lobbyActions}>
            {isHost
              ? <button type="button" className={styles.primaryAction} disabled={!canStart} onClick={() => void startBattle()}>
                {busy === 'start' ? t('Starting…') : <><WorkspaceIcon name="play" size={18} />{t('Start battle')}</>}
              </button>
              : <button type="button" className={me?.isReady ? styles.secondaryAction : styles.primaryAction} disabled={busy === 'ready'} onClick={() => void toggleReady()}>
                {busy === 'ready' ? t('Saving…') : me?.isReady ? t('Mark as not ready') : t("I'm ready")}
              </button>}
            <button type="button" className={styles.textAction} onClick={() => setPending({ kind: 'leave' })}>{t('Leave room')}</button>
          </div>
          {isHost && !everyoneReady && <p className={styles.fieldHint}>{t('Every other player must be ready before the battle can start. The host is always ready.')}</p>}
        </section>

        <section className={styles.settingsPanel} aria-labelledby="room-settings-title">
          <div className={styles.panelHeading}>
            <span className={styles.panelIcon}><WorkspaceIcon name="settings" size={18} /></span>
            <div><h2 id="room-settings-title">{t('Room settings')}</h2><p>{t('Only the host can change these.')}</p></div>
          </div>
          <dl className={styles.summaryList}>
            <div><dt>{t('Quiz')}</dt><dd>{roomQuizLabel(room)}</dd></div>
            <div><dt>{t('Questions')}</dt><dd>{room.questionCount}</dd></div>
            <div><dt>{t('Per question')}</dt><dd>{t('battle.secondsShort', { count: room.timePerQuestion })}</dd></div>
            <div><dt>{t('Capacity')}</dt><dd>{t('battle.playerCount', { count: room.maxPlayers })}</dd></div>
            <div><dt>{t('Visibility')}</dt><dd>{room.isPublic ? t('Public') : t('Private code')}</dd></div>
          </dl>
          {isHost && <button type="button" className={styles.secondaryAction} onClick={() => setSettingsOpen(true)}>{t('Edit settings & quiz')}</button>}
        </section>

        <RoomChat messages={messages} players={room.players} onSend={sendChat} disabled={!canChat} rateLimited={rateLimited} />
      </div>
    </>}

    {pending && <BattleDialog
      title={pending.kind === 'leave' ? t('Leave this room?') : pending.kind === 'kick' ? t('battle.removePlayerTitle', { name: pending.player.username }) : t('battle.makeHostTitle', { name: pending.player.username })}
      busy={busy === 'pending'}
      onClose={() => setPending(null)}
      footer={<>
        <button type="button" className={styles.secondaryAction} disabled={busy === 'pending'} onClick={() => setPending(null)}>{t('Cancel')}</button>
        <button type="button" className={pending.kind === 'transfer' ? styles.primaryAction : styles.dangerAction} disabled={busy === 'pending'} onClick={() => void confirmPending()}>
          {busy === 'pending' ? t('Working…') : pending.kind === 'leave' ? t('Leave room') : pending.kind === 'kick' ? t('Remove player') : t('Transfer host')}
        </button>
      </>}>
      <p className={styles.dialogCopy}>
        {pending.kind === 'leave' && t('Your seat in this lobby will be removed. Any history from finished matches stays in your profile.')}
        {pending.kind === 'kick' && t('They will be removed from the lobby immediately. This only affects this room.')}
        {pending.kind === 'transfer' && t('You will become a regular player and they will control settings, removal and the start of the battle.')}
      </p>
    </BattleDialog>}

    {settingsOpen && <SettingsDialog room={room} onClose={() => setSettingsOpen(false)} onSaved={next => { setRoom(current => mergeRoom(current, next)); setSettingsOpen(false); }} />}
  </div>;
}

function SettingsDialog({ room, onClose, onSaved }: { room: BattleRoom; onClose: () => void; onSaved: (room: BattleRoom) => void }) {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  const picker = useQuizPicker(room.quizSetId);
  const { selectedId, selectedQuiz, approved, detail } = picker;
  const [count, setCount] = useState(room.questionCount);
  const [time, setTime] = useState(room.timePerQuestion);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedTitle = selectedQuiz?.title
    ?? (selectedId === room.quizSetId ? room.quizSetTitle : null)
    ?? (selectedId ? t('battle.quizNumber', { id: selectedId }) : t('Choose a quiz'));
  const approvedKnown = detail.resource.status === 'success' && approved !== null;
  const countValid = count >= 5 && count <= 50 && approvedKnown && count <= (approved ?? 0);
  const timeValid = time >= 10 && time <= 60;
  const canSave = !busy && selectedId !== null && approvedKnown && countValid && timeValid;

  const save = async () => {
    if (!canSave || selectedId === null) return;
    setBusy(true);
    setError(null);
    try {
      const next = await battleApi.updateSettings(room.id, {
        quizSetId: selectedId,
        questionCount: count,
        timePerQuestion: time,
      });
      onSaved(next);
    } catch (saveError) {
      setError(friendlyBattleError(normalizeApiError(saveError).message, 'The settings could not be saved. The previous configuration is unchanged.'));
    } finally {
      setBusy(false);
    }
  };

  return <BattleDialog title={t('Edit room settings')} busy={busy} onClose={onClose} wide
    footer={<>
      <button type="button" className={styles.secondaryAction} disabled={busy} onClick={onClose}>{t('Cancel')}</button>
      <button type="button" className={styles.primaryAction} disabled={!canSave} onClick={() => void save()}>{busy ? t('Saving…') : t('Save changes')}</button>
    </>}>
    <div className={styles.settingsCurrentQuiz}>
      <span className={styles.selectedBadge}>{t('Current quiz')}</span>
      <strong>{room.quizSetTitle?.trim() || (room.quizSetId ? t('battle.quizNumber', { id: room.quizSetId }) : t('Not set'))}</strong>
      <p className={styles.fieldHint}>{t('The room code, members and host stay the same. Only the next match uses the new configuration.')}</p>
    </div>

    <div className={styles.panelHeading}>
      <span className={styles.panelIcon}><WorkspaceIcon name="book" size={18} /></span>
      <div><h2>{t('Change quiz')}</h2><p>{t('Only approved questions can be used. Your own quizzes and public quizzes are eligible.')}</p></div>
    </div>

    <QuizPickerPanel picker={picker} />

    {selectedId !== null && detail.resource.status === 'loading' && <div className={styles.loadingState} role="status"><span className={styles.spinner} />{t('Checking approved questions…')}</div>}
    {selectedId !== null && detail.resource.status === 'error' && <div className={styles.inlineError} role="alert">
      <span>{selectedId === room.quizSetId
        ? t('This quiz is not available to your account. Choose one of your quizzes or a public quiz. ({{error}})', { error: localize(detail.resource.error ?? '') })
        : t('Approved question counts could not be loaded for this quiz. ({{error}})', { error: localize(detail.resource.error ?? '') })}</span>
      <button type="button" onClick={detail.retry}>{t('Retry')}</button>
    </div>}

    {approvedKnown && <p className={styles.fieldHint}>
      <strong>{selectedTitle}</strong> · {t('battle.approvedCount', { count: approved ?? 0 })}.
      {selectedId === room.quizSetId ? ` ${t('This is the quiz currently assigned to the room.')}` : ` ${t('Saving replaces the quiz for the next match.')}`}
    </p>}

    <div className={styles.fieldRow}>
      <label className={styles.field}>
        <span>{t('Questions')}</span>
        <input type="number" min={5} max={50} value={count} onChange={event => setCount(Number(event.target.value))} />
        <small>{approved !== null ? t('battle.questionsAvailable', { available: approved }) : '5–50'}</small>
      </label>
      <label className={styles.field}>
        <span>{t('Seconds per question')}</span>
        <input type="number" min={10} max={60} step={5} value={time} onChange={event => setTime(Number(event.target.value))} />
        <small>10–60</small>
      </label>
    </div>

    {approvedKnown && count > approved && <p className={styles.fieldError}>{t('battle.lowerCount', { count: approved ?? 0 })}</p>}
    {!approvedKnown && selectedId !== null && detail.resource.status === 'success' && <p className={styles.fieldError}>{t('This quiz has no approved questions yet. Choose another quiz.')}</p>}
    {error && <p className={styles.fieldError} role="alert">{localize(error)}</p>}
  </BattleDialog>;
}

function RoomLoadError({ message }: { message: string }) {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  return <div className={styles.page}><div className={styles.emptyState}>
    <span className={styles.emptyIcon}><WorkspaceIcon name="lock" size={26} /></span>
    <strong>{t('Room unavailable')}</strong>
    <p>{localize(message)}</p>
    <Link className={styles.primaryAction} to="/battle/rooms">{t('Back to rooms')}</Link>
  </div></div>;
}
