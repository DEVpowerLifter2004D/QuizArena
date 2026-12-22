import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, useReducedMotion } from 'framer-motion';
import type { Question } from '../../types/learn.types';
import { QuestionRenderer } from '../questions/QuestionRenderer';
import styles from '../../styles/Learn.module.css';

/** Shared flashcard surface: full question, all options, optional self-check,
 *  then the answer. Self-check selections never become graded attempts. */
export function Flashcard({ question, revealed, onFlip, onAssess }: { question: Question; revealed: boolean; onFlip: () => void; onAssess: (remembered: boolean) => void }) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const [selfCheck, setSelfCheck] = useState<string[]>([]);
  return <div className={styles.flashcardStack}>
    <motion.div className={styles.flashcard} key={`${question.id}:${revealed}`} initial={reduced ? false : { opacity: .4, rotateY: revealed ? -12 : 12 }} animate={{ opacity: 1, rotateY: 0 }} transition={{ duration: .22 }}>
      <p className={styles.eyebrow}>{revealed ? t('ANSWER SIDE') : t('QUESTION SIDE')}</p>
      <QuestionRenderer question={question} selected={selfCheck} onChange={setSelfCheck} reveal={revealed} readOnly={revealed} />
      <button type="button" className={revealed ? styles.secondary : styles.primary} onClick={onFlip}>{revealed ? t('Show question side') : t('Reveal answer')}</button>
    </motion.div>
    {revealed && <div className={styles.assessmentActions}>
      <button type="button" className={styles.secondary} onClick={() => onAssess(false)}>{t('Not yet')}</button>
      <button type="button" className={styles.primary} onClick={() => onAssess(true)}>{t('Got it')}</button>
    </div>}
  </div>;
}
