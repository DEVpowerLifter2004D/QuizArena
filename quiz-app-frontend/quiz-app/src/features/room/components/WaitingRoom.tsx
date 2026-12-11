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
  const data = (err as { response?: { data?: { error?: string; message?: string } } })?.response?.data;
  return data?.error || data?.message || fallback;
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
  const [transferTarget, setTransferTarget] = useState<RoomPlayer | null>(null);
  const [isTransferring, setIsTransferring] = useState(false);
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

  // Keep one SignalR connection for the whole room lifetime. The transition
  // Waiting -> Playing must not tear it down, otherwise the server cannot
  // deliver the first question or reconnect snapshots.
  const hub = useGameHub(roomCode, {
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
    onRoomReset: syncRoom,
    resolveAvatarUrl: userId => room?.players?.find(player => player.userId === userId)?.avatarUrl,
  });

  const { messages, sendMessage, chatRateLimited } = hub;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!roomCode) return;
    void loadRoom(true);
  }, [roomCode, loadRoom]);

  // A non-member must never be able to open a room that has already left the
  // lobby phase. The API also rejects snapshots, but fail fast in the UI so the
  // user is returned to the Arena instead of a broken screen.
  useEffect(() => {
    if (!room || !user) return;
    if (room.status === 'Waiting') return;

    const isMember = room.players?.some(player => player.userId === user.id) ?? false;
    if (isMember) return;

    setError('You are not a member of this room.');
    setIsLoading(false);
    const redirect = window.setTimeout(() => navigate('/arena', { replace: true }), 2500);
    return () => window.clearTimeout(redirect);
  }, [room, user, navigate]);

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
  const hostName = room?.hostUsername
    ?? room?.players?.find(player => player.userId === room.hostId)?.username
    ?? 'the host';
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

  const handleQuickEmote = async (emote: string) => {
    if (chatRateLimited) return;
    try {
      setActionError('');
      await sendMessage(emote);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Failed to send reaction'));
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

  const handleTransferHost = async () => {
    if (!room || !isHost || !transferTarget || isTransferring) return;

    try {
      setActionError('');
      setIsTransferring(true);
      const updatedRoom = await roomApi.transferHost(room.id, transferTarget.userId);
      syncRoom(updatedRoom);
      setTransferTarget(null);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Failed to transfer host'));
    } finally {
      setIsTransferring(false);
    }
  };

  const handleCopyCode = async () => {
    if (!room?.roomCode) return;
    try {
      await navigator.clipboard.writeText(room.roomCode);
    } catch {
      /* clipboard unavailable */
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.fullscreen}>
          <div className={styles.loadingWrap}>
            <div className={styles.spinner} />
            <p className={styles.loadingText}>Loading room...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className={styles.page}>
        <div className={styles.fullscreen}>
          <div className={styles.errorBox}>
            <span className="material-symbols-outlined" style={{ fontSize: 36 }}>error_outline</span>
            <p>{error || 'Room not found'}</p>
            <small>Redirecting to Arena...</small>
          </div>
        </div>
      </div>
    );
  }

  if ((room.status === 'Playing' || room.status === 'Finished' || room.status === 'Aborted') && roomCode) {
    return (
      <GameplayRoom
        roomCode={roomCode}
        initialRoom={room}
        hub={hub}
        justStarted={justStartedGame && room.status === 'Playing'}
        onRoomReset={syncRoom}
      />
    );
  }

  return (
    <div className={styles.page}>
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

      {transferTarget && (
        <div className={styles.confirmOverlay} onClick={() => { if (!isTransferring) setTransferTarget(null); }}>
          <div
            className={styles.confirmDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="transfer-host-title"
            onClick={e => e.stopPropagation()}
          >
            <div className={styles.confirmIcon}>
              <span className="material-symbols-outlined">workspace_premium</span>
            </div>
            <div className={styles.confirmBody}>
              <h2 id="transfer-host-title" className={styles.confirmTitle}>
                Make {transferTarget.username} the host?
              </h2>
              <p className={styles.confirmText}>
                They will inherit this room and its quiz, including the settings and Start match controls.
                You stay in the room as a regular player.
              </p>
            </div>
            <div className={styles.confirmActions}>
              <button
                type="button"
                className={styles.confirmSecondaryBtn}
                onClick={() => setTransferTarget(null)}
                disabled={isTransferring}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.confirmDangerBtn}
                onClick={() => void handleTransferHost()}
                disabled={isTransferring}
              >
                {isTransferring ? 'Transferring...' : 'Make host'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className={styles.stage}>
        <div className={styles.tags}>
          <span className={`${styles.tag} ${styles.tagPublic}`}>
            {room.isPublic ? 'public arena' : 'private'}
          </span>
          <span className={`${styles.tag} ${styles.tagMode}`}>
            {room.quizSet?.category?.name || 'general'}
          </span>
          <span className={`${styles.tag} ${styles.tagDiff}`}>
            {room.quizSet?.difficultyLabel || 'Medium'}
          </span>
        </div>

        <h1 className={styles.title}>
          Waiting for <span className={styles.titleAccent}>challengers</span>
        </h1>
        <p className={styles.sub}>
          {room.questionCount} questions · {room.timePerQuestion}s per question. Match starts once
          every seat is ready.
        </p>

        <div className={styles.codeRow}>
          <div className={styles.codeBox}>
            {room.roomCode.split('').map((ch, i) => <span key={i}>{ch}</span>)}
          </div>
          <button
            type="button"
            className={styles.codeCopyBtn}
            onClick={() => void handleCopyCode()}
            title="Copy room code"
            aria-label="Copy room code"
          >
            <span className="material-symbols-outlined">content_copy</span>
          </button>
        </div>

        <div className={styles.slotsHead}>
          <p className={styles.slotsCount}>participants · {totalPlayers} / {room.maxPlayers}</p>
          <span className={styles.readyCount}>{playersReady} ready</span>
        </div>

        <div className={styles.slots}>
          {Array.from({ length: room.maxPlayers }, (_, idx) => {
            const player = room.players?.[idx];
            if (!player) {
              return (
                <div key={`empty-${idx}`} className={`${styles.slot} ${styles.slotEmpty}`}>
                  <span className="material-symbols-outlined">add</span>
                </div>
              );
            }
            const isYou = player.userId === user?.id;
            return (
              <div
                key={player.userId}
                className={`${styles.slot} ${styles.slotFilled} ${player.isReady ? styles.slotReady : styles.slotNotReady} ${isYou ? styles.slotYou : ''}`}
              >
                <div className={styles.avatar}>
                  {player.avatarUrl
                    ? <img src={player.avatarUrl} alt={player.username} />
                    : <span>{(player.username?.[0] || '?').toUpperCase()}</span>}
                </div>
                <div className={styles.name}>{player.username}{isYou ? ' (you)' : ''}</div>
                {player.userId === room.hostId
                  ? <span className={styles.role}>host</span>
                  : (
                    <div className={styles.slotMeta}>
                      <span className={styles.statusDot} />
                      {isHost && (
                        <button
                          type="button"
                          className={styles.hostAction}
                          title={`Make ${player.username} the host`}
                          aria-label={`Make ${player.username} the host`}
                          onClick={() => setTransferTarget(player)}
                        >
                          <span className="material-symbols-outlined">workspace_premium</span>
                        </button>
                      )}
                    </div>
                  )}
              </div>
            );
          })}
        </div>

        <div className={styles.actions}>
          {actionError && <p className={styles.actionError}>{actionError}</p>}
          {!isHost && (
            <p className={styles.hostWaiting}>
              Waiting for <b>{hostName}</b> to choose the quiz and start the match.
            </p>
          )}
          <button
            type="button"
            className={`${styles.btn} ${styles.btnGhost} ${isReady ? styles.btnGhostOn : ''}`}
            onClick={() => void handleToggleReady()}
            disabled={room.status !== 'Waiting'}
          >
            <span className="material-symbols-outlined">{isReady ? 'check_circle' : 'radio_button_unchecked'}</span>
            {isReady ? 'Ready!' : 'Ready'}
          </button>
          {isHost && (
            <button
              type="button"
              className={`${styles.btn} ${styles.btnPrimary}`}
              onClick={() => void handleStartGame()}
              disabled={!allReady || isStarting || room.status !== 'Waiting'}
            >
              {isStarting
                ? <><div className={styles.spinnerSm} /> Starting...</>
                : <><span className="material-symbols-outlined">play_arrow</span> Start match</>}
            </button>
          )}
        </div>
      </div>

      <div className={styles.below}>
        <section className={styles.panel}>
          <h3 className={styles.panelTitle}><span className={styles.liveDot} /> Live chat</h3>
          <div className={styles.chatLog}>
            {messages.length === 0 && (
              <div className={`${styles.msg} ${styles.msgSystem}`}>Room created - waiting for players</div>
            )}
            {messages.map((msg, i) => {
              if (msg.username === 'System') {
                return (
                  <div key={`${msg.timestamp}-${i}`} className={`${styles.msg} ${styles.msgSystem}`}>
                    {msg.message}
                  </div>
                );
              }
              const messagePlayer = getMessagePlayer(msg);
              const avatarUrl = msg.avatarUrl ?? messagePlayer?.avatarUrl;
              const username = messagePlayer?.username ?? msg.username;
              const isOwnMessage = msg.userId === user?.id;
              return (
                <div key={`${msg.timestamp}-${i}`} className={`${styles.msg} ${isOwnMessage ? styles.msgOwn : ''}`}>
                  {renderChatAvatar(avatarUrl, username)}
                  <span><b>{username}:</b> {msg.message}</span>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
          <div className={styles.quickEmotes}>
            {['👍', '🔥', 'GG', '😮', '🤡'].map(emote => (
              <button
                key={emote}
                type="button"
                className={styles.quickEmoteBtn}
                disabled={chatRateLimited}
                title={chatRateLimited ? 'Slow down a little' : `Send ${emote}`}
                onClick={() => void handleQuickEmote(emote)}
              >
                {emote}
              </button>
            ))}
            {chatRateLimited && <span className={styles.rateLimitNote}>Slow down…</span>}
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
            <button type="button" className={styles.chatSendBtn} onClick={() => void handleSendMessage()}>
              <span className="material-symbols-outlined">send</span>
            </button>
          </div>
        </section>

        <section className={styles.rulesPanel}>
          <h3 className={styles.panelTitle}>Match rules</h3>
          <div className={styles.rulesList}>
            <div><span>Questions</span><span>{room.questionCount} qs</span></div>
            <div><span>Time limit</span><span>{room.timePerQuestion}s / q</span></div>
            <div><span>Difficulty</span><span>{room.quizSet?.difficultyLabel || 'Medium'}</span></div>
            <div><span>Room type</span><span>{room.isPublic ? 'Public' : 'Private'}</span></div>
          </div>
        </section>
      </div>
      </div>
    </div>
  );
}
