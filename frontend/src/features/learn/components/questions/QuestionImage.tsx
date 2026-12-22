import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { API_BASE_URL } from '@/shared/config/env';
import { LearnDialog } from '../dialogs/LearnDialog';
import styles from '../../styles/Learn.module.css';

export function imageSource(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;
  try { const url = new URL(raw.trim(), `${API_BASE_URL}/`); return ['http:', 'https:'].includes(url.protocol) ? url.href : null; } catch { return null; }
}
export function QuestionImage({ url, alt }: { url: string | null | undefined; alt?: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false); const [zoom, setZoom] = useState(100); const [failed, setFailed] = useState(false); const [loaded, setLoaded] = useState(false);
  const viewer = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const src = imageSource(url);
  const description = alt ?? t('Illustration for this question');
  useEffect(() => { setLoaded(false); setFailed(false); setOpen(false); setZoom(100); }, [url]);
  // A question without a usable image shows nothing at all: no placeholder, no notice.
  if (!src || failed) return null;
  return <>
    <button type="button" className={styles.imageButton} aria-label={t('{{alt}}. Open full image', { alt: description })} onClick={() => { setZoom(100); setOpen(true); }}>
      {!loaded && <span role="status">{t('Loading image…')}</span>}<img src={src} alt={description} loading="lazy" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} /><span className={styles.imageHint}>{t('Open full image')}</span>
    </button>
    {open && <LearnDialog title={t('Question image')} wide onClose={() => setOpen(false)}>
      <label className={styles.zoomControl}>{t('Zoom: {{zoom}}%', { zoom })}<input type="range" min={100} max={300} step={25} value={zoom} onChange={e => setZoom(Number(e.target.value))} /></label>
      <p className={styles.muted}>{t('Scroll or drag the enlarged image to inspect details.')}</p>
      <div ref={viewer} className={styles.imageViewer} tabIndex={0} aria-label={t('Enlarged image, scroll to pan')} onPointerDown={e => {
        if (zoom <= 100 || !viewer.current) return;
        drag.current = { x: e.clientX, y: e.clientY, left: viewer.current.scrollLeft, top: viewer.current.scrollTop }; e.currentTarget.setPointerCapture(e.pointerId);
      }} onPointerMove={e => { if (drag.current && viewer.current) { viewer.current.scrollLeft = drag.current.left + drag.current.x - e.clientX; viewer.current.scrollTop = drag.current.top + drag.current.y - e.clientY; } }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        <img src={src} alt={description} draggable={false} style={{ width: `${zoom}%`, maxWidth: 'none' }} />
      </div>
    </LearnDialog>}
  </>;
}
