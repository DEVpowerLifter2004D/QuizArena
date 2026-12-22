import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import type { ChatMessage } from '../types/battle.types';
import { BattleAvatar } from './BattleAvatar';
import { chatTime } from '../utils/battleFormat';
import styles from '../styles/Battle.module.css';

export function RoomChat({ messages, players, onSend, disabled, rateLimited }: {
  messages: ChatMessage[];
  players: Array<{ userId: number; username: string; avatarUrl: string | null }>;
  onSend: (message: string) => Promise<boolean>;
  disabled?: boolean;
  rateLimited: boolean;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = logRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages.length]);

  const submit = async () => {
    const message = draft.trim();
    if (!message || sending || disabled) return;
    setSending(true);
    try {
      const sent = await onSend(message);
      if (sent) setDraft('');
    } finally {
      setSending(false);
    }
  };

  return <section className={styles.chatPanel} aria-label={t('Room chat')}>
    <div className={styles.panelHeading}>
      <span className={styles.panelIcon}><WorkspaceIcon name="chat" size={18} /></span>
      <div><h2>{t('Room chat')}</h2><p>{t('Live for everyone in this room.')}</p></div>
    </div>
    <div ref={logRef} className={styles.chatLog} role="log" aria-live="polite" aria-label={t('Chat messages')}>
      {messages.length === 0
        ? <p className={styles.chatEmpty}>{t('Say hello and get the room warmed up.')}</p>
        : messages.map((message, index) => {
          const player = players.find(entry => entry.userId === message.userId);
          return <div key={`${message.userId}:${message.timestamp}:${index}`} className={styles.chatMessage}>
            <BattleAvatar name={message.username} url={player?.avatarUrl} size={32} tone="blue" />
            <div>
              <div className={styles.chatMeta}><strong>{message.username}</strong>{message.timestamp && <time dateTime={message.timestamp}>{chatTime(message.timestamp)}</time>}</div>
              <p>{message.message}</p>
            </div>
          </div>;
        })}
    </div>
    {rateLimited && <p className={styles.chatWarning} role="status">{t("You're sending messages too quickly. Wait a moment.")}</p>}
    <form className={styles.chatForm} onSubmit={event => { event.preventDefault(); void submit(); }}>
      <label className={styles.srOnly} htmlFor="room-chat-input">{t('Message')}</label>
      <input id="room-chat-input" className={styles.chatInput} value={draft} maxLength={400} autoComplete="off"
        placeholder={disabled ? t('Chat is unavailable right now') : t('Write a message…')} disabled={disabled || sending}
        onChange={event => setDraft(event.target.value)} />
      <button type="submit" className={styles.chatSend} disabled={disabled || sending || draft.trim().length === 0} aria-label={t('Send message')}>
        <WorkspaceIcon name="send" size={19} />
      </button>
    </form>
  </section>;
}
