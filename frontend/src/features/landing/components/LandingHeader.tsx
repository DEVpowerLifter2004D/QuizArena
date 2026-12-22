/* ── LandingHeader ──
   Fixed top navigation with brand, links, CTAs, and mobile menu.
────────────────────────────────────────────────────────────── */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '@/shared/components/brand/BrandLogo';
import { Button } from '@/shared/components/ui/Button';
import { LanguageToggle } from '@/layouts/AppLayout/LanguageToggle';
import { NAV_LINKS } from '@/features/landing/data';

interface LandingHeaderProps {
  isAuthenticated: boolean;
  username?: string;
  onSignIn: () => void;
  onGetStarted: () => void;
  onSignOut: () => void;
  onGoToDashboard: () => void;
}

export function LandingHeader({
  isAuthenticated,
  username,
  onSignIn,
  onGetStarted,
  onSignOut,
  onGoToDashboard,
}: LandingHeaderProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  const toggleMenu = () => setIsOpen((prev) => !prev);
  const closeMenu = () => setIsOpen(false);

  return (
    <nav className="nav">
      <div className="nb">
        <a className="brand" href="#top" aria-label={t('QuizArena home')}>
          <BrandLogo size={34} />
          <span>QuizArena</span>
        </a>

        <div className={`nl ${isOpen ? 'o' : ''}`} id="nl">
          {NAV_LINKS.map((link) => (
            <a key={link.label} href={link.href} onClick={closeMenu}>
              {t(link.label)}
            </a>
          ))}

          <div className="nl-auth">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    onGoToDashboard();
                  }}
                >
                  {t('Go to Dashboard')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    onSignOut();
                  }}
                >
                  {t('Sign out')}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    onGetStarted();
                  }}
                >
                  {t('Get Started')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    onSignIn();
                  }}
                >
                  {t('Sign In')}
                </button>
              </>
            )}
          </div>
        </div>

        {isAuthenticated ? (
          <>
            <span
              className="nav-user"
              title={username ? t('Signed in as {{name}}', { name: username }) : t('Signed in')}
            >
              {t('Hi, {{name}}', { name: username ?? t('player') })}
            </span>
            <Button variant="secondary" onClick={onSignOut}>
              {t('Sign out')}
            </Button>
            <Button onClick={onGoToDashboard}>{t('Go to Dashboard')}</Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onSignIn}>
              {t('Sign In')}
            </Button>
            <Button onClick={onGetStarted}>{t('Get Started')}</Button>
          </>
        )}

        <LanguageToggle />

        <button
          id="bg"
          type="button"
          aria-label={t('Menu')}
          aria-expanded={isOpen}
          aria-controls="nl"
          onClick={toggleMenu}
        >
          ☰
        </button>
      </div>
    </nav>
  );
}
