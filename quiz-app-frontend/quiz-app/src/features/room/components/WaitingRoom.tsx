import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import { roomApi, type RoomDto } from '../../../api/roomApi';
import styles from './WaitingRoom.module.css';
import { useGameHub, type ChatMessage } from '../hooks/useGameHub';
import GameplayRoom from './GameplayRoom';

type RoomPlayer = RoomDto['players'][number];

function getApiErrorMessage(err: unknown, fallback: string) {
  return (err as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;
}

export default function WaitingRoom() {
  const { roomCode } = useParams<{ roomCode: string }>();
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.auth.user);

  const [room, setRoom] = useState<RoomDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [isReady, setIsReady] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [kickingPlayerId, setKickingPlayerId] = useState<number | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [justStartedGame, setJustStartedGame] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const syncRoom = useCallback((data: RoomDto) => {
    setRoom(prev => ({
      ...data,
      quizSet: data.quizSet ?? prev?.quizSet,
    }));
    if (data.status === 'Waiting') {
      setJustStartedGame(false);
    }
    const currentPlayer = data.players?.find(p => p.userId === user?.id);
    setIsReady(currentPlayer?.isReady ?? false);
  }, [user?.id]);

  const loadRoom = useCallback(async (showLoading = false) => {
    if (!roomCode) return;

    try {
      if (showLoading) setIsLoading(true);
      setError('');
      const data = await roomApi.getRoomByCode(roomCode);
      syncRoom(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load room'));
      setTimeout(() => navigate('/arena'), 3000);
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, [roomCode, navigate, syncRoom]);

  const lobbyHubRoomCode = !room || room.status === 'Waiting' ? roomCode : undefined;

  const { messages, isConnected, sendMessage } = useGameHub(lobbyHubRoomCode, {
    onPlayerJoined: () => {
      void loadRoom();
    },
    onRoomUpdated: syncRoom,
    onKickedFromRoom: kickedRoomCode => {
      if (kickedRoomCode === roomCode) {
        navigate('/arena', { replace: true });
      }
    },
    onGameStarted: startedRoom => {
      setJustStartedGame(true);
      if (startedRoom) {
        syncRoom(startedRoom);
      } else {
        void loadRoom();
      }
    },
    resolveAvatarUrl: userId => room?.players?.find(player => player.userId === userId)?.avatarUrl,
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!roomCode) return;
    void loadRoom(true);
  }, [roomCode, loadRoom]);

  useEffect(() => {
    if (!showLeaveConfirm) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLeaving) {
        setShowLeaveConfirm(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showLeaveConfirm, isLeaving]);

  const isHost = room?.hostId === user?.id;
  const allReady = room?.players?.every(p => p.isReady) ?? false;
  const playersReady = room?.players?.filter(p => p.isReady).length ?? 0;
  const totalPlayers = room?.players?.length ?? 0;

  const getMessagePlayer = useCallback((msg: ChatMessage): RoomPlayer | undefined => {
    return room?.players?.find(player => player.userId === msg.userId);
  }, [room?.players]);

  const renderChatAvatar = (avatarUrl: string | undefined, username: string) => (
    <div className={styles.chatAvatar}>
      {avatarUrl ? (
        <img src={avatarUrl} alt={username} />
      ) : (
        <span className={styles.avatarInitial}>{username.charAt(0).toUpperCase() || '?'}</span>
      )}
    </div>
  );

  const handleSendMessage = async () => {
    const text = chatInput.trim();
    if (!text) return;

    try {
      setActionError('');
      setChatInput('');
      await sendMessage(text);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Failed to send message'));
    }
  };

  const handleChatKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void handleSendMessage();
    }
  };

  const handleToggleReady = async () => {
    if (!room) return;

    const nextReady = !isReady;
    setActionError('');
    setIsReady(nextReady);

    try {
      const updatedRoom = await roomApi.toggleReady(room.id, nextReady);
      syncRoom(updatedRoom);
    } catch (err) {
      setIsReady(!nextReady);
      setActionError(getApiErrorMessage(err, 'Failed to update ready status'));
    }
  };

  const handleStartGame = async () => {
    if (!room || !isHost || isStarting) return;

    try {
      setActionError('');
      setIsStarting(true);
      setJustStartedGame(true);
      const updatedRoom = await roomApi.startGame(room.id);
      syncRoom(updatedRoom);
    } catch (err) {
      setJustStartedGame(false);
      setActionError(getApiErrorMessage(err, 'Failed to start game'));
    } finally {
      setIsStarting(false);
    }
  };

  const handleRequestLeave = () => {
    if (isLeaving) return;

    setActionError('');
    setShowLeaveConfirm(true);
  };

  const handleCancelLeave = () => {
    if (isLeaving) return;

    setShowLeaveConfirm(false);
  };

  const handleLeave = async () => {
    if (!room || isLeaving) return;

    try {
      setActionError('');
      setIsLeaving(true);
      await roomApi.leaveRoom(room.id);
      setShowLeaveConfirm(false);
      navigate('/arena', { replace: true });
    } catch (err) {
      setIsLeaving(false);
      setShowLeaveConfirm(false);
      setActionError(getApiErrorMessage(err, 'Failed to leave room'));
    }
  };

  const handleKickPlayer = async (playerId: number) => {
    if (!room || !isHost || playerId === user?.id) return;

    try {
      setActionError('');
      setKickingPlayerId(playerId);
      await roomApi.kickPlayer(room.id, playerId);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Failed to kick player'));
    } finally {
      setKickingPlayerId(null);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.fullscreen}>
        <div className={styles.loadingWrap}>
          <div className={styles.spinner} />
          <p className={styles.loadingText}>Loading room...</p>
        </div>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className={styles.fullscreen}>
        <div className={styles.errorBox}>
          <span className="material-symbols-outlined" style={{ fontSize: 36 }}>error_outline</span>
          <p>{error || 'Room not found'}</p>
          <small>Redirecting to Arena...</small>
        </div>
      </div>
    );
  }

  if ((room.status === 'Playing' || room.status === 'Finished') && roomCode) {
    return (
      <GameplayRoom
        roomCode={roomCode}
        initialRoom={room}
        justStarted={justStartedGame && room.status === 'Playing'}
        onRoomReset={syncRoom}
      />
    );
  }

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <button
          type="button"
          className={styles.leaveBtn}
          onClick={handleRequestLeave}
          disabled={isLeaving}
        >
          <span className="material-symbols-outlined">arrow_back</span>
          {isLeaving ? 'Leaving...' : 'Leave Room'}
        </button>
        <div className={styles.roomCodeBadge}>
          <span className="material-symbols-outlined" style={{ fontSize: 14 }}>lock_open</span>
          <span>ID: {room.roomCode}</span>
        </div>
      </header>

      {showLeaveConfirm && (
        <div className={styles.confirmOverlay} onClick={handleCancelLeave}>
          <div
            className={styles.confirmDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-room-title"
            onClick={e => e.stopPropagation()}
          >
            <div className={styles.confirmIcon}>
              <span className="material-symbols-outlined">logout</span>
            </div>
            <div className={styles.confirmBody}>
              <h2 id="leave-room-title" className={styles.confirmTitle}>Leave this room?</h2>
              <p className={styles.confirmText}>
                You will be removed from this room and returned to the Arena.
              </p>
            </div>
            <div className={styles.confirmActions}>
              <button
                type="button"
                className={styles.confirmSecondaryBtn}
                onClick={handleCancelLeave}
                disabled={isLeaving}
              >
                Stay
              </button>
              <button
                type="button"
                className={styles.confirmDangerBtn}
                onClick={() => void handleLeave()}
                disabled={isLeaving}
              >
                {isLeaving ? 'Leaving...' : 'Leave Room'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className={styles.content}>
        <div className={styles.leftCol}>
          <section className={styles.glassCard}>
            <div className={styles.metaTop}>
              <div>
                <div className={styles.badgeRow}>
                  <span className={styles.badgePublic}>{room.isPublic ? 'Public Arena' : 'Private'}</span>
                  <span className={styles.badgeCategory}>{room.quizSet?.category?.name || 'General'}</span>
                </div>
                <h2 className={styles.roomTitle}>{room.title}</h2>
              </div>
              <div className={styles.metaRight}>
                <div className={styles.playerCountWrap}>
                  <span className="material-symbols-outlined" style={{ fontSize: 16 }}>group</span>
                  <span className={styles.playerCountText}>{totalPlayers} / {room.maxPlayers}</span>
                </div>
                <span className={styles.statusWaiting}>
                  <span className={styles.statusDot} />
                  {room.status}
                </span>
              </div>
            </div>

            <div className={styles.metaDivider} />

            <div className={styles.metaGrid}>
              <div className={styles.metaItem}>
                <div className={styles.metaIcon}><span className="material-symbols-outlined">quiz</span></div>
                <div>
                  <p className={styles.metaLabel}>Questions</p>
                  <p className={styles.metaValue}>{room.questionCount} Qs</p>
                </div>
              </div>
              <div className={styles.metaItem}>
                <div className={styles.metaIcon}><span className="material-symbols-outlined">timer</span></div>
                <div>
                  <p className={styles.metaLabel}>Time Limit</p>
                  <p className={styles.metaValue}>{room.timePerQuestion}s / Q</p>
                </div>
              </div>
              <div className={styles.metaItem}>
                <div className={styles.metaIcon}><span className="material-symbols-outlined">signal_cellular_alt</span></div>
                <div>
                  <p className={styles.metaLabel}>Difficulty</p>
                  <p className={`${styles.metaValue} ${styles.difficultyValue}`}>{room.quizSet?.difficultyLabel || 'Medium'}</p>
                </div>
              </div>
            </div>
          </section>

          <section className={`${styles.glassCard} ${styles.playersCard}`}>
            <div className={styles.playersHeader}>
              <h3 className={styles.sectionLabel}>Participants</h3>
              <span className={styles.readyCount}>{playersReady}/{totalPlayers} Ready</span>
            </div>

            <div className={styles.playersGrid}>
              {room.players?.map(player => (
                <div
                  key={player.userId}
                  className={`${styles.playerCard} ${player.isReady ? styles.playerCardReady : ''}`}
                >
                  <div className={styles.playerAvatar}>
                    {player.avatarUrl ? (
                      <img src={player.avatarUrl} alt={player.username} />
                    ) : (
                      <span className="material-symbols-outlined" style={{ fontSize: 28 }}>account_circle</span>
                    )}
                  </div>
                  <div className={styles.playerInfo}>
                    <p className={styles.playerName}>
                      {player.username}
                      {player.userId === room.hostId && <span className={styles.hostTag}>HOST</span>}
                      {player.userId === user?.id && <span className={styles.youTag}>You</span>}
                    </p>
                  </div>
                  <div className={styles.playerActions}>
                    <div className={styles.playerStatusIcon}>
                      {player.isReady ? (
                        <span className="material-symbols-outlined" style={{ color: 'var(--c-green)', fontSize: 20 }}>check_circle</span>
                      ) : (
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'inline-block' }} />
                      )}
                    </div>
                    {isHost && player.userId !== user?.id && (
                      <button
                        type="button"
                        className={styles.kickBtn}
                        onClick={() => void handleKickPlayer(player.userId)}
                        disabled={kickingPlayerId === player.userId}
                        title={`Kick ${player.username}`}
                        aria-label={`Kick ${player.username}`}
                      >
                        <span className="material-symbols-outlined">person_remove</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {totalPlayers < room.maxPlayers && (
                <div className={styles.emptySlot}>
                  <span className={styles.emptySlotText}>Waiting for players...</span>
                </div>
              )}
            </div>
          </section>
        </div>

        <div className={styles.rightCol}>
          <section className={`${styles.glassCard} ${styles.chatCard}`}>
            <div className={styles.chatHeader}>
              <div className={styles.chatTitle}>
                <span className="material-symbols-outlined" style={{ fontSize: 16 }}>forum</span>
                <span className={styles.sectionLabel}>Live Chat</span>
              </div>
              <span className={isConnected ? styles.connectedBadge : styles.disconnectedBadge}>
                {isConnected ? 'Connected' : 'Connecting...'}
              </span>
            </div>

            <div className={styles.chatMessages}>
              {messages.length === 0 && (
                <div className={styles.systemMsg}>
                  <span>Room created - waiting for players</span>
                </div>
              )}
              {messages.map((msg, i) => {
                if (msg.username === 'System') {
                  return (
                    <div key={`${msg.timestamp}-${i}`} className={styles.systemMsg}>
                      <span>{msg.message}</span>
                    </div>
                  );
                }

                const messagePlayer = getMessagePlayer(msg);
                const avatarUrl = msg.avatarUrl ?? messagePlayer?.avatarUrl;
                const username = messagePlayer?.username ?? msg.username;
                const isOwnMessage = msg.userId === user?.id;

                return (
                  <div
                    key={`${msg.timestamp}-${i}`}
                    className={`${styles.chatMsgRow} ${isOwnMessage ? styles.chatMsgRowOwn : ''}`}
                  >
                    {renderChatAvatar(avatarUrl, username)}
                    <div className={`${styles.chatMsg} ${isOwnMessage ? styles.chatMsgOwn : ''}`}>
                      <span className={styles.chatMsgUser}>{username}</span>
                      <span className={styles.chatMsgText}>{msg.message}</span>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            <div className={styles.chatInput}>
              <input
                type="text"
                placeholder="Type a message..."
                className={styles.chatInputField}
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                onKeyDown={handleChatKeyDown}
              />
              <button
                type="button"
                className={styles.chatSendBtn}
                onClick={() => void handleSendMessage()}
              >
                <span className="material-symbols-outlined">send</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      <footer className={styles.footer}>
        <div className={styles.footerLeft}>
          {actionError ? (
            <p className={styles.actionError}>{actionError}</p>
          ) : (
            isHost && !allReady && <p className={styles.waitingText}>Waiting for all players to be ready...</p>
          )}
        </div>
        <div className={styles.footerRight}>
          <button
            type="button"
            className={`${styles.readyBtn} ${isReady ? styles.readyBtnActive : ''}`}
            onClick={() => void handleToggleReady()}
            disabled={room.status !== 'Waiting'}
          >
            <span className="material-symbols-outlined">
              {isReady ? 'check_circle' : 'radio_button_unchecked'}
            </span>
            {isReady ? 'Ready!' : 'Mark Ready'}
          </button>

          {isHost && (
            <button
              type="button"
              className={styles.startBtn}
              onClick={() => void handleStartGame()}
              disabled={!allReady || isStarting || room.status !== 'Waiting'}
            >
              {isStarting ? (
                <><div className={styles.spinnerSm} /> Starting...</>
              ) : (
                <><span className="material-symbols-outlined">play_arrow</span> Start Match</>
              )}
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
