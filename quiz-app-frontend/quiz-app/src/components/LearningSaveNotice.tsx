import type { SaveStatus } from '../hooks/useLearningSession';

export default function LearningSaveNotice({ status, error, retry }: { status: SaveStatus; error: string; retry: () => unknown }) {
  if (status === 'idle') return null;
  return <div role={status === 'error' ? 'alert' : 'status'} style={{ position: 'fixed', bottom: 16, left: '50%',
    transform: 'translateX(-50%)', zIndex: 1000, padding: '12px 20px', maxWidth: '92vw', border: '1px solid #555',
    borderRadius: 8, background: '#171717', color: '#eee' }}>
    {status === 'saving' ? 'Đang lưu tiến độ…' : status === 'saved' ? 'Đã lưu tiến độ học tập.' : <>
      Chưa lưu tiến độ. {error} <button type="button" onClick={() => retry()}>Thử lưu lại</button>
    </>}
  </div>;
}
