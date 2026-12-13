# QuizArena Frontend Design Audit

**Project:** QuizArena — quiz-web frontend (`quiz-app-frontend/quiz-app`)
**Audited path:** `D:\QuizArenaProject\quiz-app-frontend\quiz-app\`
**Audit type:** Read-only frontend design audit (no source modifications)
**Date:** 2026-12-13
**Branch:** `feature/srs-misconception-diagnosis`

---

## 1. Executive Summary

QuizArena's frontend is a React 18 + TypeScript + Vite application with a dark-mode-first, gaming-inspired visual identity. The design system is anchored on a custom Tailwind `theme.extend` (colors, typography, spacing, border radius) plus a CSS custom-properties layer in `src/styles/global.css`. The visual language is intentionally energetic: accent `#FF4D3D` (red-orange), high-contrast glass surfaces, radial glow gradients, orbiting ambient orbs, and a film-grain overlay. Typography mixes Space Grotesk (headlines/stats), Plus Jakarta Sans (body/UI), and Pixelify Sans (accent copy).

The codebase shows clear signs of layered, iterative development: an "AppLayout" sidebar shell, an alternative "AppShell" inline-CSS shell, two distinct auth-layout families (GamingAuthLayout vs. AuthLayout module), and a large Originkit hero kit (Section 20) that sits outside the main page flow. Inline CSS in component files (notably `QuizPlayPage.tsx`, `QuizSetsPage.tsx`, `AnalyticsPage.tsx`) coexists with CSS Modules and Tailwind classes, creating several competing styling paradigms. Auth forms use custom CSS classes (`auth-error`, `auth-spinner`, etc.) referencing font families (`Inter`, `Sora`) that are not imported anywhere, which will silently fall back to system fonts.

Route coverage is broad (auth, dashboard, arena, rooms, quiz sets, play/test/exam/flashcard/smart-practice, SRS review, learning progress, analytics, AI Battle, Quick Match) but the NotFoundPage is entirely commented out, so unknown routes render the empty root `/` redirect rather than a 404.

**Top-line assessment:** the design system is coherent at the token level (single accent, consistent dark palette) but fragmented at the component/layout level — multiple shells, two auth-layout implementations, duplicated component concepts, and undefined CSS variables that never resolve. No redesign should be undertaken without first consolidating these competing patterns.

---

## 2. Tech Stack

| Category | Version / Source | Role |
|---|---|---|
| React | 18.2.0 (`package.json`) | UI framework |
| TypeScript | 5.2.2 | Type safety |
| Vite | 5.2.0 | Build tool / dev server (port 5173) |
| Tailwind CSS | 3.4.19 | Utility-first styling |
| PostCSS + Autoprefixer | via Vite | CSS processing |
| React Router DOM | 6.22.3 | Client-side routing |
| Redux Toolkit + React Redux | via `store/` | Auth state (`authSlice.ts`); `quizStore.ts`/`roomStore.ts` are commented-out stubs |
| Zustand | 4.5.2 | Lightweight store (imported, usage not widespread) |
| Axios | 1.6.8 | API client with token refresh interceptor (`axiosClient.ts`) |
| Framer Motion | `motion/react` 13.0.0 | Animations |
| Lucide React | 1.17.0 | Icons |
| Material Symbols Outlined | Google Fonts (variable) | Outlined icons |
| Spline | `@splinetool/react-spline`, `@splinetool/viewer@1.0.93`, three.js | 3D viewer assets |
| SignalR | 8.0.7 | Real-time hubs (QuickMatch, Game) |
| KaTeX + remark-math + rehype-katex | Math rendering in AI Battle |
| React Markdown | 10.1.0 | Markdown rendering |
| Vitest | 2.1.9 + Testing Library | Unit/component testing |
| ESLint | 8.57.0 | Linting |

Fonts loaded from Google Fonts in `index.html`: Space Grotesk (500/600/700), Plus Jakarta Sans (400/500/600), Pixelify Sans (400/700), Material Symbols Outlined (variable axis). `global.css` additionally sets body font to Plus Jakarta Sans.

**CSS approaches in use (competing):**
1. Tailwind utility classes (`className="..."`) — dominant in pages/components
2. CSS Modules (`*.module.css`) — AppLayout, Dashboard, Room, NotFound, Analytics, QuickMatch, AiBattle, shared Button/Input/Spinner
3. CSS custom properties in `global.css` (`--bg-base`, `--accent`, etc.)
4. Inline CSS strings embedded in TSX (`quizPlayPageCSS`, `quizSetPageCSS`, `AnalyticsPage` inline styles)
5. Google Fonts `@import` in `global.css` and `index.html`

---

## 3. Auth Visual Identity

The authentication flow uses **two separate layout implementations**, creating visual inconsistency:

### 3.1 GamingAuthLayout (`src/components/ui/GamingAuthLayout.tsx`)
- Full-screen relative flex-center wrapper, `px-4 py-12`, `min-h-screen`
- `VideoBackground` playing `/videos/arena-bg.mp4` behind a blurred overlay
- `max-w-md` centered content container
- Footer: `© 2024 QuizArena`
- Used by: `LoginPage.tsx`, `RegisterPage.tsx`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`

### 3.2 LoginForm (`src/features/auth/components/LoginForm.tsx`)
- `motion.form` with `rounded-[28px] border border-white/10 bg-black/50 p-9 backdrop-blur-sm`
- Inputs: `h-[52px] w-full rounded-[14px] border border-white/[0.06] bg-white/[0.04]` with Material Symbols icon prefixes (`person`, `lock`) and an eye-toggle password button (`auth-eye-btn`)
- Gradient primary button: `bg-gradient-to-r from-[#FF4D3D] to-[#FF6B3D]`, rounded-lg, shadow glow
- "Remember me" toggle switch (`auth-toggle`, 38×20px)
- Auth spinner: 18px (`auth-spinner`)
- Error banner: `auth-error` class

### 3.3 AuthLayout module (`src/components/auth/AuthLayout.tsx` — duplicated at `src/components/layout/AuthLayout.tsx`)
- Split-screen: left form panel with animated glow orbs/particles; right high-fidelity visual referencing an external Google image URL
- References CSS vars **NOT defined in global.css**: `--surface-container-lowest`, `--background`, `--primary-container`, `--secondary`, `--font-display`, `--headline-lg`, `--gutter`, `--container-max`
- Footer: `© 2024 QuizArena` (on GamingAuthLayout) vs `© 2026 QuizArena` (on LoginPage)

### 3.4 auth.css (`src/features/auth/styles/auth.css`)
- `auth-error`: `rgba(239,68,68,0.1)` bg, red border
- `auth-success`: `rgba(255,77,61,0.1)` bg, red-orange border (uses accent color for "success" — semantically confusing)
- `auth-eye-btn`, `auth-toggle` (38×20), `auth-spinner` (18px), `auth-sent-state` (72px icon), `auth-resend-btn` (h-48px)
- References font-family `'Inter'`, `'Sora'` — **neither font is imported** in `index.html` or `global.css`, so these silently fall back

**Copyright year inconsistency:** GamingAuthLayout footer says `© 2024`; LoginPage footer says `© 2026`; LandingPage footer says `© 2026 QuizArena`.

---

## 4. Color Palette

### 4.1 CSS Custom Properties (`src/styles/global.css:14-27`)

| Variable | Value | Usage |
|---|---|---|
| `--bg-base` | `#0a0a0a` | Body background |
| `--bg-surface` | `#111111` | Surface layer |
| `--bg-elevated` | `#161616` | Elevated surface |
| `--accent` | `#FF4D3D` | Primary brand red-orange |
| `--accent-hover` | `#FF6B5E` | Accent hover state |
| `--accent-dim` | `rgba(255, 77, 61, 0.12)` | Dimmed accent fill |
| `--success` | `#22C55E` | Success / correct |
| `--danger` | `#EF4444` | Danger / error |
| `--text-primary` | `#ffffff` | Primary text |
| `--text-secondary` | `rgba(255,255,255,0.72)` | Secondary text |
| `--text-muted` | `#A1A1AA` | Muted text |
| `--border` | `rgba(255,255,255,0.09)` | Border color |

### 4.2 Tailwind Extend Colors (`tailwind.config.js:7-64`)

A large Material Design 3-style token set. Notable entries:

| Token | Value |
|---|---|
| `primary` | `#FF4D3D` |
| `primary-hover` | `#FF6B5E` |
| `surface` / `background` | `#0a0a0a` |
| `surface-container-lowest` | `#050505` |
| `surface-container-low` | `#171717` |
| `surface-container` | `#141414` |
| `surface-container-high` | `#1f1f1f` |
| `surface-container-highest` | `#242424` |
| `surface-card` | `rgba(18, 18, 18, 0.78)` |
| `surface-variant` | `#232323` |
| `surface-bright` | `#2c2c2c` |
| `text-primary` | `#FFFFFF` |
| `text-secondary` | `#D4D4D4` |
| `text-muted` | `#A1A1AA` |
| `border-cyan` | `#FF4D3D` (misnamed — actually the accent red) |
| `success` | `#22C55E` |
| `error` | `#ffb4ab` |
| `error-container` | `#93000a` |
| `tertiary` | `#ffb781` |
| `secondary` | `#ffaedd` |
| `secondary-container` | `#ff36c9` (magenta) |
| `primary-container` | `#FF4D3D` |
| `on-primary` | `#ffffff` |
| `on-surface` / `on-background` | `#e5e5e5` |
| `outline` | `#8a8a8a` |
| `outline-variant` | `#4d4d4d` |

### 4.3 Inline CSS color usage

Pages embed accent colors directly as hex/rgba: `#FF4D3D`, `#FF6B3D`, `#ffb4a6`, `#d4e4fa`, `#010f1f`, `rgba(255,77,61,0.1/0.12/0.14/0.16/0.18/0.25/0.35/0.45/0.5)`, `rgba(239,68,68,0.1/0.25)`.

**Observation:** No light-mode variant exists — the app is dark-only (`index.html` has `class="dark"`, Tailwind `darkMode: 'class'`). There is no explicit color-blind accessibility consideration in the audit scope (read-only).

---

## 5. Typography

### 5.1 Imported Fonts

| Font | Weights | Source | Declared in |
|---|---|---|---|
| Space Grotesk | 500, 600, 700 | Google Fonts | `index.html`, `global.css` |
| Plus Jakarta Sans | 400, 500, 600 | Google Fonts | `index.html`, `global.css` |
| Pixelify Sans | 400, 700 | Google Fonts | `index.html`, `global.css` |
| Material Symbols Outlined | variable (100–700) | Google Fonts | `index.html`, `global.css` |

**Referenced but NOT imported:**
- `Inter`, `Sora` — referenced in `auth.css` (`auth-error`, `auth-success`, `auth-sent-title`, `auth-subtitle`, `auth-resend-btn`)
- `Inter` — imported inline in `AppShell.tsx` (not in Google Fonts)
- `Instrument Serif`, `Inter Tight` — imported in `hero-13.css` (Originkit kit, outside main flow)

### 5.2 Tailwind Font Family Tokens (`tailwind.config.js:71-86`)

| Token | Value |
|---|---|
| `display-lg`, `display-xl`, `headline-lg`, `label-md`, `headline-md`, `headline-lg-mobile`, `heading` | `Space Grotesk`, sans-serif |
| `body-lg`, `body-md`, `body` | `Plus Jakarta Sans`, sans-serif |
| `stats-number` | `Space Grotesk` |
| `instrument-serif` | `Instrument Serif`, serif |
| `tight` | `Inter Tight`, Inter, sans-serif |
| `accent` | `Pixelify Sans`, sans-serif |

### 5.3 Tailwind Font Size Tokens (`tailwind.config.js:87-97`)

| Token | Size | Line height | Weight | Letter spacing |
|---|---|---|---|---|
| `display-xl` | 56px | 1.05 | 700 | -0.02em |
| `display-lg` | 48px | 1.1 | 800 | -0.02em |
| `headline-lg` | 32px | 1.2 | 700 | — |
| `headline-md` | 24px | 1.3 | 600 | — |
| `headline-lg-mobile` | 24px | 1.2 | 700 | — |
| `body-lg` | 18px | 1.6 | 400 | — |
| `body-md` | 16px | 1.5 | 400 | — |
| `stats-number` | 20px | 1.0 | 700 | — |
| `label-md` | 14px | 1.0 | 500 | 0.05em |

### 5.4 Inline typography (observed across pages)

- `DashboardPage.module.css`: `var(--font-display)`, 36px/800 greeting, 30px/800 title
- `AnalyticsPage.module.css`: `Space Grotesk`, 30px title, 32px stat values, 10px kickers (letter-spacing 0.14–0.16em, uppercase)
- `RoomPage.module.css`: `var(--font-display)`, 28px room name, 12px room code (letter-spacing 0.1em)
- `NotFoundPage.module.css`: `var(--font-display)`, 96px error code, 24px title
- `AuthLayout.module.css`: `var(--font-display)`, 16px logo/nav
- `QuizSetsPage.tsx`: inline CSS with category gradients, 3D flip cards
- `LandingPage.tsx`: hero headings, marquee strip, neon border
- `AuthLayout.tsx` (split-screen): references `--font-display`, `--headline-lg`, `--gutter`, `--container-max` (all undefined)

**Observation:** `var(--font-display)` is used in multiple `.module.css` files but `--font-display` is **never defined** in `global.css` or any other CSS file — it silently falls back to the browser default. This is a defined-vs-used gap.

---

## 6. Spacing

### 6.1 Tailwind spacing tokens (`tailwind.config.js:98-107`)

| Token | Value |
|---|---|
| `xl` | `80px` |
| `container-max` | `1200px` |
| `lg` | `48px` |
| `sm` | `12px` |
| `md` | `24px` |
| `xs` | `4px` |
| `base` | `8px` |
| `gutter` | `24px` |

### 6.2 Observed spacing patterns

- AppLayout sidebar: padding `24px 16px`, nav gap `4px`, nav item padding `10px 12px`
- AppLayout content: `padding: 32px`
- Dashboard cards: gap `16px`, padding `24px`
- Analytics panels: `padding: 22px`, stats grid gap `14px`, stat card padding `18px`
- Auth forms: `p-9`, input `py-4`, form `space-y-5`
- LandingPage hero: large `py` sections, marquee strip
- Global: `glass-card` transition, `float` animation 4s

No explicit 8px baseline grid is enforced beyond Tailwind defaults; spacing is largely ad hoc per component.

---

## 7. Components

### 7.1 Shared UI components

| Component | Path | Variants / Notes |
|---|---|---|
| Button | `src/components/common/Button/Button.tsx` + `.module.css` | primary/secondary/ghost/danger variants; sm/md/lg sizes; loading state |
| Input | `src/components/common/Input/Input.tsx` + `.module.css` | label, error, hint |
| Spinner | `src/components/common/Spinner/Spinner.tsx` + `.module.css` | sm/md/lg sizes |
| Sidebar | `src/components/ui/sidebar.tsx` | Sidebar, SidebarBody, SidebarLink, SidebarProvider, useSidebar (motion/react) |
| NeonBorder | `src/components/ui/neon-border.tsx` | (not read — referenced in LandingPage) |
| GamingAuthLayout | `src/components/ui/GamingAuthLayout.tsx` | Shared auth wrapper with video background |
| GridLines | `src/components/landing/GridLines.tsx` | Intensity levels faint/low/medium/high; `rgba(255,77,61,...)` |
| LearningSaveNotice | `src/components/LearningSaveNotice.tsx` | Fixed bottom-center, Vietnamese text |
| AuthLayout (duplicate) | `src/components/layout/AuthLayout.tsx` + `src/components/auth/AuthLayout.tsx` | Identical content — duplicate file |

### 7.2 Button variants (from Button.tsx)

Primary uses gradient `from-[#FF4D3D] to-[#FF6B3D]`; secondary, ghost, danger variants exist. Loading state replaces label with spinner.

### 7.3 Component duplication concerns

- **AuthLayout exists twice** (identical content): `src/components/layout/AuthLayout.tsx` and `src/components/auth/AuthLayout.tsx`
- **Two layout shells**: `AppLayout.tsx` (sidebar-based, used by most pages) and `AppShell.tsx` (inline CSS, dash-root/dash-bg with Unsplash image, used by few or no pages)
- **Commented-out stubs**: `quizStore.ts`, `roomStore.ts` (Zustand), `quizApi.ts`, `errorHandler.ts`, `useDebounce.ts`, `authStore.ts` (deprecated single comment)

---

## 8. Layout

### 8.1 AppLayout (`src/components/layout/AppLayout.tsx`)

Main authenticated layout:
- **Sidebar** (desktop hover-expand + mobile drawer): Home, Dashboard, Arena, Quiz Sets, SRS, Learning Progress, AI Battle BETA, Leaderboards, Achievements, Community
- **TopBar**: search, user menu, logout
- **Content column**: `bg` radial gradient, `flex: 1`, `overflow-y: auto`, `padding: 32px`
- `AppLayout.module.css` defines `.shell` (flex, min-h-100vh), `.sidebar` (220px, sticky), `.content` (flex:1, overflow-y-auto, padding 32px)

`AppLayout.module.css` references CSS vars **NOT defined**: `--bg-secondary`, `--border`, `--radius-sm`, `--bg-card`, `--accent-dim`, `--accent`, `--text-primary`, `--text-secondary`, `--text-muted`, `--danger`, `--font-display`.

### 8.2 AppShell (`src/components/layout/AppShell.tsx`)

Alternative shell with inline CSS:
- `dash-root`, `dash-bg` (Unsplash background image), `dash-sidenav` (fixed 72px), `dash-topbar` (60px), `dash-canvas`
- Imports `'Inter'` font inline (not in Google Fonts)
- Appears largely unused by current pages

### 8.3 Route-level layout usage

| Page | Layout wrapper |
|---|---|
| LoginPage | GamingAuthLayout (portal to body) |
| Register/Forgot/Reset | GamingAuthLayout |
| HomePage | AppLayout |
| DashboardPage | standalone (max-width 860px, no AppLayout) |
| QuizSetsPage | standalone (full viewport, inline CSS) |
| QuizPlayPage | standalone (full viewport, inline CSS) |
| TestPage / ExamPage / FlashcardPage / SmartPracticePage | standalone (StudyShell + StudySidebar) |
| SrsReviewPage | AppLayout |
| LearningProgressPage | AppLayout |
| AnalyticsPage | standalone |
| ArenaPage | standalone |
| QuickMatchPage | `createPortal(document.body)` — no layout wrapper |
| AiBattlePage | `createPortal(document.body)` — no layout wrapper |
| NotFoundPage | standalone (commented out) |

**Observation:** Layout usage is inconsistent — some pages wrap in AppLayout, some are full-bleed standalone, QuickMatch and AiBattle portals to `document.body` bypassing layout entirely. There is no single source of truth for the authenticated shell.

---

## 9. Breakpoints

### 9.1 Tailwind breakpoints (default, not customized in `tailwind.config.js`)

| Breakpoint | Prefix | Min-width |
|---|---|---|
| sm | `sm:` | 640px |
| md | `md:` | 768px |
| lg | `lg:` | 1024px |
| xl | `xl:` | 1280px |
| 2xl | `2xl:` | 1536px |

### 9.2 Observed responsive behavior

- **AnalyticsPage.module.css**: `@media (max-width: 1024px)` → statsGrid/nextGrid 2-col; `@media (max-width: 768px)` → topicsGrid 1-col, calendar labels hidden; `@media (max-width: 640px)` → header column layout, statValue 26px, detailGrid 2-col, panel padding 16px. `prefers-reduced-motion` disables animations.
- **AppLayout**: Sidebar hover-expand on desktop, mobile drawer (not fully inspected).
- **QuickMatchPage**: topic grid `grid-cols-1 md:grid-cols-2 lg:grid-cols-3`; max-width containers `max-w-4xl`, `max-w-6xl`; responsive padding `px-4 sm:px-6 lg:px-8`.
- **RoomPage.module.css**: `grid-template-columns: repeat(auto-fill, minmax(260px, 1fr))` and `minmax(120px, 1fr)` for participants.
- **DashboardPage.module.css**: `grid-template-columns: repeat(3, 1fr)` for stat cards (no explicit media queries).
- **LandingPage**: responsive hero, features grid, game modes grid.

**Observation:** No formal breakpoint scale defined in Tailwind config — defaults are used. Mobile-first is stated but not systematically documented. The Analytics page has the most complete responsive treatment.

---

## 10. Route Inventory

### 10.1 Public routes (`src/router/routes.ts` + `AppRouter.tsx`)

| Route | Path | Page | Auth |
|---|---|---|---|
| ROOT | `/` | (redirect) | Public |
| LOGIN | `/login` | LoginPage | Public |
| REGISTER | `/register` | RegisterPage | Public |
| FORGOT_PASSWORD | `/forgot-password` | ForgotPasswordPage | Public |
| RESET_PASSWORD | `/reset-password` | ResetPasswordPage | Public |

### 10.2 Private routes (wrapped in `PrivateRoute`, requires `state.auth.isAuthenticated`)

| Route | Path | Page |
|---|---|---|
| HOME | `/home` | HomePage |
| DASHBOARD | `/dashboard` | DashboardPage |
| QUIZ_SETS | `/quiz-sets` | QuizSetsPage |
| QUIZ | `/quiz/:quizSetId` | QuizPlayPage |
| ARENA | `/arena` | ArenaPage |
| QUICK_MATCH | `/quick-match` | QuickMatchPage |
| AI_BATTLE | `/ai-battle` | AiBattlePage |
| ROOM_REVIEW | `/room/:roomCode/review` | AnswerReviewPage |
| ROOM | `/room/:roomCode` | RoomPage / WaitingRoom |
| FLASHCARD | `/flashcard/:quizSetId` | FlashcardPage |
| TEST | `/test/:quizSetId` | TestPage |
| SMART_PRACTICE | `/smart-practice/:quizSetId` | SmartPracticePage |
| EXAM | `/exam/:quizSetId` | ExamPage |
| ANALYTICS | `/analytics` | AnalyticsPage |
| SRS | `/srs` | SrsReviewPage |
| LEARNING_PROGRESS | `/learning-progress` | LearningProgressPage |
| DIAGNOSES | `/learning-progress/diagnoses/:diagnosisId` | LearningProgressPage (diagnosis detail) |
| NOT_FOUND | `*` | (redirects to `/`) |

**Missing:** NotFoundPage is entirely commented out (`NotFoundPage.tsx` + `.module.css` exist but are comment-blocked). Wildcard `*` redirects to `/` instead of rendering a 404.

### 10.3 Route guards

`PrivateRoute.tsx` checks `state.auth.isAuthenticated` from Redux and redirects to `/login` if not authenticated. No role-based guards observed (admin vs. regular user).

---

## 11. Learning UX

### 11.1 SRS Review (`src/pages/SrsReviewPage.tsx`)

- Wrapped in `AppLayout`
- Ratings: AGAIN ("Chưa nhớ"), HARD ("Khó"), GOOD ("Nhớ được"), EASY ("Dễ") — Vietnamese labels
- Due reviews list, pagination, history, statistics
- Idempotency key (`crypto.randomUUID()`) on review submission
- Retry-on-failure with "Gửi lại cùng lượt ôn" button
- Early-lapse handling: "Lượt ôn sớm vẫn được ghi nhận, không phạt quên thêm"
- LearningSaveNotice component (fixed bottom-center, Vietnamese)

### 11.2 Learning Progress (`src/pages/LearningProgressPage.tsx`)

- Mastery + diagnosis page with evidence/transitions
- Status filter, pagination, date formatting (`vi-VN` locale)

### 11.3 Quiz Modes

| Page | Time limit | Retry | Bookmark | Notes |
|---|---|---|---|---|
| QuizPlayPage | auto-next timer | Yes (wrong queue) | Yes | Keyboard shortcuts A–H / 1–8 |
| TestPage | 600s default | No | Yes | Phase: playing → submit-confirm → result |
| ExamPage | 2700s (45 min) | No | Yes | Expire modal |
| FlashcardPage | — | Yes (retry queue) | — | Card flip, 3D perspective |
| SmartPracticePage | — | Yes (wrong-question retry) | — | Progress-based, completion at 100% |
| SrsReviewPage | — | Yes (retry) | — | SRS ratings, due-based |

### 11.4 Multiplayer / Real-time

- **QuickMatchPage**: SignalR hub, 1v1, 7 questions, 15s each, rating expansion ±40→±80→±150, quick chat presets + emotes, rematch, recovery/reconnect, match-found sound (Web Audio oscillator), countdown 3→2→1, "GET READY!" stage, result with rating delta, XP, streaks
- **AiBattlePage**: NOVA AI opponent, material analysis (lessons/custom), KaTeX math rendering, scope editing (topic/focus areas), degraded/offline mode, answer sync fallback, result review with strong/weak areas

### 11.5 Inconsistencies in learning UX

- QuizPlayPage has keyboard shortcuts; Test/Exam/Flashcard do not appear to
- SRS uses Vietnamese labels throughout; other pages are English
- LearningSaveNotice is Vietnamese-only
- No unified "study shell" shared across Test/Exam/Flashcard/SmartPractice (each has own inline CSS)

---

## 12. Inconsistencies (read-only observations)

| # | Area | Issue | Severity |
|---|---|---|---|
| 1 | Duplicate files | `AuthLayout.tsx` exists identically at `src/components/layout/` and `src/components/auth/` | High |
| 2 | Duplicate shells | `AppLayout.tsx` (sidebar) vs `AppShell.tsx` (inline CSS, Unsplash bg) — competing layouts | High |
| 3 | Undefined CSS vars | `--font-display`, `--bg-secondary`, `--border`, `--radius-sm`, `--bg-card`, `--accent-dim`, `--surface-container-lowest`, `--background`, `--primary-container`, `--secondary`, `--headline-lg`, `--gutter`, `--container-max` referenced but never defined | High |
| 4 | Missing font imports | `Inter`, `Sora` referenced in `auth.css`; `Inter` imported inline in `AppShell.tsx`; `Instrument Serif`, `Inter Tight` in `hero-13.css` — none in Google Fonts `index.html` | Medium |
| 5 | Copyright years | `© 2024` (GamingAuthLayout) vs `© 2026` (LoginPage, LandingPage) | Low |
| 6 | Layout usage | AppLayout vs standalone vs `createPortal(document.body)` — no single authenticated shell pattern | Medium |
| 7 | NotFoundPage | Entirely commented out; wildcard routes redirect to `/` | Medium |
| 8 | Commented-out stubs | `quizStore.ts`, `roomStore.ts`, `quizApi.ts`, `errorHandler.ts`, `useDebounce.ts`, `authStore.ts` | Low |
| 9 | Styling paradigms | Tailwind + CSS Modules + inline CSS strings + CSS custom properties — 4 competing approaches | Medium |
| 10 | Auth success color | `auth-success` uses accent red (`#FF4D3D`) instead of success green — semantically confusing | Low |
| 11 | Language split | SRS/LearningSaveNotice in Vietnamese; rest of app in English | Low |
| 12 | External assets | `gallery-tunnel.tsx` uses `imagedelivery.net` URLs; `AppShell.tsx` uses Unsplash image; `AuthLayout` uses external Google image URL | Medium |
| 13 | Route guard granularity | No role-based (admin/elite) route protection despite rank badges in SideNav | Low |

---

## 13. Assets

### 13.1 Fonts (Google Fonts)
- Space Grotesk (500/600/700)
- Plus Jakarta Sans (400/500/600)
- Pixelify Sans (400/700)
- Material Symbols Outlined (variable axis)

### 13.2 Video
- `/videos/arena-bg.mp4` — GamingAuthLayout background
- `/videos/hero-bg.mp4` — LandingPage hero background

### 13.3 3D / Spline
- `@splinetool/react-spline`, `@splinetool/viewer@1.0.93`, three.js — Spline viewer script in `index.html`; 3D assets referenced (not inspected in detail)

### 13.4 Images
- `gallery-tunnel.tsx` (Originkit): default images from `imagedelivery.net` external URLs
- `AppShell.tsx`: Unsplash background image
- `AuthLayout.tsx`: external Google image URL (right panel)
- QuizPlayPage/QuizSetsPage: category gradient images (inline CSS)

### 13.5 Icons
- Lucide React (1.17.0): Troph, Zap, Flame, BookOpen, Brain, etc.
- Material Symbols Outlined: person, lock, group, quiz, timer, play_arrow, schedule, search, etc.

### 13.6 Audio
- Web Audio API oscillators (QuickMatchPage, AiBattlePage, QuizPlayPage) — match-found sound, tick, correct/wrong/final tones

---

## 14. Strengths & Weaknesses

### Strengths

1. **Coherent dark-mode token system** — single accent `#FF4D3D` used consistently across Tailwind config, CSS custom properties, and inline styles.
2. **Broad route coverage** — auth, dashboard, arena, rooms, quiz sets, play/test/exam/flashcard/smart-practice, SRS review, learning progress, analytics, AI Battle, Quick Match.
3. **Modern stack** — React 18, TypeScript, Vite, Tailwind, Redux Toolkit, Axios with token refresh, SignalR for real-time.
4. **Real-time multiplayer** — QuickMatch with SignalR, match recovery/reconnect, chat, rating system.
5. **SRS learning flow** — due reviews, ratings, idempotency keys, retry, statistics, history.
6. **AI Battle with math rendering** — KaTeX + React Markdown for LaTeX expressions, NOVA opponent, degraded offline mode.
7. **Responsive foundations** — Analytics page has thorough breakpoint handling; `prefers-reduced-motion` support.
8. **Animation polish** — Framer Motion, CSS keyframe animations (float, pulse, pulse-dot, marquee, glow), glassmorphism, film-grain overlay.

### Weaknesses

1. **Layout fragmentation** — AppLayout vs AppShell vs standalone vs `document.body` portals; no single authenticated shell.
2. **Duplicate AuthLayout** — identical file in two locations.
3. **Undefined CSS variables** — `--font-display` and others referenced but never defined; silent fallback to browser defaults.
4. **Missing font imports** — `Inter`, `Sora` referenced in auth.css but not imported.
5. **Four competing styling paradigms** — Tailwind, CSS Modules, inline CSS strings, CSS custom properties.
6. **Commented-out code** — NotFoundPage, quizStore, roomStore, quizApi, errorHandler, useDebounce, authStore.
7. **Inconsistent auth footer years** — 2024 vs 2026.
8. **No 404 page** — wildcard redirects to root.
9. **External asset dependencies** — imagedelivery.net, Unsplash, external Google image URL — availability outside project control.
10. **Language inconsistency** — Vietnamese in SRS/LearningSaveNotice, English elsewhere.

---

## 15. Protection Boundaries

| File | Protection | Reason |
|---|---|---|
| `src/router/PrivateRoute.tsx` | Auth gate | Checks `state.auth.isAuthenticated`; redirects to `/login` |
| `src/api/axiosClient.ts` | Token handling | Bearer token from `localStorage`; 401 refresh-token interceptor |
| `src/store/authSlice.ts` | Auth state | `loginThunk`, `logout`, `clearError`, `setCredentials` |
| `src/hooks/useAuth.ts` | Auth hook | Redux-based `useAuth` |
| QuizSetsPage approve/reject | Admin actions | Category/question approve/reject via API (role not enforced client-side) |
| SRS review endpoint | Auth required | `learningApi.review` requires authenticated session |

**Gaps:**
- No role-based route protection (admin vs. regular user) despite SideNav showing "admin/elite rank" badges.
- Client-side auth only — no server-side route protection observed (read-only, backend not audited).
- Token stored in `localStorage` (XSS exposure).

---

## 16. Design Tokens (JSON)

```json
{
  "name": "QuizArena Design Tokens",
  "version": "1.0.0",
  "base": "dark",
  "colors": {
    "primary": "#FF4D3D",
    "primaryHover": "#FF6B5E",
    "accent": "#FF4D3D",
    "accentHover": "#FF6B5E",
    "accentDim": "rgba(255, 77, 61, 0.12)",
    "background": "#0a0a0a",
    "surface": "#111111",
    "surfaceElevated": "#161616",
    "surfaceCard": "rgba(18, 18, 18, 0.78)",
    "surfaceLowest": "#050505",
    "surfaceLow": "#171717",
    "surfaceContainer": "#141414",
    "surfaceHigh": "#1f1f1f",
    "surfaceHighest": "#242424",
    "surfaceVariant": "#232323",
    "surfaceBright": "#2c2c2c",
    "textPrimary": "#FFFFFF",
    "textSecondary": "rgba(255, 255, 255, 0.72)",
    "textMuted": "#A1A1AA",
    "success": "#22C55E",
    "danger": "#EF4444",
    "error": "#ffb4ab",
    "errorContainer": "#93000a",
    "border": "rgba(255, 255, 255, 0.09)",
    "outline": "#8a8a8a",
    "outlineVariant": "#4d4d4d",
    "tertiary": "#ffb781",
    "secondary": "#ffaedd",
    "secondaryContainer": "#ff36c9",
    "primaryContainer": "#FF4D3D",
    "onPrimary": "#FFFFFF",
    "onSurface": "#e5e5e5",
    "onBackground": "#e5e5e5"
  },
  "typography": {
    "fontFamilies": {
      "display": "Space Grotesk",
      "body": "Plus Jakarta Sans",
      "accent": "Pixelify Sans",
      "icons": "Material Symbols Outlined",
      "referencedButNotImported": ["Inter", "Sora", "Instrument Serif", "Inter Tight"]
    },
    "fontSizes": {
      "displayXL": "56px",
      "displayLG": "48px",
      "headlineLG": "32px",
      "headlineMD": "24px",
      "headlineLGMobile": "24px",
      "bodyLG": "18px",
      "bodyMD": "16px",
      "statsNumber": "20px",
      "labelMD": "14px"
    },
    "fontWeights": {
      "regular": 400,
      "medium": 500,
      "semibold": 600,
      "bold": 700,
      "extrabold": 800
    },
    "lineHeights": {
      "tight": 1.05,
      "normal": 1.2,
      "relaxed": 1.5,
      "loose": 1.6
    },
    "letterSpacings": {
      "tight": "-0.02em",
      "wide": "0.05em",
      "wider": "0.14em",
      "widest": "0.16em"
    }
  },
  "spacing": {
    "xs": "4px",
    "base": "8px",
    "sm": "12px",
    "md": "24px",
    "gutter": "24px",
    "lg": "48px",
    "xl": "80px",
    "containerMax": "1200px"
  },
  "borderRadius": {
    "default": "0.25rem",
    "lg": "0.5rem",
    "xl": "0.75rem",
    "full": "9999px"
  },
  "borders": {
    "default": "1px solid rgba(255, 255, 255, 0.09)",
    "accent": "1px solid #FF4D3D",
    "focus": "2px solid #FF4D3D"
  },
  "shadows": {
    "glassHover": "0 8px 30px rgba(255, 77, 61, 0.08)",
    "glowButton": "0 0 18px rgba(255, 77, 61, 0.45)",
    "statCardHover": "0 10px 30px rgba(0, 0, 0, 0.35), 0 0 24px rgba(255, 77, 61, 0.08)",
    "chartTooltip": "0 12px 28px rgba(0, 0, 0, 0.5), 0 0 16px rgba(255, 77, 61, 0.1)"
  },
  "breakpoints": {
    "sm": "640px",
    "md": "768px",
    "lg": "1024px",
    "xl": "1280px",
    "2xl": "1536px"
  },
  "containers": {
    "maxWidth": "1200px",
    "sidebarWidthDesktop": "220px",
    "sidebarWidthMobile": "drawer",
    "topbarHeight": "60px",
    "contentPadding": "32px"
  },
  "componentSizes": {
    "buttonHeight": "52px",
    "inputHeight": "52px",
    "inputBorderRadius": "14px",
    "spinnerSize": "18px",
    "toggleSize": "38x20px",
    "avatarSize": "32px",
    "sentStateIcon": "72px",
    "resendButtonHeight": "48px",
    "sidebarNavItemPadding": "10px 12px",
    "panelPadding": "22px",
    "statCardPadding": "18px",
    "statCardBorderRadius": "16px"
  },
  "animations": {
    "float": "4s ease-in-out infinite",
    "pulse": "2s infinite",
    "marqueeScroll": "32s linear infinite",
    "authOrb": "6s",
    "fadeUp": "0.3s ease",
    "reducedMotion": "prefers-reduced-motion: reduce"
  }
}
```

---

## 17. Protected Files

The following files are **read-only** and must NOT be modified under this audit's constraints:

| File | Reason |
|---|---|
| All `src/**/*.ts`, `src/**/*.tsx` | Read-only constraint — no source modifications |
| All `src/**/*.css`, `src/**/*.module.css` | Read-only constraint — no design token changes |
| `tailwind.config.js` | Read-only — no design token changes |
| `global.css` | Read-only — no CSS custom property changes |
| `index.html` | Read-only — no font/asset changes |
| `vite.config.ts` | Read-only |
| `package.json` | Read-only |

**Do not:** select new colors, typography, layout, or implement any redesign. This is strictly a read-only audit.

---

## 18. Conclusions & Recommendations

### Immediate (no design change, just cleanup)

1. **Remove or consolidate the duplicate `AuthLayout.tsx`** — keep one canonical location.
2. **Define missing CSS custom properties** (`--font-display`, `--bg-secondary`, `--border`, `--radius-sm`, `--bg-card`) or remove references to them.
3. **Import missing fonts** (`Inter`, `Sora`) or update `auth.css` to use imported families.
4. **Uncomment or remove `NotFoundPage.tsx`** — wildcard should render a real 404, not redirect to `/`.
5. **Align copyright year** across GamingAuthLayout (2024) and LoginPage/LandingPage (2026).
6. **Remove commented-out stubs** (`quizStore.ts`, `roomStore.ts`, `quizApi.ts`, `errorHandler.ts`, `useDebounce.ts`, `authStore.ts`) or restore them.

### Medium-term (architectural)

7. **Consolidate layout shells** — choose `AppLayout` as the single authenticated shell; migrate portal-based pages (QuickMatch, AiBattle) into it.
8. **Unify styling paradigm** — prefer Tailwind + CSS Modules; reduce inline CSS strings in `QuizPlayPage.tsx`, `QuizSetsPage.tsx`, `AnalyticsPage.tsx`.
9. **Add role-based route guards** — admin/elite routes if such roles exist in the backend.
10. **Document the breakpoint scale** explicitly in `tailwind.config.js` rather than relying on defaults.

### Out of scope (read-only audit)

- No new color palette, typography, or layout selection.
- No redesign implementation.
- No source modifications, builds, tests, or server starts.

---

**End of audit.**