import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { normalizeApiError } from '@/shared/api/apiError';
import { Mascot } from '@/shared/components/ui/Mascot';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { useAppSelector } from '@/features/auth/store/hooks';
import { useResource } from '@/shared/hooks/useResource';
import { battleApi, friendlyBattleError } from '../api/battle.api';
import { BattleAvatar } from '../components/BattleAvatar';
import { BattleDialog } from '../components/BattleDialog';
import { useRoomSocket } from '../hooks/useRoomSocket';
import { stopRoomSocket } from '../realtime/roomSocket';
import { accuracyLabel, localeCode, placementLabel, quizLabel } from '../utils/battleFormat';
import type { GameResult, RoomSnapshot } from '../types/battle.types';
import styles from '../styles/Battle.module.css';

const PAGE_SIZE = 10;
const PODIUM_RANK_ORDER = [1, 2, 3] as const;

export function RoomResultsPage() {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  const { roomId: roomIdParam } = useParams();
  const roomId = Number(roomIdParam);
  const [searchParams] = useSearchParams();
  const requestedMatchId = searchParams.get('matchId');
  const navigate = useNavigate();
  const userId = useAppSelector(state => state.auth.user?.id);
  const token = useAppSelector(state => state.auth.token);
  const locale = localeCode();

  const loadResults = useCallback((signal: AbortSignal) => battleApi.results(roomId, requestedMatchId, signal), [roomId, requestedMatchId]);
  const loadRoom = useCallback((signal: AbortSignal) => battleApi.room(roomId, signal), [roomId]);
  const loadAnswers = useCallback((signal: AbortSignal) => battleApi.myAnswers(roomId, requestedMatchId, signal), [roomId, requestedMatchId]);

  const results = useResource(`battle-results:${roomId}`, loadResults);
  const room = useResource(`battle-results-room:${roomId}`, loadRoom);
  const answers = useResource(`battle-results-answers:${roomId}`, loadAnswers);

  const [busy, setBusy] = useState<'reset' | 'leave' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [page, setPage] = useState(0);

  // The server returns results ordered by FinalRank. Never re-rank locally.
  const standings = useMemo(() => results.resource.data ?? [], [results.resource.data]);

  const mine = standings.find(entry => entry.userId === userId) ?? null;
  const podium = PODIUM_RANK_ORDER
    .map(rank => standings.find(entry => entry.finalRank === rank))
    .filter((entry): entry is GameResult => Boolean(entry));
  const totalPages = Math.max(1, Math.ceil(standings.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const pageStart = currentPage * PAGE_SIZE;
  const pageRows = standings.slice(pageStart, pageStart + PAGE_SIZE);
  const mineIndex = mine ? standings.indexOf(mine) : -1;
  const minePage = mineIndex >= 0 ? Math.floor(mineIndex / PAGE_SIZE) : -1;

  const status = room.resource.data?.status ?? null;
  const isHost = Boolean(room.resource.data && userId === room.resource.data.hostId);
  const canReset = isHost && (status === 'Finished' || status === 'Aborted');
  const correctCount = (answers.resource.data ?? []).filter(answer => answer?.isCorrect).length;
  const answeredCount = answers.resource.data?.length ?? 0;
  const loading = results.resource.status === 'loading' || room.resource.status === 'loading';
  const matchId = mine?.matchId ?? standings[0]?.matchId ?? null;
  const reviewHref = `/battle/rooms/${roomId}/review${matchId ? `?matchId=${encodeURIComponent(matchId)}` : ''}`;

  const prepareRematch = async () => {
    if (!canReset || busy) return;
    setBusy('reset');
    setNotice(null);
    try {
      await battleApi.reset(roomId);
      navigate(`/battle/rooms/${roomId}`);
    } catch (error) {
      setNotice(friendlyBattleError(normalizeApiError(error).message, 'The room could not be prepared for a rematch.'));
      setBusy(null);
    }
  };

  const leaveRoom = async () => {
    if (busy) return;
    setBusy('leave');
    setNotice(null);
    try {
      await battleApi.leave(roomId);
      stopRoomSocket();
      navigate('/battle/rooms');
    } catch (error) {
      setNotice(friendlyBattleError(normalizeApiError(error).message, 'You could not leave this room right now.'));
      setBusy(null);
    }
  };

  const isMember = Boolean(room.resource.data && userId && room.resource.data.players.some(player => player.userId === userId));

  // Keep everyone on the same screen: when the host prepares a rematch, every
  // connected member returns to the lobby instead of staring at stale results.
  useRoomSocket({
    roomId: Number.isFinite(roomId) ? roomId : null,
    roomCode: room.resource.data?.roomCode ?? null,
    token,
    userId: userId ?? null,
    enabled: isMember && !busy,
    onEvent: (event, payload) => {
      if (event === 'RoomReset') { navigate(`/battle/rooms/${roomId}`); return; }
      if (event === 'RoomUpdated') {
        const next = payload as { id?: number; status?: string } | null;
        if (next?.id === roomId && next.status === 'Waiting') navigate(`/battle/rooms/${roomId}`);
        return;
      }
      if (event === 'RoomSnapshot') {
        const snapshot = payload as RoomSnapshot | null;
        if (snapshot?.room.id === roomId && snapshot.phase === 'Waiting') navigate(`/battle/rooms/${roomId}`);
        return;
      }
    },
  });

  if (!Number.isFinite(roomId)) {
    return <ResultsShell>
      <div className={styles.emptyState}>
        <span className={styles.emptyIcon}><WorkspaceIcon name="info" size={26} /></span>
        <strong>{t('That result link is not valid')}</strong>
        <Link className={styles.primaryAction} to="/battle">{t('Back to Battle Arena')}</Link>
      </div>
    </ResultsShell>;
  }

  if (loading) {
    return <ResultsShell>
      <div className={styles.playLoading} role="status"><span className={styles.spinner} />{t('Loading final standings…')}</div>
    </ResultsShell>;
  }

  if (results.resource.status === 'error') {
    return <ResultsShell>
      <div className={styles.playError}>
        <span className={styles.emptyIcon}><WorkspaceIcon name="info" size={26} /></span>
        <h1>{t('Final standings are unavailable')}</h1>
        <p>{localize(results.resource.error)}</p>
        <p className={styles.fieldHint}>{t('The server never invents a result. If the match was interrupted, the room is marked as interrupted instead.')}</p>
        <div className={styles.headerActions}>
          <button type="button" className={styles.secondaryAction} onClick={results.retry}>{t('Try again')}</button>
          <Link className={styles.primaryAction} to="/battle/rooms">{t('Back to rooms')}</Link>
        </div>
      </div>
    </ResultsShell>;
  }

  const interrupted = status === 'Aborted';
  const solo = !interrupted && standings.length === 1;
  const showPodium = !interrupted && !solo && podium.length >= 2;
  const questionTotal = room.resource.data?.questionCount ?? answeredCount;

  return <ResultsShell>
    <header className={styles.resultsHero} data-tone={interrupted ? 'coral' : 'mint'}>
      <div className={styles.resultsHeroCopy}>
        <p className={styles.eyebrow}>{interrupted ? t('MATCH INTERRUPTED') : t('BATTLE COMPLETE')}</p>
        <h1>{interrupted ? t('This match could not finish') : solo ? t('You completed the battle') : mine?.finalRank === 1 ? t('You took the win!') : t('Here is how it ended')}</h1>
        <p>
          {interrupted
            ? t('The server could not keep the match running, so no winner or score was fabricated.')
            : mine
              ? t('battle.placementText', { placement: placementLabel(mine.finalRank, standings.length), points: mine.totalScore.toLocaleString(locale) })
              : t('Final standings for this battle.')}
        </p>
        <div className={styles.resultsMeta}>
          <span><WorkspaceIcon name="book" size={15} />{room.resource.data ? quizLabel(room.resource.data.quizSetId, room.resource.data.quizSetTitle) : t('Room Battle')}</span>
          <span><WorkspaceIcon name="users" size={15} />{t('battle.playerCount', { count: standings.length })}</span>
          <span><WorkspaceIcon name="clock" size={15} />{t('count.question', { count: questionTotal })}</span>
        </div>
      </div>
      <Mascot mascotId={interrupted ? 'memo' : 'quizzy'} className={styles.resultsMascot} alt={t('QuizArena result mascot')} />
    </header>

    {notice && <div className={styles.errorNotice} role="alert"><WorkspaceIcon name="info" size={18} /><span>{localize(notice)}</span><button type="button" onClick={() => setNotice(null)} aria-label={t('Dismiss')}><WorkspaceIcon name="close" size={16} /></button></div>}
    {room.resource.status === 'error' && <p className={styles.smallNotice}>{t('battle.roomDetailsError', { error: localize(room.resource.error ?? '') })}</p>}
    {answers.resource.status === 'error' && <p className={styles.smallNotice}>{t('battle.answerSummaryError', { error: localize(answers.resource.error ?? '') })}</p>}

    {!interrupted && mine && <section className={styles.personalSummary} aria-labelledby="personal-summary-title">
      <div className={styles.personalSummaryHead}>
        <h2 id="personal-summary-title">{t('Your result')}</h2>
        <strong>{placementLabel(mine.finalRank, standings.length)}</strong>
      </div>
      <div className={styles.resultsStats} data-count={5}>
        <div className={styles.resultStat}><span>{t('Placement')}</span><strong>{placementLabel(mine.finalRank, standings.length)}</strong></div>
        <div className={styles.resultStat}><span>{t('Your score')}</span><strong>{mine.totalScore.toLocaleString(locale)}</strong></div>
        <div className={styles.resultStat}><span>{t('Players')}</span><strong>{standings.length}</strong></div>
        <div className={styles.resultStat}><span>{t('Correct answers')}</span><strong>{answers.resource.status === 'success' ? `${correctCount}${answeredCount > 0 ? ` / ${answeredCount}` : ''}` : '—'}</strong></div>
        <div className={styles.resultStat}><span>{t('Accuracy')}</span><strong>{accuracyLabel(mine.accuracyRate)}</strong></div>
      </div>
    </section>}

    {interrupted && <section className={styles.interruptedNote} aria-labelledby="interrupted-title">
      <span className={styles.panelIcon}><WorkspaceIcon name="info" size={22} /></span>
      <div>
        <h2 id="interrupted-title">{t('No podium for an unfinished match')}</h2>
        <p>{t('The match identity and any recorded answers stay available, but QuizArena does not announce a winner or podium for an interrupted battle.')}</p>
      </div>
    </section>}

    {solo && mine && <section className={styles.soloCard} aria-labelledby="solo-title">
      <span className={styles.panelIcon}><WorkspaceIcon name="trophy" size={22} /></span>
      <div>
        <h2 id="solo-title">{t('Solo completion')}</h2>
        <p>{t('battle.soloText', { points: mine.totalScore.toLocaleString(locale), accuracy: accuracyLabel(mine.accuracyRate) })}</p>
      </div>
    </section>}

    {showPodium && <section className={styles.podiumSection} aria-labelledby="podium-title">
      <div className={styles.standingsHead}>
        <h2 id="podium-title">{t('Top 3 podium')}</h2>
        <span>{t('Server ranking')}</span>
      </div>
      <div className={styles.podium} data-count={podium.length}>
        {podium.map(entry => <div key={entry.userId} className={styles.podiumStep} data-rank={entry.finalRank}>
          <span className={styles.podiumMedal}>{entry.finalRank === 1 ? t('1st') : entry.finalRank === 2 ? t('2nd') : t('3rd')}</span>
          <div className={styles.podiumAvatar}>
            <BattleAvatar name={entry.username} url={entry.avatarUrl} size={entry.finalRank === 1 ? 68 : 56}
              tone={entry.finalRank === 1 ? 'mint' : entry.finalRank === 2 ? 'blue' : 'coral'} />
          </div>
          <strong className={styles.podiumName} title={entry.username}>{entry.username}{entry.userId === userId ? ` ${t('(You)')}` : ''}</strong>
          <span className={styles.podiumScore}>{entry.totalScore.toLocaleString(locale)}</span>
          <div className={styles.podiumBase} aria-hidden="true" />
        </div>)}
      </div>
    </section>}

    {!interrupted && standings.length === 0 && <div className={styles.emptyState}>
      <span className={styles.emptyIcon}><WorkspaceIcon name="trophy" size={26} /></span>
      <strong>{t('No final result was recorded')}</strong>
      <p>{t('This room has no ranked result to show. The server does not fabricate standings.')}</p>
    </div>}

    <section className={styles.standingsSection} aria-labelledby="standings-title">
      <div className={styles.standingsHead}>
        <h2 id="standings-title">{t('Final standings')}</h2>
        <span>{t('battle.rankedPlayers', { count: standings.length })}</span>
      </div>

      {standings.length > 0 && <>
        <div className={styles.standingsTableHead} aria-hidden="true">
          <span>{t('Rank')}</span>
          <span>{t('Player')}</span>
          <span>{t('Accuracy')}</span>
          <span>{t('Score')}</span>
        </div>
        <ol className={styles.standingsList} start={pageStart + 1}>
          {pageRows.map(entry => <StandingRow key={entry.userId} entry={entry} meId={userId ?? 0} />)}
        </ol>
      </>}

      {standings.length === 0 && <p className={styles.standingsEmpty}>{t('No final result was recorded for this room.')}</p>}

      {standings.length > PAGE_SIZE && <nav className={styles.standingsPager} aria-label={t('Final standings pages')}>
        <span className={styles.pagerRange}>
          {t('battle.range', { start: pageStart + 1, end: Math.min(pageStart + PAGE_SIZE, standings.length), total: standings.length })}
        </span>
        <div className={styles.pagerControls}>
          <button type="button" className={styles.secondaryAction} disabled={currentPage === 0} onClick={() => setPage(current => Math.max(0, current - 1))}>
            <WorkspaceIcon name="arrow" size={16} />{t('Previous')}
          </button>
          {minePage >= 0 && minePage !== currentPage && <button type="button" className={styles.textAction} onClick={() => setPage(minePage)}>
            {t('battle.jumpToMe', { placement: placementLabel(mine?.finalRank ?? 0, standings.length) })}
          </button>}
          <span className={styles.pagerIndicator}>{t('Page {{page}} of {{total}}', { page: currentPage + 1, total: totalPages })}</span>
          <button type="button" className={styles.secondaryAction} disabled={currentPage >= totalPages - 1} onClick={() => setPage(current => Math.min(totalPages - 1, current + 1))}>
            {t('Next')}<WorkspaceIcon name="arrow" size={16} className={styles.pagerNextIcon} />
          </button>
        </div>
      </nav>}
    </section>

    <div className={styles.resultsActions}>
      {canReset && <button type="button" className={styles.primaryAction} disabled={busy !== null} onClick={() => void prepareRematch()}>
        {busy === 'reset' ? t('Preparing…') : <><WorkspaceIcon name="refresh" size={18} />{t('Prepare rematch')}</>}
      </button>}
      <Link className={canReset ? styles.secondaryAction : styles.primaryAction} to={reviewHref}>
        <WorkspaceIcon name="review" size={18} />{t('Review my answers')}
      </Link>
      {status === 'Waiting' && <Link className={styles.secondaryAction} to={`/battle/rooms/${roomId}`}><WorkspaceIcon name="users" size={18} />{t('Back to lobby')}</Link>}
      <button type="button" className={styles.secondaryAction} disabled={busy !== null} onClick={() => setLeaveOpen(true)}>
        <WorkspaceIcon name="door" size={18} />{t('Leave room')}
      </button>
      <Link className={styles.textAction} to="/battle">{t('Battle Arena')}</Link>
    </div>

    {leaveOpen && <BattleDialog title={t('Leave this room?')} busy={busy === 'leave'} onClose={() => setLeaveOpen(false)}
      footer={<>
        <button type="button" className={styles.secondaryAction} disabled={busy === 'leave'} onClick={() => setLeaveOpen(false)}>{t('Stay')}</button>
        <button type="button" className={styles.dangerAction} disabled={busy === 'leave'} onClick={() => void leaveRoom()}>
          {busy === 'leave' ? t('Leaving…') : t('Leave room')}
        </button>
      </>}>
      <p className={styles.dialogCopy}>{t('Your seat will be removed from this lobby. Finished match history stays in your profile, and your learning progress is untouched.')}</p>
    </BattleDialog>}
  </ResultsShell>;
}

function StandingRow({ entry, meId }: { entry: GameResult; meId: number }) {
  const { t } = useTranslation();
  const locale = localeCode();
  return <li className={styles.standingRow} data-you={entry.userId === meId} data-rank={entry.finalRank > 3 ? undefined : entry.finalRank}>
    <span className={styles.rankBadge} data-rank={entry.finalRank}>{entry.finalRank}</span>
    <div className={styles.standingPlayer}>
      <BattleAvatar name={entry.username} url={entry.avatarUrl} size={34} tone={entry.finalRank === 1 ? 'mint' : 'violet'} />
      <div className={styles.standingIdentity}>
        <strong title={entry.username}>{entry.username}{entry.userId === meId ? ` ${t('(You)')}` : ''}</strong>
        <span>{entry.userId === meId ? t('Your result') : t('battle.rankNumber', { rank: entry.finalRank })}</span>
      </div>
    </div>
    <span className={styles.standingAccuracy}>{accuracyLabel(entry.accuracyRate)}</span>
    <strong className={styles.standingScore}>{entry.totalScore.toLocaleString(locale)}</strong>
  </li>;
}

function ResultsShell({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  return <div className={styles.resultsShell}>
    <div className={styles.resultsTopbar}>
      <Link className={styles.backLink} to="/battle/rooms"><WorkspaceIcon name="arrow" size={17} />{t('All rooms')}</Link>
      <Link className={styles.textAction} to="/battle">{t('Battle Arena')}</Link>
    </div>
    <div className={styles.resultsContainer}>{children}</div>
  </div>;
}
