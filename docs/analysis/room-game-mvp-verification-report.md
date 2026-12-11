# QuizArena Room Game MVP — Verification Report

Date: 2026-11-02
Branch: `fix/update-model` (uncommitted)
Scope: Realtime room match MVP per `docs/analysis/room-game-business-rules-and-technical-design.md`

## 1. Executive summary

The room-game MVP is implemented and verified on a single backend instance plus a real browser client.

| Verification type | Result |
|---|---|
| Backend unit/integration tests | **331 passed, 0 failed** |
| Frontend component tests (Vitest/RTL) | **6 passed, 0 failed** |
| TypeScript type-check | **Pass** (`tsc --noEmit`, exit 0) |
| Production build | **Pass** (`vite build`, exit 0) |
| Two-browser E2E (Playwright, Chrome headless) | **63 checks, 0 failed** |
| Live backend restart recovery | **Pass** (DB + API inspected) |
| Persisted scoring formula audit | **Pass** (10/10 answer rows match formula) |
| Timeout/NoAnswer persistence | **Pass** (10 explicit `Timeout` rows) |
| EF pending model changes | **None** |

No production migration, commit, push, destructive Git command, or QuickMatch change was made.

## 2. Environment and artifacts

- Backend: `http://localhost:5034` (ASP.NET Core 8, local SQL Server `QuizArenaDb`).
- Frontend: Vite dev server `http://127.0.0.1:5173`.
- Browser: Google Chrome via `playwright-core`, headless, two independent browser contexts.
- Test accounts: `smokeuser` (id 24, host), `duychotim` (id 9, guest).
- E2E log: `quiz-app-frontend/quiz-app/_e2e-run.log`
- E2E JSON: `quiz-app-frontend/quiz-app/_e2e-artifacts/e2e-results.json`
- Screenshots: `quiz-app-frontend/quiz-app/_e2e-artifacts/*.png` (14 files)
- Restart evidence: `_recovery-ids.json`, `_recovery-verify.json`, `backend-recovery.log`, `backend-second-recovery.log`
- E2E harness: `quiz-app-frontend/quiz-app/_qa_room_e2e.mjs`

## 3. Delivered behavior (verified)

- Server-authoritative room gameplay with frozen question/option snapshots.
- Room scoring exactly `(int)(1000 * ratio²)`, `ratio = clamp(remainingMs / timePerQuestionMs, 0, 1)`, using server receipt time only.
- REST `POST /Rooms/{roomId}/answers` and SignalR `SubmitAnswer` share one service path; duplicate submission is idempotent.
- 500 ms submission grace; auto reveal after 3000 ms; server auto-advance/finish.
- 50:50: one charge per match, exactly two wrong options removed, correct option never removed, eliminated keys private to caller, no charge when fewer than two wrong options exist.
- Double Points: one charge per match, applies to the **next** question, doubles correct answers only, rejected without consuming after the current answer, allowed on the final question with `targetQuestionId = null` and no multiplier.
- Disconnect: `Reconnecting` immediately, then `Offline` after 15 s; no forfeit/removal; reconnect restores question/score/power-up state; all-disconnect matches finish server-side.
- Backend restart: active matches become `Aborted` with reason `Server_Restart_Interruption` and `AbortedAt`; no ranking/reward/refund; recovery is idempotent.
- Finish is Admin/emergency only; hosts are rejected.
- Answer review is blocked during an active match and available afterwards.
- Points/correctness are hidden from snapshots before Reveal; leaderboard/rank appear at Reveal.
- QuickMatch code was not modified.

## 4. Verification by type

### 4.1 Backend unit/integration tests

Command:

```powershell
dotnet test QuizArena.Tests\QuizArena.Tests.csproj --nologo
```

Result:

```text
Passed! - Failed: 0, Passed: 331, Skipped: 0, Total: 331, Duration: 1 m 12 s
```

Room-specific coverage in `QuizArena.Tests/RoomGameTests.cs` (22 test methods) includes:

- frozen question order and persisted content/options;
- 500 ms grace boundary (parameterized accept/reject);
- duplicate submission and unknown option rejection;
- pre-reveal privacy of correctness/points;
- 50:50 two eliminations, caller-only privacy, insufficient-wrong-options no-consume;
- Double Points next-question behavior and final-question no-multiplier;
- Double Points rejected after submit without consuming;
- explicit Timeout rows and automatic reveal/advance/finish;
- reconnect `Reconnecting` → `Offline` and original deadline restoration;
- non-member snapshot rejection and non-host start rejection;
- startup recovery aborts only Active matches and is idempotent;
- idempotent force finish and single `QuestionAdvanced` broadcast;
- submission tracker drain behavior.

The remainder of the suite covers existing QuickMatch and platform behavior, providing regression coverage.

### 4.2 Frontend component tests

Command:

```powershell
npm run test
```

Result:

```text
Test Files  1 passed (1)
Tests       6 passed (6)
```

`GameplayRoom.test.tsx` covers server-driven rendering, snapshot/event handling, power-up state, reveal data, and aborted/unavailable states.

### 4.3 Static checks and build

```powershell
npx tsc --noEmit     # exit 0
npm run build        # exit 0, built in 12.43 s
```

`dotnet ef migrations has-pending-model-changes`:

```text
No changes have been made to the model since the last migration.
EXIT=0
```

### 4.4 Two-browser E2E

Command:

```powershell
node _qa_room_e2e.mjs
```

Result:

```text
=== Match 1 (room 79 / HKZYSVJP) ===
...
=== Match 2 (disconnect / reconnect / all-disconnect) ===
...
=== SUMMARY: 63 checks, 0 failed ===
```

Match 1 room 79, match `91cc34de-7b82-4196-9db7-0bdffacba4c4`, quiz set 6, frozen question IDs 13–17, correct keys `A,B,C,D,A`.

Verified in Match 1:

- both clients enter the waiting room and transition to gameplay;
- frozen order matches approved questions ordered by Id;
- host `POST /finish` rejected (409);
- answer review rejected during the match, allowed after;
- 50:50 removes exactly two options, never the correct option, private to caller, UI shows removed keys;
- pending points hidden before Reveal for both the personal score and answer payload;
- REST duplicate answer is idempotent (`accepted=true, duplicate=true`);
- Reveal publishes correctness/points and a correctly ranked leaderboard;
- Double Points armed on Q2 targets Q3; Q3 host score `1954` (> 1000 base max) while guest `924`;
- final-question warning appears; Cancel does not consume the charge; Confirm consumes it with `used=true, targetQuestionId=null, isFinalQuestion=true`; final answer remains unmultiplied (`828`);
- automatic finish, persisted results (one row per player, ranks 1/2, accuracy 0..1), final scores match last snapshot;
- post-match review exposes all five questions and correct keys.

Verified in Match 2 (room 80, match `32691df7-dacf-4bd2-bc96-5463242105a2`):

- disconnect marks the player `Reconnecting` immediately;
- after the 15 s grace the player becomes `Offline` with no forfeit/removal;
- the match keeps advancing while a player is offline;
- reconnect returns the same live question, `Online` status, and server score/power-up state;
- with every client disconnected the server still finishes the match and persists results;
- no uncaught page errors or console errors during the run.

Screenshots cover waiting room, 50:50, final-question warning, per-question pre-reveal/reveal, results, and reconnect.

### 4.5 Live backend restart recovery

Procedure:

1. Created room 81 (`C6DKP2FP`), joined two players, started match `aea549ac-5638-42aa-bf63-d9125e76e364`.
2. Killed the backend process listening on port 5034.
3. Restarted the backend.
4. Queried the API and database.
5. Restarted the backend a second time to check idempotency.

First restart log:

```text
Room match recovery aborted 1 active match(es) with reason Server_Restart_Interruption.
```

Database after recovery:

```text
RoomMatches: AEA549AC-... | Aborted | Server_Restart_Interruption | AbortedAt 2026-11-02 16:38:08.6255037
Rooms:      81 | C6DKP2FP | Aborted | EndedAt 2026-11-02 16:38:08.6255037
```

API response (`GET /Rooms/81/game-state`):

```json
{
  "phase": "Aborted",
  "match": {
    "matchId": "aea549ac-5638-42aa-bf63-d9125e76e364",
    "status": "Aborted",
    "abortedAt": "2026-11-02T16:38:08.6255037",
    "abortReason": "Server_Restart_Interruption"
  },
  "message": "Trận đấu bị gián đoạn do sự cố kết nối máy chủ."
}
```

`GET /Rooms/81/results` returned 0 rows: no ranking/reward was produced.

Second restart: no recovery warning was emitted (`AbortActiveMatchesAsync` returned 0), and the existing `AbortedAt` value was unchanged. This confirms idempotent recovery.

Note: the expected `409 MatchStateUnavailable` was not returned after restart because recovery had already committed `Aborted`; the spec (§8.2) requires reading persisted state and returning the Aborted snapshot in that case. `MatchStateUnavailable` remains the contract for “DB Active but no in-memory state”, which is not reachable after startup recovery; it is implemented and handled by the client but was **not directly exercised live**.

### 4.6 Persisted scoring formula audit

Match `91cc34de-7b82-4196-9db7-0bdffacba4c4`, `TimePerQuestion = 10 s (10000 ms)`.

For each row, `BaseAtRt` is `(int)(1000 * ((10000 - ResponseTimeMs) / 10000)²)`. Stored points match `BaseAtRt` or `BaseAtRtPlus1` because `ResponseTimeMs` is truncated to an integer while the server scores with the precise receipt timestamp.

| Q | User | Stored | ResponseMs | BaseAtRt | BaseAtRt+1 | Interpretation |
|---|---|---|---|---|---|---|
| 0 | 9 | 707 | 1586 | 707 | 707 | normal |
| 0 | 24 | 768 | 1233 | 768 | 768 | normal |
| 1 | 9 | 875 | 640 | 876 | 875 | normal |
| 1 | 24 | 932 | 340 | 933 | 932 | normal |
| 2 | 9 | 924 | 382 | 925 | 924 | normal |
| 2 | 24 | **1954** | 111 | 977 | 977 | **doubled** (`2 × 977`) |
| 3 | 9 | 898 | 520 | 898 | 898 | normal |
| 3 | 24 | 965 | 174 | 965 | 965 | normal |
| 4 | 9 | **828** | 895 | 829 | 828 | **final-question charge consumed, NOT doubled** |
| 4 | 24 | 854 | 755 | 854 | 854 | normal |

The Double Points activation on Q2 targeted Q3 (question id 15); Q3 host points are exactly twice the formula value. The guest consumed a charge on Q5 with `targetQuestionId = null`; Q5 points follow the base formula, confirming no multiplier.

### 4.7 Timeout / NoAnswer persistence

Match `32691df7-dacf-4bd2-bc96-5463242105a2` (all clients disconnected) persisted 10 rows across 5 questions × 2 players, all with:

```text
AnswerStatus = Timeout | IsCorrect = 0 | PointsAwarded = 0 | ResponseTimeMs = 0
```

## 5. Defects found and fixed during verification

1. **Stale start response (backend):** `RoomService.StartGameAsync` returned a `Waiting` room because the request `DbContext` tracked the pre-start entity, so the host UI did not transition to gameplay. Fixed with `_context.ChangeTracker.Clear()` before re-reading the room.
2. **React StrictMode SignalR race (frontend):** the effect cleanup used shared refs and could stop the second connection while it was still starting (`Failed to start the HttpConnection before stop() was called`). Cleanup now stops only the connection/start promise created by its own effect.
3. **Double Points snapshot flag:** an unused charge also has a null target, so `isFinalQuestion` was falsely true before activation. Now `isFinalQuestion = used && targetQuestionId == null`.
4. **E2E expectation corrections (test-only):** Double Points on Q2 targets Q3, not Q2; final activation expects `targetQuestionId = null`; disconnect checks compare question phase, not the nonexistent `Active` question phase.

## 6. Not Verified / known limitations

- **Admin emergency finish:** only host rejection (409) was verified. The Admin-only path was not executed because no Admin test account/token was used.
- **`409 MatchStateUnavailable` live path:** not reachable after startup recovery (see 4.5). Code path and client handling exist, but the live 409 response was not directly exercised.
- **Browser reconnect after Finished/Aborted:** reconnect during an active question was verified; the post-finish/post-abort reconnect UI was not exercised in the browser.
- **50:50 insufficient-wrong-options in browser:** covered by a backend unit test, not by the browser E2E (the seeded quiz used for E2E has four options per question).
- **Multi-select questions:** covered by backend exact-set correctness logic/unit tests; E2E used single-correct questions only.
- **Join/IP rate limiting:** not implemented; chat is limited to 5 messages / 5 s, configurable via `RoomGame:ChatRateLimitCount` and `RoomGame:ChatRateLimitWindowSeconds`. The design doc marks broader rate limiting as optional/open.
- **Multi-instance scale-out:** out of scope. Runtime state, gates, subscription tracking, and timers are in-memory; the MVP assumes a single instance. Backend restart is handled by the documented abort recovery, not by resume.
- **Production database migration:** not run. Migrations were generated and applied only to the local development database.
- **No load/concurrency stress run:** concurrency safety is covered by in-flight submission tracking, per-room gates, and unit tests, not by a large synthetic load test.
- **No commit/push:** all changes remain uncommitted on `fix/update-model`.

## 7. Reproduction commands

```powershell
# Backend
dotnet build QuizArena\QuizArena.csproj
dotnet run --project QuizArena\QuizArena.csproj --no-build --urls http://localhost:5034
dotnet test QuizArena.Tests\QuizArena.Tests.csproj --nologo

# Frontend
cd quiz-app-frontend\quiz-app
npm run test
npx tsc --noEmit
npm run build

# Browser E2E (backend + Vite must be running)
node _qa_room_e2e.mjs
```

## 8. Final verdict

All planned implementation and verification work for the single-instance Room Game MVP is complete. Automated backend, frontend, type-check, build, two-browser E2E, live restart recovery, and persisted scoring audits pass. Remaining gaps are explicitly listed above as out-of-scope, optional, or not directly exercised; none is a known failure of a required rule.
