import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface AuthLayoutProps {
  children: ReactNode;
  headline: string;
  subtitle: string;
}

function Particle({ index }: { index: number }) {
  const size = Math.random() * 3 + 1;
  const x = Math.random() * 100;
  const delay = Math.random() * 8;
  const duration = Math.random() * 6 + 6;
  const drift = (Math.random() - 0.5) * 80;

  return (
    <div
      className="absolute rounded-full"
      style={{
        width: size,
        height: size,
        left: `${x}%`,
        bottom: '-5px',
        background: index % 3 === 0 ? '#ffb4a6' : index % 3 === 1 ? '#FF4D3D' : '#FF8A4D',
        opacity: 0.3,
        boxShadow: index % 3 === 0 ? '0 0 4px #ffb4a6' : '0 0 6px #FF4D3D',
        animation: `authParticle ${duration}s ${delay}s infinite linear`,
        '--drift': `${drift}px`,
      } as React.CSSProperties}
    />
  );
}

export default function AuthLayout({ children, headline, subtitle }: AuthLayoutProps) {
  const particles = Array.from({ length: 15 }, (_, i) => i);

  return (
    <div className="flex min-h-screen w-full bg-background selection:bg-primary-container selection:text-white">
      {/* Left Side: Form */}
      <div className="w-full lg:w-1/2 relative z-10 flex flex-col overflow-hidden">
        {/* Animated background for left side */}
        <div className="absolute inset-0 z-0">
          {/* Base dark gradient */}
          <div className="absolute inset-0 bg-gradient-to-br from-surface-container-lowest via-background to-surface-container-low" />

          {/* Glowing orb top-right */}
          <div className="absolute -top-32 -right-32 w-96 h-96 bg-primary-container/10 rounded-full blur-[120px] animate-pulse" style={{ animationDuration: '6s' }} />

          {/* Glowing orb bottom-left */}
          <div className="absolute -bottom-20 -left-20 w-72 h-72 bg-secondary/5 rounded-full blur-[100px]" style={{ animation: 'authOrb 8s ease-in-out infinite' }} />

          {/* Animated accent orb */}
          <div className="absolute top-1/3 -left-16 w-48 h-48 bg-primary/5 rounded-full blur-[80px]" style={{ animation: 'authOrbSlow 12s ease-in-out infinite' }} />

          {/* Subtle cyber grid */}
          <div className="absolute inset-0 opacity-[0.03]"
            style={{ backgroundImage: 'linear-gradient(rgba(255, 77, 61, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 77, 61, 0.08) 1px, transparent 1px)', backgroundSize: '60px 60px' }} />

          {/* Floating particles */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {particles.map((i) => (
              <Particle key={i} index={i} />
            ))}
          </div>
        </div>

        {/* Header */}
        <nav className="relative z-20">
          <div className="flex justify-between items-center px-gutter py-6 max-w-container-max mx-auto">
            <span className="font-headline-lg text-headline-md font-extrabold text-primary tracking-tighter">QuizArena</span>
            <div className="hidden md:flex gap-md">
              <a className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors" href="#">Tournaments</a>
              <a className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors" href="#">Leaderboard</a>
            </div>
          </div>
        </nav>

        <main className="relative z-10 flex-grow flex items-center justify-center px-8 py-20">
          <div className="w-full max-w-[440px] mt-8">
            <header className="mb-lg">
              <h1 className="font-headline-lg text-headline-lg text-on-surface mb-2 tracking-tight">{headline}</h1>
              <p className="font-body-md text-on-surface-variant opacity-70">{subtitle}</p>
            </header>
            {children}
          </div>
        </main>

        <footer className="relative z-20 p-gutter">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 max-w-container-max mx-auto opacity-40">
            <span className="font-label-md text-[12px] text-on-surface-variant">© 2024 QuizArena. Play with Precision.</span>
            <div className="flex gap-md">
              <Link className="font-label-md text-[12px] text-on-surface-variant hover:text-secondary transition-colors" to="#">Support</Link>
              <Link className="font-label-md text-[12px] text-on-surface-variant hover:text-secondary transition-colors" to="#">Privacy</Link>
            </div>
          </div>
        </footer>
      </div>

      {/* Right Side: High-Fidelity Visual */}
      <div className="hidden lg:block lg:w-1/2 relative overflow-hidden bg-surface-container-lowest">
        <div className="absolute inset-0 z-0">
          <img alt="QuizArena Arena" className="w-full h-full object-cover object-center scale-105"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuCqHSEFJmApiF0iKzRqi9i1LB8f99VhKBOyPJ_U6szW5EC9L2I1Q9WCd3fmvGt5y1ONQUKgl5CKKLRMriO3_FgokG0nBLG7eab3r2U21WveAUSyR2b_HhLliaLjY_lzZP4ksEX-2MaL-5Fyk-m7N-IMo9zFd4AzTKCo-6gFz3Df7wbFqBrddff_ROiksjnmTyxO2tAEUmh9v-WvvUbza7_MCWKazoIwwVlXSm05NP-NrF3pTmB4VS-zXJXeTlfCTANq6nJ7CUEzN_QV" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-background via-transparent to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-background/60 via-transparent to-transparent" />
        <div className="absolute inset-0 opacity-20"
          style={{ backgroundImage: 'linear-gradient(rgba(255, 77, 61, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 77, 61, 0.05) 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
        <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-primary/20 rounded-full blur-[100px]" />
        <div className="absolute bottom-1/4 left-1/4 w-64 h-64 bg-secondary/10 rounded-full blur-[80px]" />
        {/* Extra glow for depth */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary-container/5 rounded-full blur-[150px]" style={{ animation: 'authOrb 10s ease-in-out infinite' }} />
      </div>
    </div>
  );
}
