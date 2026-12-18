import type { LeaderboardEntry } from '../types/battle.types';
import { BattleAvatar } from './BattleAvatar';
import styles from '../styles/Battle.module.css';

export function Leaderboard({ entries, meId, title = 'Live standings', limit }: { entries: LeaderboardEntry[]; meId: number; title?: string; limit?: number }) {
  const rows = typeof limit === 'number' ? entries.slice(0, limit) : entries;
  return <section className={styles.leaderboard} aria-label={title}>
    <div className={styles.leaderboardHead}><h2>{title}</h2><span>{entries.length} player{entries.length === 1 ? '' : 's'}</span></div>
    {entries.length === 0
      ? <p className={styles.leaderboardEmpty}>Standings appear when the battle begins.</p>
      : <ol className={styles.leaderboardList}>
        {rows.map(entry => <li key={entry.userId} className={styles.leaderboardRow} data-you={entry.userId === meId}>
          <span className={styles.rankBadge} data-rank={entry.rank}>{entry.rank}</span>
          <BattleAvatar name={entry.username} url={entry.avatarUrl} size={36} tone={entry.rank === 1 ? 'mint' : 'violet'} />
          <span className={styles.leaderboardName}>
            <strong>{entry.username}{entry.userId === meId ? ' (You)' : ''}</strong>
            <span className={styles.connection} data-status={entry.connectionStatus}>{entry.connectionStatus === 'Online' ? 'Online' : entry.connectionStatus === 'Reconnecting' ? 'Reconnecting' : 'Offline'}</span>
          </span>
          <strong className={styles.leaderboardPoints}>{entry.points.toLocaleString()}</strong>
        </li>)}
      </ol>}
  </section>;
}
