/* ── LandingHeader ──
   Fixed top navigation with brand, links, CTAs, and mobile menu.
────────────────────────────────────────────────────────────── */

import { useState } from 'react';
import { BrandLogo } from '@/shared/components/brand/BrandLogo';
import { Button } from '@/shared/components/ui/Button';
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
  const [isOpen, setIsOpen] = useState(false);

  const toggleMenu = () => setIsOpen((prev) => !prev);
  const closeMenu = () => setIsOpen(false);

  return (
    <nav className="nav">
      <div className="nb">
        <a className="brand" href="#top" aria-label="QuizArena home">
          <BrandLogo size={34} />
          <span>QuizArena</span>
        </a>

        <div className={`nl ${isOpen ? 'o' : ''}`} id="nl">
          {NAV_LINKS.map((link) => (
            <a key={link.label} href={link.href} onClick={closeMenu}>
              {link.label}
            </a>
          ))}

          <div className="nl-auth">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => {
                  closeMenu();
                  onSignOut();
                }}
              >
                Sign out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  closeMenu();
                  onSignIn();
                }}
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        {isAuthenticated ? (
          <>
            <span
              className="nav-user"
              title={username ? `Signed in as ${username}` : 'Signed in'}
            >
              Hi, {username ?? 'player'}
            </span>
            <Button variant="secondary" onClick={onSignOut}>
              Sign out
            </Button>
            <Button onClick={onGoToDashboard}>Go to Dashboard</Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onSignIn}>
              Sign In
            </Button>
            <Button onClick={onGetStarted}>Get Started</Button>
          </>
        )}

        <button
          id="bg"
          type="button"
          aria-label="Menu"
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
