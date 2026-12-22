import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
import { useAppDispatch } from '@/features/auth/store/hooks';
import { profileUpdated } from '@/features/auth/store/authSlice';
import { LearnDialog } from '@/features/learn/components/dialogs/LearnDialog';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import type { WorkspaceIconName } from '@/shared/components/ui/WorkspaceIcon';
import { useResource } from '@/shared/hooks/useResource';
import { useDueReviewCount } from '@/features/learn/hooks/useDueReviewCount';
import { mediaUrl } from '@/shared/utils/mediaUrl';
import { normalizeApiError } from '@/shared/api/apiError';
import { profileApi } from '../api/profile.api';
import type { GameHistory, UserProfile } from '../types/profile.types';
import styles from '../styles/Profile.module.css';

const PAGE_SIZE = 15;

function initialsOf(name: string): string {
  return name.split(/[\s_-]+/).filter(Boolean).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase() || '?';
}

function memberSince(value: string, locale: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
}

function playedOn(value: string, locale: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}

function Avatar({ name, url, size = 84 }: { name: string; url?: string | null; size?: number }) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const src = mediaUrl(url);
  useEffect(() => { setFailed(false); }, [url]);
  return <span className={styles.avatar} style={{ width: size, height: size, fontSize: size * 0.32 }}>
    {src && !failed ? <img src={src} alt={t("{{name}}'s profile picture", { name })} onError={() => setFailed(true)} /> : initialsOf(name)}
  </span>;
}

function HistoryList({ items }: { items: GameHistory[] }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage === 'vi' ? 'vi-VN' : 'en-US';
  return <ul className={styles.historyList}>
    {items.map(item => <li key={`${item.roomId}:${item.playedAt}`} className={styles.historyRow}>
      <span className={styles.historyMatch}>{item.roomTitle || t('Quiz match')}</span>
      <span className={styles.historyQuiz}>{item.quizSetTitle || t('Random questions')}</span>
      <span className={styles.historyDate}>{playedOn(item.playedAt, locale)}</span>
      <span className={styles.resultBadge} data-win={item.isWin}>{item.isWin ? t('Win') : t('Played')}</span>
      <span className={styles.historyScore}>{t('{{score}} pts', { score: item.myScore })}</span>
      <span className={styles.historyRank}>{item.myRank > 0 ? t('Rank {{rank}} of {{total}}', { rank: item.myRank, total: Math.max(item.totalPlayers, item.myRank) }) : '—'}</span>
    </li>)}
  </ul>;
}

interface Highlight { label: string; value: string; support: string; icon: WorkspaceIconName; tone: string }

export function ProfilePage() {
  const { t, i18n } = useTranslation();
  const localize = useLocalizedMessage();
  const locale = i18n.resolvedLanguage === 'vi' ? 'vi-VN' : 'en-US';
  const dispatch = useAppDispatch();
  const [params, setParams] = useSearchParams();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [historyItems, setHistoryItems] = useState<GameHistory[]>([]);
  const [historyPage, setHistoryPage] = useState(2);
  const [historyHasMore, setHistoryHasMore] = useState(false);
  const [historyLoadingMore, setHistoryLoadingMore] = useState(false);
  const [historyMoreError, setHistoryMoreError] = useState('');
  const historySentinel = useRef<HTMLDivElement>(null);
  const historyInFlight = useRef(false);
  const [editing, setEditing] = useState(params.get('edit') === '1');
  const [saved, setSaved] = useState('');
  const loadProfile = useCallback((signal: AbortSignal) => profileApi.me(signal), []);
  const loadHistory = useCallback((signal: AbortSignal) => profileApi.history(1, PAGE_SIZE, signal), []);
  const loadSummary = useCallback((signal: AbortSignal) => profileApi.studySummary(signal), []);
  const loadTopics = useCallback((signal: AbortSignal) => profileApi.mastery(signal), []);
  const profileRes = useResource('profile', loadProfile);
  const historyRes = useResource('history:first', loadHistory);
  const summaryRes = useResource('study-summary', loadSummary);
  const topicsRes = useResource('topics', loadTopics);
  // One shared due-review state with the bell and Home.
  const dueReviews = useDueReviewCount();

  const loadedProfile = profileRes.resource.status === 'success' ? profileRes.resource.data : null;
  useEffect(() => {
    if (!loadedProfile) return;
    setProfile(loadedProfile);
    dispatch(profileUpdated({ username: loadedProfile.username, avatarUrl: loadedProfile.avatarUrl ?? null }));
  }, [loadedProfile, dispatch]);

  // The first page seeds the feed; later pages append as the list is scrolled.
  const firstHistoryPage = historyRes.resource.status === 'success' ? historyRes.resource.data : null;
  useEffect(() => {
    if (!firstHistoryPage) return;
    setHistoryItems(firstHistoryPage);
    setHistoryPage(2);
    setHistoryHasMore(firstHistoryPage.length === PAGE_SIZE);
    setHistoryMoreError('');
  }, [firstHistoryPage]);

  const loadMoreHistory = useCallback(async () => {
    if (historyInFlight.current || !historyHasMore) return;
    historyInFlight.current = true;
    setHistoryLoadingMore(true);
    setHistoryMoreError('');
    try {
      const next = await profileApi.history(historyPage, PAGE_SIZE);
      setHistoryItems(current => {
        const seen = new Set(current.map(item => `${item.roomId}:${item.playedAt}`));
        return [...current, ...next.filter(item => !seen.has(`${item.roomId}:${item.playedAt}`))];
      });
      setHistoryHasMore(next.length === PAGE_SIZE);
      setHistoryPage(value => value + 1);
    } catch (reason) {
      setHistoryMoreError(normalizeApiError(reason).message);
    } finally {
      historyInFlight.current = false;
      setHistoryLoadingMore(false);
    }
  }, [historyPage, historyHasMore]);

  useEffect(() => {
    const node = historySentinel.current;
    if (!node || !historyHasMore || historyRes.resource.status !== 'success') return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) void loadMoreHistory();
    }, { rootMargin: '200px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [loadMoreHistory, historyHasMore, historyRes.resource.status, historyLoadingMore]);

  const openEdit = () => { setEditing(true); setSaved(''); };
  const closeEdit = () => {
    setEditing(false);
    if (params.get('edit') === '1') { const next = new URLSearchParams(params); next.delete('edit'); setParams(next, { replace: true }); }
  };

  const name = profile?.username ?? t('Learner');
  const dueCount = dueReviews.count;
  const highlights: Highlight[] = [
    {
      label: t('Study sessions'), icon: 'book', tone: 'violet',
      value: summaryRes.resource.status === 'loading' ? '…' : summaryRes.resource.data ? String(summaryRes.resource.data.totalSessions) : '—',
      support: t('Completed sessions'),
    },
    {
      label: t('Topics studied'), icon: 'spark', tone: 'mint',
      value: topicsRes.resource.status === 'loading' ? '…' : topicsRes.resource.data ? String(topicsRes.resource.data.filter(row => row.masteryScore !== null).length) : '—',
      support: t('Concepts in your map'),
    },
    {
      label: t('Due reviews'), icon: 'review', tone: 'coral',
      value: dueReviews.status === 'loading' && dueCount === null ? '…' : dueCount === null ? '—' : String(dueCount),
      support: dueCount === 0 ? t('Nothing due right now') : t('Ready to review'),
    },
    {
      label: t('Study time'), icon: 'clock', tone: 'blue',
      value: summaryRes.resource.status === 'loading' ? '…' : summaryRes.resource.data ? String(summaryRes.resource.data.totalMinutes) : '—',
      support: t('Minutes in total'),
    },
  ];

  return <div className={styles.profile}>
    <section className={styles.banner} aria-label={t('Your profile')}>
      <Avatar name={name} url={profile?.avatarUrl} size={96} />
      <div className={styles.identity}>
        <p className={styles.overline}>{t('YOUR PROFILE')}</p>
        <h1>{name}</h1>
        <p className={styles.memberSince}>{t('Member since {{date}}', { date: profile ? memberSince(profile.createdAt, locale) : '—' })}</p>
      </div>
      <div className={styles.headerActions}>
        <button type="button" className={styles.primaryButton} onClick={openEdit} disabled={!profile}><WorkspaceIcon name="user" size={18} />{t('Edit profile')}</button>
        <Link to="/settings" className={styles.secondaryButton}><WorkspaceIcon name="settings" size={18} />{t('Settings')}</Link>
      </div>
    </section>
    {saved && <p className={styles.savedNote} role="status"><WorkspaceIcon name="check" size={17} />{localize(saved)}</p>}
    {profileRes.resource.status === 'error' && <div className={styles.errorState} role="alert">
      <div><strong>{t("Couldn't load your profile")}</strong><p>{localize(profileRes.resource.error)}</p></div>
      <button type="button" onClick={profileRes.retry}><WorkspaceIcon name="refresh" size={17} />{t('Try again')}</button>
    </div>}

    <section className={styles.section} aria-labelledby="profile-learning-title">
      <div className={styles.sectionHeading}>
        <div><h2 id="profile-learning-title">{t('Learning snapshot')}</h2><p>{t('A quick look at your study activity.')}</p></div>
        <Link to="/progress" className={styles.textLink}>{t('See full progress')} <WorkspaceIcon name="arrow" size={17} /></Link>
      </div>
      <div className={styles.highlightGrid}>
        {highlights.map(item => <article key={item.label} className={styles.highlightCard} data-tone={item.tone}>
          <span className={styles.highlightIcon}><WorkspaceIcon name={item.icon} size={20} /></span>
          <div className={styles.highlightBody}>
            <span className={styles.highlightLabel}>{item.label}</span>
            <strong>{item.value}</strong>
            <small>{item.support}</small>
          </div>
        </article>)}
      </div>
      {(summaryRes.resource.status === 'error' || dueReviews.status === 'error') && <p className={styles.inlineError}>{t('Some learning totals could not be loaded right now.')}</p>}
    </section>

    <section className={styles.section} aria-labelledby="profile-battle-title">
      <div className={styles.sectionHeading}>
        <div><h2 id="profile-battle-title">{t('Battle record')}</h2><p>{t('Your results from real matches.')}</p></div>
      </div>
      <div className={styles.battleGrid}>
        <div className={styles.battleStat} data-tone="violet"><span className={styles.battleIcon}><WorkspaceIcon name="swords" size={18} /></span><span>{t('Matches played')}</span><strong>{profile?.matchesPlayed ?? '—'}</strong></div>
        <div className={styles.battleStat} data-tone="mint"><span className={styles.battleIcon}><WorkspaceIcon name="check" size={18} /></span><span>{t('Wins')}</span><strong>{profile?.wins ?? '—'}</strong></div>
        <div className={styles.battleStat} data-tone="blue"><span className={styles.battleIcon}><WorkspaceIcon name="chart" size={18} /></span><span>{t('Win rate')}</span><strong>{profile ? `${Math.round(profile.winRate)}%` : '—'}</strong></div>
        <div className={styles.battleStat} data-tone="yellow"><span className={styles.battleIcon}><WorkspaceIcon name="spark" size={18} /></span><span>{t('Total score')}</span><strong>{profile?.scoreTotal ?? '—'}</strong></div>
        <div className={styles.battleStat} data-tone="coral"><span className={styles.battleIcon}><WorkspaceIcon name="target" size={18} /></span><span>{t('Rank')}</span><strong>{profile && profile.rank > 0 ? `#${profile.rank}` : t('Unranked')}</strong></div>
      </div>

      <div className={styles.historyPanel}>
        <div className={styles.historyHeading}>
          <div><h3>{t('Match history')}</h3><p>{t('Your latest matches, newest first.')}</p></div>
        </div>
        {historyRes.resource.status === 'loading' ? <p className={styles.loadingNote} role="status">{t('Loading your matches…')}</p> :
          historyRes.resource.status === 'error' ? <div className={styles.inlineError} role="alert">{t('Match history could not be loaded.')} <button type="button" onClick={historyRes.retry}>{t('Try again')}</button></div> :
          historyItems.length === 0 ? <div className={styles.emptyState}><span><WorkspaceIcon name="swords" size={22} /></span>
            <strong>{t('No matches yet.')}</strong><p>{t('Your battle results will appear here.')}</p></div> :
          <>
            <div className={styles.historyColumns} aria-hidden="true"><span>{t('Match')}</span><span>{t('Quiz')}</span><span>{t('Date')}</span><span>{t('Result')}</span><span>{t('Score')}</span><span>{t('Placement')}</span></div>
            <HistoryList items={historyItems} />
            {historyMoreError && <div className={styles.inlineError} role="alert">{t('More matches could not be loaded.')} <button type="button" onClick={() => void loadMoreHistory()}>{t('Try again')}</button></div>}
            {historyHasMore
              ? <div ref={historySentinel} className={styles.historySentinel} role="status">{historyLoadingMore ? t('Loading more matches…') : t('Scroll to load more')}</div>
              : historyItems.length > PAGE_SIZE && <p className={styles.historyEnd}>{t("You've reached the end of your match history.")}</p>}
          </>}
      </div>
    </section>

    {editing && profile && <EditProfileDialog profile={profile} onClose={closeEdit}
      onAvatarChange={next => { setProfile(next); dispatch(profileUpdated({ avatarUrl: next.avatarUrl ?? null })); }}
      onSaved={(next, message) => {
        setProfile(next);
        dispatch(profileUpdated({ username: next.username, avatarUrl: next.avatarUrl ?? null }));
        setSaved(message);
        closeEdit();
      }} />}
  </div>;
}

function EditProfileDialog({ profile, onClose, onSaved, onAvatarChange }: { profile: UserProfile; onClose: () => void; onSaved: (profile: UserProfile, message: string) => void; onAvatarChange: (profile: UserProfile) => void }) {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  const [username, setUsername] = useState(profile.username);
  const [avatar, setAvatar] = useState(profile.avatarUrl ?? null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [pictureNote, setPictureNote] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  const upload = async (file: File) => {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) { setError(t('Use a PNG, JPEG, WebP or GIF image.')); return; }
    if (file.size > 2 * 1024 * 1024) { setError(t('The picture must be 2 MB or smaller.')); return; }
    setError(''); setUploading(true);
    try {
      const next = await profileApi.uploadAvatar(file);
      setAvatar(next.avatarUrl ?? null);
      onAvatarChange(next);
      setPictureNote(t('Profile picture updated. This change is already saved.'));
    } catch (reason) { setError(normalizeApiError(reason).message); }
    finally { setUploading(false); if (fileInput.current) fileInput.current.value = ''; }
  };

  const remove = async () => {
    setError(''); setUploading(true);
    try {
      const next = await profileApi.removeAvatar();
      setAvatar(null);
      onAvatarChange(next);
      setPictureNote(t('Profile picture removed. This change is already saved.'));
    } catch (reason) { setError(normalizeApiError(reason).message); }
    finally { setUploading(false); }
  };

  const save = async () => {
    const trimmed = username.trim();
    if (trimmed.length < 3 || trimmed.length > 50) { setError(t('Username must be 3 to 50 characters.')); return; }
    if (!/^[a-zA-Z0-9_]+$/.test(trimmed)) { setError(t('Username can only contain letters, numbers and underscores.')); return; }
    setError(''); setBusy(true);
    try {
      const next = await profileApi.update(trimmed);
      onSaved(next, t('Changes saved.'));
    } catch (reason) { setError(normalizeApiError(reason).message); }
    finally { setBusy(false); }
  };

  return <LearnDialog title={t('Edit profile')} busy={busy || uploading} onClose={onClose} footer={<>
    <button type="button" className={styles.secondaryButton} onClick={onClose} disabled={busy || uploading}>{t('Cancel')}</button>
    <button type="button" className={styles.primaryButton} onClick={save} disabled={busy || uploading}>{busy ? t('Saving…') : t('Save changes')}</button>
  </>}>
    <div className={styles.editForm}>
      <div className={styles.avatarEditor}>
        <Avatar name={username || profile.username} url={avatar} size={80} />
        <div>
          <p className={styles.fieldLabel}>{t('Profile picture')}</p>
          <p className={styles.fieldHint}>{t('PNG, JPEG, WebP or GIF. Up to 2 MB.')}</p>
          <div className={styles.avatarActions}>
            <button type="button" className={styles.smallButton} onClick={() => fileInput.current?.click()} disabled={uploading}>{uploading ? t('Uploading…') : avatar ? t('Replace picture') : t('Choose picture')}</button>
            {avatar && <button type="button" className={styles.smallButton} onClick={remove} disabled={uploading}>{t('Remove')}</button>}
          </div>
          <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className={styles.srOnly}
            aria-label={t('Choose a profile picture')} onChange={event => { const file = event.target.files?.[0]; if (file) void upload(file); }} />
          {pictureNote && <p className={styles.fieldNote} role="status">{localize(pictureNote)}</p>}
        </div>
      </div>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>{t('Username')}</span>
        <input value={username} maxLength={50} onChange={event => setUsername(event.target.value)} autoComplete="username" />
        <small className={styles.fieldHint}>{t('3 to 50 letters, numbers or underscores.')}</small>
      </label>
      {error && <p className={styles.formError} role="alert">{localize(error)}</p>}
    </div>
  </LearnDialog>;
}
