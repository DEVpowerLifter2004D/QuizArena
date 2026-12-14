import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BrandLogo } from '@/shared/components/brand/BrandLogo';
import { cn } from '@/shared/utils/cn';
import {
  AUTH_ARTWORK,
  resolveAuthPageKey,
} from '../data/authArtwork';

export function AuthHeader() {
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
          aria-label="Back to the QuizArena landing page"
        >
          <span aria-hidden="true">←</span>
          <span className="auth-back-label">Back to Arena</span>
        </Link>

        <Link to="/" className="auth-brand" aria-label="QuizArena home">
          <BrandLogo size={30} />
          <span>QuizArena</span>
        </Link>

        <nav className="auth-nav" aria-label="QuizArena sections">
          <Link to="/#features">Features</Link>
          <Link to="/#quests">Quests</Link>
        </nav>

        <div className="auth-header-action">
          {action ? (
            <Link
              to={action.to}
              className={action.variant === 'primary' ? 'btn' : 'btn s'}
            >
              {action.label}
            </Link>
          ) : null}
        </div>

        <button
          type="button"
          className="auth-menu-toggle"
          aria-expanded={isMenuOpen}
          aria-controls="auth-mobile-menu"
          onClick={() => setIsMenuOpen((open) => !open)}
        >
          <span className="auth-sr-only">
            {isMenuOpen ? 'Close menu' : 'Open menu'}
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
          Features
        </Link>
        <Link to="/#quests" className="auth-mobile-link" onClick={closeMenu}>
          Quests
        </Link>
        {action ? (
          <Link to={action.to} className="btn" onClick={closeMenu}>
            {action.label}
          </Link>
        ) : null}
      </div>
    </header>
  );
}
