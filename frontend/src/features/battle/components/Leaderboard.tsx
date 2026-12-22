import { useTranslation } from 'react-i18next';
import type { LeaderboardEntry } from '../types/battle.types';
import { BattleAvatar } from './BattleAvatar';
import { connectionStatusLabel, localeCode } from '../utils/battleFormat';
import styles from '../styles/Battle.module.css';

export function Leaderboard({ entries, meId, title, limit }: { entries: LeaderboardEntry[]; meId: number; title?: string; limit?: number }) {
  const { t } = useTranslation();
  const heading = title ? t(title) : t('Live standings');
  const rows = typeof limit === 'number' ? entries.slice(0, limit) : entries;
  return <section className={styles.leaderboard} aria-label={heading}>
    <div className={styles.leaderboardHead}><h2>{heading}</h2><span>{t('battle.playerCount', { count: entries.length })}</span></div>
    {entries.length === 0
      ? <p className={styles.leaderboardEmpty}>{t('Standings appear when the battle begins.')}</p>
      : <ol className={styles.leaderboardList}>
        {rows.map(entry => <li key={entry.userId} className={styles.leaderboardRow} data-you={entry.userId === meId}>
          <span className={styles.rankBadge} data-rank={entry.rank}>{entry.rank}</span>
          <BattleAvatar name={entry.username} url={entry.avatarUrl} size={36} tone={entry.rank === 1 ? 'mint' : 'violet'} />
          <span className={styles.leaderboardName}>
            <strong>{entry.username}{entry.userId === meId ? ` ${t('(You)')}` : ''}</strong>
            <span className={styles.connection} data-status={entry.connectionStatus}>{connectionStatusLabel(entry.connectionStatus)}</span>
          </span>
          <strong className={styles.leaderboardPoints}>{entry.points.toLocaleString(localeCode())}</strong>
        </li>)}
      </ol>}
  </section>;
}
