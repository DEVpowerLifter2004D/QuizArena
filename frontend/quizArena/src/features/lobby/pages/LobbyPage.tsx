// src/features/lobby/pages/LobbyPage.tsx
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { lobbyApi } from '../lobby.api';
import type { RoomDto } from '../lobby.types';
import CreateRoomModal from '../components/CreateRoomModal';
import JoinByCodeModal from '../components/JoinByCodeModal';
import RoomCard from '../components/RoomCard';
import styles from '../../../styles/lobby.module.scss';
import { Plus, Hash, RefreshCw } from 'lucide-react';

const LobbyPage: React.FC = () => {
  const [rooms, setRooms] = useState<RoomDto[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    loadRooms();
    console.log('LobbyPage mounted');
    // Auto refresh every 5 seconds
    const interval = setInterval(loadRooms, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadRooms = async () => {
    try {
      const data = await lobbyApi.getOpenRooms();
      console.log('Loaded rooms:', data);
      setRooms(data);
    } catch (error) {
      console.error('Failed to load rooms:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRoom = async (roomData: any) => {
    try {
      const room = await lobbyApi.createRoom(roomData);
            console.log('Room created:', room);

      navigate(`/room/${room.roomCode}`);
      console.log('Room created:', room);
    } catch (error: any) {
      alert(error.response?.data?.message || 'Failed to create room');
    }
  };

  const handleJoinRoom = async (roomCode: string) => {
    try {
      await lobbyApi.joinRoomByCode(roomCode);
      navigate(`/room/${roomCode}`);
        console.log('Joined room:', roomCode);
    } catch (error: any) {
      alert(error.response?.data?.message || 'Failed to join room');
    }
  };

  return (
    <div className={styles.lobby}>
      <div className={styles.header}>
        <div className={styles.headerContent}>
          <h1 className={styles.title}>GAME LOBBY</h1>
          <p className={styles.subtitle}>Choose your battlefield</p>
        </div>
        
        <div className={styles.actions}>
          <button className={styles.btnPrimary} onClick={() => setShowCreateModal(true)}>
            <Plus size={18} />
            <span>CREATE ROOM</span>
          </button>
          <button className={styles.btnSecondary} onClick={() => setShowJoinModal(true)}>
            <Hash size={18} />
            <span>JOIN BY CODE</span>
          </button>
          <button className={styles.btnRefresh} onClick={loadRooms}>
            <RefreshCw size={18} />
          </button>
        </div>
      </div>

      <div className={styles.roomsSection}>
        <div className={styles.sectionHeader}>
          <h2>AVAILABLE ROOMS</h2>
          <span className={styles.roomCount}>{rooms.length} rooms</span>
        </div>

        {loading ? (
          <div className={styles.loading}>Loading rooms...</div>
        ) : rooms.length === 0 ? (
          <div className={styles.empty}>
            <p>No rooms available. Be the first to create one!</p>
          </div>
        ) : (
          <div className={styles.roomGrid}>
            {rooms.map((room) => (
              <RoomCard 
                key={room.id} 
                room={room} 
                onJoin={() => handleJoinRoom(room.roomCode)} 
              />
            ))}
          </div>
        )}
      </div>

      {showCreateModal && (
        <CreateRoomModal 
          onClose={() => setShowCreateModal(false)}
          onCreate={handleCreateRoom}
        />
      )}

      {showJoinModal && (
        <JoinByCodeModal
          onClose={() => setShowJoinModal(false)}
          onJoin={handleJoinRoom}
        />
      )}
    </div>
  );
};

export default LobbyPage;