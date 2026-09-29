# Phase 2A — Learning Data Foundation (LearningEvent)

## Architecture

```text
Learn / Test / Exam / Smart Practice / Flashcard
        ↓  POST /api/study-sessions/finish (existing endpoint, extended modes)
StudySessionService.FinishSessionAsync (single transaction)
        ├─→ StudySession  (session summary, unchanged grain)
        ├─→ StudyAnswer   (session detail, + Outcome column)
        └─→ LearningEvent (unified append-only stream, 1:1 with StudyAnswer)
                    ↓
             Future Phase 2B (mastery) → Phase 3 (FastAPI/AI)
```

SQL Server remains the source of truth. No Python/FastAPI in this phase.

## Attempt semantics (two scopes, do not confuse)

- `StudyAnswer.AttemptNo`: **session-scoped**, client-supplied, restarts at 1 per
  session. Canonical summary counts `AttemptNo = 1` only (unchanged).
- `LearningEvent.AttemptNo`: **server-sequenced** per `(UserId, QuestionId, Mode)`
  across sessions/passes/reloads. A Smart retry in a new session continues the
  global sequence (1 → 2 → …), so "wrong then correct" is queryable.

## Correctness vs self-assessment

- Objective modes (`LEARN/TEST/EXAM/SMART_PRACTICE`): server grades exact-set
  from `QuestionOptions`; `Outcome` = `CORRECT`/`INCORRECT` (derived, never
  client-supplied — non-null `Outcome` in these modes is rejected).
- `FLASHCARD`: no grading (`IsCorrect = null`, excluded from accuracy
  denominators by the existing `IsCorrect != null` analytics predicate);
  `Outcome` = `SELF_MASTERED`/`SELF_NOT_MASTERED` from the client's
  Đã thuộc/Chưa thuộc action (whitelist-validated). Chosen options are rejected
  in this mode.

## Snapshots

`DifficultySnapshot` / `CategoryIdSnapshot` are frozen at answer time
(server-derived: `question.Difficulty`, `question.CategoryId ?? session.CategoryId`;
null preserved for custom sets). Later question edits never rewrite history
(covered by test). `TimeSpentSeconds` mirrors the client value when measured,
else null — never fabricated (Smart/Flashcard send null today).

## Idempotency

- Session: `ClientKey` unique index (pre-existing) — replays return
  `WasAlreadyRecorded` with zero new rows (answers and events).
- Within a payload: `(QuestionId, AttemptNo)` duplicates rejected (pre-existing).
- Events↔answers 1:1 enforced by unique `(SessionId, QuestionId, AttemptNo)`.
- Frontend: one `crypto.randomUUID()` per completed pass/round + sent-guards;
  fire-and-forget never blocks UI.

## What was deliberately NOT done

- QuickMatch / Room / AI Battle tables untouched (future projection documented).
- No backfill of historical/fake events; collection starts at deploy.
- Analytics untouched: flashcard rows are invisible to accuracy; new modes
  aggregate under `ALL` (dedicated mode filters are future work).
- No `ClientEventId`: session-scope idempotency already covers the realistic
  duplicate cases; documented in code.

## Concurrency (final audit)

`LearningEvent.AttemptNo` is read-then-write, so concurrent finishes for the same
`(User, Question, Mode)` raced (proven: 12 parallel finishes → twelve `1`s).
Three-layer fix, smallest safe change, topology-aware (single-instance deploy):

1. Process gate per `(UserId, Mode)` (`SemaphoreSlim`, static, never disposed) —
   deterministic on this node; happy path unchanged.
2. Unique index `(UserId, QuestionId, Mode, AttemptNo)` (migration
   `AddLearningEventAttemptNoUniqueIndex`) — database-backed backstop for
   scale-out; EF InMemory does not enforce unique indexes, SQL Server does.
3. Bounded commit retry (max 3): on `DbUpdateException`/`InvalidOperationException`
   during `SaveChanges`, clear tracker → ClientKey winner wins (idempotent replay)
   → else retry only on proven `EventsCollideAsync` evidence → else rethrow
   (never masks real errors). Regression: 12-way parallel stress test asserting
   contiguous unique attempts.

## Frontend reliability (final audit)

Auth rides on `Authorization: Bearer`, so `sendBeacon` cannot carry credentials.
In-app SPA navigation does not abort in-flight axios calls, but instant taps,
reload, or tab close right after submit could drop the pass. Fix: completion
screens fire immediately as before but keep the promise; navigating buttons
(`Hoàn thành`, `Xem lại kết quả`, `Về trang chủ`) await it with a 2s bound —
failures/timeouts still navigate. No new retry framework; reload-during-flight
remains a documented residual risk.

## Tables / migration

`20260927190437_AddLearningEventAndAnswerOutcome` (additive, reversible):
`StudyAnswers.Outcome nvarchar(32) NULL`; new `LearningEvents` table with
unique `(SessionId,QuestionId,AttemptNo)` + indexes
`(UserId,AnsweredAt)`, `(UserId,QuestionId,Mode)`, `(QuestionId,AnsweredAt)`;
all FKs `Restrict`. Migration code only — not applied to any shared database.
`20260928180406_AddLearningEventAttemptNoUniqueIndex` (additive, reversible):
unique `(UserId,QuestionId,Mode,AttemptNo)`. Verified applied on scratch DB
during final-audit E2E, then scratch dropped; dev DB untouched.
