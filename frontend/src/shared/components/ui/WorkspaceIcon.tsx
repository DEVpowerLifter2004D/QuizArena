import type { ReactNode, SVGProps } from 'react';

export type WorkspaceIconName = 'home' | 'book' | 'review' | 'swords' | 'chart' | 'user' | 'search' | 'chevron' | 'arrow' | 'logout' | 'settings' | 'clock' | 'target' | 'spark' | 'refresh' | 'close' | 'info' | 'check';

const paths: Record<WorkspaceIconName, ReactNode> = {
  home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z" /></>,
  book: <><path d="M12 5v16M3 4h4a6 6 0 0 1 5 2 6 6 0 0 1 5-2h4v15h-4a6 6 0 0 0-5 2 6 6 0 0 0-5-2H3Z" /></>,
  review: <><rect x="5" y="6" width="14" height="15" rx="3" /><path d="M8 3h8m-6 8a3 3 0 1 1-1 5m0-3v3h3" /></>,
  swords: <><path d="m3 3 4 1 13 13-3 3L4 7Zm18 0-4 1-5 5m-3 3-5 5 3 3 5-5M3 21l3-3m15 3-3-3M14 20l6-6M4 14l6 6" /></>,
  chart: <><path d="M4 3v17h17M9 16v-5m5 5V7m5 9V4" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-2a8 6 0 0 1 16 0v2" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
  chevron: <path d="m6 15 6-6 6 6" />,
  arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
  logout: <><path d="M9 4H4v16h5m5-13 5 5-5 5m-6-5h11" /></>,
  settings: <><path d="m9 3-.5 3-2.5 1-2.5-1L2 9l2 2v2l-2 2 1.5 3 2.5-1 2.5 1L9 21h6l.5-3 2.5-1 2.5 1 1.5-3-2-2v-2l2-2-1.5-3-2.5 1-2.5-1L15 3Z" /><circle cx="12" cy="12" r="3" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  spark: <><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z" /></>,
  refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5 8a8 8 0 0 1 13-3l2 3M4 16l2 3a8 8 0 0 0 13-3" /></>,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6m0-10v.1" /></>,
  check: <path d="m5 12 4 4L19 6" />,
};

/** Small, consistent outline icon set; branding remains the approved artwork. */
export function WorkspaceIcon({ name, size = 22, ...props }: SVGProps<SVGSVGElement> & { name: WorkspaceIconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>{paths[name]}</svg>;
}
