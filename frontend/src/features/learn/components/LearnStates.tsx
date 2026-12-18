import type { ReactNode } from 'react';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import styles from '../styles/Learn.module.css';
export function LearnLoading({ label = 'Loading your quizzes…' }: { label?: string }) { return <div className={styles.loading} role="status"><span className={styles.loadingBar} /><p>{label}</p></div>; }
export function LearnError({ message, retry }: { message: string; retry?: () => void }) { return <div className={styles.error} role="alert"><WorkspaceIcon name="info" /><div><strong>We couldn’t complete that request</strong><p>{message}</p>{retry && <button type="button" className={styles.secondary} onClick={retry}>Try again</button>}</div></div>; }
export function LearnEmpty({ title, children }: { title: string; children: ReactNode }) { return <div className={styles.empty}><WorkspaceIcon name="book" size={36} /><h3>{title}</h3><p>{children}</p></div>; }
