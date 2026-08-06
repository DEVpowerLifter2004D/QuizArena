import { Fragment, useEffect, useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { motion, type Variants } from 'motion/react';
import type { RootState } from '../store';
import FocusReveal from '../components/originkit/ui/hero-13/focus-reveal';
import { Button } from '../components/originkit/ui/hero-13/button';
import NeonBorder from '../components/originkit/ui/neon-border';
import GridLines from '../components/landing/GridLines';

const features = [
  {
    icon: 'bolt',
    title: 'Real-time Battle',
    desc: 'Compete with friends instantly. Every answer affects the leaderboard.',
  },
  {
    icon: 'edit_note',
    title: 'Create Quiz',
    desc: 'Build your own question sets and challenge everyone.',
  },
  {
    icon: 'emoji_events',
    title: 'Leaderboard',
    desc: 'Fight for the highest rank and become Quiz Master.',
  },
  {
    icon: 'group',
    title: 'Multiplayer Rooms',
    desc: 'Invite friends, create private battles.',
  },
  {
    icon: 'category',
    title: '100+ Categories',
    desc: 'Programming, Movies, History, Sports, Anime...',
  },
  {
    icon: 'workspace_premium',
    title: 'Achievements',
    desc: 'Unlock badges, earn XP, collect rewards.',
  },
];

const modes = [
  {
    icon: 'sports_esports',
    title: 'Quick Play',
    desc: 'Host a room or jump in with a room code. Real players, real-time battles, one winner.',
    route: '/arena',
    cta: 'Start Battle',
    rgb: '255,77,61',
    badge: 'Popular',
  },
  {
    icon: 'self_improvement',
    title: 'Practice Mode',
    desc: 'Train solo on any quiz set at your own pace — perfect for getting ready to compete.',
    route: '/quiz-sets',
    cta: 'Practice Now',
    rgb: '34,197,94',
    badge: 'Solo',
  },
  {
    icon: 'edit_note',
    title: 'Custom Quiz Sets',
    desc: 'Build your own set with 2–5 answer questions, play it privately or share by room code.',
    route: '/quiz-sets',
    cta: 'Create Set',
    rgb: '234,179,8',
    badge: 'Create',
  },
  {
    icon: 'style',
    title: 'Quiz Sets & Flashcards',
    desc: 'Browse public sets by category and drill them as flashcards until they stick.',
    route: '/quiz-sets',
    cta: 'Explore Sets',
    rgb: '59,130,246',
    badge: 'Learn',
  },
];

const steps = [
  {
    num: '01',
    icon: 'how_to_reg',
    title: 'Create Account',
    desc: 'Sign up free in seconds and claim your arena identity.',
    cta: 'Get Started',
    route: '/register',
    rgb: '255,77,61',
  },
  {
    num: '02',
    icon: 'sports_esports',
    title: 'Pick a Mode & Play',
    desc: 'Start a Quick Play room, join with a code, or practice a quiz set solo.',
    cta: 'Start Playing',
    route: '/arena',
    rgb: '34,197,94',
  },
  {
    num: '03',
    icon: 'workspace_premium',
    title: 'Climb the Leaderboard',
    desc: 'Win matches to raise your wins, matches played and accuracy rate.',
    cta: 'View Ranks',
    route: '/home',
    rgb: '234,179,8',
  },
];

const heroStats = [
  { value: '50K+', label: 'Active Players' },
  { value: '1M+', label: 'Questions' },
  { value: '4K+', label: 'Daily Matches' },
];

const leaderboardStats = [
  { icon: 'sports_score', value: '12K+', label: 'Matches Played', chip: 'bg-primary/15 border-primary/30', accent: 'text-primary' },
  { icon: 'workspace_premium', value: '4.2K', label: 'Wins Awarded', chip: 'bg-yellow-500/15 border-yellow-500/30', accent: 'text-yellow-400' },
  { icon: 'track_changes', value: '68%', label: 'Avg. Accuracy', chip: 'bg-success/15 border-success/30', accent: 'text-success' },
];

const champs = [
  { rank: '01', name: 'QuizKnight', wins: 214, matches: 280, icon: 'military_tech', gain: '+18', rgb: '250,204,21', accent: 'text-yellow-400', chip: 'from-yellow-500/20 border-yellow-500/30' },
  { rank: '02', name: 'BrainStorm', wins: 198, matches: 261, icon: 'smart_toy', gain: '+12', rgb: '156,163,175', accent: 'text-gray-400', chip: 'from-gray-400/20 border-gray-400/30' },
  { rank: '03', name: 'EchoMain', wins: 187, matches: 250, icon: 'bolt', gain: '+9', rgb: '217,119,6', accent: 'text-amber-600', chip: 'from-amber-700/20 border-amber-700/30' },
];

const socials = [
  { icon: 'forum', label: 'Discord' },
  { icon: 'youtube_activity', label: 'YouTube' },
  { icon: 'public', label: 'Website' },
];

const marqueeItems = [
  'Quick Play',
  'Practice Mode',
  'Custom Quiz Sets',
  'Flashcards',
  'Real-Time Battles',
  'Speed Bonus',
  'Leaderboard',
  'Win Streaks',
];

const STAGGER_CONTAINER: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.15, delayChildren: 0.05 },
  },
};

const FADE_UP_ITEM: Variants = {
  hidden: { opacity: 0, y: 16, filter: 'blur(8px)' },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.5, ease: [0.215, 0.61, 0.355, 1] },
  },
};

export default function LandingPage() {
  const navigate = useNavigate();
  const isAuthenticated = useSelector((s: RootState) => s.auth.isAuthenticated);
  const [headingComplete, setHeadingComplete] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navLinks = [
    { label: 'Modes', href: '#modes' },
    { label: 'How it works', href: '#how' },
    { label: 'Leaderboard', href: '#leaderboard' },
  ];

  const renderStep = (s: (typeof steps)[number], i: number) => (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: i * 0.2 }}
      className="group relative flex h-[290px] flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.03] p-7 transition-all duration-300 hover:-translate-y-2 hover:border-[rgba(var(--mode),0.5)] hover:shadow-[0_20px_40px_rgba(var(--mode),0.15)]"
      style={{ '--mode': s.rgb } as CSSProperties}
    >
      {/* Số watermark — nằm sau icon */}
      <span className="pointer-events-none absolute left-4 top-0 select-none font-heading text-[88px] font-extrabold leading-none text-white/[0.05]">
        {s.num}
      </span>

      {/* Icon chip 56x56 */}
      <div className="relative flex h-24 items-center">
        <div
          className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full border bg-[rgba(var(--mode),0.15)]"
          style={{ borderColor: 'rgba(var(--mode),0.25)' }}
        >
          <span
            className="material-symbols-outlined text-[30px] text-[rgb(var(--mode))] transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            {s.icon}
          </span>
        </div>
      </div>

      <h3 className="relative font-heading text-[22px] font-bold text-text-primary">{s.title}</h3>
      <p className="relative mt-2 flex-1 font-body text-[15px] leading-relaxed text-text-muted">{s.desc}</p>

      {/* CTA nhỏ — mũi tên dịch phải khi hover */}
      <button
        onClick={() => navigate(s.route)}
        className="group/cta relative mt-5 inline-flex items-center gap-1.5"
      >
        <span className="font-heading text-label-md font-bold text-[rgb(var(--mode))]">{s.cta}</span>
        <span
          className="material-symbols-outlined text-[18px] text-[rgb(var(--mode))] transition-transform duration-300 group-hover/cta:translate-x-1.5"
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          arrow_forward
        </span>
      </button>
    </motion.div>
  );

  return (
    <div className="min-h-screen bg-background text-text-secondary overflow-x-hidden">
      {/* ── Glass nav — full-width, lớp kính phủ ngang ── */}
      <header
        className={`fixed left-0 right-0 top-0 z-50 border-b transition-all duration-300 ${
          scrolled
            ? 'bg-[rgba(10,10,10,0.75)] backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.35)]'
            : 'bg-transparent'
        }`}
        style={{ borderColor: 'rgba(255,255,255,0.06)' }}
      >
        {/* Red hairline ở đáy — cảm giác Riot */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-[-1px] h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent"
        />

        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-6 md:px-12">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-headline-md font-headline-md font-extrabold tracking-tight text-text-primary"
          >
            <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>emoji_events</span>
            QuizArena
          </Link>

          <nav className="hidden items-center gap-8 text-label-md font-label-md text-text-muted md:flex">
            {navLinks.map((l) => (
              <a key={l.href} href={l.href} className="group relative py-2 transition-colors hover:text-text-primary">
                {l.label}
                {/* Thanh đỏ 2px — scale từ trái, 200ms */}
                <span className="absolute bottom-0 left-0 h-[2px] w-full origin-left scale-x-0 rounded-full bg-primary transition-transform duration-200 ease-out group-hover:scale-x-100" />
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <button onClick={() => navigate('/home')} className="btn-primary rounded-full px-6 py-2.5 text-label-md font-label-md">
                Enter Arena
              </button>
            ) : (
              <>
                <button
                  onClick={() => navigate('/login')}
                  className="text-label-md font-label-md text-text-muted/70 transition-colors hover:text-text-primary"
                >
                  Login
                </button>
                <button onClick={() => navigate('/register')} className="btn-primary rounded-full px-7 py-2.5 text-label-md font-label-md">
                  Sign Up
                </button>
              </>
            )}

            {/* Hamburger mobile */}
            <button
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle menu"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-text-primary md:hidden"
            >
              <span className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                {mobileOpen ? 'close' : 'menu'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile drawer — nằm ngoài header để tránh bị ảnh hưởng backdrop-filter */}
      <div
        aria-hidden={!mobileOpen}
        className={`fixed inset-y-0 right-0 z-50 w-72 max-w-[80vw] border-l border-white/10 bg-[rgba(10,10,10,0.92)] p-6 backdrop-blur-2xl transition-transform duration-300 md:hidden ${
          mobileOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="mb-8 flex items-center justify-between">
          <span className="flex items-center gap-2 text-label-md font-label-md font-extrabold text-text-primary">
            <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>emoji_events</span>
            QuizArena
          </span>
        </div>

        <nav className="flex flex-col gap-1 text-label-md font-label-md">
          {navLinks.map((l) => (
            <a
              key={l.href}
              href={l.href}
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-3 py-3 text-text-muted transition-colors hover:bg-white/5 hover:text-text-primary"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="mt-8 flex flex-col gap-3 border-t border-white/10 pt-6">
          {isAuthenticated ? (
            <button onClick={() => navigate('/home')} className="btn-primary w-full rounded-full px-6 py-3 text-label-md font-label-md">
              Enter Arena
            </button>
          ) : (
            <>
              <button
                onClick={() => navigate('/login')}
                className="text-label-md font-label-md text-text-muted/70 transition-colors hover:text-text-primary"
              >
                Login
              </button>
              <button onClick={() => navigate('/register')} className="btn-primary w-full rounded-full px-6 py-3 text-label-md font-label-md">
                Sign Up
              </button>
            </>
          )}
        </div>
      </div>

      {/* Backdrop mobile */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ── Hero ── */}
      <section
        aria-label="Battle and win in real-time quiz battles"
        className="relative flex min-h-svh w-full flex-col overflow-hidden bg-[#131313]"
      >
        {/* Video background */}
        <video
          aria-hidden="true"
          className="absolute inset-0 z-0 h-full w-full object-cover"
          src="/videos/hero-bg.mp4"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
        />
        {/* Overlay — giữ chữ + CTA luôn đọc rõ trên video */}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-0 bg-gradient-to-b from-black/70 via-black/40 to-black/75"
        />

        {/* Content — offset downward, starts from ~middle of the viewport */}
        <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 pt-[38vh] pb-40 md:px-12">
          <div className="relative">
            <div className="pointer-events-none absolute inset-0">
              <NeonBorder
                color="#FF4D3D"
                rounded={28}
                thickness={4}
                glow={75}
                borderSize={42}
                speed={14}
              />
            </div>
            <div className="grid w-full grid-cols-12 gap-x-8 p-8 md:p-12">
              {/* Left column — title / description / CTAs */}
            <div className="col-span-12 lg:col-span-8">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.05 }}
                className="mb-8 inline-flex items-center gap-2"
              >
                <span
                  className="material-symbols-outlined text-[18px] text-primary"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  emoji_events
                </span>
                <span className="font-heading text-[15px] font-bold uppercase tracking-[0.22em] text-white/80">
                  QuizArena
                </span>
              </motion.div>

              <h1 className="font-heading font-bold text-[48px] leading-[1.08] tracking-[-1.44px] text-white md:text-[68px] md:leading-[70px] md:tracking-[-2.04px]">
                <FocusReveal
                  as="span"
                  text="Battle. Learn."
                  staggerFrom="start"
                  blur={20}
                  transition={{ type: 'tween', duration: 0.4, staggerChildren: 0.04, ease: 'easeOut' }}
                />
                <FocusReveal
                  as="span"
                  text="Win."
                  className="font-accent text-primary text-[44px] leading-[1.15] md:text-[64px] md:leading-[1.1]"
                  staggerFrom="start"
                  blur={20}
                  transition={{ type: 'tween', duration: 0.4, staggerChildren: 0.04, ease: 'easeOut' }}
                  onComplete={() => setHeadingComplete(true)}
                />
              </h1>

              <motion.div
                className="mt-8 flex flex-col items-start gap-8"
                variants={STAGGER_CONTAINER}
                initial="hidden"
                animate={headingComplete ? 'visible' : 'hidden'}
              >
                <motion.p
                  variants={FADE_UP_ITEM}
                  className="max-w-[560px] font-body text-[16px] leading-[1.6] tracking-[-0.32px] text-white/65 md:text-[17px] md:leading-[1.6]"
                >
                  Challenge friends or players around the world in real-time quiz battles.
                </motion.p>

                <motion.div variants={FADE_UP_ITEM} className="flex flex-row flex-wrap items-center gap-3 md:gap-4">
                  <Button
                    variant="primary"
                    onClick={() => navigate(isAuthenticated ? '/arena' : '/login')}
                  >
                    Start Battle
                  </Button>
                  <Button
                    variant="secondary"
                    className="gap-2"
                    onClick={() => navigate(isAuthenticated ? '/arena' : '/login')}
                  >
                    <span
                      className="material-symbols-outlined text-[16px]"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      play_arrow
                    </span>
                    Create Room
                  </Button>
                </motion.div>
              </motion.div>
            </div>

            {/* Right column — stats, desktop only */}
            <div className="hidden lg:col-span-4 lg:flex lg:flex-col">
              <div className="flex h-full flex-col justify-center gap-16 border-l border-white/10 pl-10">
                {heroStats.map((s) => (
                  <div key={s.label}>
                    <p className="font-body text-[12px] font-medium uppercase tracking-[0.18em] text-text-muted">
                      {s.label}
                    </p>
                    <p className="mt-2 font-display-lg text-4xl font-extrabold text-text-primary">
                      {s.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            </div>
          </div>
        </div>

        {/* Social icons — pinned bottom-left of the hero */}
        <div className="absolute bottom-0 left-0 right-0 z-20 mx-auto w-full max-w-6xl px-6 pb-8 md:px-12">
          <div className="flex items-center gap-6">
            {socials.map((s) => (
              <a
                key={s.label}
                href="#"
                aria-label={s.label}
                onClick={(e) => e.preventDefault()}
                className="material-symbols-outlined text-[22px] text-text-muted transition-colors hover:text-primary"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                {s.icon}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ── Marquee strip ── */}
      <div className="marquee border-y border-white/10 bg-background py-4">
        <div className="marquee-track">
          {[0, 1].map((copy) => (
            <ul key={copy} className="marquee-content" aria-hidden={copy === 1}>
              {marqueeItems.map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <span className="font-heading text-[15px] font-bold uppercase tracking-[0.2em] text-white/50">
                    {item}
                  </span>
                  <span
                    className="material-symbols-outlined text-[14px] text-primary"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    swords
                  </span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>

      {/* ── Features ── */}
      <section id="features" className="relative mx-auto max-w-6xl px-6 py-[140px] md:py-[180px] md:px-12">
        <GridLines intensity="faint" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: 'radial-gradient(circle at center, rgba(255,77,61,0.08), transparent 60%)' }}
        />

        <div className="relative">
          <div className="text-center mb-16 md:mb-20">
            <h2 className="font-heading font-bold text-text-primary text-[44px] leading-[1.05] tracking-tight md:text-[60px]">
              WHY QUIZARENA?
            </h2>
            <p className="mt-6 font-body text-[17px] leading-relaxed text-text-muted md:text-[19px]">
              More than just answering questions. Battle. Learn.{' '}
              <span className="font-accent text-primary">Win.</span>
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: i % 3 * 0.08 }}
                className="group rounded-3xl bg-white/[0.03] border border-white/[0.08] p-8 transition-all duration-300 hover:-translate-y-2 hover:border-primary/50 hover:shadow-[0_12px_40px_rgba(255,77,61,0.12)]"
              >
                <div className="mb-6 w-fit p-3 rounded-2xl bg-primary/10 border border-primary/20">
                  <span
                    className="material-symbols-outlined block text-[38px] leading-none text-primary transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    {f.icon}
                  </span>
                </div>
                <h3 className="font-heading text-[22px] font-semibold text-text-primary md:text-[24px]">
                  {f.title}
                </h3>
                <p className="mt-3 font-body text-[16px] leading-relaxed text-text-muted">
                  {f.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Game Modes ── */}
      <section id="modes" className="relative mx-auto max-w-6xl px-6 py-24 md:px-12">
        <GridLines intensity="medium" />

        <div className="relative">
          <div className="text-center mb-14">
            <h2 className="text-headline-lg font-headline-lg text-text-primary">
              Pick your <span className="text-gradient text-pixel-accent">game mode</span>
            </h2>
            <p className="mt-3 text-body-sm font-body-sm text-text-muted">Four ways to play. One way to win.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {modes.map((m, i) => (
              <motion.div
                key={m.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: i * 0.1 }}
                className="group relative flex h-[350px] flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.03] p-7 transition-all duration-300 hover:-translate-y-2 hover:scale-[1.02] hover:border-[rgba(var(--mode),0.5)] hover:shadow-[0_20px_40px_rgba(var(--mode),0.18)]"
                style={{ '--mode': m.rgb } as CSSProperties}
              >
                {/* Radial gradient màu mode — góc trên trái cho chiều sâu */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-12 -top-12 h-44 w-44 rounded-full"
                  style={{ background: 'radial-gradient(circle at center, rgba(var(--mode),0.18), transparent 65%)' }}
                />

                {/* Badge nhỏ góc trên phải */}
                <span
                  className="absolute right-5 top-5 rounded-full border bg-[rgba(var(--mode),0.08)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[rgb(var(--mode))]"
                  style={{ borderColor: 'rgba(var(--mode),0.3)' }}
                >
                  {m.badge}
                </span>

                {/* Icon chip tròn 64x64 */}
                <div className="relative mb-6 flex h-16 w-16 items-center justify-center rounded-full border bg-[rgba(var(--mode),0.15)]"
                  style={{ borderColor: 'rgba(var(--mode),0.25)' }}
                >
                  <span
                    className="material-symbols-outlined text-[34px] text-[rgb(var(--mode))] transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    {m.icon}
                  </span>
                </div>

                <h3 className="relative font-heading text-[26px] font-bold text-text-primary">{m.title}</h3>
                <p className="relative mt-3 flex-1 font-body text-[15px] leading-relaxed text-text-muted">{m.desc}</p>

                {/* CTA — mũi tên dịch phải khi hover */}
                <button
                  onClick={() => navigate(m.route)}
                  className="group/cta relative mt-5 flex w-full items-center justify-between border-t border-white/10 pt-5"
                >
                  <span className="font-heading text-label-md font-bold text-[rgb(var(--mode))]">{m.cta}</span>
                  <span
                    className="material-symbols-outlined text-[20px] text-[rgb(var(--mode))] transition-transform duration-300 group-hover/cta:translate-x-1.5"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    arrow_forward
                  </span>
                </button>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section id="how" className="relative mx-auto max-w-6xl px-6 py-[160px] md:px-12">
        <GridLines intensity="high" />

        <div className="relative">
          <div className="text-center mb-16 md:mb-20">
            <h2 className="text-headline-lg font-headline-lg text-text-primary">
              How it <span className="text-gradient text-pixel-accent">works</span>
            </h2>
            <p className="mt-3 text-body-sm font-body-sm text-text-muted">Three simple steps to enter the arena.</p>
          </div>

          {/* Desktop: 3 card + timeline ngang */}
          <div className="hidden md:flex items-stretch">
            {steps.map((s, i) => (
              <Fragment key={s.num}>
                {i > 0 && (
                  <div className="w-14">
                    <motion.div
                      className="h-[2px] w-full origin-left bg-white/10"
                      initial={{ scaleX: 0 }}
                      whileInView={{ scaleX: 1 }}
                      viewport={{ once: true, margin: '-80px' }}
                      transition={{ duration: 0.5, delay: i * 0.2 + 0.1, ease: 'easeOut' }}
                      style={{ marginTop: '76px' }}
                    />
                  </div>
                )}
                <div className="flex-1">{renderStep(s, i)}</div>
              </Fragment>
            ))}
          </div>

          {/* Mobile: stack + timeline dọc */}
          <div className="md:hidden">
            {steps.map((s, i) => (
              <Fragment key={s.num}>
                <div>{renderStep(s, i)}</div>
                {i < steps.length - 1 && (
                  <div className="flex justify-center py-2">
                    <motion.div
                      className="h-10 w-[2px] origin-top bg-white/10"
                      initial={{ scaleY: 0 }}
                      whileInView={{ scaleY: 1 }}
                      viewport={{ once: true, margin: '-80px' }}
                      transition={{ duration: 0.4, delay: i * 0.2 + 0.1, ease: 'easeOut' }}
                    />
                  </div>
                )}
              </Fragment>
            ))}
          </div>
        </div>
      </section>

      {/* ── Leaderboard & Statistics ── */}
      <section id="leaderboard" className="relative mx-auto max-w-6xl px-6 py-24 md:py-[140px] md:px-12">
        <GridLines intensity="medium" />

        <div className="relative">
          <div className="text-center mb-16">
            <h2 className="text-headline-lg font-headline-lg text-text-primary">
              Leaderboard & <span className="text-gradient text-pixel-accent">Statistics</span>
            </h2>
            <p className="mt-3 text-body-sm font-body-sm text-text-muted max-w-md mx-auto">
              Every battle feeds your profile — wins, matches played and accuracy are tracked per player.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Card trái — Statistics */}
            <div className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-8">
              <div className="flex items-center gap-2 mb-8">
                <span className="material-symbols-outlined text-primary text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }}>bar_chart</span>
                <h3 className="font-heading text-[22px] font-bold text-text-primary">Statistics</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {leaderboardStats.map((s) => (
                  <div key={s.label} className={`rounded-[20px] border p-5 bg-gradient-to-br ${s.chip}`}>
                    <span className={`material-symbols-outlined text-2xl ${s.accent}`} style={{ fontVariationSettings: "'FILL' 1" }}>{s.icon}</span>
                    <p className="mt-3 font-display-lg text-2xl font-extrabold text-text-primary">{s.value}</p>
                    <p className="mt-1 text-label-sm font-label-sm uppercase tracking-wider text-text-muted">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Card phải — Top Champions */}
            <div className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-8">
              <div className="flex items-center gap-2 mb-8">
                <span className="material-symbols-outlined text-yellow-400 text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }}>workspace_premium</span>
                <h3 className="font-heading text-[22px] font-bold text-text-primary">Top Champions</h3>
              </div>

              <div className="flex flex-col gap-4">
                {champs.map((c) => (
                  <div
                    key={c.rank}
                    className={`rounded-2xl border p-4 bg-gradient-to-r ${c.chip} to-transparent`}
                    style={{ '--champ': c.rgb } as CSSProperties}
                  >
                    <div className="flex items-center gap-4">
                      <div className={`font-display-lg text-2xl font-extrabold ${c.accent} w-9 text-center select-none`}>{c.rank}</div>
                      <div className="relative">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 bg-surface-secondary" style={{ borderColor: 'rgb(var(--champ)/0.6)' }}>
                          <span className={`material-symbols-outlined text-[26px] ${c.accent}`} style={{ fontVariationSettings: "'FILL' 1" }}>{c.icon}</span>
                        </div>
                        <span
                          className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-black"
                          style={{ background: 'rgb(var(--champ))' }}
                        >
                          {parseInt(c.rank)}
                        </span>
                      </div>
                      <div className="flex-1">
                        <p className="font-body text-body-md font-bold text-text-primary">{c.name}</p>
                        <p className={`text-label-sm font-label-sm ${c.accent}`}>{c.wins} Wins</p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
                      <span className="text-label-sm font-label-sm text-text-muted">{c.matches} Matches</span>
                      <span className="flex items-center gap-0.5 text-label-sm font-label-sm text-success">
                        <span className="material-symbols-outlined text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>trending_up</span>
                        {c.gain}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={() => navigate(isAuthenticated ? '/home' : '/register')}
                className="group/cta mt-6 inline-flex items-center gap-1.5 font-heading text-label-md font-bold text-text-muted transition-colors hover:text-text-primary"
              >
                View leaderboard
                <span className="material-symbols-outlined text-[18px] transition-transform duration-300 group-hover/cta:translate-x-1" style={{ fontVariationSettings: "'FILL' 1" }}>arrow_forward</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section id="cta" className="relative mx-auto max-w-6xl px-6 pb-24">
        <GridLines intensity="low" />
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-[32px] p-12 md:p-20 text-center border border-primary/25 bg-gradient-to-br from-primary/15 via-surface to-surface"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,77,61,0.15),transparent_70%)]" />
          <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 55%, rgba(255,77,61,0.08), transparent 60%)' }} />
          <div className="relative">
            <h2 className="text-4xl md:text-5xl font-extrabold text-text-primary leading-tight tracking-tight">
              Ready to <span className="text-gradient text-pixel-accent">conquer?</span>
            </h2>
            <p className="mt-4 text-body-lg font-body-lg text-text-muted max-w-lg mx-auto">
              Join thousands of players already battling it out in the arena.
            </p>
            <div className="mt-8 pt-8 border-t border-white/10">
              <button
                onClick={() => navigate(isAuthenticated ? '/arena' : '/register')}
                className="btn-primary px-10 py-4 text-label-md font-label-md shadow-[0_0_30px_rgba(255,77,61,0.15)] hover:scale-[1.03]"
              >
                {isAuthenticated ? 'Enter Arena' : 'Become a Champion'}
              </button>
              <p className="mt-6 flex items-center justify-center gap-1.5 font-body text-[13px] text-text-muted">
                <span className="material-symbols-outlined text-[16px] text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>group</span>
                Already joined by <span className="font-semibold text-text-primary">12,000+</span> players
              </p>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ── Footer ── */}
      <footer className="relative border-t border-white/10 py-12 px-6">
        <GridLines intensity="faint" />
        <div className="relative mx-auto max-w-6xl">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6 mb-8">
            <Link to="/" className="flex items-center gap-2 text-label-md font-label-md font-bold text-text-primary">
              <span className="material-symbols-outlined text-primary text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>military_tech</span>
              QuizArena
            </Link>
            <div className="flex gap-3">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href="#"
                  aria-label={s.label}
                  onClick={(e) => e.preventDefault()}
                  className="w-9 h-9 rounded-lg border border-white/10 bg-white/5 flex items-center justify-center text-text-muted transition-colors hover:text-primary hover:border-primary/40"
                >
                  <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>{s.icon}</span>
                </a>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 border-t border-white/10 pt-8">
            <div>
              <p className="font-heading text-label-md font-bold text-text-secondary mb-3">Game</p>
              <ul className="space-y-2 text-label-sm font-label-sm text-text-muted">
                <li><button onClick={() => navigate('/arena')} className="hover:text-text-primary transition-colors">Quick Play</button></li>
                <li><button onClick={() => navigate('/quiz-sets')} className="hover:text-text-primary transition-colors">Practice Mode</button></li>
                <li><button onClick={() => navigate('/quiz-sets')} className="hover:text-text-primary transition-colors">Quiz Sets</button></li>
              </ul>
            </div>
            <div>
              <p className="font-heading text-label-md font-bold text-text-secondary mb-3">Create</p>
              <ul className="space-y-2 text-label-sm font-label-sm text-text-muted">
                <li><button onClick={() => navigate('/quiz-sets')} className="hover:text-text-primary transition-colors">Custom Quiz Sets</button></li>
                <li><button onClick={() => navigate('/quiz-sets')} className="hover:text-text-primary transition-colors">Flashcards</button></li>
              </ul>
            </div>
            <div>
              <p className="font-heading text-label-md font-bold text-text-secondary mb-3">Compete</p>
              <ul className="space-y-2 text-label-sm font-label-sm text-text-muted">
                <li><button onClick={() => navigate('/home')} className="hover:text-text-primary transition-colors">Leaderboard</button></li>
                <li><button onClick={() => navigate('/dashboard')} className="hover:text-text-primary transition-colors">Dashboard</button></li>
                <li><button onClick={() => navigate('/arena')} className="hover:text-text-primary transition-colors">Create Room</button></li>
              </ul>
            </div>
            <div>
              <p className="font-heading text-label-md font-bold text-text-secondary mb-3">Account</p>
              <ul className="space-y-2 text-label-sm font-label-sm text-text-muted">
                <li><button onClick={() => navigate('/login')} className="hover:text-text-primary transition-colors">Sign In</button></li>
                <li><button onClick={() => navigate('/register')} className="hover:text-text-primary transition-colors">Sign Up</button></li>
              </ul>
            </div>
          </div>

          <div className="mt-8 border-t border-white/10 pt-6 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-label-sm font-label-sm text-text-muted">© 2026 QuizArena. Master the Arena of Knowledge.</p>
            <div className="flex gap-6 text-label-sm font-label-sm text-text-muted">
              <a href="#features" className="hover:text-text-primary transition-colors">Features</a>
              <a href="#modes" className="hover:text-text-primary transition-colors">Game Modes</a>
              <a href="#leaderboard" className="hover:text-text-primary transition-colors">Leaderboard</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
