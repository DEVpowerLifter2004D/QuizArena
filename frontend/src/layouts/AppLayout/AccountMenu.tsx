import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '@/features/auth/store/hooks';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import styles from './AppLayout.module.css';

export function AccountMenu() {
  const user = useAppSelector(state => state.auth.user);
  const [open, setOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const region = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const logout = useRef<HTMLAnchorElement>(null);
  const name = user?.username ?? 'Your account';
  const avatar = user?.avatarUrl?.trim();
  const initials = name.split(/[\s_-]+/).filter(Boolean).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase();
  useEffect(() => { setAvatarFailed(false); }, [user?.avatarUrl]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (event.target instanceof Node && !region.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  return <div ref={region} className={styles.account} onBlur={event => {
    if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={event => {
    if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); }
    if (open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) { event.preventDefault(); logout.current?.focus(); }
  }}>
    <button ref={trigger} type="button" className={styles.accountTrigger} aria-expanded={open} aria-controls="workspace-account"
      aria-label={`Account menu for ${name}`} onClick={() => setOpen(value => !value)}>
      <span className={styles.avatar}>{avatar && !avatarFailed ? <img src={avatar} alt="" onError={() => setAvatarFailed(true)} /> : initials}</span>
      <span className={styles.accountName}>{name}</span><WorkspaceIcon className={styles.accountChevron} name="chevron" size={16} />
    </button>
    {open && <div id="workspace-account" className={styles.accountPanel}>
      <p className={styles.accountIdentity}><strong>{name}</strong><span>{user?.email}</span></p>
      <p className={styles.unavailableAccount}><WorkspaceIcon name="user" size={18} />Profile <small>Coming later</small></p>
      <p className={styles.unavailableAccount}><WorkspaceIcon name="settings" size={18} />Settings <small>Coming later</small></p>
      <Link ref={logout} to="/logout" className={styles.signOut}><WorkspaceIcon name="logout" size={18} />Sign out</Link>
    </div>}
  </div>;
}
