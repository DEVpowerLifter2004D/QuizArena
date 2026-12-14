# QuizArena Frontend

React + TypeScript + Vite front end for QuizArena. It contains the approved
Landing Page and the complete Authentication module, sharing one design system
and one API client.

## Tech stack

- React 18
- TypeScript (strict)
- Vite 5
- React Router 6
- Redux Toolkit + React Redux
- Axios
- Framer Motion
- Tailwind CSS (available, not required by the auth screens)

## Getting started

```powershell
cd D:\QuizArenaProject\frontend
npm install
copy .env.example .env
npm run dev
```

The development server runs on `http://localhost:5173`.

Node 20.11+ is required: `vite.config.ts` uses `import.meta.dirname` for the
`@` path alias.

`npm install` is required because the authentication module adds
`@reduxjs/toolkit`, `react-redux` and `axios` to `package.json`.

## Environment

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:5034` | Backend API origin, no trailing slash |
| `VITE_AUTH_GOOGLE_ENABLED` | `false` | Renders the Google button only when `true` |
| `VITE_AUTH_FACEBOOK_ENABLED` | `false` | Renders the Facebook button only when `true` |

The backend CORS policy and `FrontendUrl` default assume
`http://localhost:5173`. OAuth buttons are hidden by default because the
repository does not contain Google/Facebook credentials; enable a flag only
after the backend `Authentication:Google` / `Authentication:Facebook`
credentials are configured.

## Routes

| Route | Description |
| --- | --- |
| `/` | Approved Landing Page, now session-aware |
| `/login` | Username + password sign-in |
| `/register` | Two-step registration: Gmail OTP, then account details |
| `/forgot-password` | Sends a password-reset link |
| `/reset-password?token=…` | Sets a new password from the emailed link |
| `/auth-callback` | OAuth callback used by the backend redirect |
| `/auth/callback` | Alias that preserves the callback query string |
| `/logout` | Clears the local session and returns to the Landing Page |
| `/verify-email` | Redirects to `/register`; the backend has no standalone verification page |

## Backend contract used

| Method | Endpoint |
| --- | --- |
| `POST` | `/User/send-verification` |
| `POST` | `/User/register` |
| `POST` | `/User/login` |
| `POST` | `/User/forgot-password` |
| `POST` | `/User/reset-password-token` |
| `POST` | `/User/logout` |
| `GET` | `/User/me/profile` |
| `GET` | `/api/auth/google`, `/api/auth/facebook` |

The client mirrors the backend rules: username 3–50 characters
(letters/numbers/underscore), Gmail-only email for registration and recovery,
password 8+ with upper/lower/digit, six-digit OTP, and a matching confirmation
field. Login uses a username, not an email address.

The password-reset email link points at the backend, which validates the token
and redirects to `/reset-password?token=…`. The JWT is stored in
`localStorage` with a user snapshot, expiry is checked on load, and a `401`
from a non-auth endpoint clears the session. There is no refresh endpoint in
the backend, so the client does not attempt token refresh.

## Project structure

```
frontend/
├── public/assets/auth/     # Approved login/register/forgot/reset artwork
├── src/
│   ├── app/                # Providers, store wiring, router, guards
│   ├── features/auth/      # API, store, pages, components, validation, styles
│   ├── features/landing/   # Approved Landing Page
│   ├── layouts/            # AuthLayout
│   ├── shared/             # HTTP client, tokens, redirects, shared UI
│   ├── styles/             # Design tokens, typography, animations, global CSS
│   └── main.tsx
├── .env.example
├── package.json
└── vite.config.ts
```

## Manual verification checklist

1. Run the backend on `http://localhost:5034` and the frontend on
   `http://localhost:5173`.
2. Landing Page CTAs open `/login` and `/register`; the page visuals are
   unchanged.
3. Register with a Gmail address: receive the OTP, complete the details step,
   and confirm the redirect to `/login` with a success notice.
4. Sign in with the new username and password; the header shows the username
   and a Sign out action.
5. Reload: the session survives until the JWT expires. Sign out clears it.
6. Request a reset link, open the emailed link, set a new password, and sign in
   with it. Reusing the same link shows the expired-link state.
7. `/verify-email` redirects to `/register`.
8. With OAuth flags disabled, no social buttons are rendered. Enable a flag
   only when the matching backend credentials exist.
9. Resize to mobile widths: the auth cards stack above the illustration, the
   menu toggles, and no horizontal scrolling appears.

## Notes and known constraints

- Phase 1 Landing Page visuals and design tokens are preserved.
- Dashboard and other application modules are not implemented. `AuthGuard`
  exists and is ready for the first protected route, but no route uses it yet.
- The backend service throws plain exceptions for business-rule failures
  (wrong credentials, duplicate account, bad OTP, invalid reset token); its
  error handler maps those to a generic `500`. The UI therefore uses
  context-specific fallbacks for those cases. Format validation still returns
  proper `400` validation errors.
- OAuth providers require backend credentials that are not present in the
  repository. The frontend support is env-gated and hidden by default.
- Runtime verification (install, dev server, build, typecheck) is still
  required by the project owner.
