import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAppSelector } from '@/features/auth/store/hooks';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { mediaUrl } from '@/shared/utils/mediaUrl';
import styles from './AppLayout.module.css';

interface AccountMenuProps { open: boolean; onToggle: () => void; onClose: () => void }

export function AccountMenu({ open, onToggle, onClose }: AccountMenuProps) {
  const { t } = useTranslation();
  const user = useAppSelector(state => state.auth.user);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const region = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const profileLink = useRef<HTMLAnchorElement>(null);
  const name = user?.username ?? t('Your account');
  const avatar = mediaUrl(user?.avatarUrl);
  const initials = name.split(/[\s_-]+/).filter(Boolean).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase();
  useEffect(() => { setAvatarFailed(false); }, [user?.avatarUrl]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (event.target instanceof Node && !region.current?.contains(event.target)) onClose(); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open, onClose]);

  return <div ref={region} className={styles.account} onBlur={event => {
    if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) onClose();
  }} onKeyDown={event => {
    if (event.key === 'Escape') { onClose(); trigger.current?.focus(); }
    if (open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) { event.preventDefault(); profileLink.current?.focus(); }
  }}>
    <button ref={trigger} type="button" className={styles.accountTrigger} aria-expanded={open} aria-controls="workspace-account" aria-haspopup="menu"
      aria-label={t('Account menu for {{name}}', { name })} onClick={onToggle}>
      <span className={styles.avatar}>{avatar && !avatarFailed ? <img src={avatar} alt="" onError={() => setAvatarFailed(true)} /> : initials}</span>
      <span className={styles.accountName}>{name}</span><WorkspaceIcon className={styles.accountChevron} name="chevron" size={16} />
    </button>
    {open && <div id="workspace-account" className={styles.accountPanel} role="menu" aria-label={t('Account')}>
      <p className={styles.accountIdentity}><strong>{name}</strong><span>{user?.email}</span></p>
      <div className={styles.accountLinks}>
        <Link ref={profileLink} to="/profile" role="menuitem" className={styles.accountLink} onClick={onClose}>
          <span className={styles.accountLinkIcon}><WorkspaceIcon name="user" size={18} /></span>
          <span><strong>{t('Profile')}</strong><small>{t('Your learning and match history')}</small></span>
        </Link>
        <Link to="/settings" role="menuitem" className={styles.accountLink} onClick={onClose}>
          <span className={styles.accountLinkIcon}><WorkspaceIcon name="settings" size={18} /></span>
          <span><strong>{t('Settings')}</strong><small>{t('Account, security and alerts')}</small></span>
        </Link>
      </div>
      <Link to="/logout" role="menuitem" className={styles.signOut} onClick={onClose}><WorkspaceIcon name="logout" size={18} />{t('Sign out')}</Link>
    </div>}
  </div>;
}
