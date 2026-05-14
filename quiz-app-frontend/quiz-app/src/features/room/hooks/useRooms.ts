import { useState, useEffect, useCallback } from 'react';
import { roomApi, type RoomDto } from '../../../api/roomApi';

export function useRooms() {
  const [rooms, setRooms] = useState<RoomDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchRooms = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await roomApi.getOpenRooms();
      setRooms(data);
    } catch {
      setError('Failed to load rooms.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  return { rooms, isLoading, error, refetch: fetchRooms };
}