import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import type { QuizSet } from '../../types/learn.types';
import { learnRoutes } from '../../utils/learnRoutes';
import styles from '../../styles/Learn.module.css';

export function QuizCard({ quiz, mine, onDelete }: { quiz: QuizSet; mine: boolean; onDelete: () => void }) {
  const { t } = useTranslation();
  return <article className={styles.quizCard} data-tone={(quiz.categoryId ?? quiz.id) % 4}>
    <div className={styles.quizCardTop}><span className={styles.cardIcon}><WorkspaceIcon name="book" size={28} /></span><span className={styles.badge}>{quiz.isPublic ? t('Public') : t('Private')}</span></div>
    <p className={styles.eyebrow}>{quiz.categoryName || t('Uncategorized')}</p><h2><Link to={learnRoutes.details(quiz.id)}>{quiz.title}</Link></h2>
    <p className={styles.cardDescription}>{quiz.description || t('Open this quiz to discover its questions.')}</p>
    <p className={styles.cardMeta}>{t('count.question', { count: quiz.questionCount })} · {t('by {{name}}', { name: quiz.creatorUsername })}</p><p className={styles.small}>{t('Approved learning count is shown in details.')}</p>
    <div className={styles.cardActions}><Link className={styles.primary} to={learnRoutes.details(quiz.id)}>{t('Explore quiz')} <WorkspaceIcon name="arrow" size={18} /></Link>
      {mine && <><Link className={styles.textLink} to={learnRoutes.edit(quiz.id)}>{t('Edit & questions')}</Link><button type="button" className={styles.dangerLink} onClick={onDelete}>{t('Delete')}</button></>}
    </div>
  </article>;
}
