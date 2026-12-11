import { createPortal } from 'react-dom';
import type { LeaderboardEntryDto } from '../../../api/roomApi';
import RoomChatPanel from './RoomChatPanel';
import type { ChatMessage } from '../hooks/useGameHub';

type MatchWaitingScreenProps = {
  rank: number | null;
  score: number;
  questionNumber: number;
  totalQuestions: number;
  answeredCount: number;
  answeredUserIds: number[];
  leaderboard: LeaderboardEntryDto[];
  myUserId?: number;
  myAnswered: boolean;
  messages: ChatMessage[];
  chatRateLimited: boolean;
  onSendMessage: (message: string) => Promise<void> | void;
};

function formatNumber(value: number) {
  return new Intl.NumberFormat('en-US').format(value);
}

function formatRank(value: number | null | undefined) {
  return `#${String(value ?? '--').padStart(2, '0')}`;
}

function initials(name: string) {
  return (name || '?').split(' ').filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || '?';
}

/**
 * Live spectator view shown after the local player answers (or runs out of
 * time) while the synchronized match loop waits for the other players.
 */
export default function MatchWaitingScreen({
  rank,
  score,
  questionNumber,
  totalQuestions,
  answeredCount,
  answeredUserIds,
  leaderboard,
  myUserId,
  myAnswered,
  messages,
  chatRateLimited,
  onSendMessage,
}: MatchWaitingScreenProps) {
  const playerCount = Math.max(leaderboard.length, 1);
  const othersLeft = Math.max(0, playerCount - answeredCount);

  return createPortal(
    <div
      className="fixed inset-0 z-[75] overflow-y-auto text-white antialiased"
      style={{
        fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
        backgroundColor: '#0d0a09',
        backgroundImage:
          'radial-gradient(820px 380px at 50% 0%, rgba(255,77,28,0.16), transparent 65%), linear-gradient(180deg, #1a0f0a 0%, #100b09 55%, #0d0a09 100%)',
      }}
    >
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-3.5 px-4 py-6 sm:py-8">
        <header className="text-center">
          <p className="mb-1.5 flex items-center justify-center gap-2 font-mono text-[10px] uppercase tracking-[0.3em] text-[#ff8a3d]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#ff8a3d]" />
            Live round {questionNumber} / {totalQuestions}
          </p>
          <h1 className="text-xl font-extrabold uppercase tracking-wider text-white sm:text-2xl">
            Waiting for others…
          </h1>
          <p className="mt-1.5 font-mono text-xs text-[#9b9188]">
            {answeredCount}/{playerCount} answered
            {othersLeft > 0 ? ` · ${othersLeft} player${othersLeft > 1 ? 's' : ''} still moving` : ' · reveal incoming'}
          </p>
        </header>

        <section className="rounded-xl border border-white/[0.08] bg-[#121212] p-3 shadow-lg">
          <h2 className="mb-2 flex items-center gap-1.5 border-b border-white/[0.06] pb-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#d8d0c8]">
            <span className="h-3 w-1.5 rounded-sm bg-[#FF5E36]" /> Your current position
          </h2>
          <div className="grid grid-cols-3 divide-x divide-white/[0.06]">
            <div className="px-1 text-center">
              <span className="mb-0.5 block font-mono text-[9px] uppercase tracking-wider text-[#9b9188]">Current rank</span>
              <span className="font-display text-lg font-black text-[#ff8a3d]">
                {formatRank(rank)} {rank === 1 ? '👑' : ''}
              </span>
            </div>
            <div className="px-1 text-center">
              <span className="mb-0.5 block font-mono text-[9px] uppercase tracking-wider text-[#9b9188]">Total score</span>
              <span className="font-display text-lg font-black text-white">
                {formatNumber(score)} <span className="font-mono text-[9px] text-[#FF5E36]">PTS</span>
              </span>
            </div>
            <div className="px-1 text-center">
              <span className="mb-0.5 block font-mono text-[9px] uppercase tracking-wider text-[#9b9188]">Status</span>
              <span className={`font-display text-lg font-black ${myAnswered ? 'text-[#22c55e]' : 'text-[#fbbf24]'}`}>
                {myAnswered ? 'LOCKED' : 'TIME UP'}
              </span>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-white/[0.08] bg-[#121212] p-3 shadow-lg">
          <h2 className="mb-2 flex items-center justify-between border-b border-white/[0.06] pb-2">
            <span className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#d8d0c8]">
              <span className="h-3 w-1.5 rounded-sm bg-[#ff8a3d]" /> Live ranking board
            </span>
            <span className="flex items-center gap-1 font-mono text-[9px] uppercase text-[#22c55e]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#22c55e]" /> realtime
            </span>
          </h2>
          <div className="space-y-1.5">
            {leaderboard.length === 0 && (
              <p className="py-5 text-center text-xs text-[#6f6862]">No standings yet.</p>
            )}
            {leaderboard.map(entry => {
              const isMe = entry.userId === myUserId;
              const hasAnswered = answeredUserIds.includes(entry.userId);
              return (
                <div
                  key={entry.userId}
                  className={`flex items-center justify-between gap-2 rounded-lg border p-2 ${
                    isMe
                      ? 'border-[#FF5E36]/50 bg-[#FF5E36]/10'
                      : 'border-white/[0.05] bg-white/[0.02]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={`w-5 flex-none text-center font-display text-xs font-black ${
                      entry.rank === 1 ? 'text-[#ff8a3d]' : 'text-[#9b9188]'
                    }`}>
                      {String(entry.rank).padStart(2, '0')}
                    </span>
                    <div className={`flex h-6 w-6 flex-none items-center justify-center overflow-hidden rounded text-xs font-bold ${
                      entry.rank === 1
                        ? 'bg-gradient-to-tr from-amber-600 to-yellow-500 text-black'
                        : 'bg-neutral-800 text-neutral-200'
                    }`}>
                      {entry.avatarUrl
                        ? <img src={entry.avatarUrl} alt="" className="h-full w-full object-cover" />
                        : initials(entry.username)}
                    </div>
                    <div className="min-w-0 leading-tight">
                      <div className="truncate text-xs font-bold text-white">
                        {entry.username}
                        {isMe && (
                          <span className="ml-1 rounded bg-[#FF5E36] px-1 font-mono text-[8px] font-black text-black">YOU</span>
                        )}
                      </div>
                      <span className={`font-mono text-[9px] ${
                        hasAnswered ? 'text-[#22c55e]' : entry.connectionStatus === 'Online' ? 'text-[#9b9188]' : 'text-[#fbbf24]'
                      }`}>
                        {hasAnswered
                          ? '✅ Answered'
                          : entry.connectionStatus === 'Online'
                            ? '⚡ Answering…'
                            : entry.connectionStatus}
                      </span>
                    </div>
                  </div>
                  <div className="flex-none text-right">
                    <span className="font-display text-xs font-black text-white">{formatNumber(entry.points)}</span>
                    <span className="block font-mono text-[8px] text-[#6f6862]">PTS</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <RoomChatPanel
          messages={messages}
          onSendMessage={onSendMessage}
          rateLimited={chatRateLimited}
          title="Chat while waiting"
          emptyText="Say something — the round reveals as soon as everyone answers."
        />

        <p className="text-center font-mono text-[10px] text-[#6f6862]">
          The next round starts automatically when everyone answers or the timer runs out.
        </p>
      </main>
    </div>,
    document.body,
  );
}
