import { createContext, useContext } from 'react';

export const WorkspaceContext = createContext<{ openSearch: () => void } | null>(null);
export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error('Workspace actions require AppLayout.');
  return value;
}
