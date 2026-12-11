import { createPortal } from 'react-dom';
import RoomChatPanel from './RoomChatPanel';
import type { ChatMessage } from '../hooks/useGameHub';
import type { ResultRow } from './roomUiTypes';

export type MatchStats = {
  totalScore: number;
  rank: number | null;
  accuracy: number | null;
  avgTimeSec: number | null;
  maxStreak: number | null;
  correctCount: number | null;
  totalQuestions: number;
};

type MatchResultsProps = {
  roomCode: string;
  rows: ResultRow[];
  stats: MatchStats;
  myUserId?: number;
  messages: ChatMessage[];
  chatRateLimited: boolean;
  onSendMessage: (message: string) => Promise<void> | void;
  onPlayAgain: () => void;
  isResetting: boolean;
  isHost: boolean;
  notice: string;
  onViewReview: () => void;
  onBackToArena: () => void;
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

function StatCell({
  label,
  value,
  unit,
  tone = 'white',
}: {
  label: string;
  value: string;
  unit?: string;
  tone?: 'white' | 'orange' | 'green' | 'amber';
}) {
  const toneClass =
    tone === 'orange'
      ? 'text-[#FF5E1E]'
      : tone === 'green'
        ? 'text-emerald-400'
        : tone === 'amber'
          ? 'text-[#fbbf24]'
          : 'text-white';
  return (
    <div className="flex flex-col items-center justify-center px-1 py-2 text-center">
      <span className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 sm:text-[11px]">
        {label}
      </span>
      <div className="flex items-baseline gap-1">
        <span className={`text-xl font-extrabold tracking-tight sm:text-2xl ${toneClass}`}>{value}</span>
        {unit && <span className="text-[10px] font-bold text-slate-400 sm:text-xs">{unit}</span>}
      </div>
    </div>
  );
}

export default function MatchResults({
  roomCode,
  rows,
  stats,
  myUserId,
  messages,
  chatRateLimited,
  onSendMessage,
  onPlayAgain,
  isResetting,
  isHost,
  notice,
  onViewReview,
  onBackToArena,
}: MatchResultsProps) {
  const correctText =
    stats.correctCount === null
      ? '—'
      : `${stats.correctCount}/${stats.totalQuestions}`;
  const avgTimeText = stats.avgTimeSec === null ? '—' : `${stats.avgTimeSec.toFixed(1)}s`;
  const streakText = stats.maxStreak === null ? '—' : `${stats.maxStreak}`;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] overflow-y-auto text-slate-100 antialiased"
      style={{
        fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
        backgroundColor: '#0d0a09',
        backgroundImage:
          'radial-gradient(900px 420px at 50% 0%, rgba(255,77,28,0.16), transparent 65%), linear-gradient(180deg, #1a0f0a 0%, #100b09 55%, #0d0a09 100%)',
      }}
    >
      <main className="relative z-10 mx-auto flex w-full max-w-[1180px] flex-col gap-4 px-4 py-6 sm:py-8">
        <header className="flex flex-col items-center space-y-2 text-center">
          <div className="relative flex items-center justify-center">
            <div className="absolute -inset-1 rounded-full bg-gradient-to-r from-[#FF5E1E] to-[#FF9E1B] opacity-75 blur-md" />
            <div className="relative flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-gradient-to-br from-[#FF5E1E] to-[#e04505] shadow-[0_0_35px_-5px_rgba(255,94,30,0.55)]">
              <span className="text-xl font-black tracking-tight text-white">Q</span>
            </div>
          </div>
          <h1 className="mt-1 text-2xl font-extrabold uppercase tracking-wider text-white md:text-3xl">
            Match Results
          </h1>
          <div className="inline-flex items-center rounded-full border border-[#FF5E1E]/30 bg-[#FF5E1E]/15 px-3.5 py-1 text-xs font-bold text-[#FF5E1E] md:text-sm">
            {stats.rank !== null ? `You finished #${stats.rank}` : 'Match complete'}
          </div>
        </header>

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex min-w-0 flex-col gap-4">
            {/* My stats summary */}
            <section className="rounded-2xl border border-[#FF6A39]/25 bg-[#141110]/90 p-4 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.7)] backdrop-blur-md">
              <h2 className="mb-2 flex items-center gap-1.5 border-b border-[#2a2320] pb-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#d8d0c8]">
                <span className="h-3 w-1.5 rounded-sm bg-[#FF5E36]" /> My stats summary
              </h2>
              <div className="grid grid-cols-3 divide-x divide-[#2a2320]">
                <StatCell label="Total Score" value={formatNumber(stats.totalScore)} unit="PTS" />
                <StatCell label="Rank" value={formatRank(stats.rank)} tone="orange" />
                <StatCell
                  label="Accuracy"
                  value={stats.accuracy === null ? '—' : `${stats.accuracy}%`}
                  tone="green"
                />
              </div>
              <div className="grid grid-cols-3 divide-x divide-[#2a2320] border-t border-[#2a2320]">
                <StatCell label="Avg Time/Q" value={avgTimeText} />
                <StatCell label="Max Streak" value={streakText} unit={stats.maxStreak !== null ? '🔥' : undefined} tone="amber" />
                <StatCell label="Correct" value={correctText} />
              </div>
            </section>

            {/* Final leaderboard */}
            <section className="min-w-0 rounded-2xl border border-[#FF6A39]/25 bg-[#141110]/80 p-4 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.7)] backdrop-blur-md">
              <div className="mb-2 flex items-center justify-between px-1">
                <h2 className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#9b9188]">
                  <span className="h-3 w-1.5 rounded-sm bg-[#ff8a3d]" /> Final leaderboard
                </h2>
                <span className="font-mono text-xs text-[#9b9188]">Room: {roomCode}</span>
              </div>
              <div className="space-y-2">
                {rows.length === 0 && (
                  <p className="rounded-xl border border-dashed border-[#2a2320] p-4 text-center text-xs text-[#9b9188]">
                    Final standings are not available yet.
                  </p>
                )}
                {rows.map(row => {
                  const isMe = row.userId === myUserId;
                  return (
                    <div
                      key={row.userId}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 transition sm:p-3.5 ${
                        isMe
                          ? 'border-[#FF6A39]/60 bg-gradient-to-r from-[#FF4D1C]/20 via-[#1b1613] to-[#1b1613] shadow-[0_0_20px_-3px_rgba(255,106,57,0.35)]'
                          : 'border-[#2a2320] bg-[#1b1613]/70'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                        <span className={`w-7 shrink-0 text-center font-mono text-sm font-extrabold ${isMe ? 'text-[#FF5E1E]' : 'text-slate-400'}`}>
                          {String(row.rank).padStart(2, '0')}
                        </span>
                        <div className={`relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg text-xs font-black ${isMe ? 'bg-[#FF5E1E] text-black' : 'bg-slate-700 text-slate-200'}`}>
                          {row.rank === 1 && (
                            <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 text-[10px] leading-none">👑</span>
                          )}
                          {row.avatarUrl
                            ? <img src={row.avatarUrl} alt="" className="h-full w-full object-cover" />
                            : initials(row.username)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className={`truncate text-sm font-bold ${isMe ? 'text-white' : 'text-slate-300'}`}>
                              {row.username}
                            </span>
                            {isMe && (
                              <span className="rounded bg-[#FF5E1E] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white">
                                YOU
                              </span>
                            )}
                          </div>
                          <div className={`text-[10px] font-semibold ${isMe ? 'text-emerald-400' : 'text-slate-400'}`}>
                            {row.accuracy === null ? '— ACC' : `${row.accuracy}% ACC`}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <div className="text-right">
                          <div className={`text-sm font-black tracking-tight ${isMe ? 'text-white' : 'text-slate-200'}`}>
                            {formatNumber(row.score)}
                            <span className="ml-1 text-[10px] font-semibold text-slate-400">PTS</span>
                          </div>
                        </div>
                        {!isMe && (
                          <button
                            type="button"
                            onClick={() => void onSendMessage(`👏 GG ${row.username}`)}
                            disabled={chatRateLimited}
                            title={chatRateLimited ? 'Slow down a little' : `Send GG to ${row.username}`}
                            className="flex items-center gap-1 rounded-lg border border-[#2a2320] bg-[#1b1613] px-2 py-1.5 text-[10px] font-bold text-[#d8d0c8] transition-colors hover:border-[#FF6A39]/60 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            👏 GG
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Lobby chat column */}
          <div className="flex min-h-[320px] flex-col lg:h-[560px]">
            <RoomChatPanel
              messages={messages}
              onSendMessage={onSendMessage}
              rateLimited={chatRateLimited}
              title="Lobby chat"
              emptyText="Match is over — celebrate in the chat!"
            />
          </div>
        </div>

        <nav aria-label="Game navigation controls" className="flex flex-col gap-3 pt-1">
          {notice && (
            <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-center text-xs text-amber-200">
              {notice}
            </p>
          )}
          {!isHost && (
            <p className="text-center font-mono text-[10px] text-[#9b9188]">
              Only the room host can start the next match. Waiting for the host…
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onPlayAgain}
              disabled={isResetting}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#2a2320] bg-[#1b1613] px-4 py-3 text-sm font-bold tracking-wide text-[#f5efe8] transition-all hover:border-[#FF6A39]/60 hover:bg-[#151110] hover:text-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isResetting ? 'ĐANG KHỞI ĐỘNG…' : '🔄 CHƠI LẠI'}
            </button>
            <button
              type="button"
              onClick={onViewReview}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#2a2320] bg-[#1b1613] px-4 py-3 text-sm font-bold tracking-wide text-[#f5efe8] transition-all hover:border-[#FF6A39]/60 hover:bg-[#151110] hover:text-white active:scale-[0.98]"
            >
              👁️ XEM ĐÁP ÁN
            </button>
          </div>
          <button
            type="button"
            onClick={onBackToArena}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF5E1E] via-[#ff6824] to-[#FF9E1B] py-3.5 text-sm font-extrabold uppercase tracking-wider text-white shadow-[0_0_35px_-5px_rgba(255,94,30,0.55)] transition-all duration-150 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:scale-[0.99]"
          >
            🚀 BACK TO ARENA
          </button>
        </nav>
      </main>
    </div>,
    document.body,
  );
}
