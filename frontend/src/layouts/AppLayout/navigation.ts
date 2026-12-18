import type { WorkspaceIconName } from '@/shared/components/ui/WorkspaceIcon';

export const WORKSPACE_ROUTES = {
  home: '/home', learn: '/learn', battle: '/battle', progress: '/progress', profile: '/profile',
} as const;

export type WorkspaceKey = keyof typeof WORKSPACE_ROUTES;
export interface WorkspaceDestination { key: WorkspaceKey; path: string; label: string; icon: WorkspaceIconName; implemented: boolean; description: string }

export const WORKSPACE_NAVIGATION: readonly WorkspaceDestination[] = [
  { key: 'home', path: WORKSPACE_ROUTES.home, label: 'Home', icon: 'home', implemented: true, description: 'Your learning workspace' },
  { key: 'learn', path: WORKSPACE_ROUTES.learn, label: 'Learn', icon: 'book', implemented: true, description: 'Explore quizzes, review due cards, practise your weak concepts and follow your recovery.' },
  { key: 'battle', path: WORKSPACE_ROUTES.battle, label: 'Battle', icon: 'swords', implemented: true, description: 'Create a room, invite friends and battle through a live quiz.' },
  { key: 'progress', path: WORKSPACE_ROUTES.progress, label: 'Progress', icon: 'chart', implemented: true, description: 'See how much you have studied and what to focus on next.' },
  { key: 'profile', path: WORKSPACE_ROUTES.profile, label: 'Profile', icon: 'user', implemented: true, description: 'Your account, your learning and your match history.' },
];

/** Settings opens from Profile and the Account Menu; it is not a Dock item. */
const SETTINGS_DESTINATION: WorkspaceDestination = {
  key: 'profile', path: '/settings', label: 'Settings', icon: 'settings', implemented: true,
  description: 'Your account, security and review reminders.',
};

export function workspaceDestination(pathname: string): WorkspaceDestination {
  if (pathname === SETTINGS_DESTINATION.path || pathname.startsWith(`${SETTINGS_DESTINATION.path}/`)) return SETTINGS_DESTINATION;
  return WORKSPACE_NAVIGATION.find(item => pathname === item.path || pathname.startsWith(`${item.path}/`)) ?? WORKSPACE_NAVIGATION[0];
}
