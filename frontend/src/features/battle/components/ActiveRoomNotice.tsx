import { useState } from 'react';
import { Link } from 'react-router-dom';
import { normalizeApiError } from '@/shared/api/apiError';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { battleApi, friendlyBattleError } from '../api/battle.api';
import { BattleDialog } from './BattleDialog';
import type { ActiveRoom } from '../types/battle.types';
import styles from '../styles/Battle.module.css';

/**
 * Shared active-room state for Battle Hub, Room Browser, Create Room and
 * Join dialogs. Never implies the room is closed: only the backend lifecycle
 * releases participation.
 */
export function ActiveRoomNotice({ active, onChanged, variant = 'card', allowLeave = true }: {
  active: ActiveRoom;
  onChanged?: () => void;
  variant?: 'card' | 'blocker';
  allowLeave?: boolean;
}) {
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const live = Boolean(active.matchId) || active.roomStatus === 'Playing';
  const canLeave = allowLeave && !live && active.roomId != null;

  const leave = async () => {
    if (active.roomId == null || busy) return;
    setBusy(true);
    setError(null);
    try {
      await battleApi.leave(active.roomId);
      setLeaveOpen(false);
      onChanged?.();
    } catch (leaveError) {
      setError(friendlyBattleError(normalizeApiError(leaveError).message, 'You could not leave this room right now. Please retry.'));
    } finally {
      setBusy(false);
    }
  };

  return <section
    className={variant === 'blocker' ? styles.activeRoomBlocker : styles.activeRoomCard}
    data-live={live}
    aria-labelledby={`active-room-title-${active.roomId ?? 'none'}`}>
    <span className={styles.activeRoomIcon}><WorkspaceIcon name={live ? 'swords' : 'door'} size={22} /></span>
    <div className={styles.activeRoomBody}>
      <p className={styles.eyebrow}>{live ? 'BATTLE IN PROGRESS' : 'CURRENT ROOM'}</p>
      <h2 id={`active-room-title-${active.roomId ?? 'none'}`}>{live ? 'Battle in progress!' : "You're already in a room"}</h2>
      <p>{live
        ? "You're already playing in another room. Resume that battle instead of starting a new one."
        : 'Leave your current room before creating or joining another one.'}</p>

      <div className={styles.activeRoomMeta}>
        <strong>{active.roomTitle?.trim() || `Room #${active.roomId}`}</strong>
        {active.quizSetTitle?.trim() && <span><WorkspaceIcon name="book" size={14} />{active.quizSetTitle}</span>}
        {active.roomCode && <span><WorkspaceIcon name="door" size={14} />Code {active.roomCode}</span>}
        <span><WorkspaceIcon name="users" size={14} />{active.roomStatus}{active.playerCount > 0 ? ` · ${active.playerCount} player${active.playerCount === 1 ? '' : 's'}` : ''}</span>
        {active.isHost && <span><WorkspaceIcon name="crown" size={14} />You are the host</span>}
      </div>

      {active.conflictingRoomIds.length > 0 && <p className={styles.activeRoomWarning} role="status">
        <WorkspaceIcon name="info" size={15} />
        This account is also attached to {active.conflictingRoomIds.length} other active room{active.conflictingRoomIds.length === 1 ? '' : 's'} ({active.conflictingRoomIds.map(id => `#${id}`).join(', ')}). Nothing was deleted automatically; the server will keep rejecting conflicting actions until those rooms are reconciled.
      </p>}

      {error && <p className={styles.fieldError} role="alert">{error}</p>}
    </div>

    <div className={styles.activeRoomActions}>
      {active.resumePath && <Link className={styles.primaryAction} to={active.resumePath}>
        {live ? 'Resume battle' : 'Return to room'}<WorkspaceIcon name="arrow" size={18} />
      </Link>}
      {canLeave && <button type="button" className={styles.secondaryAction} onClick={() => setLeaveOpen(true)}>
        Leave current room
      </button>}
      {live && <p className={styles.activeRoomHint}>Your seat stays saved while the battle is live. Leaving the room is blocked during a match.</p>}
    </div>

    {leaveOpen && <BattleDialog title="Leave your current room?" busy={busy} onClose={() => setLeaveOpen(false)}
      footer={<>
        <button type="button" className={styles.secondaryAction} disabled={busy} onClick={() => setLeaveOpen(false)}>Stay</button>
        <button type="button" className={styles.dangerAction} disabled={busy} onClick={() => void leave()}>
          {busy ? 'Leaving…' : 'Leave room'}
        </button>
      </>}>
      <p className={styles.dialogCopy}>Your seat is removed from this lobby and you can create or join another room afterwards. Finished match history stays in your profile.</p>
      {error && <p className={styles.fieldError} role="alert">{error}</p>}
    </BattleDialog>}
  </section>;
}
