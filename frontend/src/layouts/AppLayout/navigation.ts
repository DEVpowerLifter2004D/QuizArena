import type { WorkspaceIconName } from '@/shared/components/ui/WorkspaceIcon';

export const WORKSPACE_ROUTES = {
  home: '/home', learn: '/learn', review: '/review', battle: '/battle', progress: '/progress', profile: '/profile',
} as const;

export type WorkspaceKey = keyof typeof WORKSPACE_ROUTES;
export interface WorkspaceDestination { key: WorkspaceKey; path: string; label: string; icon: WorkspaceIconName; implemented: boolean; description: string }

export const WORKSPACE_NAVIGATION: readonly WorkspaceDestination[] = [
  { key: 'home', path: WORKSPACE_ROUTES.home, label: 'Home', icon: 'home', implemented: true, description: 'Your learning workspace' },
  { key: 'learn', path: WORKSPACE_ROUTES.learn, label: 'Learn', icon: 'book', implemented: false, description: 'The learning workspace will arrive in a later phase.' },
  { key: 'review', path: WORKSPACE_ROUTES.review, label: 'Review', icon: 'review', implemented: false, description: 'The review workspace will arrive in a later phase.' },
  { key: 'battle', path: WORKSPACE_ROUTES.battle, label: 'Battle', icon: 'swords', implemented: false, description: 'The battle workspace will arrive in a later phase.' },
  { key: 'progress', path: WORKSPACE_ROUTES.progress, label: 'Progress', icon: 'chart', implemented: false, description: 'The full progress workspace will arrive in a later phase.' },
  { key: 'profile', path: WORKSPACE_ROUTES.profile, label: 'Profile', icon: 'user', implemented: false, description: 'The profile workspace will arrive in a later phase.' },
];

export function workspaceDestination(pathname: string): WorkspaceDestination {
  return WORKSPACE_NAVIGATION.find(item => pathname === item.path || pathname.startsWith(`${item.path}/`)) ?? WORKSPACE_NAVIGATION[0];
}
