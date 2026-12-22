import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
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
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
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
      <p className={styles.eyebrow}>{live ? t('BATTLE IN PROGRESS') : t('CURRENT ROOM')}</p>
      <h2 id={`active-room-title-${active.roomId ?? 'none'}`}>{live ? t('Battle in progress!') : t("You're already in a room")}</h2>
      <p>{live
        ? t("You're already playing in another room. Resume that battle instead of starting a new one.")
        : t('Leave your current room before creating or joining another one.')}</p>

      <div className={styles.activeRoomMeta}>
        <strong>{active.roomTitle?.trim() || t('battle.roomNumber', { id: active.roomId ?? '' })}</strong>
        {active.quizSetTitle?.trim() && <span><WorkspaceIcon name="book" size={14} />{active.quizSetTitle}</span>}
        {active.roomCode && <span><WorkspaceIcon name="door" size={14} />{t('Code {{code}}', { code: active.roomCode ?? '' })}</span>}
        <span><WorkspaceIcon name="users" size={14} />{t(roomStatusKey(active.roomStatus))}{active.playerCount > 0 ? ` · ${t('battle.playerCount', { count: active.playerCount })}` : ''}</span>
        {active.isHost && <span><WorkspaceIcon name="crown" size={14} />{t('You are the host')}</span>}
      </div>

      {active.conflictingRoomIds.length > 0 && <p className={styles.activeRoomWarning} role="status">
        <WorkspaceIcon name="info" size={15} />
        {t('battle.conflictingRooms', { count: active.conflictingRoomIds.length, rooms: active.conflictingRoomIds.map(id => `#${id}`).join(', ') })}
      </p>}

      {error && <p className={styles.fieldError} role="alert">{localize(error ?? '')}</p>}
    </div>

    <div className={styles.activeRoomActions}>
      {active.resumePath && <Link className={styles.primaryAction} to={active.resumePath}>
        {live ? t('Resume battle') : t('Return to room')}<WorkspaceIcon name="arrow" size={18} />
      </Link>}
      {canLeave && <button type="button" className={styles.secondaryAction} onClick={() => setLeaveOpen(true)}>
        {t('Leave current room')}
      </button>}
      {live && <p className={styles.activeRoomHint}>{t('Your seat stays saved while the battle is live. Leaving the room is blocked during a match.')}</p>}
    </div>

    {leaveOpen && <BattleDialog title={t('Leave your current room?')} busy={busy} onClose={() => setLeaveOpen(false)}
      footer={<>
        <button type="button" className={styles.secondaryAction} disabled={busy} onClick={() => setLeaveOpen(false)}>{t('Stay')}</button>
        <button type="button" className={styles.dangerAction} disabled={busy} onClick={() => void leave()}>
          {busy ? t('Leaving…') : t('Leave room')}
        </button>
      </>}>
      <p className={styles.dialogCopy}>{t('Your seat is removed from this lobby and you can create or join another room afterwards. Finished match history stays in your profile.')}</p>
      {error && <p className={styles.fieldError} role="alert">{localize(error ?? '')}</p>}
    </BattleDialog>}
  </section>;
}

function roomStatusKey(status: string | null | undefined): string {
  if (status === 'Waiting') return 'Waiting';
  if (status === 'Playing') return 'Playing';
  if (status === 'Finished') return 'Finished';
  if (status === 'Aborted') return 'Interrupted';
  return status ?? '';
}
