import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { BrandLogo } from '@/shared/components/brand/BrandLogo';
import { LanguageToggle } from '@/layouts/AppLayout/LanguageToggle';
import { cn } from '@/shared/utils/cn';
import {
  AUTH_ARTWORK,
  resolveAuthPageKey,
} from '../data/authArtwork';

export function AuthHeader() {
  const { t } = useTranslation();
  const location = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const action = AUTH_ARTWORK[resolveAuthPageKey(location.pathname)].headerAction;

  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMenuOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen]);

  const closeMenu = () => setIsMenuOpen(false);

  return (
    <header className="auth-header">
      <div className="auth-header-inner">
        <Link
          to="/"
          className="auth-back"
          aria-label={t('Back to the QuizArena landing page')}
        >
          <span aria-hidden="true">←</span>
          <span className="auth-back-label">{t('Back to Arena')}</span>
        </Link>

        <Link to="/" className="auth-brand" aria-label={t('QuizArena home')}>
          <BrandLogo size={30} />
          <span>QuizArena</span>
        </Link>

        <nav className="auth-nav" aria-label={t('QuizArena sections')}>
          <Link to="/#features">{t('Features')}</Link>
          <Link to="/#quests">{t('Quests')}</Link>
        </nav>

        <div className="auth-header-action">
          {action ? (
            <Link
              to={action.to}
              className={action.variant === 'primary' ? 'btn' : 'btn s'}
            >
              {t(action.label)}
            </Link>
          ) : null}
        </div>

        <LanguageToggle />

        <button
          type="button"
          className="auth-menu-toggle"
          aria-expanded={isMenuOpen}
          aria-controls="auth-mobile-menu"
          onClick={() => setIsMenuOpen((open) => !open)}
        >
          <span className="auth-sr-only">
            {isMenuOpen ? t('Close menu') : t('Open menu')}
          </span>
          <span
            className={cn('auth-menu-icon', isMenuOpen && 'is-open')}
            aria-hidden="true"
          >
            <span />
            <span />
            <span />
          </span>
        </button>
      </div>

      <div
        id="auth-mobile-menu"
        className={cn('auth-mobile-menu', isMenuOpen && 'is-open')}
      >
        <Link to="/#features" className="auth-mobile-link" onClick={closeMenu}>
          {t('Features')}
        </Link>
        <Link to="/#quests" className="auth-mobile-link" onClick={closeMenu}>
          {t('Quests')}
        </Link>
        {action ? (
          <Link to={action.to} className="btn" onClick={closeMenu}>
            {t(action.label)}
          </Link>
        ) : null}
      </div>
    </header>
  );
}
