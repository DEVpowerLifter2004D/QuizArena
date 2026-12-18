import { useEffect, useState } from 'react';
import { mediaUrl } from '@/shared/utils/mediaUrl';
import { initials } from '../utils/battleFormat';
import styles from '../styles/Battle.module.css';

export function BattleAvatar({ name, url, size = 42, tone = 'violet' }: { name: string; url?: string | null; size?: number; tone?: 'violet' | 'mint' | 'coral' | 'blue' }) {
  const src = mediaUrl(url);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [src]);
  return <span className={styles.avatar} data-tone={tone} style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size / 2.7)) }} aria-hidden="true">
    {src && !failed ? <img src={src} alt="" onError={() => setFailed(true)} /> : initials(name)}
  </span>;
}
