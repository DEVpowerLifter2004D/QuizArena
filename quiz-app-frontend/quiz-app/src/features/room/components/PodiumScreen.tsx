import { useEffect, useMemo, useState } from 'react';
import type { ResultRow } from './roomUiTypes';

type PodiumScreenProps = {
  rows: ResultRow[];
  onDone: () => void;
};

function formatNumber(value: number) {
  return new Intl.NumberFormat('en-US').format(value);
}

function initials(name: string) {
  return (name || '?').split(' ').filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || '?';
}

const CONFETTI = Array.from({ length: 28 }, (_, index) => ({
  left: (index * 37) % 100,
  delay: (index % 7) * 0.18,
  duration: 2.4 + (index % 5) * 0.35,
  rotate: (index * 53) % 360,
  color: ['#FF6A39', '#ffb37a', '#22c55e', '#fbbf24', '#f5efe8'][index % 5],
}));

export default function PodiumScreen({ rows, onDone }: PodiumScreenProps) {
  const [stage, setStage] = useState(0);

  const top = useMemo(() => rows.slice(0, 3), [rows]);
  const first = top.find(row => row.rank === 1) ?? top[0];
  const second = top.find(row => row.rank === 2) ?? top[1];
  const third = top.find(row => row.rank === 3) ?? top[2];

  useEffect(() => {
    const timers = [
      window.setTimeout(() => setStage(1), 250),
      window.setTimeout(() => setStage(2), 1100),
      window.setTimeout(() => setStage(3), 1950),
      window.setTimeout(onDone, 4600),
    ];
    return () => timers.forEach(timer => window.clearTimeout(timer));
  }, [onDone]);

  const card = (row: ResultRow | undefined, place: 1 | 2 | 3) => {
    if (!row) return null;
    const visible = stage >= (place === 3 ? 1 : place === 2 ? 2 : 3);
    const height = place === 1 ? 'h-28 sm:h-36' : place === 2 ? 'h-20 sm:h-28' : 'h-16 sm:h-24';
    const accent = place === 1
      ? 'from-[#fbbf24] to-[#b45309]'
      : place === 2
        ? 'from-[#ffb37a] to-[#c2410c]'
        : 'from-[#a8a29e] to-[#57534e]';

    return (
      <div
        key={row.userId}
        className={`flex w-[30%] max-w-[190px] flex-col items-center transition-all duration-500 ease-out ${
          visible ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'
        }`}
      >
        <div className="mb-2 flex flex-col items-center gap-1 text-center">
          {place === 1 && <span className="text-lg leading-none">👑</span>}
          <div
            className={`flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border-2 text-sm font-black sm:h-14 sm:w-14 ${
              place === 1
                ? 'border-[#fbbf24] bg-[#fbbf24]/20 text-[#fbbf24] shadow-[0_0_24px_-4px_rgba(251,191,36,0.65)]'
                : 'border-white/15 bg-[#1b1613] text-[#d8d0c8]'
            }`}
          >
            {row.avatarUrl
              ? <img src={row.avatarUrl} alt="" className="h-full w-full object-cover" />
              : initials(row.username)}
          </div>
          <p className="max-w-[150px] truncate text-xs font-bold text-white sm:text-sm">{row.username}</p>
          <p className="font-mono text-[10px] text-[#ffb37a]">{formatNumber(row.score)} PTS</p>
        </div>

        <div
          className={`flex w-full flex-col items-center justify-start rounded-t-xl bg-gradient-to-b ${accent} pt-2 text-black ${height}`}
        >
          <span className="font-display text-xl font-black sm:text-2xl">{place}</span>
          <span className="font-mono text-[9px] font-bold uppercase tracking-widest">
            {place === 1 ? 'Champion' : place === 2 ? 'Runner-up' : 'Third'}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex flex-col overflow-hidden text-white antialiased"
      style={{
        fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
        backgroundColor: '#0d0a09',
        backgroundImage:
          'radial-gradient(700px 340px at 50% 10%, rgba(255,77,28,0.22), transparent 65%), linear-gradient(180deg, #1a0f0a 0%, #100b09 55%, #0d0a09 100%)',
      }}
    >
      <style>{`
        @keyframes podiumConfetti {
          0% { transform: translateY(-12vh) rotate(0deg); opacity: 0; }
          10% { opacity: 1; }
          100% { transform: translateY(105vh) rotate(720deg); opacity: 0; }
        }
      `}</style>

      {stage >= 3 && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {CONFETTI.map((piece, index) => (
            <span
              key={index}
              className="absolute top-0 block h-2 w-1.5 rounded-sm"
              style={{
                left: `${piece.left}%`,
                backgroundColor: piece.color,
                animation: `podiumConfetti ${piece.duration}s linear ${piece.delay}s forwards`,
                transform: `rotate(${piece.rotate}deg)`,
              }}
            />
          ))}
        </div>
      )}

      <header className="relative z-10 flex flex-none items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-r from-[#FF5E36] to-[#ff8a3d] font-display text-sm font-black text-black">
            Q
          </div>
          <span className="hidden font-display text-sm font-black tracking-wider sm:inline">
            QUIZ<span className="text-[#FF5E36]">_ARENA</span>
          </span>
        </div>
        <button
          type="button"
          onClick={onDone}
          className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#d8d0c8] transition-colors hover:border-[#FF6A39]/60 hover:text-white"
        >
          Skip
        </button>
      </header>

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 pb-6">
        <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.3em] text-[#ff8a3d]">Final standings</p>
        <h1 className="mb-6 text-xl font-extrabold uppercase tracking-wider text-white sm:text-2xl">
          🎉 Victory Podium 🎉
        </h1>

        <div className="flex w-full max-w-2xl items-end justify-center gap-2 sm:gap-4">
          {card(second, 2)}
          {card(first, 1)}
          {card(third, 3)}
        </div>
      </div>
    </div>
  );
}
