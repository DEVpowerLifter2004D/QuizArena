# Phase 3: authenticated Home and floating dock

Source implementation handoff: 2026-12-14 (Asia/Saigon). Working branch at start: `feature/learning-consistency-srs-integration`, commit `42739d0e3292897e54391e65cc54176e1d01308f`.

Changes in this phase are confined to `frontend/`. Backend, migrations, legacy frontend, approved HTML source and external artwork directories were read-only references. No dependency installation, server, build, typecheck, lint, test, database command, migration, commit, push or deployment was executed.

## Implemented composition and identity

- `/home` renders WelcomeBanner, four LearningOverview cards, Your Next Move, Learning Journey and Needs Attention. It has no sidebar. `/dashboard` is an authenticated compatibility redirect to `/home`.
- Persistent nested AppLayout contains TopHeader, main Outlet, account disclosure, quiz-search dialog and FloatingBottomDock. Future workspace routes share this parent; changing the outlet does not remount the dock.
- The existing cream/paper/ink/coral design tokens and Bricolage Grotesque/Space Mono font definitions are reused without changes. Dashboard CSS is scoped through modules, with role-based 14–20px information surfaces, restrained borders and hard shadows only for emphasis. No global landing/auth style was replaced.
- Artwork: existing `/assets/quizzy.webp` through the shared Mascot, and the existing official `NAVICON` through BrandLogo. Quizzy was inspected as a flattened image; only whole-character motion is applied. No replacement artwork, external runtime asset path or legacy frontend dependency was added.
- Motion includes a short welcome entrance, initial statistic stagger, counters only after real values arrive, whole-mascot bob/rotation and shadow, speech entrance, tactile action rows and actual-data chart bar entrance. Reduced motion removes decorative motion and sets dock transition duration to zero while retaining its interaction logic.
- Desktop uses four statistics and a two-column workspace; sufficiently wide screens place Journey and Attention side by side. Tablet uses two-by-two statistics and adjusted panels; mobile stacks the main workspace and retains six dock items with touch targets, safe-area offsets and bottom content clearance. Breakpoints cover approximately 360px and above.

## Actual data sources

All requests use the existing `httpClient`, token getter, credentials and unauthorized-session event. No refresh endpoint or competing auth interceptor was invented; the current backend has no refresh-token endpoint.

| Display | Actual endpoint / field | Meaning and limits |
|---|---|---|
| Current identity and avatar | Existing Redux auth session from login/OAuth profile/restoration | Actual username/avatar; initials derive from that username, with a failed-avatar fallback. |
| Due Reviews | `GET /api/srs/statistics`, `totalDue` | Server-approved questions whose schedule is due. Future reviews are not included or calculated by the client. |
| Learning Progress | `GET /api/Mastery`, full list filtered by `seenCount > 0` | Count of concepts with evidence, not an invented overall mastery percentage or mastered threshold. |
| Study Sessions | **No supported count/read endpoint found** | Displays an explicit unavailable dash. Supporting study minutes come from analytics; minutes or matches are never relabeled as session counts. `StudySessionsController` exposes finish POST only; `/User/me/history` is Result/game history, not a completed-study-session count. |
| Answer Accuracy | `GET /api/analytics?range=7d&mode=ALL`, overview objective accuracy/accuracy | Shown only with objective graded answers. Zero accuracy is valid when answers exist; no evidence is a no-data state. Existing canonical backend aggregation is used, not averages of pages. |
| Learning Journey | Same analytics request, `performance[].date/questions` | The server's seven UTC days. Canonical first attempts for solo objective modes and recorded graded answers for supported battle modes. No random values, invented dates or historical zero-fill is generated. Empty history shows text rather than a fabricated chart. |
| Practice suggestions | `GET /api/Recommendations/weak-concepts` | Uses the backend's existing evidence/sample criteria. Full-list count and up to three actual concept scores are shown; no new frontend weakness threshold is introduced. |
| Active diagnoses | `GET /api/misconceptions?status=ACTIVE&page=1&pageSize=3` | Exact server `totalCount` and a labeled sample of returned concepts. A wrong answer is not assumed to be a misconception. |
| Verification diagnoses | Same endpoint with `status=VERIFYING` | Actual diagnosis state, kept separate from mastery and permanent retention. |
| Quiz search | `GET /api/QuizSets/public`, on opening search | Filters the real returned public titles/creators locally. Shows at most 30 matching records with an explicit limit. It does not pretend a server keyword-search or learning page exists. |

Analytics supplies accuracy and activity in one request; SRS statistics are shared across widgets. In-flight requests are deduplicated. There is no global resolved-data cache. Account/token changes and logout abort and clear pending requests; hooks ignore stale responses and hide previous-owner data immediately. Independent resources have separate loading, error, retry, empty and success states. Unsupported session counts remain distinct from confirmed zero.

`totalMastered=null` and `masteryCriterion="NOT_DEFINED"` remain backend facts; no client mastery aggregation or SM-2 business logic was added.

## Auth and future destinations

`POST_AUTH_REDIRECT` is now `/home`, so existing login and GuestGuard use Home by default. OAuth stores a validated return path before leaving and consumes it after successful callback; fallback is Home. Return paths reject external origins, control/backslash paths and normalized/encoded auth-route loops. AuthGuard preserves pathname, query and hash.

The existing session restoration is synchronous: authSlice reads/validates persisted token/user before creating the store's initial state. AuthGuard therefore does not act on an intermediate unresolved authentication value. The existing 401 watcher and real logout mechanism remain in use; logout returns to `/`.

The public Landing Page stays at `/`. Its only integration changes are an authenticated “Go to Dashboard” action and routing existing authenticated entry actions to Home. Its approved sections, artwork, fonts, tokens and styling remain unchanged.

Central navigation defines `/home`, `/learn`, `/review`, `/battle`, `/progress`, `/profile`. The latter five render one reusable availability notice with a Home link. They are **not individual feature implementations**. The dock can navigate there, show the correct active route, remain mounted/open and explicitly communicate that the workspace is coming later. Account Profile/Settings are likewise marked unavailable rather than pretending to perform account management.

There is no supported notification inbox API, so no bell/count is fabricated. No supported session continuation/recovery API was found; the welcome CTA opens real public-quiz discovery instead of claiming a resumable session. No individual Learn, Review, Battle, Progress or Profile functionality has been started.

## Floating dock behavior

`useAutoHideDock` owns `collapsed`, `opening`, `expanded`, `waiting-to-hide`, `closing` states and one inactivity timeout of **6000 ms**. State is local to persistent AppLayout, independent of route location.

- Initially only the 68×44px chevron trigger is interactive. Hidden links have tabIndex -1 and the hidden dock is aria-hidden/click-through.
- Desktop pointer entry over the trigger/whole region opens automatically. The stable region bridges handle and expanded dock. Pointer presence cancels timeout; leaving the entire region starts a new full six seconds.
- Every navigation click resets inactivity without closing. NavLink updates the route/active state while the same AppLayout and dock stay mounted.
- Outside content clicks do not reset an existing pointer-leave timeout. Transitioning away from genuine keyboard focus starts the full timeout; a mouse/touch click's lingering DOM focus does not hold the dock open forever.
- Keyboard Enter/Space opens the trigger and moves focus to Home. Focus within the dock prevents hiding. Tab-out starts inactivity; Escape explicitly closes and returns focus to the trigger after closing.
- Touch down cancels inactivity; touch end/click starts a fresh six seconds. Mobile does not rely on simulated hover. Pointer-up/cancel cleanup also covers an interaction ending outside the region.
- Opening is 350ms and closing 400ms. The handle reappears after closing completes. Re-entry reverses closing. Reduced-motion transitions complete without depending on CSS transition timers. All listeners/timeouts are cleaned up on unmount.

Source was inspected against these scenarios; runtime timing/focus/visual behavior has not been executed or certified.

## Source-level review and limits

Imports/exports, route nesting, actual DTO field names, optional avatar sources, CSS scope, responsive mascot sizing, request ownership and timer cleanup were inspected. Existing TypeScript option typo `noFallthroughCaseInSwitch` was corrected to `noFallthroughCasesInSwitch`; strictness was not weakened. No dependencies or lockfile were changed.

Scope verification against the start-of-phase SHA-256 inventory found no changes in the 639 tracked files outside `frontend/`. Inside the official frontend: 25 files added (24 source files and this report), 10 existing files modified, 99 existing files unchanged, and no files deleted. Existing brand assets, font/token styles and authentication styles are unchanged. This is file/source inspection, not build or runtime validation.

The `anti-ai-slop-ui` workflow was applied: Playful Consumer App direction, task-specific learning workspace composition, inherited tokens, restrained feedback/motion and accessibility review. Provisional **source-level** design review: AI Slop 1/10, Distinctiveness 8/10. These are design judgments, not rendered visual or accessibility test results. No screenshot, pixel-perfect comparison or runtime performance claim is made.

Remaining limits: study-session totals and true continuation cannot be integrated without an existing backend read contract; they are not guessed. Feature destinations and account management beyond logout await their later phases. Actual browser layout, OAuth, network failures and six-second focus/pointer behavior require owner verification. The source was not compiled or run.

## Owner commands (not executed)

Use the official frontend only. The API origin comes from existing `VITE_API_BASE_URL`; `.env.example` and the default use `http://localhost:5034`. Keep the owner's existing local environment/configuration; do not overwrite it. Run against the already approved local backend, not production.

```powershell
Set-Location D:\QuizArenaProject\frontend
npm ci
npm run typecheck
npm run build
npm run dev -- --host 127.0.0.1
```

Open the Vite URL printed by the final command. The package has no test script; no test command is invented. No backend/database/migration command is needed or supplied for this phase.

### Manual acceptance checks

1. Visit `/home` while signed out; sign in and confirm Home/validated return path. Reload an authenticated Home without an auth redirect loop. Check enabled OAuth callback and public Landing entry/logout.
2. Confirm genuine empty states for a new/no-evidence account, real values for an active account, 0% only when there are graded incorrect answers, and unsupported session totals. Fail one API request and retry it while other sections remain available.
3. Check the seven UTC-day chart against the API, its actual-value tooltips, focus states and accessible table. Inspect sample/total diagnosis counts and backend-supplied weak concepts without a frontend threshold.
4. Open search, filter actual public quizzes, test empty/error/retry and keyboard/Escape focus return. Check actual account initials/avatar fallback and logout clearing dashboard data; no fake notifications should appear.
5. Fresh workspace entry: only chevron. Hover it: dock opens. Keep the pointer anywhere within dock for over six seconds: it stays open.
6. Leave for three seconds, return, then leave again: a new full six seconds. During an outside wait, clicking main content must not restart the countdown. Fade starts only after the full inactivity period.
7. Click several workspace destinations consecutively: dock stays open, route/active state updates, later-phase notices are explicit. Return Home without remounting/collapsing the dock.
8. Tab to the trigger; Enter/Space opens; focus within dock prevents hiding; Tab-out starts the wait; Escape closes and returns focus. Collapsed links must not remain in the tab order.
9. Touch browser: tap trigger, tap several items, verify full timeout reset after each touch. Return while closing and check reversal. Verify reduced motion still retains all interactions/timeouts.
10. Inspect 360px, tablet and desktop widths, notched safe areas, readable chart/labels, no horizontal overflow, and bottom controls remaining reachable. Recheck approved Landing/Auth appearance.

## Status

AppLayout: COMPLETED
Home Dashboard: COMPLETED
Floating Bottom Dock: COMPLETED
Dashboard API integration: PARTIAL — all available sources connected; completed study-session count/continuation read APIs unavailable.
Authentication integration: COMPLETED
Runtime verification: PENDING PROJECT OWNER
Build and tests: NOT EXECUTED
Backend modifications: NONE (Phase 3)
Database modifications: NONE
Legacy frontend modifications: NONE (Phase 3)
Learn / Review / Battle / Progress / Profile feature pages: NOT STARTED

## File inventory

New source:

- `src/layouts/AppLayout/`: AppLayout.tsx, AppLayout.module.css, TopHeader.tsx, AccountMenu.tsx, FloatingBottomDock.tsx, DockItem.tsx, navigation.ts, useAutoHideDock.ts, WorkspaceContext.ts, QuizSearchDialog.tsx, UnavailableDestination.tsx.
- `src/features/dashboard/api/dashboard.api.ts`, `hooks/useDashboardData.ts`, `types/dashboard.types.ts`, `pages/DashboardPage.tsx`, `styles/Dashboard.module.css`.
- `src/features/dashboard/components/`: WelcomeBanner.tsx, LearningOverview.tsx, OverviewStatCard.tsx, NextMoveSection.tsx, LearningJourneyChart.tsx, NeedsAttention.tsx, DashboardStates.tsx.
- `src/shared/components/ui/WorkspaceIcon.tsx` and this handoff document.

Modified existing files:

- `src/app/router.tsx`, `src/app/providers.tsx`, `src/app/guards/AuthGuard.tsx`.
- `src/features/auth/data/authDestination.ts`, `src/features/auth/components/SocialLoginButtons.tsx`, `src/features/auth/pages/OAuthCallbackPage.tsx`, `src/shared/auth/safeRedirect.ts`.
- `src/features/landing/components/LandingHeader.tsx`, `src/features/landing/pages/LandingPage.tsx` (entry integration only).
- `tsconfig.json` (correct spelling of the existing strict switch option).
