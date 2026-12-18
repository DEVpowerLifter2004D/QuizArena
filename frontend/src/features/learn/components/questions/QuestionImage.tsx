import { useEffect, useRef, useState } from 'react';
import { API_BASE_URL } from '@/shared/config/env';
import { LearnDialog } from '../dialogs/LearnDialog';
import styles from '../../styles/Learn.module.css';
export function imageSource(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;
  try { const url = new URL(raw.trim(), `${API_BASE_URL}/`); return ['http:', 'https:'].includes(url.protocol) ? url.href : null; } catch { return null; }
}
export function QuestionImage({ url, alt = 'Illustration for this question' }: { url: string | null | undefined; alt?: string }) {
  const [open, setOpen] = useState(false); const [zoom, setZoom] = useState(100); const [failed, setFailed] = useState(false); const [loaded, setLoaded] = useState(false);
  const viewer = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const src = imageSource(url);
  useEffect(() => { setLoaded(false); setFailed(false); setOpen(false); setZoom(100); }, [url]);
  // A question without a usable image shows nothing at all: no placeholder, no notice.
  if (!src || failed) return null;
  return <>
    <button type="button" className={styles.imageButton} aria-label={`${alt}. Open full image`} onClick={() => { setZoom(100); setOpen(true); }}>
      {!loaded && <span role="status">Loading image…</span>}<img src={src} alt={alt} loading="lazy" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} /><span className={styles.imageHint}>Open full image</span>
    </button>
    {open && <LearnDialog title="Question image" wide onClose={() => setOpen(false)}>
      <label className={styles.zoomControl}>Zoom: {zoom}%<input type="range" min={100} max={300} step={25} value={zoom} onChange={e => setZoom(Number(e.target.value))} /></label>
      <p className={styles.muted}>Scroll or drag the enlarged image to inspect details.</p>
      <div ref={viewer} className={styles.imageViewer} tabIndex={0} aria-label="Enlarged image, scroll to pan" onPointerDown={e => {
        if (zoom <= 100 || !viewer.current) return;
        drag.current = { x: e.clientX, y: e.clientY, left: viewer.current.scrollLeft, top: viewer.current.scrollTop }; e.currentTarget.setPointerCapture(e.pointerId);
      }} onPointerMove={e => { if (drag.current && viewer.current) { viewer.current.scrollLeft = drag.current.left + drag.current.x - e.clientX; viewer.current.scrollTop = drag.current.top + drag.current.y - e.clientY; } }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        <img src={src} alt={alt} draggable={false} style={{ width: `${zoom}%`, maxWidth: 'none' }} />
      </div>
    </LearnDialog>}
  </>;
}
