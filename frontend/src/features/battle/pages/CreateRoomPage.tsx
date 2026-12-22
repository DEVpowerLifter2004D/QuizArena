import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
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
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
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
          <Link className={styles.backLink} to="/battle/rooms"><WorkspaceIcon name="arrow" size={17} />{t('Back to rooms')}</Link>
          <h1>{t('Create a room')}</h1>
        </div>
      </header>
      <div className={styles.loadingState} role="status"><span className={styles.spinner} />{t('Checking your current room…')}</div>
    </div>;
  }

  if (active.resource.status === 'error' && !blocking) {
    return <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <Link className={styles.backLink} to="/battle/rooms"><WorkspaceIcon name="arrow" size={17} />{t('Back to rooms')}</Link>
          <h1>{t('Create a room')}</h1>
        </div>
      </header>
      <div className={styles.errorState} role="alert">
        <div>
          <strong>{t('Your current room status could not be checked')}</strong>
          <p>{t('{{error}} You can retry; creating a room stays locked until the server confirms you are free.', { error: localize(active.resource.error ?? '') })}</p>
        </div>
        <button type="button" className={styles.secondaryAction} onClick={active.refresh}>{t('Try again')}</button>
      </div>
    </div>;
  }

  if (blocking) {
    return <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <Link className={styles.backLink} to="/battle/rooms"><WorkspaceIcon name="arrow" size={17} />{t('Back to rooms')}</Link>
          <h1>{t('Create a room')}</h1>
          <p className={styles.pageLead}>{t('One account can hold only one active room or battle at a time.')}</p>
        </div>
      </header>
      <ActiveRoomNotice active={blocking} variant="blocker" onChanged={releaseBlock} />
    </div>;
  }

  return <div className={styles.page}>
    <header className={styles.pageHeader}>
      <div>
        <Link className={styles.backLink} to="/battle/rooms"><WorkspaceIcon name="arrow" size={17} />{t('Back to rooms')}</Link>
        <h1>{t('Create a room')}</h1>
        <p className={styles.pageLead}>{t('Pick an approved quiz, tune the pace and invite your friends.')}</p>
      </div>
    </header>

    {error && <div className={styles.errorNotice} role="alert"><WorkspaceIcon name="info" size={18} /><span>{localize(error)}</span><button type="button" onClick={() => setError(null)} aria-label={t('Dismiss')}><WorkspaceIcon name="close" size={16} /></button></div>}

    <div className={styles.createGrid}>
      <div className={styles.formColumn}>
        <section className={styles.formPanel} aria-labelledby="room-identity-title">
          <div className={styles.panelHeading}><span className={styles.panelIcon}><WorkspaceIcon name="door" size={18} /></span><div><h2 id="room-identity-title">{t('Room identity')}</h2><p>{t('Give the lobby a name your friends will recognise.')}</p></div></div>
          <label className={styles.field}>
            <span>{t('Room title')}</span>
            <input value={title} maxLength={80} placeholder={t('Friday night showdown')} aria-invalid={title.length > 0 && !titleValid}
              onChange={event => setTitle(event.target.value)} />
            <small>{t('battle.charCount', { current: trimmedTitle.length, max: 80 })}</small>
          </label>
        </section>

        <section className={styles.formPanel} aria-labelledby="quiz-pick-title">
          <div className={styles.panelHeading}><span className={styles.panelIcon}><WorkspaceIcon name="book" size={18} /></span><div><h2 id="quiz-pick-title">{t('Choose a quiz')}</h2><p>{t('Rooms use approved questions only.')}</p></div></div>
          <QuizPickerPanel picker={picker} onSelect={selectQuiz} />
          <p className={styles.fieldHint}>{t('Total counts may include drafts. The approved pool is checked when you pick a quiz.')}</p>
        </section>

        <section className={styles.formPanel} aria-labelledby="battle-config-title">
          <div className={styles.panelHeading}><span className={styles.panelIcon}><WorkspaceIcon name="settings" size={18} /></span><div><h2 id="battle-config-title">{t('Battle settings')}</h2><p>{t('Only these fields can be changed later in the lobby.')}</p></div></div>
          <div className={styles.fieldRow}>
            <label className={styles.field}>
              <span>{t('Questions')}</span>
              <input type="number" min={5} max={50} value={questionCount} onChange={event => setQuestionCount(Number(event.target.value))} />
              <small>{approved !== null ? t('battle.questionsAvailable', { available: approved }) : '5–50'}</small>
            </label>
            <label className={styles.field}>
              <span>{t('Seconds per question')}</span>
              <input type="number" min={10} max={60} step={5} value={timePerQuestion} onChange={event => setTimePerQuestion(Number(event.target.value))} />
              <small>{t('10–60 seconds')}</small>
            </label>
            <label className={styles.field}>
              <span>{t('Maximum players')}</span>
              <input type="number" min={1} max={100} value={maxPlayers} onChange={event => setMaxPlayers(Number(event.target.value))} />
              <small>{t('1–100 players')}</small>
            </label>
          </div>
          <label className={styles.toggleRow}>
            <input type="checkbox" checked={isPublic} onChange={event => setIsPublic(event.target.checked)} />
            <span><strong>{t('Public room')}</strong><small>{t('Public rooms appear in Find your next match. Private rooms are joined with the room code.')}</small></span>
          </label>
        </section>
      </div>

      <aside className={styles.summaryCard} aria-label={t('Room summary')}>
        <h2>{t('Room summary')}</h2>
        {!selectedId && <p className={styles.summaryEmpty}>{t('Pick a quiz to see what your room will use.')}</p>}
        {selectedId && detail.resource.status === 'loading' && <div className={styles.loadingState} role="status"><span className={styles.spinner} />{t('Checking approved questions…')}</div>}
        {selectedId && detail.resource.status === 'error' && <div className={styles.inlineError} role="alert"><span>{localize(detail.resource.error)}</span><button type="button" onClick={detail.retry}>{t('Retry')}</button></div>}
        {selectedQuiz && <div className={styles.selectedQuiz}>
          <span className={styles.selectedBadge}>{t('Selected quiz')}</span>
          <strong>{selectedQuiz.title}</strong>
          <span className={styles.selectedCreator}><BattleAvatar name={selectedQuiz.creatorUsername} url={null} size={26} tone="mint" />{t('by {{name}}', { name: selectedQuiz.creatorUsername })}</span>
          <span className={styles.approvedCount} data-ok={eligible}>{t('battle.approvedCount', { count: approved ?? 0 })}</span>
          {!eligible && <p className={styles.fieldError}>{t('This quiz needs at least 5 approved questions before it can host a room.')}</p>}
        </div>}
        <dl className={styles.summaryList}>
          <div><dt>{t('Room name')}</dt><dd>{trimmedTitle || t('Not set')}</dd></div>
          <div><dt>{t('Questions')}</dt><dd>{questionCount}</dd></div>
          <div><dt>{t('Per question')}</dt><dd>{t('battle.secondsShort', { count: timePerQuestion })}</dd></div>
          <div><dt>{t('Capacity')}</dt><dd>{t('battle.playerCount', { count: maxPlayers })}</dd></div>
          <div><dt>{t('Visibility')}</dt><dd>{isPublic ? t('Public') : t('Private code')}</dd></div>
        </dl>
        {selectedId && approved !== null && approved < questionCount && <p className={styles.fieldError}>{t('battle.notEnoughApproved', { count: approved })}</p>}
        <button type="button" className={styles.createButton} disabled={!canCreate} onClick={() => void create()}>
          {busy ? t('Creating room…') : t('Create room')}<WorkspaceIcon name="arrow" size={19} />
        </button>
        <p className={styles.summaryFootnote}>{t('You become the host and are ready automatically.')}</p>
      </aside>
    </div>
  </div>;
}
