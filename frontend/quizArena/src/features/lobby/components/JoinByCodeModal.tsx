// src/features/lobby/components/JoinByCodeModal.tsx
import React, { useState } from 'react';
import { X } from 'lucide-react';
import styles from '../../../styles/Modal.module.scss';

interface JoinByCodeModalProps {
  onClose: () => void;
  onJoin: (roomCode: string) => void;
}

const JoinByCodeModal: React.FC<JoinByCodeModalProps> = ({ onClose, onJoin }) => {
  const [roomCode, setRoomCode] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const code = roomCode.trim().toUpperCase();
    if (code.length !== 8) {
      alert('Room code must be 8 characters');
      return;
    }

    onJoin(code);
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '450px' }}>
        <div className={styles.modalHeader}>
          <h2>JOIN BY CODE</h2>
          <button className={styles.closeBtn} onClick={onClose}>
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.modalBody}>
          <div className={styles.formGroup}>
            <label>Enter Room Code</label>
            <input
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="ABCD1234"
              maxLength={8}
              style={{ 
                fontSize: '24px', 
                textAlign: 'center', 
                letterSpacing: '4px',
                fontWeight: 700
              }}
            />
            <small style={{ color: '#8892a6', marginTop: '8px', display: 'block' }}>
              Ask the host for the 8-character room code
            </small>
          </div>

          <div className={styles.modalFooter}>
            <button type="button" className={styles.btnCancel} onClick={onClose}>
              CANCEL
            </button>
            <button type="submit" className={styles.btnSubmit}>
              JOIN ROOM
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default JoinByCodeModal;