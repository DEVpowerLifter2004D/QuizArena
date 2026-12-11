import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { roomApi, type PlayerAnswerReviewDto, type RoomDto } from '../../../api/roomApi';

function apiErrorMessage(err: unknown, fallback: string) {
  const data = (err as { response?: { data?: { error?: string; message?: string } } })?.response?.data;
  return data?.error || data?.message || fallback;
}

export default function AnswerReviewPage() {
  const { roomCode } = useParams<{ roomCode: string }>();
  const navigate = useNavigate();

  const [room, setRoom] = useState<RoomDto | null>(null);
  const [answers, setAnswers] = useState<PlayerAnswerReviewDto[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!roomCode) {
      setError('Room code is missing.');
      setLoading(false);
      return;
    }

    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const freshRoom = await roomApi.getRoomByCode(roomCode);
        if (cancelled) return;
        setRoom(freshRoom);
        const review = await roomApi.getMyAnswers(freshRoom.id);
        if (!cancelled) setAnswers(review);
      } catch (err) {
        if (!cancelled) setError(apiErrorMessage(err, 'Could not load your answers.'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [roomCode]);

  const correctCount = useMemo(
    () => (answers ?? []).filter(answer => answer.isCorrect).length,
    [answers],
  );

  return (
    <div
      className="min-h-[100dvh] w-full overflow-y-auto text-[#f5efe8] antialiased"
      style={{
        fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
        backgroundColor: '#0d0a09',
        backgroundImage:
          'radial-gradient(900px 420px at 50% 0%, rgba(255,77,28,0.16), transparent 65%), linear-gradient(180deg, #1a0f0a 0%, #100b09 55%, #0d0a09 100%)',
      }}
    >
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0d0a09]/90 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(`/room/${roomCode}`)}
              className="rounded-lg border border-[#2a2320] bg-[#1b1613] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#d8d0c8] transition-colors hover:border-[#FF6A39]/60 hover:text-white"
            >
              ← MATCH RESULTS
            </button>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#ff8a3d]">Post-match</p>
              <h1 className="text-lg font-extrabold uppercase tracking-wider text-white sm:text-xl">Answer Review</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span className="rounded border border-white/10 bg-[#121212] px-2.5 py-1 text-[#9b9188]">
              ROOM <span className="font-bold tracking-widest text-[#ff8a3d]">{roomCode}</span>
            </span>
            {answers && (
              <span className="rounded border border-[#22c55e]/25 bg-[#22c55e]/10 px-2.5 py-1 font-bold text-[#22c55e]">
                {correctCount}/{answers.length} correct
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 py-5 sm:px-6">
        {loading && (
          <div className="flex flex-col items-center gap-3 py-20">
            <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#FF6A39] border-t-transparent" />
            <p className="font-mono text-sm text-[#9b9188]">Loading your answers…</p>
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-[#ef4444]/35 bg-[#ef4444]/10 p-5 text-center">
            <p className="text-sm font-semibold text-[#fca5a5]">{error}</p>
            <button
              type="button"
              onClick={() => navigate(`/room/${roomCode}`)}
              className="mt-4 rounded-lg border border-[#2a2320] bg-[#1b1613] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#f5efe8] hover:border-[#FF6A39]/60"
            >
              Back to results
            </button>
          </div>
        )}

        {!loading && !error && answers?.length === 0 && (
          <p className="rounded-2xl border border-dashed border-[#2a2320] p-10 text-center text-sm text-[#9b9188]">
            No answers were recorded for this match.
          </p>
        )}

        {!loading && !error && answers && answers.length > 0 && (
          <div className="space-y-3">
            {answers.map((answer, index) => (
              <article
                key={answer.questionId}
                className="overflow-hidden rounded-2xl border border-[#FF6A39]/20 bg-[#141110]"
              >
                <div className="flex items-center justify-between gap-3 border-b border-[#2a2320] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#FF6A39]/15 px-2 py-0.5 font-mono text-[11px] font-bold text-[#ff8a3d]">
                      Q{String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#9b9188]">
                      {Math.max(0, Math.round(answer.timeSpent))}s
                    </span>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[10px] font-black uppercase ${
                      answer.isCorrect
                        ? 'bg-[#22c55e]/15 text-[#22c55e]'
                        : 'bg-[#ef4444]/15 text-[#ef4444]'
                    }`}
                  >
                    {answer.isCorrect ? 'CORRECT' : 'WRONG'}
                  </span>
                </div>

                <div className="px-4 py-4">
                  <h2 className="text-sm font-bold leading-snug text-white sm:text-base">{answer.questionText}</h2>

                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(answer.allOptions ?? []).map(option => {
                      const isCorrect = option.key === answer.correctOptionKey;
                      const isChosen = option.key === answer.chosenOptionKey;
                      return (
                        <div
                          key={option.id ?? option.key}
                          className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 ${
                            isCorrect
                              ? 'border-[#22c55e]/60 bg-[#22c55e]/10'
                              : isChosen
                                ? 'border-[#ef4444]/60 bg-[#ef4444]/10'
                                : 'border-[#2a2320] bg-[#1b1613]'
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded font-mono text-[10px] font-bold ${
                              isCorrect
                                ? 'bg-[#22c55e] text-black'
                                : isChosen
                                  ? 'bg-[#ef4444] text-black'
                                  : 'bg-white/10 text-[#d8d0c8]'
                            }`}
                          >
                            {option.key}
                          </span>
                          <span className="min-w-0 flex-1 text-xs leading-snug text-[#f5efe8]">{option.text}</span>
                          <span className="flex-none font-mono text-[9px] font-bold uppercase text-[#9b9188]">
                            {isCorrect ? 'ANSWER' : isChosen ? 'YOURS' : ''}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {!answer.chosenOptionKey && (
                    <p className="mt-2 font-mono text-[11px] text-[#9b9188]">You did not answer this question.</p>
                  )}

                  {answer.explanationText && (
                    <p className="mt-3 border-l-2 border-[#ff8a3d]/50 pl-3 text-xs leading-relaxed text-[#d8d0c8]">
                      {answer.explanationText}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-2 py-6 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => navigate(`/room/${roomCode}`)}
            className="rounded-xl border border-[#2a2320] bg-[#1b1613] px-5 py-3 text-sm font-bold uppercase tracking-wider text-[#f5efe8] transition-colors hover:border-[#FF6A39]/60 hover:text-white"
          >
            Back to results
          </button>
          <button
            type="button"
            onClick={() => navigate('/arena', { replace: true })}
            className="rounded-xl bg-gradient-to-r from-[#FF6A39] to-[#ff8a3d] px-5 py-3 text-sm font-extrabold uppercase tracking-wider text-black transition-all hover:brightness-110"
          >
            Back to Arena
          </button>
        </div>
      </main>
    </div>
  );
}
