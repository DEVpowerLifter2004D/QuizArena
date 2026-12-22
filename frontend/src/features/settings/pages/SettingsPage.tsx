import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { useResource } from '@/shared/hooks/useResource';
import { mediaUrl } from '@/shared/utils/mediaUrl';
import { normalizeApiError } from '@/shared/api/apiError';
import { profileApi } from '@/features/profile/api/profile.api';
import type { UserProfile } from '@/features/profile/types/profile.types';
import styles from '../styles/Settings.module.css';

function Avatar({ name, url }: { name: string; url?: string | null }) {
  const [failed, setFailed] = useState(false);
  const src = mediaUrl(url);
  useEffect(() => { setFailed(false); }, [url]);
  const initials = name.split(/[\s_-]+/).filter(Boolean).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase() || '?';
  return <span className={styles.avatar}>{src && !failed ? <img src={src} alt="" onError={() => setFailed(true)} /> : initials}</span>;
}

function PasswordField({ id, label, value, onChange, autoComplete, hint, disabled }: {
  id: string; label: string; value: string; onChange: (value: string) => void;
  autoComplete: string; hint?: string; disabled: boolean;
}) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return <div className={styles.field}>
    <label htmlFor={id}>{label}</label>
    <div className={styles.inputWrap}>
      <input id={id} type={visible ? 'text' : 'password'} value={value} autoComplete={autoComplete} disabled={disabled}
        onChange={event => onChange(event.target.value)} />
      <button type="button" className={styles.revealButton} onClick={() => setVisible(current => !current)}
        aria-label={visible ? t('Hide password') : t('Show password')} aria-pressed={visible}>
        <WorkspaceIcon name={visible ? 'eyeOff' : 'eye'} size={18} />
      </button>
    </div>
    <small className={styles.fieldHint}>{hint ?? '\u00a0'}</small>
  </div>;
}

export function SettingsPage() {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  const loadProfile = useCallback((signal: AbortSignal) => profileApi.me(signal), []);
  const profile = useResource('settings-profile', loadProfile);
  const account: UserProfile | null = profile.resource.status === 'success' ? profile.resource.data : null;
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(''); setSuccess('');
    if (!current) { setError(t('Enter your current password.')); return; }
    if (next.length < 8) { setError(t('The new password must be at least 8 characters.')); return; }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/.test(next)) { setError(t('Use at least one uppercase letter, one lowercase letter and one number.')); return; }
    if (next !== confirm) { setError(t('The new passwords do not match.')); return; }
    if (next === current) { setError(t('Choose a password you have not used before.')); return; }
    setBusy(true);
    try {
      await profileApi.changePassword({ currentPassword: current, newPassword: next, confirmNewPassword: confirm });
      setCurrent(''); setNext(''); setConfirm('');
      setSuccess(t('Password changed. Use it the next time you sign in.'));
    } catch (reason) {
      setError(normalizeApiError(reason).message);
    } finally {
      setBusy(false);
    }
  };

  const hasLocalPassword = account?.hasLocalPassword !== false;

  return <div className={styles.settings}>
    <section className={styles.intro}>
      <div>
        <p className={styles.overline}>{t('YOUR ACCOUNT')}</p>
        <h1>{t('Settings')}</h1>
        <p>{t('Manage your account, security and review reminders.')}</p>
      </div>
      <span className={styles.introIcon}><WorkspaceIcon name="settings" size={24} /></span>
    </section>

    {profile.resource.status === 'error' && <div className={styles.errorState} role="alert">
      <div><strong>{t("Couldn't load your account")}</strong><p>{localize(profile.resource.error)}</p></div>
      <button type="button" onClick={profile.retry}><WorkspaceIcon name="refresh" size={17} />{t('Try again')}</button>
    </div>}

    <div className={styles.columns}>
      <div className={styles.column}>
        <section className={styles.panel} aria-labelledby="settings-account-title">
          <div className={styles.panelHeading}>
            <span className={styles.panelIcon} data-tone="violet"><WorkspaceIcon name="user" size={20} /></span>
            <div><h2 id="settings-account-title">{t('Account')}</h2><p>{t('The details on your profile.')}</p></div>
          </div>
          {profile.resource.status === 'loading' ? <p className={styles.loading} role="status">{t('Loading your account…')}</p> : account && <>
            <div className={styles.accountSummary}>
              <Avatar name={account.username} url={account.avatarUrl} />
              <div><strong>{account.username}</strong><span>{account.email}</span></div>
            </div>
            <dl className={styles.detailList}>
              <div><dt>{t('Sign-in method')}</dt><dd>{hasLocalPassword ? t('Email and password') : t('Google sign-in')}</dd></div>
            </dl>
            <div className={styles.panelActions}>
              <Link to="/profile?edit=1" className={styles.primaryButton}><WorkspaceIcon name="user" size={17} />{t('Edit profile')}</Link>
            </div>
          </>}
        </section>

        <section className={styles.panel} aria-labelledby="settings-notifications-title">
          <div className={styles.panelHeading}>
            <span className={styles.panelIcon} data-tone="blue"><WorkspaceIcon name="bell" size={20} /></span>
            <div><h2 id="settings-notifications-title">{t('Notifications')}</h2><p>{t('Review reminders while you learn.')}</p></div>
          </div>
          <div className={styles.notice}>
            <p><strong>{t('Review reminders are on.')}</strong> {t('The bell in the top bar shows how many questions are ready for review. It updates on its own while QuizArena is open, so you can see new reviews as they become available.')}</p>
          </div>
        </section>

        <section className={styles.panel} aria-labelledby="settings-signout-title">
          <div className={styles.panelHeading}>
            <span className={styles.panelIcon} data-tone="coral"><WorkspaceIcon name="logout" size={20} /></span>
            <div><h2 id="settings-signout-title">{t('Sign out')}</h2><p>{t('Finish your session on this device.')}</p></div>
          </div>
          <div className={styles.signOutRow}>
            <p>{t('You will need to sign in again to continue learning.')}</p>
            <Link to="/logout" className={styles.secondaryButton}><WorkspaceIcon name="logout" size={17} />{t('Sign out')}</Link>
          </div>
        </section>
      </div>

      <div className={styles.column}>
        <section className={styles.panel} aria-labelledby="settings-security-title">
          <div className={styles.panelHeading}>
            <span className={styles.panelIcon} data-tone="mint"><WorkspaceIcon name="shield" size={20} /></span>
            <div><h2 id="settings-security-title">{t('Security')}</h2><p>{t('Keep your account protected.')}</p></div>
          </div>
          {account && !hasLocalPassword ? <div className={styles.notice}>
            <p><strong>{t('You sign in with Google.')}</strong> {t('This account has no QuizArena password to change. Manage your sign-in with your Google account.')}</p>
          </div> : <form className={styles.passwordForm} onSubmit={submit} noValidate>
            <PasswordField id="current-password" label={t('Current password')} value={current} onChange={setCurrent}
              autoComplete="current-password" disabled={busy} />
            <PasswordField id="new-password" label={t('New password')} value={next} onChange={setNext}
              autoComplete="new-password" hint={t('At least 8 characters with uppercase, lowercase and a number.')} disabled={busy} />
            <PasswordField id="confirm-password" label={t('Confirm new password')} value={confirm} onChange={setConfirm}
              autoComplete="new-password" disabled={busy} />
            {error && <p className={styles.formError} role="alert">{localize(error)}</p>}
            {success && <p className={styles.formSuccess} role="status"><WorkspaceIcon name="check" size={16} />{localize(success)}</p>}
            <div><button type="submit" className={styles.primaryButton} disabled={busy || !account}>{busy ? t('Changing password…') : t('Change password')}</button></div>
          </form>}
        </section>
      </div>
    </div>
  </div>;
}
