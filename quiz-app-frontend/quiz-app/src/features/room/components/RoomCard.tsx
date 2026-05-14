import type { RoomDto } from '../../../api/roomApi';

const difficultyStyle: Record<string, string> = {
  Hard:   'room-badge--hard',
  Medium: 'room-badge--medium',
  Easy:   'room-badge--easy',
  Expert: 'room-badge--expert',
};

interface Props {
  room: RoomDto;
  onJoin: (roomCode: string) => void;
}

export default function RoomCard({ room, onJoin }: Props) {
  const playerCount = room.players?.length ?? 0;
  const isFull = playerCount >= room.maxPlayers;
  const isPlaying = room.status === 'Playing';
  const difficulty = room.quizSet?.difficultyLabel ?? 'Medium';
  const category = room.quizSet?.category?.name ?? 'General';

  return (
    <div className={`room-card ${isFull || isPlaying ? 'room-card--disabled' : ''}`}>
      <div className="room-card-glow" />

      {/* Top row */}
      <div className="room-card-top">
        <span className="room-category-badge">{category}</span>
        <span className="room-player-count">
          <span className="material-symbols-outlined" style={{ fontSize: 15 }}>group</span>
          {playerCount}/{room.maxPlayers}
        </span>
      </div>

      {/* Title */}
      <h3 className="room-card-title">{room.title}</h3>

      {/* Meta */}
      <div className="room-card-meta">
        <span className="room-meta-item">
          <span className="material-symbols-outlined" style={{ fontSize: 14 }}>quiz</span>
          {room.questionCount}Q
        </span>
        <span className="room-meta-item">
          <span className="material-symbols-outlined" style={{ fontSize: 14 }}>timer</span>
          {room.timePerQuestion}s
        </span>
        {!room.isPublic && (
          <span className="room-meta-item">
            <span className="material-symbols-outlined" style={{ fontSize: 14 }}>lock</span>
            Private
          </span>
        )}
      </div>

      {/* Bottom row */}
      <div className="room-card-bottom">
        <div className="room-card-status">
          {isPlaying ? (
            <span className="room-status room-status--playing">
              <span className="material-symbols-outlined" style={{ fontSize: 13 }}>play_arrow</span>
              In Progress
            </span>
          ) : (
            <span className="room-status room-status--waiting">
              <span className="material-symbols-outlined" style={{ fontSize: 13 }}>schedule</span>
              Waiting
            </span>
          )}
          <span className={`room-difficulty ${difficultyStyle[difficulty] ?? 'room-badge--medium'}`}>
            {difficulty}
          </span>
        </div>
        <button
          className="room-join-btn"
          disabled={isFull || isPlaying}
          onClick={() => onJoin(room.roomCode)}
        >
          {isFull ? 'Full' : isPlaying ? 'Started' : 'Join'}
        </button>
      </div>
    </div>
  );
}