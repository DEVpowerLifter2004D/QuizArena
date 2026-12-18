import { useEffect, useRef, useState } from 'react';
import { addRoomListener, addRoomStatusListener, getRoomStatus, releaseRoomSocket, startRoomSocket } from '../realtime/roomSocket';
import type { RoomEventListener } from '../realtime/roomSocket';
import type { RoomSocketStatus } from '../types/battle.types';

interface Options {
  roomId: number | null;
  roomCode: string | null;
  token: string | null;
  userId: number | null;
  onEvent: RoomEventListener;
  onError?: (error: unknown) => void;
  enabled?: boolean;
}

/** Connects to the room while mounted and shares one transport across routes. */
export function useRoomSocket({ roomId, roomCode, token, userId, onEvent, onError, enabled = true }: Options): RoomSocketStatus {
  const eventRef = useRef(onEvent);
  const errorRef = useRef(onError);
  eventRef.current = onEvent;
  errorRef.current = onError;
  const [status, setStatus] = useState<RoomSocketStatus>(getRoomStatus());

  useEffect(() => {
    if (!enabled || !roomId || !roomCode || !token || !userId) return;
    let mounted = true;
    const offEvent = addRoomListener((event, payload) => { if (mounted) eventRef.current(event, payload); });
    const offStatus = addRoomStatusListener(next => { if (mounted) setStatus(next); });
    startRoomSocket({ roomId, roomCode, token, userId }).catch(error => { if (mounted) errorRef.current?.(error); });
    return () => {
      mounted = false;
      offEvent();
      offStatus();
      releaseRoomSocket();
    };
  }, [enabled, roomId, roomCode, token, userId]);

  return status;
}
