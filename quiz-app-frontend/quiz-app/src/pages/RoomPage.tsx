// pages/RoomPage.tsx
import AppShell from '../components/layout/AppShell';
import WaitingRoom from '../features/room/components/WaitingRoom';

export default function RoomPage() {
  return (
    <AppShell activeNav="arena">
      <WaitingRoom />
    </AppShell>
  );
}