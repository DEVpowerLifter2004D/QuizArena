import { useTranslation } from 'react-i18next';
import { FloatingObject } from '@/shared/components/motion/FloatingObject';
import type { AuthArtworkMeta } from '../data/authArtwork';
import { MascotDialogue } from './MascotDialogue';

interface AuthIllustrationProps {
  meta: AuthArtworkMeta;
}

export function AuthIllustration({ meta }: AuthIllustrationProps) {
  const { t } = useTranslation();
  return (
    <aside className="auth-stage" aria-label={t('auth.illustration', { name: meta.mascotName })}>
      <MascotDialogue
        message={t(meta.dialogue)}
        mascotName={meta.mascotName}
        accent={meta.accent}
      />

      <div className="auth-art">
        <FloatingObject top="4%" left="2%" delay={0} />
        <FloatingObject
          top="16%"
          right="0"
          color="var(--ye)"
          delay={0.5}
          fontSize="28px"
        />
        <FloatingObject
          bottom="28%"
          left="-2%"
          color="var(--or)"
          delay={1}
          fontSize="26px"
        />
        <FloatingObject
          bottom="10%"
          right="4%"
          color="var(--vi)"
          delay={1.4}
          fontSize="24px"
        />

        <div className="auth-art-frame">
          <img
            src={meta.src}
            alt={t(meta.alt)}
            width={1024}
            height={1024}
            decoding="async"
            loading="eager"
          />
        </div>
        <div className="auth-art-shadow" aria-hidden="true" />
      </div>
    </aside>
  );
}
