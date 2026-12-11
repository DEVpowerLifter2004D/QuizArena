import { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '../hooks/useGameHub';

const QUICK_EMOTES = ['👍', '🔥', 'GG', '😮', '🤡'];

type RoomChatPanelProps = {
  messages: ChatMessage[];
  onSendMessage: (text: string) => Promise<void> | void;
  rateLimited: boolean;
  title?: string;
  emptyText?: string;
};

function formatTime(timestamp: string) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function RoomChatPanel({
  messages,
  onSendMessage,
  rateLimited,
  title = 'Lobby chat',
  emptyText = 'No messages yet. Say hello!',
}: RoomChatPanelProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // jsdom (unit tests) does not implement scrollIntoView.
    if (endRef.current && typeof endRef.current.scrollIntoView === 'function') {
      endRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages.length]);

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || rateLimited) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  return (
    <section className="flex min-h-0 flex-col rounded-2xl border border-[#FF6A39]/20 bg-[#141110]/90 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.8)]">
      <div className="flex flex-none items-center justify-between border-b border-[#2a2320] px-3.5 py-2.5">
        <h2 className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#d8d0c8]">
          <span className="h-3 w-1.5 rounded-sm bg-[#ff8a3d]" /> {title}
        </h2>
        <span className={`h-1.5 w-1.5 rounded-full ${rateLimited ? 'bg-[#fbbf24]' : 'bg-[#22c55e]'}`} />
      </div>

      <div className="min-h-[120px] flex-1 space-y-2 overflow-y-auto px-3.5 py-3">
        {messages.length === 0 && (
          <p className="py-6 text-center text-xs text-[#6f6862]">{emptyText}</p>
        )}
        {messages.map((message, index) => {
          if (message.username === 'System') {
            return (
              <p key={`${message.timestamp}-${index}`} className="text-center font-mono text-[10px] text-[#6f6862]">
                {message.message}
              </p>
            );
          }
          return (
            <div key={`${message.timestamp}-${index}`} className="flex items-start gap-2 text-xs leading-snug">
              <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center overflow-hidden rounded bg-[#FF6A39]/15 text-[9px] font-black text-[#ffb37a]">
                {message.avatarUrl
                  ? <img src={message.avatarUrl} alt="" className="h-full w-full object-cover" />
                  : (message.username?.[0] || '?').toUpperCase()}
              </span>
              <p className="min-w-0 flex-1 text-[#d8d0c8]">
                <span className="mr-1.5 font-mono text-[10px] font-bold text-[#ff8a3d]">
                  {message.username}
                </span>
                <span className="break-words">{message.message}</span>
                <span className="ml-1.5 font-mono text-[9px] text-[#6f6862]">{formatTime(message.timestamp)}</span>
              </p>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <div className="flex flex-none flex-wrap items-center gap-1.5 border-t border-[#2a2320] px-3.5 pt-2.5">
        {QUICK_EMOTES.map(emote => (
          <button
            key={emote}
            type="button"
            onClick={() => void send(emote)}
            disabled={rateLimited}
            className="h-6 min-w-[30px] rounded-md border border-[#2a2320] bg-[#1b1613] px-2 text-xs font-bold text-[#d8d0c8] transition-colors hover:border-[#FF6A39]/60 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            title={rateLimited ? 'Slow down a little' : `Send ${emote}`}
          >
            {emote}
          </button>
        ))}
        {rateLimited && <span className="font-mono text-[9px] text-[#fbbf24]">Slow down…</span>}
      </div>

      <div className="flex flex-none gap-2 p-3.5 pt-2">
        <input
          value={input}
          onChange={event => setInput(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault();
              void send(input);
            }
          }}
          placeholder="Type a message..."
          className="min-w-0 flex-1 rounded-lg border border-[#2a2320] bg-[#1b1613] px-3 py-2 text-xs text-[#f5efe8] outline-none transition-colors placeholder:text-[#6f6862] focus:border-[#FF6A39]/60"
        />
        <button
          type="button"
          onClick={() => void send(input)}
          disabled={rateLimited || !input.trim()}
          className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-gradient-to-r from-[#FF6A39] to-[#ff8a3d] text-black transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          aria-label="Send message"
        >
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>send</span>
        </button>
      </div>
    </section>
  );
}
