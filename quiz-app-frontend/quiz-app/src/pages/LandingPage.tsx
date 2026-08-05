import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { motion, type Variants } from 'motion/react';
import type { RootState } from '../store';
import FocusReveal from '../components/originkit/ui/hero-13/focus-reveal';
import { Button } from '../components/originkit/ui/hero-13/button';

const features = [
  {
    icon: 'group',
    title: 'Real-time Multiplayer',
    desc: 'Battle in live rooms over SignalR — every answer updates the scoreboard the moment you tap it.',
    gradient: 'from-primary/20 border-primary/30',
    chip: 'bg-primary/15 border-primary/30',
    accent: 'text-primary',
  },
  {
    icon: 'leaderboard',
    title: 'Live Scoreboard',
    desc: 'Speed matters. Answer fast for bonus points and climb the in-room ranking in real time.',
    gradient: 'from-yellow-500/15 border-yellow-500/30',
    chip: 'bg-yellow-500/15 border-yellow-500/30',
    accent: 'text-yellow-400',
  },
  {
    icon: 'lightbulb',
    title: 'Learn from Mistakes',
    desc: 'Every question ships with an explanation — so each battle makes you smarter.',
    gradient: 'from-success/15 border-success/30',
    chip: 'bg-success/15 border-success/30',
    accent: 'text-success',
  },
  {
    icon: 'bookmark',
    title: 'Bookmark to Review',
    desc: 'Save tricky questions and revisit them later to lock in the knowledge.',
    gradient: 'from-blue-500/15 border-blue-500/30',
    chip: 'bg-blue-500/15 border-blue-500/30',
    accent: 'text-blue-400',
  },
];

const modes = [
  {
    icon: 'sports_esports',
    title: 'Quick Play',
    desc: 'Host a room or jump in with a room code. Real players, real-time battles, one winner.',
    route: '/arena',
    cta: 'Start Battle',
    gradient: 'from-primary/20 border-primary/30',
    chip: 'bg-primary/15 border-primary/30',
    accent: 'text-primary',
  },
  {
    icon: 'self_improvement',
    title: 'Practice Mode',
    desc: 'Train solo on any quiz set at your own pace — perfect for getting ready to compete.',
    route: '/quiz-sets',
    cta: 'Practice Now',
    gradient: 'from-success/15 border-success/30',
    chip: 'bg-success/15 border-success/30',
    accent: 'text-success',
  },
  {
    icon: 'edit_note',
    title: 'Custom Quiz Sets',
    desc: 'Build your own set with 2–5 answer questions, play it privately or share by room code.',
    route: '/quiz-sets',
    cta: 'Create Set',
    gradient: 'from-yellow-500/15 border-yellow-500/30',
    chip: 'bg-yellow-500/15 border-yellow-500/30',
    accent: 'text-yellow-400',
  },
  {
    icon: 'style',
    title: 'Quiz Sets & Flashcards',
    desc: 'Browse public sets by category and drill them as flashcards until they stick.',
    route: '/quiz-sets',
    cta: 'Explore Sets',
    gradient: 'from-blue-500/15 border-blue-500/30',
    chip: 'bg-blue-500/15 border-blue-500/30',
    accent: 'text-blue-400',
  },
];

const steps = [
  {
    num: '01',
    icon: 'how_to_reg',
    title: 'Create an account',
    desc: 'Sign up free in seconds and claim your arena identity.',
    chip: 'bg-primary/15 border-primary/30',
    accent: 'text-primary',
  },
  {
    num: '02',
    icon: 'sports_esports',
    title: 'Pick a mode & play',
    desc: 'Start a Quick Play room, join with a code, or practice a quiz set solo.',
    chip: 'bg-success/15 border-success/30',
    accent: 'text-success',
  },
  {
    num: '03',
    icon: 'workspace_premium',
    title: 'Climb the leaderboard',
    desc: 'Win matches to raise your wins, matches played and accuracy rate.',
    chip: 'bg-yellow-500/15 border-yellow-500/30',
    accent: 'text-yellow-400',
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
  { rank: '01', name: 'QuizKnight', wins: 214, matches: 280, icon: 'military_tech', chip: 'from-yellow-500/20 border-yellow-500/30', accent: 'text-yellow-400' },
  { rank: '02', name: 'BrainStorm', wins: 198, matches: 261, icon: 'smart_toy', chip: 'from-gray-400/20 border-gray-400/30', accent: 'text-gray-400' },
  { rank: '03', name: 'EchoMain', wins: 187, matches: 250, icon: 'bolt', chip: 'from-amber-700/20 border-amber-700/30', accent: 'text-amber-600' },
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

  return (
    <div className="min-h-screen bg-background text-text-secondary overflow-x-hidden">
      {/* ── Glass nav ── */}
      <header className="fixed top-0 left-0 right-0 z-50">
        <div className="mx-auto max-w-6xl px-6 pt-4">
          <div className="flex items-center justify-between h-14 px-5 rounded-2xl bg-surface/70 backdrop-blur-xl border border-white/10">
            <Link to="/" className="flex items-center gap-2 text-headline-md font-headline-md font-extrabold text-text-primary tracking-tight">
              <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>military_tech</span>
              QuizArena
            </Link>
            <nav className="hidden md:flex items-center gap-8 text-label-md font-label-md text-text-muted">
              <a href="#modes" className="hover:text-text-primary transition-colors">Modes</a>
              <a href="#how" className="hover:text-text-primary transition-colors">How it works</a>
              <a href="#leaderboard" className="hover:text-text-primary transition-colors">Leaderboard</a>
            </nav>
            <div className="flex items-center gap-3">
              {isAuthenticated ? (
                <button onClick={() => navigate('/home')} className="btn-primary px-5 py-2 text-label-md font-label-md">
                  Enter Arena
                </button>
              ) : (
                <>
                  <button onClick={() => navigate('/login')} className="text-label-md font-label-md text-text-muted hover:text-text-primary transition-colors">
                    Login
                  </button>
                  <button onClick={() => navigate('/register')} className="btn-primary px-5 py-2 text-label-md font-label-md">
                    Sign Up
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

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
          <div className="grid w-full grid-cols-12 gap-x-8">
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
      <section id="features" className="mx-auto max-w-6xl px-6 py-24">
        <div className="text-center mb-14">
          <h2 className="text-headline-lg font-headline-lg text-text-primary">
            Built for <span className="text-gradient text-pixel-accent">battle</span>
          </h2>
          <p className="mt-3 text-body-sm font-body-sm text-text-muted">Everything you need to play, learn and win.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {features.map((f) => (
            <div
              key={f.title}
              className={`rounded-3xl p-6 bg-gradient-to-br ${f.gradient} border glass-card hover:-translate-y-1`}
            >
              <div className={`p-3 rounded-xl border inline-flex mb-5 ${f.chip}`}>
                <span className={`material-symbols-outlined text-3xl ${f.accent}`} style={{ fontVariationSettings: "'FILL' 1" }}>{f.icon}</span>
              </div>
              <h3 className="text-headline-md font-headline-md text-text-primary mb-2">{f.title}</h3>
              <p className="text-body-sm font-body-sm text-text-muted">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Game Modes ── */}
      <section id="modes" className="mx-auto max-w-6xl px-6 py-24">
        <div className="text-center mb-14">
          <h2 className="text-headline-lg font-headline-lg text-text-primary">
            Pick your <span className="text-gradient text-pixel-accent">game mode</span>
          </h2>
          <p className="mt-3 text-body-sm font-body-sm text-text-muted">Four ways to play. One way to win.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {modes.map((m) => (
            <div
              key={m.title}
              className={`rounded-3xl p-6 bg-gradient-to-br ${m.gradient} border glass-card hover:-translate-y-1 flex flex-col`}
            >
              <div className={`p-3 rounded-xl border inline-flex mb-5 ${m.chip}`}>
                <span className={`material-symbols-outlined text-3xl ${m.accent}`} style={{ fontVariationSettings: "'FILL' 1" }}>{m.icon}</span>
              </div>
              <h3 className="text-headline-md font-headline-md text-text-primary mb-2">{m.title}</h3>
              <p className="text-body-sm font-body-sm text-text-muted flex-1">{m.desc}</p>
              <button
                onClick={() => navigate(m.route)}
                className={`mt-5 inline-flex items-center gap-1.5 text-label-md font-label-md font-bold ${m.accent} hover:opacity-80 transition-opacity`}
              >
                {m.cta}
                <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>arrow_forward</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* ── How it works ── */}
      <section id="how" className="mx-auto max-w-6xl px-6 py-24">
        <div className="glass-panel rounded-[32px] p-10 md:p-16">
          <h2 className="text-headline-lg font-headline-lg text-text-primary text-center mb-14">
            How it <span className="text-gradient text-pixel-accent">works</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {steps.map((s) => (
              <div key={s.num} className="relative text-center md:text-left">
                <div className="inline-flex items-center gap-3 mb-4">
                  <span className={`flex items-center justify-center w-12 h-12 rounded-2xl border ${s.chip}`}>
                    <span className={`material-symbols-outlined text-2xl ${s.accent}`} style={{ fontVariationSettings: "'FILL' 1" }}>{s.icon}</span>
                  </span>
                  <span className="text-display-lg font-extrabold text-white/10 select-none">{s.num}</span>
                </div>
                <h3 className="text-headline-md font-headline-md text-text-primary mb-2">{s.title}</h3>
                <p className="text-body-sm font-body-sm text-text-muted max-w-xs">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Leaderboard & Statistics ── */}
      <section id="leaderboard" className="mx-auto max-w-6xl px-6 py-24">
        <div className="relative overflow-hidden glass-panel rounded-[32px] p-8 md:p-14">
          <div className="absolute -right-24 -top-24 w-72 h-72 bg-primary/10 rounded-full blur-[100px]" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center relative">
            <div>
              <h2 className="text-headline-lg font-headline-lg text-text-primary">
                Leaderboard & <span className="text-gradient text-pixel-accent">Statistics</span>
              </h2>
              <p className="mt-3 text-body-sm font-body-sm text-text-muted max-w-md">
                Every battle feeds your profile — wins, matches played and accuracy are tracked per player.
              </p>
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
                {leaderboardStats.map((s) => (
                  <div key={s.label} className={`rounded-2xl border p-4 bg-gradient-to-br ${s.chip}`}>
                    <span className={`material-symbols-outlined text-2xl ${s.accent}`} style={{ fontVariationSettings: "'FILL' 1" }}>{s.icon}</span>
                    <p className="mt-3 text-display-lg text-2xl font-extrabold text-text-primary">{s.value}</p>
                    <p className="mt-1 text-label-sm font-label-sm uppercase tracking-wider text-text-muted">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-headline-md font-headline-md text-text-primary flex items-center gap-2">
                  <span className="material-symbols-outlined text-yellow-400" style={{ fontVariationSettings: "'FILL' 1" }}>workspace_premium</span>
                  Top Champions
                </h3>
                <button onClick={() => navigate(isAuthenticated ? '/home' : '/register')} className="text-label-sm font-label-sm text-primary hover:underline">View all</button>
              </div>
              <div className="flex flex-col gap-3">
                {champs.map((c) => (
                  <div key={c.rank} className={`flex items-center gap-4 p-3 rounded-xl bg-gradient-to-r ${c.chip} to-transparent border`}>
                    <div className={`text-display-lg font-display-lg ${c.accent} w-8 text-center select-none`}>{c.rank}</div>
                    <div className="w-12 h-12 rounded-full bg-surface-secondary border border-white/10 flex items-center justify-center">
                      <span className={`material-symbols-outlined ${c.accent}`} style={{ fontVariationSettings: "'FILL' 1" }}>{c.icon}</span>
                    </div>
                    <div className="flex-1">
                      <p className="text-body-md font-body-md font-bold text-text-primary">{c.name}</p>
                      <p className={`text-label-sm font-label-sm ${c.accent}`}>{c.wins} Wins · {c.matches} Matches</p>
                    </div>
                    <span className={`material-symbols-outlined ${c.accent}`} style={{ fontVariationSettings: "'FILL' 1" }}>trending_up</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section id="cta" className="mx-auto max-w-6xl px-6 pb-24">
        <div className="relative overflow-hidden rounded-[32px] p-12 md:p-20 text-center border border-primary/25 bg-gradient-to-br from-primary/15 via-surface to-surface">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,77,61,0.2),transparent_70%)]" />
          <div className="relative">
            <h2 className="text-4xl md:text-5xl font-extrabold text-text-primary leading-tight tracking-tight">
              Ready to <span className="text-gradient text-pixel-accent">conquer?</span>
            </h2>
            <p className="mt-4 text-body-lg font-body-lg text-text-muted max-w-lg mx-auto">
              Join thousands of players already battling it out in the arena.
            </p>
            <button
              onClick={() => navigate(isAuthenticated ? '/arena' : '/register')}
              className="mt-9 btn-primary px-10 py-4 text-label-md font-label-md shadow-[0_0_30px_rgba(255,77,61,0.4)] hover:scale-[1.03]"
            >
              {isAuthenticated ? 'Enter Arena' : 'Create Free Account'}
            </button>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-white/10 py-12 px-6">
        <div className="mx-auto max-w-6xl">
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
              <p className="font-heading text-label-md font-bold text-text-primary mb-3">Game</p>
              <ul className="space-y-2 text-label-sm font-label-sm text-text-muted">
                <li><button onClick={() => navigate('/arena')} className="hover:text-text-primary transition-colors">Quick Play</button></li>
                <li><button onClick={() => navigate('/quiz-sets')} className="hover:text-text-primary transition-colors">Practice Mode</button></li>
                <li><button onClick={() => navigate('/quiz-sets')} className="hover:text-text-primary transition-colors">Quiz Sets</button></li>
              </ul>
            </div>
            <div>
              <p className="font-heading text-label-md font-bold text-text-primary mb-3">Create</p>
              <ul className="space-y-2 text-label-sm font-label-sm text-text-muted">
                <li><button onClick={() => navigate('/quiz-sets')} className="hover:text-text-primary transition-colors">Custom Quiz Sets</button></li>
                <li><button onClick={() => navigate('/quiz-sets')} className="hover:text-text-primary transition-colors">Flashcards</button></li>
              </ul>
            </div>
            <div>
              <p className="font-heading text-label-md font-bold text-text-primary mb-3">Compete</p>
              <ul className="space-y-2 text-label-sm font-label-sm text-text-muted">
                <li><button onClick={() => navigate('/home')} className="hover:text-text-primary transition-colors">Leaderboard</button></li>
                <li><button onClick={() => navigate('/dashboard')} className="hover:text-text-primary transition-colors">Dashboard</button></li>
                <li><button onClick={() => navigate('/arena')} className="hover:text-text-primary transition-colors">Create Room</button></li>
              </ul>
            </div>
            <div>
              <p className="font-heading text-label-md font-bold text-text-primary mb-3">Account</p>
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
