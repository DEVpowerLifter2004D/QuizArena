// src/features/useGameHub/useGameHub.ts
import { useEffect, useRef } from 'react';
import * as signalR from '@microsoft/signalr';
import { startConnection } from '../../services/signalr';
import { useAuth } from '../auth/auth.context';

interface GameHubCallbacks {
  onRoomUpdated?: (room: any) => void;
  onGameStarted?: (room: any) => void;
  onLeaderboardUpdated?: (room: any) => void;
  onGameFinished?: (room: any) => void;
  onNewMessage?: (message: any) => void;
  onPlayerJoined?: (username: string) => void;
  onKickedFromRoom?: (roomCode: string) => void;
  onRoomReset?: (room: any) => void; // 🔥 THÊM CALLBACK MỚI
}

export const useGameHub = (roomCode: string | undefined, callbacks: GameHubCallbacks) => {
  const { token } = useAuth();
  const connectionRef = useRef<signalR.HubConnection | null>(null);
  const isJoinedRef = useRef(false);

  useEffect(() => {
    if (!token || !roomCode) return;

    let isMounted = true;

    const setupConnection = async () => {
      try {
        const connection = await startConnection(token);
        
        if (!isMounted) return;
        
        connectionRef.current = connection;

        if (!isJoinedRef.current) {
          await connection.invoke('JoinRoom', roomCode);
          isJoinedRef.current = true;
          console.log(`✅ Joined room: ${roomCode}`);
        }

        // Register event listeners
        connection.on('RoomUpdated', (room) => {
          console.log('🔄 Room Updated:', room);
          callbacks.onRoomUpdated?.(room);
        });

        connection.on('GameStarted', (room) => {
          console.log('🎮 Game Started:', room);
          callbacks.onGameStarted?.(room);
        });

        connection.on('LeaderboardUpdated', (room) => {
          console.log('📊 Leaderboard Updated:', room);
          callbacks.onLeaderboardUpdated?.(room);
        });

        connection.on('GameFinished', (room) => {
          console.log('🏁 Game Finished:', room);
          callbacks.onGameFinished?.(room);
        });

        // 🔥 THÊM EVENT LISTENER CHO ROOM RESET
        connection.on('RoomReset', (room) => {
          console.log('🔄 Room Reset:', room);
          callbacks.onRoomReset?.(room);
        });

        connection.on('NewMessage', (message) => {
          console.log('💬 New Message:', message);
          callbacks.onNewMessage?.(message);
        });

        connection.on('PlayerJoined', (username) => {
          console.log('👤 Player Joined:', username);
          callbacks.onPlayerJoined?.(username);
        });

        connection.on('KickedFromRoom', (code) => {
          console.log('❌ Kicked from room:', code);
          callbacks.onKickedFromRoom?.(code);
        });

      } catch (error) {
        console.error('SignalR Setup Error:', error);
      }
    };

    setupConnection();

    return () => {
      isMounted = false;
      
      if (connectionRef.current && isJoinedRef.current) {
        connectionRef.current.invoke('LeaveRoom', roomCode).catch(console.error);
        isJoinedRef.current = false;
      }
    };
  }, [token, roomCode]);

  const sendMessage = async (message: string) => {
    if (!connectionRef.current || !roomCode) return;
    
    try {
      await connectionRef.current.invoke('SendMessage', roomCode, message);
    } catch (error) {
      console.error('Send message error:', error);
    }
  };

  return { connection: connectionRef.current, sendMessage };
};