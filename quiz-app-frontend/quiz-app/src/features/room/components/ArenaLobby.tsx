import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRooms } from '../hooks/useRooms';
import RoomCard from './RoomCard';
import CreateRoomModal from './CreateRoomModal';
import { roomApi } from '../../../api/roomApi';

const DIFFICULTIES = ['Easy', 'Medium', 'Hard', 'Expert'];

export default function ArenaLobby() {
  const navigate = useNavigate();
  const { rooms, isLoading, error, refetch } = useRooms();

  const [showCreate, setShowCreate] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [filterDifficulty, setFilterDifficulty] = useState('');
  const [filterCategories, setFilterCategories] = useState<string[]>([]);

  // Lấy unique categories từ rooms
  const availableCategories = useMemo(() => {
    const cats = rooms
      .map(r => r.quizSet?.category?.name)
      .filter(Boolean) as string[];
    return [...new Set(cats)];
  }, [rooms]);

  // Filter rooms
  const filteredRooms = useMemo(() => {
    return rooms.filter(r => {
      if (filterDifficulty && r.quizSet?.difficultyLabel !== filterDifficulty) return false;
      if (filterCategories.length > 0) {
        const cat = r.quizSet?.category?.name ?? '';
        if (!filterCategories.includes(cat)) return false;
      }
      return true;
    });
  }, [rooms, filterDifficulty, filterCategories]);

  const toggleCategory = (cat: string) => {
    setFilterCategories(prev =>
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    );
  };

  const handleJoin = async (roomCode: string) => {
    setIsJoining(true);
    setJoinError('');
    try {
      await roomApi.joinRoom(roomCode);
      navigate(`/room/${roomCode}`);
    } catch (err: any) {
      setJoinError(err?.response?.data?.message || 'Failed to join room.');
    } finally {
      setIsJoining(false);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    await handleJoin(joinCode.trim().toUpperCase());
  };

  const handleCreated = (roomCode: string) => {
    setShowCreate(false);
    navigate(`/room/${roomCode}`);
  };

  return (
    <div className="arena-root">
      {showCreate && (
        <CreateRoomModal
          onClose={() => setShowCreate(false)}
          onCreated={handleCreated}
        />
      )}

      {/* ── Sidebar ── */}
      <aside className="arena-sidebar">
        {/* Create + Join */}
        <div className="arena-sidebar-card">
          <button className="arena-create-btn" onClick={() => setShowCreate(true)}>
            <span className="material-symbols-outlined">add_circle</span>
            Create Room
          </button>

          <div className="arena-divider" />

          <p className="arena-sidebar-label">Join Private Room</p>
          <form onSubmit={handleJoinByCode} className="arena-join-form">
            <input
              type="text"
              placeholder="Enter Code"
              value={joinCode}
              onChange={e => setJoinCode(e.target.value.toUpperCase())}
              maxLength={8}
              disabled={isJoining}
            />
            <button type="submit" disabled={isJoining || !joinCode.trim()}>
              {isJoining
                ? <span className="auth-spinner" style={{ width: 14, height: 14 }} />
                : <span className="material-symbols-outlined">arrow_forward</span>
              }
            </button>
          </form>
          {joinError && <p className="arena-join-error">{joinError}</p>}
        </div>

        {/* Filters */}
        <div className="arena-sidebar-card">
          <h3 className="arena-filter-title">Filters</h3>

          {availableCategories.length > 0 && (
            <>
              <p className="arena-sidebar-label">Category</p>
              <div className="arena-filter-list">
                {availableCategories.map(cat => (
                  <label key={cat} className="arena-checkbox-label">
                    <input
                      type="checkbox"
                      checked={filterCategories.includes(cat)}
                      onChange={() => toggleCategory(cat)}
                    />
                    <span>{cat}</span>
                  </label>
                ))}
              </div>
            </>
          )}

          <p className="arena-sidebar-label" style={{ marginTop: 16 }}>Difficulty</p>
          <div className="arena-difficulty-tags">
            <button
              className={`arena-diff-tag ${filterDifficulty === '' ? 'active' : ''}`}
              onClick={() => setFilterDifficulty('')}
            >All</button>
            {DIFFICULTIES.map(d => (
              <button
                key={d}
                className={`arena-diff-tag ${filterDifficulty === d ? 'active' : ''}`}
                onClick={() => setFilterDifficulty(d === filterDifficulty ? '' : d)}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* ── Main ── */}
      <section className="arena-main">
        {/* Header */}
        <div className="arena-main-header">
          <div>
            <h1 className="arena-main-title">Public Arena</h1>
            <p className="arena-main-sub">
              {isLoading ? 'Loading...' : `${filteredRooms.length} room${filteredRooms.length !== 1 ? 's' : ''} available`}
            </p>
          </div>
          <button className="arena-refresh-btn" onClick={refetch} disabled={isLoading}>
            <span className={`material-symbols-outlined ${isLoading ? 'arena-spin' : ''}`}>refresh</span>
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>
        )}

        {/* Loading skeleton */}
        {isLoading && (
          <div className="arena-grid">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="room-card-skeleton" />
            ))}
          </div>
        )}

        {/* Empty */}
        {!isLoading && filteredRooms.length === 0 && (
          <div className="arena-empty">
            <span className="material-symbols-outlined">sports_esports</span>
            <p>No rooms found</p>
            <span>Try adjusting filters or create your own room</span>
          </div>
        )}

        {/* Room grid */}
        {!isLoading && filteredRooms.length > 0 && (
          <div className="arena-grid">
            {filteredRooms.map(room => (
              <RoomCard key={room.id} room={room} onJoin={handleJoin} />
            ))}
          </div>
        )}
      </section>

      <style>{arenaCSS}</style>
    </div>
  );
}

// ── CSS ────────────────────────────────────────────────────────
const arenaCSS = `
.arena-root {
  display: flex;
  gap: 20px;
  padding: 24px;
  height: 100%;
  overflow: hidden;
  font-family: 'Inter', sans-serif;
}

/* ── Sidebar ── */
.arena-sidebar {
  width: 240px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
}
.arena-sidebar-card {
  background: rgba(18,18,18,0.72);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 12px;
  padding: 16px;
}
.arena-create-btn {
  width: 100%;
  background: #fff;
  color: #000;
  border: none;
  border-radius: 8px;
  padding: 10px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: background 0.2s;
}
.arena-create-btn:hover { background: #e5e5e5; }
.arena-create-btn .material-symbols-outlined { font-size: 18px; }

.arena-divider {
  height: 1px;
  background: rgba(255,255,255,0.08);
  margin: 14px 0;
}
.arena-sidebar-label {
  font-size: 11px;
  font-weight: 700;
  color: rgba(255,255,255,0.4);
  text-transform: uppercase;
  letter-spacing: 0.6px;
  margin-bottom: 8px;
}
.arena-join-form {
  display: flex;
  gap: 6px;
}
.arena-join-form input {
  flex: 1;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 6px;
  padding: 8px 10px;
  font-size: 13px;
  color: #fff;
  outline: none;
  letter-spacing: 2px;
  font-weight: 700;
  transition: border-color 0.2s;
}
.arena-join-form input:focus { border-color: rgba(255,255,255,0.35); }
.arena-join-form input::placeholder { letter-spacing: 0; font-weight: 400; color: rgba(255,255,255,0.3); }
.arena-join-form button {
  background: rgba(255,255,255,0.08);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 6px;
  padding: 0 10px;
  color: #fff;
  cursor: pointer;
  display: flex;
  align-items: center;
  transition: background 0.2s;
}
.arena-join-form button:hover:not(:disabled) { background: rgba(255,255,255,0.15); }
.arena-join-form button:disabled { opacity: 0.4; cursor: not-allowed; }
.arena-join-form .material-symbols-outlined { font-size: 18px; }
.arena-join-error {
  font-size: 12px;
  color: #fca5a5;
  margin-top: 6px;
}

.arena-filter-title {
  font-size: 15px;
  font-weight: 700;
  color: #fff;
  margin-bottom: 14px;
}
.arena-filter-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.arena-checkbox-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: rgba(255,255,255,0.6);
  cursor: pointer;
  transition: color 0.2s;
}
.arena-checkbox-label:hover { color: #fff; }
.arena-checkbox-label input {
  width: 14px; height: 14px;
  accent-color: #b4c5ff;
}
.arena-difficulty-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.arena-diff-tag {
  padding: 4px 10px;
  border-radius: 20px;
  border: 1px solid rgba(255,255,255,0.15);
  background: transparent;
  color: rgba(255,255,255,0.5);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
}
.arena-diff-tag:hover { color: #fff; border-color: rgba(255,255,255,0.35); }
.arena-diff-tag.active {
  background: rgba(180,197,255,0.15);
  border-color: rgba(180,197,255,0.5);
  color: #b4c5ff;
}

/* ── Main ── */
.arena-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.arena-main-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 18px;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(255,255,255,0.08);
}
.arena-main-title {
  font-size: 28px;
  font-weight: 900;
  color: #fff;
  letter-spacing: -0.5px;
}
.arena-main-sub {
  font-size: 13px;
  color: rgba(255,255,255,0.4);
  margin-top: 2px;
}
.arena-refresh-btn {
  background: none;
  border: none;
  color: rgba(255,255,255,0.4);
  cursor: pointer;
  padding: 6px;
  border-radius: 6px;
  transition: all 0.2s;
  display: flex;
  align-items: center;
}
.arena-refresh-btn:hover { color: #fff; background: rgba(255,255,255,0.07); }
.arena-refresh-btn .material-symbols-outlined { font-size: 22px; }
.arena-spin { animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.arena-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
  overflow-y: auto;
  padding-bottom: 8px;
  scrollbar-width: thin;
  scrollbar-color: rgba(255,255,255,0.1) transparent;
}

.arena-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: rgba(255,255,255,0.25);
  padding: 60px 0;
}
.arena-empty .material-symbols-outlined { font-size: 48px; }
.arena-empty p { font-size: 16px; font-weight: 700; color: rgba(255,255,255,0.4); }
.arena-empty span { font-size: 13px; }

/* ── Room Card ── */
.room-card {
  background: rgba(18,18,18,0.72);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  position: relative;
  overflow: hidden;
  transition: border-color 0.2s, transform 0.2s;
  cursor: pointer;
}
.room-card:hover:not(.room-card--disabled) {
  border-color: rgba(255,255,255,0.25);
  transform: translateY(-2px);
}
.room-card--disabled { opacity: 0.55; cursor: default; }
.room-card-glow {
  position: absolute; top: -16px; right: -16px;
  width: 80px; height: 80px;
  background: rgba(180,197,255,0.06);
  border-radius: 50%;
  filter: blur(20px);
  transition: transform 0.5s;
  pointer-events: none;
}
.room-card:hover .room-card-glow { transform: scale(2); }

.room-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.room-category-badge {
  font-size: 11px;
  font-weight: 700;
  background: rgba(0,0,0,0.5);
  border: 1px solid rgba(255,255,255,0.15);
  color: #fff;
  padding: 3px 8px;
  border-radius: 4px;
  letter-spacing: 0.3px;
}
.room-player-count {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 600;
  color: #b4c5ff;
}
.room-card-title {
  font-size: 16px;
  font-weight: 700;
  color: #fff;
  line-height: 1.3;
}
.room-card-meta {
  display: flex;
  gap: 10px;
}
.room-meta-item {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  color: rgba(255,255,255,0.35);
  font-weight: 600;
}
.room-card-bottom {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 2px;
}
.room-card-status { display: flex; align-items: center; gap: 8px; }
.room-status {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.3px;
}
.room-status--waiting { color: #4edea3; }
.room-status--playing { color: #fca5a5; }
.room-difficulty {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 4px;
  border: 1px solid;
}
.room-badge--easy   { color: #4ade80; border-color: rgba(74,222,128,0.3); background: rgba(74,222,128,0.08); }
.room-badge--medium { color: #facc15; border-color: rgba(250,204,21,0.3); background: rgba(250,204,21,0.08); }
.room-badge--hard   { color: #f87171; border-color: rgba(248,113,113,0.3); background: rgba(248,113,113,0.08); }
.room-badge--expert { color: #c084fc; border-color: rgba(192,132,252,0.3); background: rgba(192,132,252,0.08); }
.room-join-btn {
  background: #fff;
  color: #000;
  border: none;
  border-radius: 6px;
  padding: 5px 14px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s;
}
.room-join-btn:hover:not(:disabled) { background: #e5e5e5; }
.room-join-btn:disabled {
  background: rgba(255,255,255,0.1);
  color: rgba(255,255,255,0.3);
  cursor: not-allowed;
}

/* Skeleton */
.room-card-skeleton {
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.06);
  border-radius: 12px;
  height: 140px;
  animation: pulse 1.5s ease-in-out infinite;
}
@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

/* ── Modal ── */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.7);
  backdrop-filter: blur(4px);
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.modal-box {
  background: rgba(20,20,22,0.96);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 16px;
  padding: 28px;
  width: 100%;
  max-width: 480px;
  font-family: 'Inter', sans-serif;
  animation: fadeUp 0.25s ease both;
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 22px;
}
.modal-title {
  font-size: 20px;
  font-weight: 700;
  color: #fff;
}
.modal-close {
  background: none;
  border: none;
  color: rgba(255,255,255,0.4);
  cursor: pointer;
  display: flex;
  transition: color 0.2s;
}
.modal-close:hover { color: #fff; }
.modal-form { display: flex; flex-direction: column; gap: 16px; }
.modal-field { display: flex; flex-direction: column; gap: 6px; }
.modal-field label {
  font-size: 12px;
  font-weight: 700;
  color: rgba(255,255,255,0.5);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.modal-field input,
.modal-field select {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 13px;
  color: #fff;
  outline: none;
  transition: border-color 0.2s;
  font-family: 'Inter', sans-serif;
}
.modal-field input:focus,
.modal-field select:focus { border-color: rgba(255,255,255,0.35); }
.modal-field select option { background: #1a1a1e; }
.modal-row { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; }
.modal-toggles { display: flex; gap: 8px; }
.modal-toggle-btn {
  flex: 1;
  padding: 10px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.12);
  background: transparent;
  color: rgba(255,255,255,0.4);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: all 0.2s;
  font-family: 'Inter', sans-serif;
}
.modal-toggle-btn .material-symbols-outlined { font-size: 16px; }
.modal-toggle-btn:hover { color: #fff; border-color: rgba(255,255,255,0.3); }
.modal-toggle-btn.active {
  background: rgba(180,197,255,0.12);
  border-color: rgba(180,197,255,0.4);
  color: #b4c5ff;
}
.modal-submit {
  width: 100%;
  padding: 12px;
  background: #fff;
  color: #000;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Inter', sans-serif;
  margin-top: 4px;
}
.modal-submit:hover:not(:disabled) { background: #e5e5e5; }
.modal-submit:disabled { opacity: 0.5; cursor: not-allowed; }
`;