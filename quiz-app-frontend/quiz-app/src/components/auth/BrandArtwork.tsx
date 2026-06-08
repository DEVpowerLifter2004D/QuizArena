import { useEffect, useRef } from 'react';

function Particle({ index }: { index: number }) {
  const size = Math.random() * 3 + 1;
  const x = Math.random() * 100;
  const delay = Math.random() * 5;
  const duration = Math.random() * 3 + 3;
  const isStar = Math.random() > 0.6;

  return (
    <div
      className="absolute rounded-full"
      style={{
        width: size,
        height: size,
        left: `${x}%`,
        bottom: '-5px',
        background: isStar ? '#deb7ff' : '#8200DB',
        opacity: isStar ? 0.8 : 0.4,
        boxShadow: isStar ? '0 0 4px #deb7ff' : '0 0 6px #8200DB',
        animation: `authParticle ${duration}s ${delay}s infinite linear`,
      }}
    />
  );
}

export default function BrandArtwork() {
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!glowRef.current) return;
      const rect = glowRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      glowRef.current.style.setProperty('--mouse-x', `${x * 20}px`);
      glowRef.current.style.setProperty('--mouse-y', `${y * 20}px`);
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const particles = Array.from({ length: 20 }, (_, i) => i);

  return (
    <div ref={glowRef} className="relative w-full h-full flex items-center justify-center bg-gradient-to-b from-background via-surface to-surface-container-lowest">
      {/* Background glow */}
      <div className="absolute inset-0 bg-gradient-radial from-primary-container/15 via-transparent to-transparent" />

      {/* Stadium lights */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] opacity-30">
        <div className="absolute top-0 left-[20%] w-1 h-32 bg-gradient-to-b from-primary via-primary/40 to-transparent" style={{ animation: 'authLight 3s ease-in-out infinite', transform: 'rotate(-15deg)' }} />
        <div className="absolute top-0 left-[40%] w-1 h-40 bg-gradient-to-b from-primary via-primary/30 to-transparent" style={{ animation: 'authLight 3s ease-in-out 0.5s infinite', transform: 'rotate(-5deg)' }} />
        <div className="absolute top-0 left-[60%] w-1 h-36 bg-gradient-to-b from-primary via-primary/30 to-transparent" style={{ animation: 'authLight 3s ease-in-out 1s infinite', transform: 'rotate(5deg)' }} />
        <div className="absolute top-0 left-[80%] w-1 h-32 bg-gradient-to-b from-primary via-primary/40 to-transparent" style={{ animation: 'authLight 3s ease-in-out 1.5s infinite', transform: 'rotate(15deg)' }} />
      </div>

      {/* Main logo container */}
      <div className="relative z-10 flex flex-col items-center">
        {/* Crown */}
        <div className="relative mb-4">
          <svg width="100" height="80" viewBox="0 0 100 80" fill="none">
            {/* Crown base glow */}
            <path d="M10 60 L30 25 L50 45 L70 25 L90 60 Z" fill="#8200DB" opacity="0.15" filter="url(#glow)" />
            {/* Crown metallic */}
            <path d="M10 60 L30 25 L50 45 L70 25 L90 60 Z" fill="url(#crownGrad)" stroke="#deb7ff" strokeWidth="1.5" opacity="0.9" />
            {/* Crown jewels */}
            <circle cx="30" cy="45" r="4" fill="#ff36c9" opacity="0.9" />
            <circle cx="50" cy="50" r="5" fill="#ff36c9" opacity="0.9" />
            <circle cx="70" cy="45" r="4" fill="#ff36c9" opacity="0.9" />
            {/* Crown tips */}
            <circle cx="30" cy="22" r="3" fill="#deb7ff" opacity="0.7" />
            <circle cx="50" cy="42" r="3" fill="#deb7ff" opacity="0.7" />
            <circle cx="70" cy="22" r="3" fill="#deb7ff" opacity="0.7" />
            {/* Crown band */}
            <rect x="15" y="55" width="70" height="5" rx="2" fill="url(#crownGrad)" opacity="0.8" />
            <defs>
              <linearGradient id="crownGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffd700" />
                <stop offset="50%" stopColor="#ffaa00" />
                <stop offset="100%" stopColor="#ffd700" />
              </linearGradient>
              <filter id="glow">
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </defs>
          </svg>
        </div>

        {/* Main Q Logo with Shield */}
        <div className="relative flex items-center justify-center">
          {/* Shield background */}
          <svg width="260" height="300" viewBox="0 0 260 300" className="absolute" fill="none">
            <path d="M130 10 L250 80 L250 200 C250 260 130 290 130 290 C130 290 10 260 10 200 L10 80 Z"
              fill="url(#shieldGrad)" stroke="#8200DB" strokeWidth="2" opacity="0.3" />
            <path d="M130 20 L240 85 L240 195 C240 250 130 278 130 278 C130 278 20 250 20 195 L20 85 Z"
              fill="url(#shieldInner)" stroke="#deb7ff" strokeWidth="0.5" opacity="0.15" />
            <defs>
              <linearGradient id="shieldGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#8200DB" stopOpacity="0.2" />
                <stop offset="50%" stopColor="#1a0033" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#8200DB" stopOpacity="0.1" />
              </linearGradient>
              <linearGradient id="shieldInner" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#deb7ff" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#8200DB" stopOpacity="0.05" />
              </linearGradient>
            </defs>
          </svg>

          {/* Laurel Leaves - Left */}
          <svg width="80" height="200" viewBox="0 0 80 200" className="absolute -left-16" fill="none">
            <path d="M60 180 C30 160 10 120 15 80 C20 40 40 20 60 10"
              stroke="#8200DB" strokeWidth="3" opacity="0.5" strokeLinecap="round" />
            <path d="M55 180 C40 160 25 120 28 80 C31 40 48 20 60 10"
              stroke="#deb7ff" strokeWidth="1.5" opacity="0.3" strokeLinecap="round" />
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <ellipse key={i}
                cx={55 - i * 5} cy={170 - i * 20} rx="8" ry="3"
                fill="#8200DB" opacity={0.6 - i * 0.05}
                transform={`rotate(-${20 + i * 5}, ${55 - i * 5}, ${170 - i * 20})`}
              />
            ))}
          </svg>

          {/* Laurel Leaves - Right */}
          <svg width="80" height="200" viewBox="0 0 80 200" className="absolute -right-16" fill="none">
            <path d="M20 180 C50 160 70 120 65 80 C60 40 40 20 20 10"
              stroke="#8200DB" strokeWidth="3" opacity="0.5" strokeLinecap="round" />
            <path d="M25 180 C40 160 55 120 52 80 C49 40 32 20 20 10"
              stroke="#deb7ff" strokeWidth="1.5" opacity="0.3" strokeLinecap="round" />
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <ellipse key={i}
                cx={25 + i * 5} cy={170 - i * 20} rx="8" ry="3"
                fill="#8200DB" opacity={0.6 - i * 0.05}
                transform={`rotate(${20 + i * 5}, ${25 + i * 5}, ${170 - i * 20})`}
              />
            ))}
          </svg>

          {/* Glowing Q */}
          <div className="relative z-10" style={{ animation: 'authPulse 3s ease-in-out infinite' }}>
            {/* Q outer glow */}
            <div className="absolute inset-0 rounded-full bg-primary/20 blur-3xl scale-150" />
            <svg width="160" height="160" viewBox="0 0 160 160" fill="none">
              {/* Q glow layers */}
              <circle cx="80" cy="80" r="75" fill="#8200DB" opacity="0.05" />
              <circle cx="80" cy="80" r="70" fill="#8200DB" opacity="0.1" />

              {/* Q ring */}
              <circle cx="80" cy="80" r="65" stroke="url(#qRingGrad)" strokeWidth="8" opacity="0.8" />
              <circle cx="80" cy="80" r="65" stroke="#deb7ff" strokeWidth="2" opacity="0.3" />

              {/* Q tail */}
              <path d="M120 120 L100 100" stroke="url(#qRingGrad)" strokeWidth="8" strokeLinecap="round" opacity="0.8" />

              {/* Question mark inside Q */}
              <text x="80" y="100" textAnchor="middle" fill="url(#qRingGrad)" fontSize="64" fontWeight="800" fontFamily="Sora" opacity="0.9">?</text>

              {/* Inner glow dots */}
              <circle cx="80" cy="35" r="2" fill="#deb7ff" opacity="0.6" />
              <circle cx="125" cy="55" r="1.5" fill="#deb7ff" opacity="0.4" />
              <circle cx="125" cy="105" r="1.5" fill="#deb7ff" opacity="0.4" />

              <defs>
                <linearGradient id="qRingGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#deb7ff" />
                  <stop offset="30%" stopColor="#8200DB" />
                  <stop offset="60%" stopColor="#ff36c9" />
                  <stop offset="100%" stopColor="#8200DB" />
                </linearGradient>
              </defs>
            </svg>
          </div>
        </div>

        {/* Arena silhouette - spectators */}
        <div className="relative mt-8 w-full max-w-[400px]">
          {/* Arena crowd silhouettes */}
          <svg width="400" height="60" viewBox="0 0 400 60" fill="none">
            {Array.from({ length: 30 }, (_, i) => (
              <circle key={i} cx={i * 14 + 5} cy={50} r={4 + Math.random() * 3} fill="#0a0a15" opacity={0.8 - Math.random() * 0.3} />
            ))}
            {Array.from({ length: 28 }, (_, i) => (
              <circle key={i + 30} cx={i * 15 + 8} cy={40} r={3 + Math.random() * 2} fill="#0a0a15" opacity={0.7 - Math.random() * 0.3} />
            ))}
            {/* Bottom platform */}
            <rect x="0" y="52" width="400" height="8" fill="url(#arenaGrad)" opacity="0.3" />
            <defs>
              <linearGradient id="arenaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#8200DB" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#8200DB" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>

          {/* Champion silhouettes */}
          <div className="flex justify-center gap-8 mt-2">
            {[1, 2, 3].map((i) => (
              <svg key={i} width="24" height="40" viewBox="0 0 24 40" fill="none">
                <ellipse cx="12" cy="10" rx="6" ry="8" fill="#0d1c2d" opacity={0.8 + i * 0.05} />
                <rect x="6" y="18" width="12" height="18" rx="3" fill="#0d1c2d" opacity={0.8 + i * 0.05} />
                {/* Crown on center champion */}
                {i === 2 && (
                  <path d="M6 2 L12 0 L18 2 L16 6 L12 4 L8 6 Z" fill="#ffd700" opacity="0.7" />
                )}
              </svg>
            ))}
          </div>
        </div>

        {/* Glowing text */}
        <div className="mt-6 text-center">
          <p className="font-display-lg text-2xl font-black text-primary bg-gradient-to-r from-primary via-secondary to-primary bg-clip-text text-transparent">
            QuizArena
          </p>
          <p className="font-label-md text-on-surface-variant mt-1 tracking-[0.3em] uppercase text-xs">
            Master the Arena of Knowledge
          </p>
        </div>
      </div>

      {/* Floating particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {particles.map((i) => (
          <Particle key={i} index={i} />
        ))}
      </div>

      {/* Energy rings */}
      <div className="absolute bottom-[15%] left-1/2 -translate-x-1/2">
        <div className="w-[300px] h-[300px] rounded-full border border-primary/10" style={{ animation: 'authRing 4s linear infinite' }} />
        <div className="absolute inset-4 w-[268px] h-[268px] rounded-full border border-primary/5" style={{ animation: 'authRing 4s linear 0.5s infinite' }} />
        <div className="absolute inset-8 w-[236px] h-[236px] rounded-full border border-primary/5" style={{ animation: 'authRing 4s linear 1s infinite' }} />
      </div>
    </div>
  );
}
