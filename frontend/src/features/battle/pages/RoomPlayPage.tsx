import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { normalizeApiError } from '@/shared/api/apiError';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { useAppSelector } from '@/features/auth/store/hooks';
import { useResource } from '@/shared/hooks/useResource';
import { QuestionRenderer } from '@/features/learn/components/questions/QuestionRenderer';
import learnStyles from '@/features/learn/styles/Learn.module.css';
import { battleApi, friendlyBattleError } from '../api/battle.api';
import { BattleDialog } from '../components/BattleDialog';
import { Leaderboard } from '../components/Leaderboard';
import { useRoomSocket } from '../hooks/useRoomSocket';
import { invokeRoom, stopRoomSocket } from '../realtime/roomSocket';
import { clockLabel, connectionStatusLabel, localeCode, quizLabel, toLearnQuestion } from '../utils/battleFormat';
import type {
  AnswerRejectedEvent,
  AnswerSubmittedEvent,
  BattleMe,
  BattleQuestion,
  BattleReveal,
  BattleRoom,
  BattleTiming,
  GameFinishedEvent,
  LeaderboardEntry,
  LeaderboardUpdatedEvent,
  PowerUpResult,
  QuestionRevealedEvent,
  QuestionStartedEvent,
  RevealResult,
  RoomSnapshot,
  SubmitAnswerResult,
} from '../types/battle.types';
import styles from '../styles/Battle.module.css';

interface TimingState {
  deadlineEpoch: number;
  serverOffset: number;
  timePerQuestion: number;
}

function timingFrom(timing: BattleTiming | null): TimingState | null {
  if (!timing?.deadlineAt) return null;
  const deadlineEpoch = new Date(timing.deadlineAt).getTime();
  const serverNow = new Date(timing.serverTime).getTime();
  if (!Number.isFinite(deadlineEpoch) || !Number.isFinite(serverNow)) return null;
  return { deadlineEpoch, serverOffset: serverNow - Date.now(), timePerQuestion: timing.timePerQuestion };
}

function timingFromQuestion(event: QuestionStartedEvent): TimingState | null {
  const deadlineEpoch = new Date(event.deadlineAt).getTime();
  const serverNow = new Date(event.serverTime).getTime();
  if (!Number.isFinite(deadlineEpoch) || !Number.isFinite(serverNow)) return null;
  return { deadlineEpoch, serverOffset: serverNow - Date.now(), timePerQuestion: event.timePerQuestion };
}

export function RoomPlayPage() {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  const { roomId: roomIdParam } = useParams();
  const roomId = Number(roomIdParam);
  const navigate = useNavigate();
  const token = useAppSelector(state => state.auth.token);
  const userId = useAppSelector(state => state.auth.user?.id);

  const loadState = useCallback((signal: AbortSignal) => battleApi.gameState(roomId, signal), [roomId]);
  const gameState = useResource(`battle-play:${roomId}`, loadState);

  const [room, setRoom] = useState<BattleRoom | null>(null);
  const [phase, setPhase] = useState<string>('Waiting');
  const [question, setQuestion] = useState<BattleQuestion | null>(null);
  const [reveal, setReveal] = useState<BattleReveal | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [me, setMe] = useState<BattleMe | null>(null);
  const [timing, setTiming] = useState<TimingState | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [answerState, setAnswerState] = useState<'idle' | 'submitting' | 'accepted'>('idle');
  const [notice, setNotice] = useState<string | null>(null);
  const [powerNotice, setPowerNotice] = useState<string | null>(null);
  const [powerBusy, setPowerBusy] = useState<'fifty' | 'double' | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const [exitOpen, setExitOpen] = useState(false);
  const [kicked, setKicked] = useState(false);
  const [interrupted, setInterrupted] = useState<string | null>(null);

  const indexRef = useRef(-1);
  const matchRef = useRef<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, []);

  // Browser-controlled navigation (refresh/close) cannot show a custom dialog.
  // Use the native prompt only while the battle page is mounted; Back is allowed
  // and server-authoritative recovery restores the match and timer state.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const applySnapshot = useCallback((snapshot: RoomSnapshot) => {
    if (snapshot.room.id !== roomId) return;
    matchRef.current = snapshot.match.matchId;
    indexRef.current = snapshot.question?.index ?? -1;
    setRoom(snapshot.room);
    setPhase(snapshot.phase);
    setQuestion(snapshot.question);
    setReveal(snapshot.reveal);
    setLeaderboard(snapshot.leaderboard);
    setMe(snapshot.me);
    setTiming(snapshot.reveal ? null : timingFrom(snapshot.timing));
    setSelected(snapshot.me.answer?.chosenOptionKeys ?? []);
    setAnswerState(snapshot.me.answer?.accepted ? 'accepted' : 'idle');
    if (snapshot.phase === 'Finished') { navigate(`/battle/rooms/${roomId}/results`, { replace: true }); return; }
    if (snapshot.phase === 'Waiting') { navigate(`/battle/rooms/${roomId}`, { replace: true }); return; }
    if (snapshot.phase === 'Aborted') {
      const fallback = 'The battle was interrupted by the server.';
      setInterrupted(snapshot.message || fallback);
      stopRoomSocket();
    }
  }, [navigate, roomId]);

  useEffect(() => {
    if (gameState.resource.data) applySnapshot(gameState.resource.data);
  }, [gameState.resource.data, applySnapshot]);

  const handleEvent = (event: string, payload: unknown) => {
    if (event === 'RoomSnapshot') { applySnapshot(payload as RoomSnapshot); return; }
    if (event === 'RoomUpdated') {
      const next = payload as BattleRoom;
      if (next?.id === roomId) setRoom(current => current ? { ...current, ...next } : next);
      return;
    }
    if (event === 'RoomReset') {
      const next = payload as BattleRoom;
      if (next?.id === roomId) navigate(`/battle/rooms/${roomId}`, { replace: true });
      return;
    }
    if (event === 'QuestionStarted' || event === 'QuestionAdvanced') {
      const data = payload as QuestionStartedEvent;
      if (data?.roomId !== roomId) return;
      if (matchRef.current && data.matchId !== matchRef.current) return;
      if (data.questionIndex <= indexRef.current) return;
      matchRef.current = data.matchId;
      indexRef.current = data.questionIndex;
      setQuestion(data.question);
      setPhase('Open');
      setReveal(null);
      setSelected([]);
      setAnswerState('idle');
      setNotice(null);
      setPowerNotice(null);
      setTiming(timingFromQuestion(data));
      return;
    }
    if (event === 'QuestionRevealed') {
      const data = payload as QuestionRevealedEvent;
      if (data?.roomId !== roomId) return;
      if (matchRef.current && data.matchId !== matchRef.current) return;
      if (data.questionIndex < indexRef.current) return;
      setPhase('Revealed');
      setTiming(null);
      setReveal({
        questionId: data.questionId,
        questionIndex: data.questionIndex,
        correctOptionKeys: data.correctOptionKeys,
        explanationText: data.explanationText,
        results: data.results,
        revealAt: data.revealAt,
        advanceAt: data.advanceAt,
      });
      setLeaderboard(data.leaderboard);
      const mine = data.results.find(result => result.userId === userId);
      if (mine) {
        setSelected(mine.chosenOptionKeys);
        setMe(current => current ? { ...current, score: mine.totalScore, answer: { questionId: data.questionId, chosenOptionKeys: mine.chosenOptionKeys, answered: mine.answered, accepted: mine.answered, isCorrect: mine.isCorrect, pointsAwarded: mine.pointsAwarded } } : current);
      }
      return;
    }
    if (event === 'LeaderboardUpdated') {
      const data = payload as LeaderboardUpdatedEvent;
      if (data?.roomId !== roomId) return;
      if (matchRef.current && data.matchId !== matchRef.current) return;
      setLeaderboard(data.leaderboard);
      return;
    }
    if (event === 'AnswerSubmitted') {
      const data = payload as AnswerSubmittedEvent;
      if (data?.roomId !== roomId || data.userId !== userId) return;
      if (question && data.questionId !== question.id) return;
      setAnswerState('accepted');
      return;
    }
    if (event === 'AnswerRejected') {
      const data = payload as AnswerRejectedEvent;
      if (question && data.questionId !== question.id) return;
      setAnswerState('idle');
      setNotice(friendlyAnswerError(data));
      return;
    }
    if (event === 'GameFinished') {
      const data = payload as GameFinishedEvent;
      if (data?.roomId !== roomId) return;
      navigate(`/battle/rooms/${roomId}/results`, { replace: true });
      return;
    }
    if (event === 'PlayerConnectionChanged') {
      const data = payload as { userId: number; status: string };
      setLeaderboard(current => current.map(entry => entry.userId === data.userId ? { ...entry, connectionStatus: data.status } : entry));
      setRoom(current => current ? { ...current, players: current.players.map(player => player.userId === data.userId ? { ...player, connectionStatus: data.status } : player) } : current);
      return;
    }
    if (event === 'FiftyFiftyApplied') {
      const data = payload as PowerUpResult;
      if (question && data.questionId === question.id) {
        setMe(current => current ? { ...current, powerUps: { ...current.powerUps, fiftyFifty: { used: true, questionId: data.questionId, eliminatedKeys: data.eliminatedKeys } } } : current);
        setPowerNotice(data.eliminatedKeys.length ? 'Fifty-Fifty removed two wrong answers.' : 'Fifty-Fifty was already used.');
      }
      return;
    }
    if (event === 'DoublePointsArmed') {
      const data = payload as PowerUpResult;
      setMe(current => current ? { ...current, powerUps: { ...current.powerUps, doublePoints: { used: true, targetQuestionId: data.targetQuestionId, isFinalQuestion: data.isFinalQuestion } } } : current);
      return;
    }
    if (event === 'PowerUpRejected') {
      const data = payload as PowerUpResult;
      setPowerNotice(friendlyBattleError(data.message, 'That power-up is not available right now.'));
      return;
    }
    if (event === 'KickedFromRoom') {
      setKicked(true);
      stopRoomSocket();
    }
  };

  const socketStatus = useRoomSocket({
    roomId: Number.isFinite(roomId) ? roomId : null,
    roomCode: room?.roomCode ?? null,
    token,
    userId: userId ?? null,
    enabled: Boolean(room && !interrupted && !kicked),
    onEvent: handleEvent,
    onError: () => setNotice('Live updates lost. Reconnecting restores the authoritative match state.'),
  });

  const remainingMs = timing ? Math.max(0, timing.deadlineEpoch - (clock + timing.serverOffset)) : 0;
  const totalMs = timing ? timing.timePerQuestion * 1000 : 1;
  const timeRatio = timing ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;

  const fifty = me?.powerUps.fiftyFifty ?? { used: false, questionId: null, eliminatedKeys: [] };
  const double = me?.powerUps.doublePoints ?? { used: false, targetQuestionId: null, isFinalQuestion: false };
  const eliminated = fifty.questionId === question?.id ? fifty.eliminatedKeys : [];
  const revealedHere = Boolean(reveal && question && reveal.questionId === question.id);
  const myResult = reveal?.results.find(result => result.userId === userId) ?? null;

  useEffect(() => {
    if (eliminated.length === 0) return;
    setSelected(current => current.some(key => eliminated.includes(key)) ? current.filter(key => !eliminated.includes(key)) : current);
  }, [eliminated.join(',')]);

  const answerOpen = phase === 'Open' && remainingMs > 0 && !revealedHere;
  const canSubmit = Boolean(question) && answerOpen && selected.length > 0 && answerState === 'idle';
  const canUsePower = Boolean(question) && answerOpen && answerState !== 'accepted';

  const submitAnswer = async () => {
    if (!question || !canSubmit) return;
    setAnswerState('submitting');
    setNotice(null);
    try {
      let result: SubmitAnswerResult | null = null;
      try {
        result = await invokeRoom('SubmitAnswer', { questionId: question.id, chosenOptionKeys: selected, chosenAnswer: '' }) as SubmitAnswerResult;
      } catch {
        // Sequential REST fallback shares the same idempotent server contract.
        result = await battleApi.submitAnswer(roomId, question.id, selected);
      }
      if (result?.accepted || result?.duplicate) {
        setAnswerState('accepted');
      } else {
        setAnswerState('idle');
        setNotice(friendlyBattleError(result?.message, 'Your answer was not accepted. Try again while the question is open.'));
      }
    } catch (error) {
      setAnswerState('idle');
      setNotice(friendlyBattleError(normalizeApiError(error).message, 'Your answer could not reach the server. Try again.'));
    }
  };

  const useFiftyFifty = async () => {
    if (!question || !canUsePower || fifty.used || powerBusy) return;
    setPowerBusy('fifty');
    setPowerNotice(null);
    try {
      const result = await invokeRoom('UseFiftyFifty', question.id) as PowerUpResult;
      if (result.applied || result.alreadyUsed) {
        setMe(current => current ? { ...current, powerUps: { ...current.powerUps, fiftyFifty: { used: true, questionId: result.questionId, eliminatedKeys: result.eliminatedKeys } } } : current);
        setPowerNotice(t(result.eliminatedKeys.length ? 'Fifty-Fifty removed two wrong answers.' : friendlyBattleError(result.message, 'Fifty-Fifty was already used.')));
      } else {
        setPowerNotice(friendlyBattleError(result.message, 'Fifty-Fifty is not available for this question.'));
      }
    } catch (error) {
      setPowerNotice(friendlyBattleError(normalizeApiError(error).message, 'Fifty-Fifty could not be used right now.'));
    } finally {
      setPowerBusy(null);
    }
  };

  const useDoublePoints = async () => {
    if (!question || !canUsePower || double.used || powerBusy) return;
    setPowerBusy('double');
    setPowerNotice(null);
    try {
      const result = await invokeRoom('UseDoublePoints', question.id) as PowerUpResult;
      if (result.applied) {
        setMe(current => current ? { ...current, powerUps: { ...current.powerUps, doublePoints: { used: true, targetQuestionId: result.targetQuestionId, isFinalQuestion: result.isFinalQuestion } } } : current);
        setPowerNotice(t(result.targetQuestionId ? 'Double Points armed for the next question.' : 'Double Points activated — there is no later question in this match.'));
      } else if (result.alreadyUsed) {
        setMe(current => current ? { ...current, powerUps: { ...current.powerUps, doublePoints: { used: true, targetQuestionId: result.targetQuestionId, isFinalQuestion: result.isFinalQuestion } } } : current);
        setPowerNotice(t('Double Points was already used this match.'));
      } else {
        setPowerNotice(friendlyBattleError(result.message, 'Double Points is not available right now.'));
      }
    } catch (error) {
      setPowerNotice(friendlyBattleError(normalizeApiError(error).message, 'Double Points could not be used right now.'));
    } finally {
      setPowerBusy(null);
    }
  };

  if (!Number.isFinite(roomId)) return <PlayShell title={t('Battle')}><div className={styles.emptyState}><strong>{t('That battle link is not valid.')}</strong><Link className={styles.primaryAction} to="/battle">{t('Back to Battle Arena')}</Link></div></PlayShell>;
  if (gameState.resource.status === 'loading') return <PlayShell title={t('Battle')}><div className={styles.playLoading} role="status"><span className={styles.spinner} />{t('Entering the arena…')}</div></PlayShell>;
  if (gameState.resource.status === 'error') return <PlayShell title={t('Battle')}>
    <div className={styles.playError}>
      <span className={styles.emptyIcon}><WorkspaceIcon name="shield" size={26} /></span>
      <h1>{t('This battle could not be opened')}</h1>
      <p>{localize(gameState.resource.error)}</p>
      <p className={styles.fieldHint}>{t('If the server restarted, the match is marked as interrupted instead of inventing a result.')}</p>
      <div className={styles.headerActions}><button type="button" className={styles.secondaryAction} onClick={gameState.retry}>{t('Try again')}</button><Link className={styles.primaryAction} to="/battle/rooms">{t('Back to rooms')}</Link></div>
    </div>
  </PlayShell>;

  if (kicked) return <PlayShell title={t('Battle')}><div className={styles.emptyState}><span className={styles.emptyIcon}><WorkspaceIcon name="door" size={26} /></span><strong>{t('You were removed from the battle room')}</strong><p>{t('Your finished matches stay in your profile history.')}</p><Link className={styles.primaryAction} to="/battle">{t('Back to Battle Arena')}</Link></div></PlayShell>;
  if (interrupted) return <PlayShell title={t('Battle')}><div className={styles.emptyState}><span className={styles.emptyIcon}><WorkspaceIcon name="info" size={26} /></span><strong>{t('The battle was interrupted')}</strong><p>{localize(interrupted)}</p><p className={styles.fieldHint}>{t('No scores or winners were fabricated.')}</p><div className={styles.headerActions}><Link className={styles.primaryAction} to="/battle/rooms">{t('Back to rooms')}</Link><Link className={styles.secondaryAction} to="/battle">{t('Battle Arena')}</Link></div></div></PlayShell>;
  if (!room || !me) return <PlayShell title={t('Battle')}><div className={styles.playLoading} role="status"><span className={styles.spinner} />{t('Restoring your battle…')}</div></PlayShell>;

  const myEntry = leaderboard.find(entry => entry.userId === userId);
  const currentScore = me.score;
  const currentRank = myEntry?.rank ?? me.rank;
  const learnQuestion = question ? toLearnQuestion(question, revealedHere && reveal ? reveal.correctOptionKeys : null, revealedHere ? [] : eliminated) : null;
  const timerWarning = remainingMs <= 10_000;

  return <div className={styles.playShell}>
    <header className={styles.playHeader}>
      <div className={styles.playIdentity}>
        <button type="button" className={styles.exitButton} onClick={() => setExitOpen(true)}><WorkspaceIcon name="door" size={18} /><span>{t('Exit')}</span></button>
        <div>
          <strong>{room.title}</strong>
          <span>{quizLabel(room.quizSetId, room.quizSetTitle)} · {t('Code {{code}}', { code: room.roomCode })}</span>
        </div>
      </div>
      <div className={styles.playHeaderStats}>
        <span className={styles.questionCounter}>{t('QuizDemo.progress', { current: question ? question.index + 1 : 1, total: question?.total ?? room.questionCount })}</span>
        <span className={styles.liveTimer} data-warning={timerWarning} role="timer" aria-label={t('battle.secondsRemaining', { count: Math.ceil(remainingMs / 1000) })}>
          <WorkspaceIcon name="clock" size={17} />{timing ? clockLabel(remainingMs) : revealedHere ? t('Reveal') : '—'}
        </span>
        <span className={styles.scorePill}><small>{t('Score')}</small><strong>{currentScore.toLocaleString(localeCode())}</strong></span>
        <span className={styles.rankPill}><small>{t('Rank')}</small><strong>{currentRank ? `#${currentRank}` : '—'}</strong></span>
        <span className={styles.socketBadge} data-status={socketStatus}>{socketStatus === 'connected' ? t('Live') : socketStatus === 'reconnecting' ? t('Reconnecting') : socketStatus === 'connecting' ? t('Connecting') : t('Offline')}</span>
      </div>
    </header>

    {socketStatus === 'lost' && <div className={styles.reconnectBanner} role="alert"><span className={styles.spinner} />{t('Connection lost. Reconnecting to your battle…')}</div>}
    {notice && <div className={styles.errorNotice} role="alert"><WorkspaceIcon name="info" size={18} /><span>{localize(notice)}</span><button type="button" onClick={() => setNotice(null)} aria-label={t('Dismiss')}><WorkspaceIcon name="close" size={16} /></button></div>}

    <div className={styles.playGrid}>
      <main className={styles.questionColumn}>
        {timing && <div className={styles.timerTrack} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(timeRatio * 100)} aria-label={t('Time remaining')}>
          <span style={{ width: `${timeRatio * 100}%` }} data-warning={timerWarning} />
        </div>}

        {question && learnQuestion ? <section className={styles.questionCard} aria-label={t('battle.questionLabel', { number: question.index + 1 })}>
          <div className={styles.questionTopline}>
            <span className={styles.questionType}>{question.questionType === 'MultipleCorrect' ? t('Multiple answers') : question.questionType === 'TrueFalse' ? t('True or false') : t('One answer')}</span>
            <span className={styles.questionIndex}>Q{question.index + 1} / {question.total}</span>
          </div>
          <div className={learnStyles.learn}>
            <QuestionRenderer question={learnQuestion} selected={selected} onChange={setSelected}
              reveal={revealedHere} readOnly={!answerOpen || answerState === 'accepted' || revealedHere} />
          </div>

          {!revealedHere && <div className={styles.answerFooter}>
            <button type="button" className={styles.submitAnswer} disabled={!canSubmit} onClick={() => void submitAnswer()}>
              {answerState === 'submitting' ? t('Sending…') : answerState === 'accepted' ? t('Answer locked in') : t('Submit answer')}<WorkspaceIcon name="arrow" size={18} />
            </button>
            {answerState === 'accepted' && <p role="status">{t('Waiting for the round to close. Your answer cannot be changed.')}</p>}
            {answerState === 'idle' ? <p>{remainingMs > 0 ? t('Correctness is revealed after the round closes.') : t('Time is up — waiting for the reveal.')}</p> : null}
          </div>}

          {revealedHere && reveal && <RevealFeedback reveal={reveal} result={myResult} question={question} />}
        </section> : <div className={styles.playLoading} role="status"><span className={styles.spinner} />{t('Waiting for the first question…')}</div>}
      </main>

      <aside className={styles.playSidebar}>
        <section className={styles.battleStats}>
          <div><span>{t('Your score')}</span><strong>{currentScore.toLocaleString(localeCode())}</strong></div>
          <div><span>{t('Your rank')}</span><strong>{currentRank ? `#${currentRank}` : '—'}</strong></div>
          {me && <div><span>{t('Connection')}</span><strong className={styles.statSmall} data-status={me.connectionStatus}>{connectionStatusLabel(me.connectionStatus)}</strong></div>}
        </section>

        <section className={styles.powerPanel} aria-labelledby="powerups-title">
          <div className={styles.panelHeading}><span className={styles.panelIcon}><WorkspaceIcon name="spark" size={18} /></span><div><h2 id="powerups-title">{t('Power-ups')}</h2><p>{t('One use each per match.')}</p></div></div>
          <div className={styles.powerButtons}>
            <button type="button" className={styles.powerButton} data-used={fifty.used} disabled={fifty.used || !canUsePower || Boolean(powerBusy)} onClick={() => void useFiftyFifty()}>
              <span className={styles.powerIcon}>50:50</span>
              <span><strong>{t('Fifty-Fifty')}</strong><small>{fifty.used ? t('Used this match') : t('Remove two wrong answers')}</small></span>
            </button>
            <button type="button" className={styles.powerButton} data-used={double.used} disabled={double.used || !canUsePower || Boolean(powerBusy)} onClick={() => void useDoublePoints()}>
              <span className={styles.powerIcon}>×2</span>
              <span><strong>{t('Double Points')}</strong><small>{double.used ? double.targetQuestionId ? t('Armed for a later question') : t('Used this match') : t('Arms the next question')}</small></span>
            </button>
          </div>
          {double.used && double.targetQuestionId === question?.id && <p className={styles.powerArmed} role="status">{t('Double Points is armed for this question.')}</p>}
          {powerNotice && <p className={styles.powerNotice} role="status">{localize(powerNotice)}</p>}
        </section>

        <Leaderboard entries={leaderboard} meId={userId ?? 0} />
      </aside>
    </div>

    {exitOpen && <BattleDialog title={t('Leave the battle view?')} onClose={() => setExitOpen(false)}
      footer={<><button type="button" className={styles.secondaryAction} onClick={() => setExitOpen(false)}>{t('Keep playing')}</button>
        <button type="button" className={styles.dangerAction} onClick={() => { setExitOpen(false); navigate('/battle'); }}>{t('Exit battle')}</button></>}>
      <p className={styles.dialogCopy}>{t('The match keeps running on the server. Your seat stays saved and you can return while the battle is live. No score or answer is changed by leaving the view.')}</p>
    </BattleDialog>}
  </div>;
}

function RevealFeedback({ reveal, result, question }: { reveal: BattleReveal; result: RevealResult | null; question: BattleQuestion }) {
  const { t } = useTranslation();
  const answered = Boolean(result?.answered);
  const correct = Boolean(result?.isCorrect);
  const labels = new Map(question.options.map(option => [option.key, option.text]));
  const missed = reveal.correctOptionKeys.filter(key => !(result?.chosenOptionKeys ?? []).includes(key));
  return <div className={styles.revealPanel} data-tone={answered ? (correct ? 'mint' : 'coral') : 'neutral'} role="status">
    <div className={styles.revealHeadline}>
      <strong>{!answered ? t('No answer this round') : correct ? t('Correct!') : t('Not this time')}</strong>
      <span>{typeof result?.pointsAwarded === 'number'
        ? t('battle.pointsAwarded', { points: result.pointsAwarded.toLocaleString(localeCode()) })
        : t('battle.zeroPoints')}</span>
    </div>
    {answered && !correct && missed.length > 0 && <p className={styles.revealMissed}>{t('battle.correctAnswer', { count: missed.length, answers: missed.map(key => `${key}. ${labels.get(key) ?? ''}`).join(' · ') })}</p>}
    {reveal.explanationText?.trim() && <div className={styles.revealExplanation}><strong>{t('Why this answer?')}</strong><p>{reveal.explanationText}</p></div>}
    <p className={styles.revealAdvance}>{t('The next question starts automatically.')}</p>
  </div>;
}

function PlayShell({ title, children }: { title: string; children: React.ReactNode }) {
  const { t } = useTranslation();
  return <div className={styles.playShell}><header className={styles.playHeader}><div className={styles.playIdentity}><Link className={styles.exitButton} to="/battle"><WorkspaceIcon name="arrow" size={18} /><span>{t('Battle')}</span></Link><div><strong>{title}</strong><span>{t('Room Battle')}</span></div></div></header><div className={styles.playStandalone}>{children}</div></div>;
}

function friendlyAnswerError(data: AnswerRejectedEvent): string {
  if (data.code === 'QuestionClosed') return 'This question is already closed.';
  if (data.code === 'InvalidAnswer') return 'That answer is not valid for this question.';
  if (data.code === 'MatchAborted') return 'The battle was interrupted.';
  return friendlyBattleError(data.message, 'Your answer was not accepted.');
}
