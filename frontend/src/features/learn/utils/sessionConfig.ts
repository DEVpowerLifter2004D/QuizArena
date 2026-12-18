/** Frozen pre-session configuration for Test and Exam. It is stored per
 *  account, quiz and mode, then consumed once when the session snapshot is built. */
export interface SessionConfig {
  count: number;
  durationSeconds: number | null;
  shuffle: boolean;
}

const storageKey = (userId: number, quizId: number, mode: string) =>
  `quizarena.learn.config.v1:${userId}:${quizId}:${mode}`;

export function saveSessionConfig(userId: number, quizId: number, mode: string, config: SessionConfig) {
  try { sessionStorage.setItem(storageKey(userId, quizId, mode), JSON.stringify(config)); } catch { /* The session falls back to defaults. */ }
}

export function takeSessionConfig(userId: number, quizId: number, mode: string): SessionConfig | null {
  try {
    const raw = sessionStorage.getItem(storageKey(userId, quizId, mode));
    if (!raw) return null;
    sessionStorage.removeItem(storageKey(userId, quizId, mode));
    const value = JSON.parse(raw) as SessionConfig;
    if (!Number.isSafeInteger(value.count) || value.count <= 0) return null;
    if (value.durationSeconds !== null && (!Number.isFinite(value.durationSeconds) || value.durationSeconds <= 0)) return null;
    return { count: value.count, durationSeconds: value.durationSeconds, shuffle: Boolean(value.shuffle) };
  } catch { return null; }
}

/** A stable shuffle so the frozen snapshot keeps its order on every render. */
export function shuffleQuestions<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}
