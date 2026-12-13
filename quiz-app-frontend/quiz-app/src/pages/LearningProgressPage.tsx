import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import { learningApi, learningError, type Diagnosis, type DiagnosisDetail, type DiagnosisStatus, type Evidence, type Mastery, type Page, type Transition } from '../api/learningApi';

const labels: Record<DiagnosisStatus, string> = { PENDING: 'Đang thu thập', ACTIVE: 'Đang ghi nhận khó khăn', VERIFYING: 'Đang xác minh phục hồi', RESOLVED: 'Đã có bằng chứng phục hồi' };
// Older read DTOs serialize SQL UTC datetime2 without a suffix; retain that UTC contract when displaying them.
const date = (t: string | null) => t ? new Date(/(?:Z|[+-]\d{2}:\d{2})$/i.test(t) ? t : `${t}Z`).toLocaleString('vi-VN') : 'Chưa có dữ liệu';

export default function LearningProgressPage() {
  const { diagnosisId } = useParams();
  const id = diagnosisId ? Number(diagnosisId) : null;
  const [mastery, setMastery] = useState<Mastery[]>([]);
  const [diagnoses, setDiagnoses] = useState<Page<Diagnosis> | null>(null);
  const [detail, setDetail] = useState<DiagnosisDetail | null>(null);
  const [evidence, setEvidence] = useState<Page<Evidence> | null>(null);
  const [transitions, setTransitions] = useState<Page<Transition> | null>(null);
  const [page, setPage] = useState(1);
  const [evidencePage, setEvidencePage] = useState(1);
  const [transitionPage, setTransitionPage] = useState(1);
  const [status, setStatus] = useState<DiagnosisStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(''); setDetail(null);
    const read = async () => {
      if (id !== null) {
        if (!Number.isInteger(id) || id <= 0) throw new Error('invalid diagnosis');
        const [d, e, t] = await Promise.all([learningApi.diagnosis(id), learningApi.evidence(id, evidencePage), learningApi.transitions(id, transitionPage)]);
        if (active) { setDetail(d); setEvidence(e); setTransitions(t); }
      } else {
        const [m, d] = await Promise.all([learningApi.mastery(), learningApi.diagnoses(page, status || undefined)]);
        if (active) { setMastery(m); setDiagnoses(d); }
      }
    };
    read().catch(e => { if (active) setError(learningError(e)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, page, evidencePage, transitionPage, status, refresh]);
  useEffect(() => { setEvidencePage(1); setTransitionPage(1); }, [id]);
  return <AppLayout><main className="mx-auto w-full max-w-5xl space-y-6 p-6">
    <h1 className="text-2xl font-bold">Tiến độ khái niệm & chẩn đoán</h1>
    {loading && <p role="status">Đang tải tiến độ…</p>}
    {error && <p role="alert">{error} <button onClick={() => setRefresh(v => v + 1)}>Thử lại</button></p>}
    {!loading && !error && (id === null ? <>
      <section><h2 className="text-xl">Mức độ nắm khái niệm</h2>
        {mastery.length === 0 && <p>Chưa đủ bằng chứng để tạo điểm khái niệm.</p>}
        {mastery.map(m => <article className="my-3 rounded border border-white/15 p-4" key={m.conceptId}>
          <h3>{m.conceptName}</h3><p>{m.masteryScore === null ? 'Chưa đủ bằng chứng' : `${(m.masteryScore * 100).toFixed(1)}% điểm ước lượng`}</p>
          <p>Lượt: {m.seenCount} · Kết quả tích cực: {m.correctCount} · Kết quả chưa đạt: {m.wrongCount}</p>
          <p>Gần nhất: {date(m.lastSeenAt)} · Tích cực gần nhất: {date(m.lastCorrectAt)} · Chưa đạt gần nhất: {date(m.lastWrongAt)}</p>
        </article>)}
        <p>Điểm kết hợp đáp án khách quan và tự đánh giá theo trọng số; không phải chứng nhận đã thuộc lâu dài.</p>
      </section>
      <section className="space-y-3"><h2 className="text-xl">Chẩn đoán từ bằng chứng khách quan</h2>
        <label>Trạng thái <select className="bg-neutral-900" value={status} onChange={e => { setStatus(e.target.value as DiagnosisStatus | ''); setPage(1); }}>
          <option value="">Tất cả</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        {diagnoses?.items.length === 0 && <p>Chưa có chẩn đoán phù hợp.</p>}
        {diagnoses?.items.map(d => <p key={d.id}><Link to={`/learning-progress/diagnoses/${d.id}`}>{d.conceptName}</Link> · {labels[d.status]} · {date(d.updatedAt)}</p>)}
        <button disabled={page <= 1} onClick={() => setPage(v => v - 1)}>Trước</button>{' '}
        <button disabled={!diagnoses || page >= diagnoses.totalPages} onClick={() => setPage(v => v + 1)}>Sau</button>
      </section>
    </> : detail && <>
      <Link to="/learning-progress">Quay lại tiến độ</Link>
      <h2 className="text-xl">{detail.conceptName} · {labels[detail.status]}</h2>
      <p>Chu kỳ {detail.currentCycle?.cycleNumber ?? '—'} · Câu hỗ trợ khác nhau: {detail.evidenceSummary.distinctSupportingQuestions} · Câu phục hồi khác nhau: {detail.evidenceSummary.distinctRecoveryQuestions}/2</p>
      <p>RESOLVED ghi nhận đủ bằng chứng phục hồi theo quy tắc hiện tại, không bảo đảm ghi nhớ vĩnh viễn.</p>
      <section><h3>Bằng chứng</h3>{evidence?.items.length === 0 && <p>Chưa có bằng chứng.</p>}
        {evidence?.items.map(e => <p className="my-2" key={e.id}>{e.type === 'SUPPORTING' ? 'Hỗ trợ chẩn đoán' : 'Phục hồi'} · Chu kỳ {e.cycleNumber} · {e.questionText} · {date(e.detectedAt)}</p>)}
        <button disabled={evidencePage <= 1} onClick={() => setEvidencePage(v => v - 1)}>Bằng chứng trước</button>{' '}
        <button disabled={!evidence || evidencePage >= evidence.totalPages} onClick={() => setEvidencePage(v => v + 1)}>Bằng chứng sau</button>
      </section>
      <section><h3>Lịch sử chuyển trạng thái</h3>{transitions?.items.length === 0 && <p>Chưa có chuyển trạng thái.</p>}
        {transitions?.items.map(t => <p className="my-2" key={t.id}>{labels[t.fromState]} → {labels[t.toState]} · Chu kỳ {t.cycleNumber} · {date(t.createdAt)}</p>)}
        <button disabled={transitionPage <= 1} onClick={() => setTransitionPage(v => v - 1)}>Lịch sử trước</button>{' '}
        <button disabled={!transitions || transitionPage >= transitions.totalPages} onClick={() => setTransitionPage(v => v + 1)}>Lịch sử sau</button>
      </section>
    </>)}
  </main></AppLayout>;
}
