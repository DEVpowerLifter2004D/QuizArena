// pages/ArenaPage.tsx
import AppShell from '../components/layout/AppShell';
import ArenaLobby from '../features/room/components/ArenaLobby';

export default function ArenaPage() {
  return (
    <AppShell activeNav="arena">
      <ArenaLobby />
    </AppShell>
  );
}