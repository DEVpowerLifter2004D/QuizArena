// src/features/room/components/RoomSettings.tsx
import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import type{ RoomDto, UpdateRoomSettingsDto } from '../room.types';
import { lobbyApi } from '../../lobby/lobby.api';
import type { CategoryDto } from '../../lobby/lobby.types';
import styles from '../../../styles/Modal.module.scss';

interface RoomSettingsProps {
  room: RoomDto;
  onClose: () => void;
  onUpdate: (settings: UpdateRoomSettingsDto) => void;
}

const RoomSettings: React.FC<RoomSettingsProps> = ({ room, onClose, onUpdate }) => {
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [formData, setFormData] = useState<UpdateRoomSettingsDto>({
    categoryId: room.categoryId,
    questionCount: room.questionCount,
    timePerQuestion: room.timePerQuestion
  });

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      const data = await lobbyApi.getCategories();
      setCategories(data);
    } catch (error) {
      console.error('Failed to load categories:', error);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdate(formData);
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h2>ROOM SETTINGS</h2>
          <button className={styles.closeBtn} onClick={onClose}>
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.modalBody}>
          <div className={styles.formGroup}>
            <label>Category</label>
            <select
              value={formData.categoryId || ''}
              onChange={(e) => setFormData({ ...formData, categoryId: Number(e.target.value) })}
            >
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
            <small style={{ color: '#8892a6', marginTop: '4px', display: 'block' }}>
              Change the question category
            </small>
          </div>

          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label>Questions</label>
              <input
                type="number"
                min="5"
                max="50"
                value={formData.questionCount || ''}
                onChange={(e) => setFormData({ ...formData, questionCount: Number(e.target.value) })}
              />
            </div>

            <div className={styles.formGroup}>
              <label>Time per Question (s)</label>
              <input
                type="number"
                min="10"
                max="120"
                value={formData.timePerQuestion || ''}
                onChange={(e) => setFormData({ ...formData, timePerQuestion: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className={styles.modalFooter}>
            <button type="button" className={styles.btnCancel} onClick={onClose}>
              CANCEL
            </button>
            <button type="submit" className={styles.btnSubmit}>
              UPDATE SETTINGS
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default RoomSettings;