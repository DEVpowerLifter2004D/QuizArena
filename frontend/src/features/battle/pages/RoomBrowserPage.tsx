import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
import { Link, useNavigate } from 'react-router-dom';
import { normalizeApiError } from '@/shared/api/apiError';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { useAppSelector } from '@/features/auth/store/hooks';
import { useResource } from '@/shared/hooks/useResource';
import { activeRoomFromError, battleApi, friendlyBattleError } from '../api/battle.api';
import { ActiveRoomNotice } from '../components/ActiveRoomNotice';
import { BattleAvatar } from '../components/BattleAvatar';
import { BattleDialog } from '../components/BattleDialog';
import { useActiveRoom } from '../hooks/useActiveRoom';
import { normalizeRoomCode, quizLabel, roomStatusLabel } from '../utils/battleFormat';
import type { ActiveRoom, BattleRoom } from '../types/battle.types';
import styles from '../styles/Battle.module.css';

export function RoomBrowserPage() {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  const navigate = useNavigate();
  const userId = useAppSelector(state => state.auth.user?.id);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [busyRoom, setBusyRoom] = useState<number | null>(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const [conflict, setConflict] = useState<ActiveRoom | null>(null);

  const loadRooms = useCallback((signal: AbortSignal) => battleApi.openRooms(signal), []);
  const rooms = useResource('open-rooms', loadRooms);
  const data = rooms.resource.data ?? [];

  const active = useActiveRoom();
  const activeRoom = active.resource.data?.hasActiveRoom ? active.resource.data : null;
  const shownActive = activeRoom ?? conflict;

  // A failed check is NOT "no active room": keep Create/Join locked until the
  // server answers. Browsing stays available.
  const checkFailed = active.resource.status === 'error';
  const membershipLocked = shownActive !== null;
  const createBlocked = membershipLocked || checkFailed;
  const blockedHint = t('Return to or leave your current room first');

  const refreshParticipation = () => {
    setConflict(null);
    active.refresh();
    rooms.retry();
  };

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return data;
    return data.filter(room => [room.title, room.quizSetTitle, room.hostUsername].some(value => (value ?? '').toLowerCase().includes(needle)));
  }, [data, query]);

  const enterRoom = async (room: BattleRoom) => {
    if (!userId) return;
    if (shownActive && shownActive.roomId !== room.id) return;

    if (room.players.some(player => player.userId === userId) || room.hostId === userId) {
      navigate(`/battle/rooms/${room.id}`);
      return;
    }

    if (createBlocked) return;

    setBusyRoom(room.id);
    setNotice(null);
    try {
      const joined = await battleApi.join(room.roomCode);
      navigate(`/battle/rooms/${joined.id}`);
    } catch (error) {
      const blocked = activeRoomFromError(error);
      if (blocked) {
        setConflict(blocked);
        active.refresh();
      } else {
        setNotice(friendlyBattleError(normalizeApiError(error).message, 'This room could not be joined. It may have filled up or started.'));
      }
      rooms.retry();
    } finally {
      setBusyRoom(null);
    }
  };

  const openCreate = () => {
    if (createBlocked) return;
    navigate('/battle/rooms/create');
  };

  return <div className={styles.page}>
    <header className={styles.pageHeader}>
      <div>
        <p className={styles.eyebrow}>{t('ROOM BATTLE')}</p>
        <h1>{t('Find your next match')}</h1>
        <p className={styles.pageLead}>{t('Join an open room, or bring your own crew with a private code.')}</p>
      </div>
      <div className={styles.headerActions}>
        <button type="button" className={styles.secondaryAction} disabled={createBlocked}
          title={createBlocked ? blockedHint : undefined}
          onClick={() => { if (!createBlocked) setJoinOpen(true); }}>
          <WorkspaceIcon name="door" size={18} />{t('Join by code')}
        </button>
        <button type="button" className={styles.primaryAction} disabled={createBlocked}
          title={createBlocked ? blockedHint : undefined}
          onClick={openCreate}>
          <WorkspaceIcon name="plus" size={18} />{t('Create room')}
        </button>
      </div>
    </header>

    {shownActive && <ActiveRoomNotice active={shownActive} onChanged={refreshParticipation} />}

    {checkFailed && !shownActive && <div className={styles.errorNotice} role="alert">
      <WorkspaceIcon name="info" size={18} />
      <span>{t('Your current room status could not be checked. Create and Join stay locked until the server confirms you are free.')}</span>
      <button type="button" className={styles.secondaryAction} onClick={active.refresh}>{t('Retry')}</button>
    </div>}

    <div className={styles.browserToolbar}>
      <label className={styles.searchField}>
        <WorkspaceIcon name="search" size={18} />
        <span className={styles.srOnly}>{t('Search rooms')}</span>
        <input value={query} onChange={event => setQuery(event.target.value)} placeholder={t('Search by room, quiz or host')} />
      </label>
      <button type="button" className={styles.iconTextAction} onClick={rooms.retry} disabled={rooms.resource.status === 'loading'}>
        <WorkspaceIcon name="refresh" size={18} />{t('Refresh')}
      </button>
    </div>

    {notice && <div className={styles.errorNotice} role="alert"><WorkspaceIcon name="info" size={18} /><span>{localize(notice)}</span><button type="button" onClick={() => setNotice(null)} aria-label={t('Dismiss')}><WorkspaceIcon name="close" size={16} /></button></div>}

    {rooms.resource.status === 'loading' && <div className={styles.loadingState} role="status"><span className={styles.spinner} />{t('Loading open rooms…')}</div>}
    {rooms.resource.status === 'error' && <div className={styles.errorState} role="alert">
      <div><strong>{t('Rooms could not be loaded')}</strong><p>{localize(rooms.resource.error)}</p></div>
      <button type="button" className={styles.secondaryAction} onClick={rooms.retry}>{t('Try again')}</button>
    </div>}

    {rooms.resource.status === 'success' && visible.length === 0 && <div className={styles.emptyState}>
      <span className={styles.emptyIcon}><WorkspaceIcon name="swords" size={26} /></span>
      <strong>{data.length === 0 ? t('No open rooms right now') : t('No rooms match your search')}</strong>
      <p>{data.length === 0 ? t('Create a room and invite friends with its code.') : t('Try a different room, quiz or host name.')}</p>
      {!createBlocked && <button type="button" className={styles.primaryAction} onClick={openCreate}>{t('Create a room')}</button>}
    </div>}

    {rooms.resource.status === 'success' && visible.length > 0 && <ul className={styles.roomGrid}>
      {visible.map(room => {
        const member = Boolean(userId && (room.players.some(player => player.userId === userId) || room.hostId === userId));
        const full = room.players.length >= room.maxPlayers;
        const host = room.players.find(player => player.userId === room.hostId);
        const isActiveRoom = shownActive?.roomId === room.id;
        const joinAllowed = !createBlocked || isActiveRoom;
        return <li key={room.id} className={styles.roomCard}>
          <div className={styles.roomCardTop}>
            <span className={styles.roomStatus} data-status={room.status}>{roomStatusLabel(room.status)}</span>
            <span className={styles.roomCode}>{room.roomCode.slice(0, 3)}·{room.roomCode.slice(3, 6)}·{room.roomCode.slice(6)}</span>
          </div>
          <h2>{room.title}</h2>
          <p className={styles.roomQuiz}><WorkspaceIcon name="book" size={15} />{quizLabel(room.quizSetId, room.quizSetTitle)}</p>
          <div className={styles.roomHost}>
            <BattleAvatar name={host?.username ?? room.hostUsername} url={host?.avatarUrl ?? null} size={30} tone="coral" />
            <span>{t('Hosted by')} <strong>{room.hostUsername}</strong></span>
          </div>
          <dl className={styles.roomFacts}>
            <div><dt><WorkspaceIcon name="users" size={15} />{t('Players')}</dt><dd>{room.players.length} / {room.maxPlayers}</dd></div>
            <div><dt><WorkspaceIcon name="book" size={15} />{t('Questions')}</dt><dd>{room.questionCount}</dd></div>
            <div><dt><WorkspaceIcon name="clock" size={15} />{t('Per question')}</dt><dd>{t('battle.secondsShort', { count: room.timePerQuestion })}</dd></div>
          </dl>
          <button type="button" className={member || isActiveRoom ? styles.secondaryAction : styles.cardAction}
            disabled={busyRoom === room.id || !joinAllowed || (!member && !isActiveRoom && full)}
            onClick={() => void enterRoom(room)}>
            {busyRoom === room.id ? t('Joining…')
              : isActiveRoom ? t('Open room')
              : membershipLocked ? t('In another room')
              : checkFailed ? t('Checking…')
              : member ? t('Open room') : full ? t('Room full') : t('Join room')}
            {(joinAllowed && (!full || member || isActiveRoom)) ? <WorkspaceIcon name="arrow" size={17} /> : null}
          </button>
        </li>;
      })}
    </ul>}

    {joinOpen && <JoinByCodeDialog onClose={() => setJoinOpen(false)} onConflict={() => { active.refresh(); rooms.retry(); }} />}
  </div>;
}

function JoinByCodeDialog({ onClose, onConflict }: { onClose: () => void; onConflict: () => void }) {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  const navigate = useNavigate();
  const userId = useAppSelector(state => state.auth.user?.id);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<ActiveRoom | null>(null);
  const normalized = normalizeRoomCode(code);

  const submit = async () => {
    if (normalized.length !== 8 || busy || conflict) return;
    setBusy(true);
    setError(null);
    try {
      const room = await battleApi.join(normalized);
      navigate(`/battle/rooms/${room.id}`);
    } catch (joinError) {
      const blocked = activeRoomFromError(joinError);
      if (blocked) {
        setConflict(blocked);
        onConflict();
        return;
      }
      // A room may already contain this account even though the join call is
      // rejected; resolve the authoritative room and move the player inside.
      try {
        const existing = await battleApi.roomByCode(normalized);
        if (userId && existing.players.some(player => player.userId === userId)) {
          navigate(`/battle/rooms/${existing.id}`);
          return;
        }
      } catch { /* fall through to the friendly join error */ }
      setError(friendlyBattleError(normalizeApiError(joinError).message, 'That room could not be joined. Check the code and try again.'));
    } finally {
      setBusy(false);
    }
  };

  return <BattleDialog title={t('Join with a room code')} busy={busy} onClose={onClose}
    footer={<>
      <button type="button" className={styles.secondaryAction} disabled={busy} onClick={onClose}>{t('Cancel')}</button>
      {conflict?.resumePath
        ? <Link className={styles.primaryAction} to={conflict.resumePath}>{t('Return to room')}</Link>
        : <button type="button" className={styles.primaryAction} disabled={busy || normalized.length !== 8} onClick={() => void submit()}>
            {busy ? t('Joining…') : t('Join room')}
          </button>}
    </>}>
    <p className={styles.dialogCopy}>{t('Ask the host for the 8-character code. Private rooms can only be joined this way.')}</p>

    {conflict ? <>
      <div className={styles.activeRoomMeta}>
        <strong>{conflict.roomTitle?.trim() || t('battle.roomNumber', { id: conflict.roomId ?? '' })}</strong>
        {conflict.roomCode && <span><WorkspaceIcon name="door" size={14} />{t('Code {{code}}', { code: conflict.roomCode ?? '' })}</span>}
        <span><WorkspaceIcon name="users" size={14} />{roomStatusLabel(conflict.roomStatus ?? '')}</span>
      </div>
      <p className={styles.fieldError} role="alert">{t("You're already in another room. Return to it or leave it before joining this one.")}</p>
    </> : <>
      <label className={styles.field}>
        <span>{t('Room code')}</span>
        <input value={code} autoFocus inputMode="text" autoComplete="off" spellCheck={false} maxLength={8}
          placeholder="ABC12345" aria-invalid={Boolean(error)}
          onChange={event => setCode(normalizeRoomCode(event.target.value))}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void submit(); } }} />
      </label>
      <p className={styles.fieldHint}>{t('battle.codeLength', { current: normalized.length, total: 8 })}</p>
      {error && <p className={styles.fieldError} role="alert">{localize(error ?? '')}</p>}
    </>}
  </BattleDialog>;
}
