import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { normalizeApiError } from '@/shared/api/apiError';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { activeRoomFromError, battleApi, friendlyBattleError } from '../api/battle.api';
import { ActiveRoomNotice } from '../components/ActiveRoomNotice';
import { BattleAvatar } from '../components/BattleAvatar';
import { QuizPickerPanel, useQuizPicker } from '../components/QuizPicker';
import { useActiveRoom } from '../hooks/useActiveRoom';
import type { ActiveRoom } from '../types/battle.types';
import styles from '../styles/Battle.module.css';

export function CreateRoomPage() {
  const navigate = useNavigate();
  const picker = useQuizPicker();
  const { selectedId, selectedQuiz, approved, detail } = picker;
  const active = useActiveRoom();
  const [conflict, setConflict] = useState<ActiveRoom | null>(null);
  const [title, setTitle] = useState('');
  const [questionCount, setQuestionCount] = useState(10);
  const [timePerQuestion, setTimePerQuestion] = useState(30);
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [isPublic, setIsPublic] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (approved === null) return;
    const ceiling = Math.min(50, Math.max(5, approved));
    setQuestionCount(current => Math.min(Math.max(5, current), ceiling));
  }, [approved]);

  const selectQuiz = (quiz: { title: string }) => {
    setTitle(current => current.trim() ? current : `${quiz.title} showdown`.slice(0, 80));
  };

  const trimmedTitle = title.trim();
  const eligible = approved !== null && approved >= 5;
  const countValid = questionCount >= 5 && questionCount <= 50 && approved !== null && questionCount <= approved;
  const timeValid = timePerQuestion >= 10 && timePerQuestion <= 60;
  const playersValid = maxPlayers >= 1 && maxPlayers <= 100;
  const titleValid = trimmedTitle.length > 0 && trimmedTitle.length <= 80;
  const canCreate = Boolean(selectedId && eligible && countValid && timeValid && playersValid && titleValid && !busy && detail.resource.status === 'success');

  const create = async () => {
    if (!canCreate || selectedId === null) return;
    setBusy(true);
    setError(null);
    try {
      const room = await battleApi.create({
        title: trimmedTitle,
        quizSetId: selectedId,
        questionCount,
        timePerQuestion,
        maxPlayers,
        isPublic,
        gameMode: 'Casual',
      });
      // Replace the submitted form entry: Back from the lobby returns to the
      // Room Browser, never to a stale Create form.
      navigate(`/battle/rooms/${room.id}`, { replace: true });
    } catch (createError) {
      const blocked = activeRoomFromError(createError);
      if (blocked) {
        setConflict(blocked);
        active.refresh();
      } else {
        setError(friendlyBattleError(normalizeApiError(createError).message, 'The room could not be created. Please review the settings and try again.'));
      }
    } finally {
      setBusy(false);
    }
  };

  const activeRoom = active.resource.data?.hasActiveRoom ? active.resource.data : null;
  const blocking = activeRoom ?? conflict;
  const releaseBlock = () => {
    setConflict(null);
    active.refresh();
  };

  if (active.resource.status === 'loading' && !blocking) {
    return <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <Link className={styles.backLink} to="/battle/rooms"><WorkspaceIcon name="arrow" size={17} />Back to rooms</Link>
          <h1>Create a room</h1>
        </div>
      </header>
      <div className={styles.loadingState} role="status"><span className={styles.spinner} />Checking your current room…</div>
    </div>;
  }

  if (active.resource.status === 'error' && !blocking) {
    return <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <Link className={styles.backLink} to="/battle/rooms"><WorkspaceIcon name="arrow" size={17} />Back to rooms</Link>
          <h1>Create a room</h1>
        </div>
      </header>
      <div className={styles.errorState} role="alert">
        <div>
          <strong>Your current room status could not be checked</strong>
          <p>{active.resource.error} You can retry; creating a room stays locked until the server confirms you are free.</p>
        </div>
        <button type="button" className={styles.secondaryAction} onClick={active.refresh}>Try again</button>
      </div>
    </div>;
  }

  if (blocking) {
    return <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <Link className={styles.backLink} to="/battle/rooms"><WorkspaceIcon name="arrow" size={17} />Back to rooms</Link>
          <h1>Create a room</h1>
          <p className={styles.pageLead}>One account can hold only one active room or battle at a time.</p>
        </div>
      </header>
      <ActiveRoomNotice active={blocking} variant="blocker" onChanged={releaseBlock} />
    </div>;
  }

  return <div className={styles.page}>
    <header className={styles.pageHeader}>
      <div>
        <Link className={styles.backLink} to="/battle/rooms"><WorkspaceIcon name="arrow" size={17} />Back to rooms</Link>
        <h1>Create a room</h1>
        <p className={styles.pageLead}>Pick an approved quiz, tune the pace and invite your friends.</p>
      </div>
    </header>

    {error && <div className={styles.errorNotice} role="alert"><WorkspaceIcon name="info" size={18} /><span>{error}</span><button type="button" onClick={() => setError(null)} aria-label="Dismiss"><WorkspaceIcon name="close" size={16} /></button></div>}

    <div className={styles.createGrid}>
      <div className={styles.formColumn}>
        <section className={styles.formPanel} aria-labelledby="room-identity-title">
          <div className={styles.panelHeading}><span className={styles.panelIcon}><WorkspaceIcon name="door" size={18} /></span><div><h2 id="room-identity-title">Room identity</h2><p>Give the lobby a name your friends will recognise.</p></div></div>
          <label className={styles.field}>
            <span>Room title</span>
            <input value={title} maxLength={80} placeholder="Friday night showdown" aria-invalid={title.length > 0 && !titleValid}
              onChange={event => setTitle(event.target.value)} />
            <small>{trimmedTitle.length}/80 characters</small>
          </label>
        </section>

        <section className={styles.formPanel} aria-labelledby="quiz-pick-title">
          <div className={styles.panelHeading}><span className={styles.panelIcon}><WorkspaceIcon name="book" size={18} /></span><div><h2 id="quiz-pick-title">Choose a quiz</h2><p>Rooms use approved questions only.</p></div></div>
          <QuizPickerPanel picker={picker} onSelect={selectQuiz} />
          <p className={styles.fieldHint}>Total counts may include drafts. The approved pool is checked when you pick a quiz.</p>
        </section>

        <section className={styles.formPanel} aria-labelledby="battle-config-title">
          <div className={styles.panelHeading}><span className={styles.panelIcon}><WorkspaceIcon name="settings" size={18} /></span><div><h2 id="battle-config-title">Battle settings</h2><p>Only these fields can be changed later in the lobby.</p></div></div>
          <div className={styles.fieldRow}>
            <label className={styles.field}>
              <span>Questions</span>
              <input type="number" min={5} max={50} value={questionCount} onChange={event => setQuestionCount(Number(event.target.value))} />
              <small>5–50{approved !== null ? ` · ${approved} approved available` : ''}</small>
            </label>
            <label className={styles.field}>
              <span>Seconds per question</span>
              <input type="number" min={10} max={60} step={5} value={timePerQuestion} onChange={event => setTimePerQuestion(Number(event.target.value))} />
              <small>10–60 seconds</small>
            </label>
            <label className={styles.field}>
              <span>Maximum players</span>
              <input type="number" min={1} max={100} value={maxPlayers} onChange={event => setMaxPlayers(Number(event.target.value))} />
              <small>1–100 players</small>
            </label>
          </div>
          <label className={styles.toggleRow}>
            <input type="checkbox" checked={isPublic} onChange={event => setIsPublic(event.target.checked)} />
            <span><strong>Public room</strong><small>Public rooms appear in Find your next match. Private rooms are joined with the room code.</small></span>
          </label>
        </section>
      </div>

      <aside className={styles.summaryCard} aria-label="Room summary">
        <h2>Room summary</h2>
        {!selectedId && <p className={styles.summaryEmpty}>Pick a quiz to see what your room will use.</p>}
        {selectedId && detail.resource.status === 'loading' && <div className={styles.loadingState} role="status"><span className={styles.spinner} />Checking approved questions…</div>}
        {selectedId && detail.resource.status === 'error' && <div className={styles.inlineError} role="alert"><span>{detail.resource.error}</span><button type="button" onClick={detail.retry}>Retry</button></div>}
        {selectedQuiz && <div className={styles.selectedQuiz}>
          <span className={styles.selectedBadge}>Selected quiz</span>
          <strong>{selectedQuiz.title}</strong>
          <span className={styles.selectedCreator}><BattleAvatar name={selectedQuiz.creatorUsername} url={null} size={26} tone="mint" />by {selectedQuiz.creatorUsername}</span>
          <span className={styles.approvedCount} data-ok={eligible}>{approved} approved question{approved === 1 ? '' : 's'}</span>
          {!eligible && <p className={styles.fieldError}>This quiz needs at least 5 approved questions before it can host a room.</p>}
        </div>}
        <dl className={styles.summaryList}>
          <div><dt>Room name</dt><dd>{trimmedTitle || 'Not set'}</dd></div>
          <div><dt>Questions</dt><dd>{questionCount}</dd></div>
          <div><dt>Per question</dt><dd>{timePerQuestion}s</dd></div>
          <div><dt>Capacity</dt><dd>{maxPlayers} players</dd></div>
          <div><dt>Visibility</dt><dd>{isPublic ? 'Public' : 'Private code'}</dd></div>
        </dl>
        {selectedId && approved !== null && approved < questionCount && <p className={styles.fieldError}>This quiz only has {approved} approved questions. Lower the question count to continue.</p>}
        <button type="button" className={styles.createButton} disabled={!canCreate} onClick={() => void create()}>
          {busy ? 'Creating room…' : 'Create room'}<WorkspaceIcon name="arrow" size={19} />
        </button>
        <p className={styles.summaryFootnote}>You become the host and are ready automatically.</p>
      </aside>
    </div>
  </div>;
}
