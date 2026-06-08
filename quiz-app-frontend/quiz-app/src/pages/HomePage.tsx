import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState } from '../store';
import { logout } from '../store/authSlice';

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'spline-viewer': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement> & { url?: string }, HTMLElement>;
    }
  }
}

function Navbar() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { isAuthenticated, user } = useSelector((s: RootState) => s.auth);

  const handleLogout = () => {
    dispatch(logout());
    navigate('/');
  };

  return (
    <nav className="fixed top-0 w-full z-50 bg-surface/80 backdrop-blur-xl border-b border-white/10 shadow-[0_0_20px_rgba(130,0,219,0.2)]">
      <div className="flex justify-between items-center px-gutter py-md max-w-container-max mx-auto">
        <div className="font-display-lg text-headline-md font-black text-primary">QuizArena</div>
        <div className="hidden md:flex gap-lg items-center">
          <a className="font-body-md text-primary border-b-2 border-primary pb-1" href="#">Play</a>
          <a className="font-body-md text-on-surface-variant hover:text-on-surface transition-colors" href="#">Tournaments</a>
          <a className="font-body-md text-on-surface-variant hover:text-on-surface transition-colors" href="#">Leaderboards</a>
          <a className="font-body-md text-on-surface-variant hover:text-on-surface transition-colors" href="#">Community</a>
        </div>
        <div className="flex gap-sm items-center">
          {isAuthenticated ? (
            <>
              <span className="hidden lg:block font-label-md text-on-surface-variant">{user?.username}</span>
              <button onClick={() => navigate('/dashboard')}
                className="bg-primary-container text-on-primary-container font-label-md px-md py-sm rounded-lg glow-button active:scale-95 transition-transform">Dashboard</button>
              <button onClick={handleLogout}
                className="hidden lg:block font-label-md text-on-surface-variant hover:text-primary transition-all px-sm py-xs">Logout</button>
            </>
          ) : (
            <>
              <button onClick={() => navigate('/login')}
                className="hidden lg:block font-label-md text-on-surface-variant hover:text-primary transition-all px-sm py-xs">Login</button>
              <button onClick={() => navigate('/register')}
                className="bg-primary-container text-on-primary-container font-label-md px-md py-sm rounded-lg glow-button active:scale-95 transition-transform">Start Competing</button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

function HeroSection() {
  const navigate = useNavigate();

  return (
    <header className="relative h-screen w-full flex items-center justify-center overflow-hidden">
      <div className="absolute inset-0 z-0">
        <spline-viewer url="https://prod.spline.design/us3ALejTXl6usHZ7/scene.splinecode" />
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/20 to-background z-1" />
      <div className="relative z-10 text-center px-gutter max-w-4xl">
        <h1 className="font-display-lg text-display-lg mb-md bg-gradient-to-r from-on-surface via-primary to-secondary bg-clip-text text-transparent">
          Elevate Your IQ to an Art Form
        </h1>
        <p className="font-body-lg text-body-lg text-on-surface-variant mb-lg max-w-2xl mx-auto">
          Join the ultimate arena of intellect. Compete in high-stakes live tournaments, outsmart global rivals, and claim your place among the knowledge elite.
        </p>
        <div className="flex flex-col sm:flex-row gap-md justify-center">
          <button onClick={() => navigate('/register')}
            className="bg-primary-container text-on-primary-container font-label-md px-xl py-md rounded-lg glow-button flex items-center justify-center gap-sm">
            <span className="material-symbols-outlined">rocket_launch</span>
            Start Your First Quiz
          </button>
          <button className="bg-white/5 backdrop-blur-md border border-white/10 text-on-surface font-label-md px-xl py-md rounded-lg hover:bg-white/10 transition-all flex items-center justify-center gap-sm">
            <span className="material-symbols-outlined">play_circle</span>
            Watch Arena Trailer
          </button>
        </div>
      </div>
      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 animate-bounce">
        <span className="material-symbols-outlined text-primary text-4xl">expand_more</span>
      </div>
    </header>
  );
}

function PlatformPreviewSection() {
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      const container = innerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const windowHeight = window.innerHeight;

      if (rect.top < windowHeight * 0.8) {
        container.classList.remove('opacity-0', 'translate-y-20');
        container.classList.add('opacity-100', 'translate-y-0');
      }

      const scrollPercent = (windowHeight - rect.top) / (windowHeight + rect.height);
      if (scrollPercent > 0 && scrollPercent < 1) {
        const translateY = (scrollPercent - 0.5) * 60;
        const rotateX = (scrollPercent - 0.5) * 10;
        container.style.transform = `perspective(1000px) translateY(${translateY}px) rotateX(${-rotateX}deg)`;
      }
    };

    window.addEventListener('scroll', handleScroll);
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <section className="py-xl relative z-10" id="preview" ref={containerRef}>
      <div className="max-w-container-max mx-auto px-gutter">
        <div ref={innerRef} className="opacity-0 translate-y-20 transition-all duration-1000 ease-out">
          <div className="glass-card rounded-2xl overflow-hidden p-base">
            <img alt="Platform Preview" className="w-full rounded-xl shadow-2xl" data-alt="A cinematic, high-fidelity capture of a futuristic gaming setup featuring a curved monitor displaying a vibrant, neon-purple quiz interface with data visualizations and global leaderboard rankings. The lighting is moody and atmospheric, casting a deep violet glow over a mechanical keyboard and precision mouse. The overall aesthetic is professional cyber-premium with glassmorphic UI elements and electric accents." src="https://lh3.googleusercontent.com/aida-public/AB6AXuDa0tFPQLHLhaE05fw8DNfTFwADR4rX-XiV0yO0EXH2rjrWZRXaVZp4cNkqqLISDZQfDMel5DAMXyUKQ3mSdb_cR2YdrbHn9OGYwBdOYHcgEtmn9CBj72-c_v97nYLwy1NR_LI719g0wBC79numXaYjdP8As5DSxknSXkLAuZdU_XWnh8tddhfxOozUiiTY57MkhTd0q9t2QvquqHOQNIPzUpOFWJEkShPp-sb1Ke9hS7YZ4xeWChE-spZgvXj8umRD4YQYDzsFLQgz" />
          </div>
        </div>
      </div>
    </section>
  );
}

function LiveTournamentsSection() {
  return (
    <section className="py-xl bg-surface-container-lowest/50">
      <div className="max-w-container-max mx-auto px-gutter">
        <div className="flex justify-between items-end mb-lg">
          <div>
            <div className="flex items-center gap-sm mb-sm">
              <span className="w-3 h-3 bg-secondary rounded-full pulse-dot shadow-[0_0_10px_#FF36C9]" />
              <span className="font-label-md text-secondary uppercase tracking-widest">Live Now</span>
            </div>
            <h2 className="font-headline-lg text-headline-lg">Active Arenas</h2>
          </div>
          <a className="text-primary font-label-md flex items-center gap-xs hover:gap-sm transition-all" href="#">
            View All <span className="material-symbols-outlined">arrow_forward</span>
          </a>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-md">
          <div className="glass-card p-md rounded-xl flex flex-col gap-md">
            <div className="flex justify-between items-start">
              <div className="bg-primary/20 p-sm rounded-lg">
                <span className="material-symbols-outlined text-primary">psychology</span>
              </div>
              <span className="font-label-md text-on-surface-variant bg-white/5 px-sm py-xs rounded-full">12m Left</span>
            </div>
            <div>
              <h3 className="font-headline-md text-headline-md mb-xs">Quantum Physics Elite</h3>
              <p className="font-body-md text-on-surface-variant">Masters level complexity tournament for research enthusiasts.</p>
            </div>
            <div className="flex justify-between items-center pt-md border-t border-white/5">
              <div className="flex -space-x-2">
                <div className="w-8 h-8 rounded-full border-2 border-background bg-surface" />
                <div className="w-8 h-8 rounded-full border-2 border-background bg-surface-container" />
                <div className="w-8 h-8 rounded-full border-2 border-background bg-primary flex items-center justify-center text-[10px]">+142</div>
              </div>
              <span className="font-stats-number text-stats-number text-on-surface">1,248 Players</span>
            </div>
          </div>
          <div className="glass-card p-md rounded-xl flex flex-col gap-md border-primary/40">
            <div className="flex justify-between items-start">
              <div className="bg-secondary/20 p-sm rounded-lg">
                <span className="material-symbols-outlined text-secondary">history_edu</span>
              </div>
              <span className="font-label-md text-secondary bg-secondary/10 px-sm py-xs rounded-full border border-secondary/20">Final Round</span>
            </div>
            <div>
              <h3 className="font-headline-md text-headline-md mb-xs">World History Decathlon</h3>
              <p className="font-body-md text-on-surface-variant">Trace the steps of civilizations in this epic multi-round clash.</p>
            </div>
            <div className="flex justify-between items-center pt-md border-t border-white/5">
              <div className="flex -space-x-2">
                <div className="w-8 h-8 rounded-full border-2 border-background bg-surface" />
                <div className="w-8 h-8 rounded-full border-2 border-background bg-surface-container" />
                <div className="w-8 h-8 rounded-full border-2 border-background bg-secondary flex items-center justify-center text-[10px]">+89</div>
              </div>
              <span className="font-stats-number text-stats-number text-on-surface">432 Players</span>
            </div>
          </div>
          <div className="glass-card p-md rounded-xl flex flex-col gap-md">
            <div className="flex justify-between items-start">
              <div className="bg-tertiary/20 p-sm rounded-lg">
                <span className="material-symbols-outlined text-tertiary">code</span>
              </div>
              <span className="font-label-md text-on-surface-variant bg-white/5 px-sm py-xs rounded-full">Starting Soon</span>
            </div>
            <div>
              <h3 className="font-headline-md text-headline-md mb-xs">Algorithmic Masters</h3>
              <p className="font-body-md text-on-surface-variant">Logic puzzles and CS fundamentals for top-tier developers.</p>
            </div>
            <div className="flex justify-between items-center pt-md border-t border-white/5">
              <div className="flex -space-x-2">
                <div className="w-8 h-8 rounded-full border-2 border-background bg-surface" />
                <div className="w-8 h-8 rounded-full border-2 border-background bg-surface-container" />
                <div className="w-8 h-8 rounded-full border-2 border-background bg-tertiary flex items-center justify-center text-[10px]">+2.1k</div>
              </div>
              <span className="font-stats-number text-stats-number text-on-surface">Waiting List</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function HallOfFameSection() {
  return (
    <section className="py-xl">
      <div className="max-w-container-max mx-auto px-gutter">
        <h2 className="font-headline-lg text-headline-lg mb-lg">The Hall of Fame</h2>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-md h-full">
          <div className="md:col-span-8 glass-card rounded-2xl p-lg">
            <div className="flex items-center justify-between mb-lg">
              <h3 className="font-headline-md text-headline-md">Global Champions</h3>
              <div className="flex gap-xs">
                <button className="px-md py-xs bg-primary-container/20 text-primary rounded-full font-label-md">Weekly</button>
                <button className="px-md py-xs text-on-surface-variant hover:text-on-surface font-label-md">All-Time</button>
              </div>
            </div>
            <div className="space-y-md">
              <div className="flex items-center justify-between p-md bg-white/5 rounded-xl border border-white/5 hover:border-primary/50 transition-all">
                <div className="flex items-center gap-md">
                  <span className="font-stats-number text-headline-md text-primary w-8">01</span>
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary to-secondary" />
                  <div>
                    <p className="font-headline-md text-body-lg">NexusWanderer</p>
                    <p className="font-label-md text-on-surface-variant text-xs">Level 99 | Grandmaster</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-stats-number text-stats-number text-primary">42,850</p>
                  <p className="font-label-md text-on-surface-variant text-[10px] uppercase">IQ Points</p>
                </div>
              </div>
              <div className="flex items-center justify-between p-md hover:bg-white/5 rounded-xl transition-all">
                <div className="flex items-center gap-md">
                  <span className="font-stats-number text-headline-md text-on-surface-variant w-8">02</span>
                  <div className="w-12 h-12 rounded-full bg-surface-container" />
                  <div>
                    <p className="font-headline-md text-body-lg">CipherQueen</p>
                    <p className="font-label-md text-on-surface-variant text-xs">Level 87 | Master</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-stats-number text-stats-number text-on-surface">39,120</p>
                  <p className="font-label-md text-on-surface-variant text-[10px] uppercase">IQ Points</p>
                </div>
              </div>
              <div className="flex items-center justify-between p-md hover:bg-white/5 rounded-xl transition-all">
                <div className="flex items-center gap-md">
                  <span className="font-stats-number text-headline-md text-on-surface-variant w-8">03</span>
                  <div className="w-12 h-12 rounded-full bg-surface-container" />
                  <div>
                    <p className="font-headline-md text-body-lg">LogicLord</p>
                    <p className="font-label-md text-on-surface-variant text-xs">Level 82 | Elite</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-stats-number text-stats-number text-on-surface">38,500</p>
                  <p className="font-label-md text-on-surface-variant text-[10px] uppercase">IQ Points</p>
                </div>
              </div>
            </div>
          </div>
          <div className="md:col-span-4 flex flex-col gap-md">
            <div className="glass-card rounded-2xl p-lg flex-1 flex flex-col justify-center items-center text-center gap-md">
              <div className="w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center mb-sm">
                <span className="material-symbols-outlined text-primary text-5xl" style={{ fontVariationSettings: "'FILL' 1" }}>workspace_premium</span>
              </div>
              <h3 className="font-headline-md text-headline-md">Claim Glory</h3>
              <p className="font-body-md text-on-surface-variant">Earn unique badges, high-stakes XP, and seasonal rewards that showcase your intellectual dominance.</p>
              <button className="w-full py-md border border-primary/40 rounded-lg font-label-md hover:bg-primary/10 transition-all">Explore Rewards</button>
            </div>
            <div className="bg-gradient-to-br from-primary-container to-on-primary-fixed-variant rounded-2xl p-lg flex-1 flex flex-col justify-between text-on-primary-container">
              <div>
                <span className="material-symbols-outlined text-4xl mb-sm">military_tech</span>
                <h3 className="font-headline-md text-headline-md">Arena Pass</h3>
              </div>
              <p className="font-body-md opacity-80">Season 4 is live. Unlock exclusive avatars and tournament entries.</p>
              <div className="mt-md h-2 bg-black/20 rounded-full overflow-hidden">
                <div className="w-3/4 h-full bg-secondary" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function FooterSection() {
  return (
    <footer className="bg-surface-container-lowest w-full py-xl border-t border-outline-variant mt-xl">
      <div className="flex flex-col md:flex-row justify-between items-center px-gutter max-w-container-max mx-auto gap-md">
        <div className="flex flex-col gap-sm">
          <div className="font-display-lg text-headline-md font-bold text-on-surface">QuizArena</div>
          <p className="font-body-md text-on-surface-variant">© 2024 QuizArena. Precision in Knowledge.</p>
        </div>
        <div className="flex gap-lg">
          <a className="font-label-md text-on-surface-variant hover:text-secondary transition-colors" href="#">About</a>
          <a className="font-label-md text-on-surface-variant hover:text-secondary transition-colors" href="#">Privacy</a>
          <a className="font-label-md text-on-surface-variant hover:text-secondary transition-colors" href="#">Terms</a>
          <a className="font-label-md text-on-surface-variant hover:text-secondary transition-colors" href="#">Support</a>
          <a className="font-label-md text-on-surface-variant hover:text-secondary transition-colors" href="#">Contact</a>
        </div>
        <div className="flex gap-md">
          <span className="material-symbols-outlined opacity-80 hover:opacity-100 cursor-pointer text-on-surface-variant">share</span>
          <span className="material-symbols-outlined opacity-80 hover:opacity-100 cursor-pointer text-on-surface-variant">public</span>
        </div>
      </div>
    </footer>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useSelector((s: RootState) => s.auth);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  return (
    <div className="bg-background text-on-surface min-h-screen overflow-x-hidden">
      <Navbar />
      <HeroSection />
      <PlatformPreviewSection />
      <LiveTournamentsSection />
      <HallOfFameSection />
      <FooterSection />
    </div>
  );
}
