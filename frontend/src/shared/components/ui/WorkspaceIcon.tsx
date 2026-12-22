import type { ReactNode, SVGProps } from 'react';

export type WorkspaceIconName = 'home' | 'book' | 'review' | 'swords' | 'chart' | 'user' | 'search' | 'chevron' | 'arrow' | 'logout' | 'settings' | 'clock' | 'target' | 'spark' | 'refresh' | 'close' | 'info' | 'check' | 'bell' | 'shield' | 'eye' | 'eyeOff' | 'lock' | 'copy' | 'trophy' | 'users' | 'plus' | 'play' | 'send' | 'chat' | 'crown' | 'door' | 'globe';

const paths: Record<WorkspaceIconName, ReactNode> = {
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
  lock: <><rect x="4" y="10" width="16" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  copy: <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M15 9V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4" /></>,
  trophy: <><path d="M8 4h8v4a4 4 0 0 1-8 0Z" /><path d="M8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4" /><path d="M12 12v4m-3 4h6m-6 0a3 3 0 0 1 3-3 3 3 0 0 1 3 3" /></>,
  users: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20v-1a6 6 0 0 1 12 0v1" /><path d="M16 5.5a3 3 0 0 1 0 5.8M17 14a5.5 5.5 0 0 1 4 5v1" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  play: <path d="M8 4.5v15l12-7.5Z" />,
  send: <path d="m3 11 18-8-8 18-2.5-7.5Z" />,
  chat: <path d="M4 5h16v11H9l-5 4Z" />,
  crown: <><path d="m3 7 4 4 5-6 5 6 4-4-2 12H5Z" /><path d="M5 21h14" /></>,
  door: <><path d="M10 4H4v16h6M14 8l4 4-4 4m4-4H8" /></>,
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
  bell: <><path d="M18 9a6 6 0 0 0-12 0c0 5-2 6-2 6h16s-2-1-2-6" /><path d="M10 20a2.4 2.4 0 0 0 4 0" /></>,
  shield: <><path d="M12 3 5 6v5c0 4.4 2.9 8.3 7 10 4.1-1.7 7-5.6 7-10V6Z" /><path d="m9 12 2 2 4-4" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M3 3l18 18M10.6 6.8A9.7 9.7 0 0 1 12 6.7c6 0 9.5 5.3 9.5 5.3a17 17 0 0 1-2.6 3.2M6.3 8.1A17.6 17.6 0 0 0 2.5 12S6 17.3 12 17.3c1.4 0 2.6-.3 3.7-.7" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
};

/** Small, consistent outline icon set; branding remains the approved artwork. */
export function WorkspaceIcon({ name, size = 22, ...props }: SVGProps<SVGSVGElement> & { name: WorkspaceIconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>{paths[name]}</svg>;
}
