// src/features/lobby/components/CreateRoomModal.tsx
import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { lobbyApi } from '../lobby.api';
import type { CategoryDto } from '../lobby.types';
import styles from '../../../styles/Modal.module.scss';
import { data } from 'react-router-dom';

interface CreateRoomModalProps {
  onClose: () => void;
  onCreate: (data: any) => void;
}

const CreateRoomModal: React.FC<CreateRoomModalProps> = ({ onClose, onCreate }) => {
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [formData, setFormData] = useState({
    title: '',
    categoryId: 0,
    questionCount: 10,
    timePerQuestion: 30,
    maxPlayers: 10,
    isPublic: true,
    isSoloMode: false
  });

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      const data = await lobbyApi.getCategories();
      console.log(data); // Debug line to check the fetched categories
      setCategories(data);
      if (data.length > 0) {
        setFormData(prev => ({ ...prev, categoryId: data[0].id }));
      }
    } catch (error) {
      console.error('Failed to load categories:', error);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.title.trim()) {
      alert('Please enter a room title');
      return;
    }

    onCreate(formData);
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h2>CREATE ROOM</h2>
          <button className={styles.closeBtn} onClick={onClose}>
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.modalBody}>
          <div className={styles.formGroup}>
            <label>Room Title *</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="Enter room name"
              maxLength={50}
            />
          </div>

          <div className={styles.formGroup}>
            <label>Category *</label>
            <select
              value={formData.categoryId}
              onChange={(e) => setFormData({ ...formData, categoryId: Number(e.target.value) })}
            >
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>

          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label>Questions</label>
              <input
                type="number"
                min="5"
                max="50"
                value={formData.questionCount}
                onChange={(e) => setFormData({ ...formData, questionCount: Number(e.target.value) })}
              />
            </div>

            <div className={styles.formGroup}>
              <label>Time per Question (s)</label>
              <input
                type="number"
                min="10"
                max="120"
                value={formData.timePerQuestion}
                onChange={(e) => setFormData({ ...formData, timePerQuestion: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className={styles.formGroup}>
            <label>Max Players</label>
            <input
              type="number"
              min="2"
              max="50"
              value={formData.maxPlayers}
              onChange={(e) => setFormData({ ...formData, maxPlayers: Number(e.target.value) })}
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.checkbox}>
              <input
                type="checkbox"
                checked={formData.isPublic}
                onChange={(e) => setFormData({ ...formData, isPublic: e.target.checked })}
              />
              <span>Public Room (visible in lobby)</span>
            </label>
          </div>

          <div className={styles.modalFooter}>
            <button type="button" className={styles.btnCancel} onClick={onClose}>
              CANCEL
            </button>
            <button type="submit" className={styles.btnSubmit}>
              CREATE ROOM
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateRoomModal;