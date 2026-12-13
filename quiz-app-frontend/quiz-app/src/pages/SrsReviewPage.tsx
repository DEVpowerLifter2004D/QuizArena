import { useCallback, useEffect, useRef, useState } from 'react';
import AppLayout from '../components/layout/AppLayout';
import { learningApi, learningError, type DueReview, type Page, type Rating, type ReviewData, type ReviewHistory, type SrsStatistics } from '../api/learningApi';

const ratings: { value: Rating; label: string }[] = [
  { value: 'AGAIN', label: 'Chưa nhớ' }, { value: 'HARD', label: 'Khó' },
  { value: 'GOOD', label: 'Nhớ được' }, { value: 'EASY', label: 'Dễ' },
];
const date = (value: string) => new Date(value).toLocaleString('vi-VN');

export default function SrsReviewPage() {
  const [page, setPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [due, setDue] = useState<Page<DueReview> | null>(null);
  const [history, setHistory] = useState<Page<ReviewHistory> | null>(null);
  const [statistics, setStatistics] = useState<SrsStatistics | null>(null);
  const [selected, setSelected] = useState<DueReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ReviewData | null>(null);
  const request = useRef<{ questionId: number; rating: Rating; key: string } | null>(null);
  const busy = useRef(false);
  const [needsRetry, setNeedsRetry] = useState(false);
  const refresh = useCallback(async () => {
    const [items, stats, events] = await Promise.all([learningApi.due(page), learningApi.statistics(), learningApi.history(historyPage)]);
    setDue(items); setStatistics(stats); setHistory(events);
  }, [page, historyPage]);
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    Promise.all([learningApi.due(page), learningApi.statistics(), learningApi.history(historyPage)])
      .then(([items, stats, events]) => { if (active) { setDue(items); setStatistics(stats); setHistory(events); } })
      .catch(e => { if (active) setError(learningError(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, historyPage]);

  const submit = async (rating?: Rating) => {
    if (busy.current || (!request.current && (!selected || !rating))) return;
    request.current ??= { questionId: selected!.questionId, rating: rating!, key: crypto.randomUUID() };
    const payload = request.current;
    busy.current = true; setSaving(true); setError('');
    try {
      const response = await learningApi.review(payload.questionId, payload.rating, payload.key);
      setResult(response); request.current = null; setNeedsRetry(false);
      setSelected(previous => previous?.questionId === response.questionId ?
        { ...previous, nextReviewAt: response.nextReviewAt, interval: response.interval } : previous);
      try { await refresh(); } catch (e) { setError(`Đã lưu lượt ôn; chưa tải lại được thống kê. ${learningError(e)}`); }
    } catch (e) { setError(learningError(e)); setNeedsRetry(true); }
    finally { busy.current = false; setSaving(false); }
  };

  return <AppLayout><main className="mx-auto w-full max-w-4xl space-y-6 p-6">
    <h1 className="text-2xl font-bold">Ôn tập SRS</h1>
    <p>Tự đánh giá khả năng nhớ. Lịch ôn do hệ thống tính; đánh giá này không phải điểm kiểm tra.</p>
    {statistics && <p>Đến hạn: {statistics.totalDue} · Đã ôn hôm nay: {statistics.totalReviewsToday} · Tổng lượt: {statistics.totalReviewed}</p>}
    {error && <p role="alert">{error} <button disabled={saving} onClick={() => void refresh().catch(e => setError(learningError(e)))}>Tải lại</button></p>}
    {loading ? <p role="status">Đang tải lịch ôn…</p> : <>
      {!due?.items.length && <p>Không có câu hỏi đến hạn. Bạn vẫn có thể luyện tập trong bộ đề.</p>}
      <ul className="space-y-2">{due?.items.map(item => <li key={item.questionId}>
        <button className="w-full rounded border border-white/15 p-3 text-left" disabled={saving || needsRetry}
          onClick={() => { setSelected(item); setResult(null); }}>{item.questionText} · {date(item.nextReviewAt)}</button>
      </li>)}</ul>
      <div className="flex gap-4"><button disabled={page <= 1 || saving} onClick={() => setPage(p => p - 1)}>Trước</button>
        <span>Trang {page}</span><button disabled={!due || page >= due.totalPages || saving} onClick={() => setPage(p => p + 1)}>Sau</button></div>
    </>}
    {selected && <section className="space-y-3 rounded border border-white/15 p-4">
      <h2 className="text-xl">{selected.questionText}</h2>
      <p>Lịch hiện tại: {date(selected.nextReviewAt)} · Khoảng cách: {selected.interval} ngày</p>
      <div className="flex flex-wrap gap-3">{ratings.map(r => <button className="rounded border border-white/25 px-4 py-2"
        key={r.value} disabled={saving || needsRetry} onClick={() => void submit(r.value)}>{r.label}</button>)}</div>
      {saving && <p role="status">Đang lưu lượt ôn…</p>}
      {needsRetry && <button disabled={saving} onClick={() => void submit()}>Gửi lại cùng lượt ôn</button>}
      {result && <p role="status">Đã lưu. Lần ôn tiếp theo: {date(result.nextReviewAt)}.
        {!result.schedulingApplied && (result.schedulingOutcome === 'EARLY_LAPSE_UNCHANGED'
          ? ' Lượt ôn sớm vẫn được ghi nhận, không phạt quên thêm.' : ' Lượt ôn sớm được ghi nhận; lịch chưa tăng.')}</p>}
    </section>}
    <section className="space-y-2"><h2 className="text-xl">Lịch sử ôn</h2>
      {history?.items.length === 0 && <p>Chưa có lịch sử ôn.</p>}
      {history?.items.map((item, i) => <p key={`${item.questionId}:${item.reviewedAt}:${i}`}>
        {date(item.reviewedAt)} · {item.questionText} · {item.rating ? `Tự đánh giá: ${item.rating}` :
          item.isCorrect === null ? 'Chưa có chấm điểm khách quan' : item.isCorrect ? 'Trả lời đúng' : 'Trả lời sai'}</p>)}
      <button disabled={historyPage <= 1} onClick={() => setHistoryPage(p => p - 1)}>Lịch sử trước</button>{' '}
      <button disabled={!history || historyPage >= history.totalPages} onClick={() => setHistoryPage(p => p + 1)}>Lịch sử sau</button>
    </section>
  </main></AppLayout>;
}
