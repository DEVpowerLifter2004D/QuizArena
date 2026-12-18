import { useEffect } from 'react';
import { useAppSelector } from '@/features/auth/store/hooks';
import {
  dropLearningNotifications,
  retainLearningNotifications,
  startLearningNotifications,
  stopLearningNotifications,
} from './learningNotifications';

/** Mounts once inside the authenticated shell and owns the notification socket. */
export function LearningNotificationBridge() {
  const token = useAppSelector(state => state.auth.token);
  const userId = useAppSelector(state => state.auth.user?.id);

  useEffect(() => {
    if (!token || !userId) { stopLearningNotifications(); return; }
    retainLearningNotifications();
    void startLearningNotifications(token, userId);
    return () => { dropLearningNotifications(); };
  }, [token, userId]);

  // A cleared session must drop the old account's socket immediately.
  useEffect(() => () => { stopLearningNotifications(); }, []);

  return null;
}
