# Final SRS, Mastery & Misconception implementation

Source handoff, 2026-12-13. Branch: `feature/srs-misconception-diagnosis`. Base commit: `a650b2dff66e9f615cb60136d2b3130d9eb52398`.

Implementation changes and test **source** are supplied. No restore, build, typecheck, lint, benchmark, test, server startup, SQL execution or database connection was performed. No commit, merge, push or deployment was performed. Previous execution totals do not verify this changed source.

## Implemented rules

- Both standalone review and Quiz Finish use `SrsSchedulingPolicy`. A success before the due date records evidence without changing repetition, interval, EF, next date or last scheduling timestamp. An early failure after successful scheduling lapses once; further early failures do not repeatedly penalize EF/lapse. Due-boundary comparison is inclusive. Every evaluated new event receives a scheduling outcome/receipt, including no-change and ineligible outcomes.
- SM-2 retains intervals 1, 6, then ceiling(previous interval × **previous EF**). EF is updated separately using the existing quality formula, minimum 1.30, existing storage/date capacity bounds. AGAIN/HARD/GOOD/EASY remain 0/3/4/5. Objective quiz correctness maps only to GOOD/AGAIN; client speed never creates EASY. Each top-level operation captures one UTC reference before retries.
- One accepted answer creates one StudyAnswer and one canonical LearningEvent. Quiz scheduling reuses those events. All SRS, mastery, calibration and diagnosis staging shares the writer's scoped DbContext and single SaveChanges transaction. Standalone REVIEW retains its dedicated session/event.
- New session events persist validated `SessionSequence`. Actual sequence must be all-or-none, unique contiguous 1..N and preserve each question's attempt order. Legacy clients receive round/QuestionId order. Mastery orders by AnsweredAt, ordinal Mode, legacy/new sequence category, SessionSequence, QuestionId, AttemptNo; historical events retain mode/question/attempt fallback. No timestamp or temporary EF identity is invented. Diagnosis uses sequence for new session events and same-session evidence boundaries, retaining historical identity boundaries.
- One weighted EMA remains authoritative: alpha .30, neutral .50, objective weight 1, subjective .50; deduplication uses the complete stream key. Every legitimate mapped attempt contributes. History uses one narrow user-filtered AsNoTracking query; projection rows use dictionary lookups. Full deterministic rebuild remains the baseline. Rebuild no longer implicitly recalibrates all historical questions.
- UserLearningProgress.Version remains the per-user fence, acquired before history reads. Unused unfenced SRS mastery add/update methods were removed. Calibration now reads Question.CalibrationVersion before its aggregate and changes that version even when the category is unchanged. New objective events alone determine affected questions, processed by ordered IDs. Aggregates stay in SQL. Subjective review does not initiate global calibration.
- Ordinary question edits preserve system calibration and its token, use tracked changes, and return controlled conflict for a stale token. Option editing reconciles tracked options instead of attaching a broad replacement graph. Admin Difficulty and system CalibratedDifficulty remain separate. Thresholds remain fewer than 5=null; at least 75%=Easy, at least 40%=Medium, otherwise Hard.
- Session attempts must start at 1 and be contiguous per question. Exact-set grading validates approved membership, valid option keys, single-answer cardinality and a nonempty valid correct set. The canonical normalized selection is shared by hashing, grading and persistence. All selected keys are stored as JSON; ChosenOptionKey remains the normalized first key for compatibility.
- Quiz Finish stores a versioned SHA-256 of mode, QuizSetId, StartedAt, normalized answer sets, time/outcome and meaningful sequence. Identical replay returns the original session; mismatched logical payload returns 409. Ownership is checked before revealing replay data. Winner handling performs the same check. Known concurrency/unique conflicts retry the whole operation at most three times after clearing tracking; CHECK/FK/unrelated errors are not converted to successful replay. Relational writes rely on database fences/constraints; the nonrelational compatibility gate uses a fixed bounded array rather than retained user/mode keys.
- REVIEW/FLASHCARD are subjective, not objective correctness. New standalone events use SELF_MASTERED/SELF_NOT_MASTERED and null IsCorrect. Availability/nullable objective accuracy is exposed separately; old numeric accuracy fields remain for compatibility. SRS objective statistics exclude subjective ratings, including legacy REVIEW correctness. Existing AnalyticsService canonical queries were retained. `totalMastered=null`, `masteryCriterion="NOT_DEFINED"` remain unchanged.
- Phase 1 diagnosis thresholds, authoritative mappings, receipts, distinct-question rules, snapshots, cycles and transitions are retained. RESOLVED means sufficient objective recovery evidence under existing rules, not permanent retention. No AI classification, distractor diagnosis, cooldown or new mastered threshold was added.

## Frontend integration

- `/srs`: real due list, statistics and paged history; four ratings; stable idempotency key while pending/retrying; double-submit guard; server-calculated next date and early-review outcome; loading/empty/error states. Due DTO intentionally supplies question text without revealing answer keys.
- `/learning-progress` and `/learning-progress/diagnoses/:diagnosisId`: real mastery, evidence counts/timestamps, diagnosis status/detail, paged evidence and transitions. Missing scores are distinct from zero. Uses existing authenticated API client, layout and Vietnamese UI labels.
- LEARN, TEST, EXAM, SMART_PRACTICE and FLASHCARD use shared awaitable persistence. Recorded attempts survive intermediate rounds. Explicit Finish/Exit saves even with incorrect answers; navigation controls wait for success. Payload/key freeze once; failures leave results accessible with an unsaved notice and retry. Successful persistence alone marks saved. Finalized unconfirmed payloads are retained in user-scoped sessionStorage for retry after same-tab navigation/reload when browser storage is available. Fresh finalized sessions receive fresh keys.
- Actual grading order is captured for LEARN/SMART_PRACTICE/FLASHCARD. TEST/EXAM preserve first-selection order, with remaining unanswered questions appended at final submission. MultipleCorrect sets remain complete. Single-answer toggling now keeps at most one selected key. Flashcard rounds do not commit prematurely, and self-assessment is labeled separately. Analytics no longer displays subjective-only/no-objective periods as 0% accuracy.

## Schema, API and compatibility

New additive migration: **`20261213120000_FinalizeLearningConsistency`**, with designer and updated current model snapshot. Historical migrations are unchanged.

| Table | Added metadata |
|---|---|
| Questions | non-null GUID CalibrationVersion, EF concurrency token; existing rows initialize to Guid.Empty as a mechanical fence |
| LearningEvents | nullable SessionSequence, nullable SrsResult |
| StudyAnswers | nullable SessionSequence, nullable ChosenOptionKeysJson |
| StudySessions | nullable PayloadHash, nullable PayloadHashVersion |

Nullable sequences have positive-value CHECK constraints and filtered unique `(SessionId,SessionSequence)` indexes. Existing PK/FK/index/scheduling constraints remain. Old answers, selections, hashes, sequence, outcomes and receipts are not reconstructed. Historical SrsProcessedAt remains null and is not automatically replayed. The read-only baseline inspector recognizes the seventeenth migration and its metadata.

**Down is not lossless.** It preserves base learning rows but drops complete selections, sequence, payload hash/version, scheduling outcomes and calibration fence metadata. Re-upgrading cannot recover those values. Back up and rehearse on a disposable copy; deploying old code after metadata rollback also loses the new behavior.

API routes remain compatible. Additions: optional answer `sequence`; standalone response `schedulingApplied`/`schedulingOutcome`; history scheduling outcome; session `hasObjectiveAccuracy`, nullable `objectiveAccuracy`, canonical flashcard self-assessment counts; objective availability/nullable accuracy in analytics/SRS statistics. Legacy session replay with null payload hash remains owner-only and unverifiable; no historical hash is invented. Standalone HashVersion 0 compatibility is retained. Mismatched new Quiz Finish payloads now return 409, so retries must keep StartedAt and all logical answer fields unchanged.

## Test source changes

- `FinalLearningConsistencyTests`: previous/updated-EF discriminating case, due boundary, eight same-day successes, early lapse suppression, durable sequence versus historical fallback, real-session live/rebuild equality and diagnosis boundaries, invalid attempts/options, complete selections, normalized hashes, flashcard/legacy/ownership semantics, early receipts and historical non-replay, bounded explicit rebuild exhaustion.
- `LearningConcurrencySqlTests`: independent SQL contexts with deterministic interceptors/barriers for SRS+Quiz, public rebuild+learning, actual fence PK/mastery unique violations, cross-user same-question calibration, stale question edits, no subjective calibration, payload conflict, calibration rollback and actual repeated fence conflicts. Parameterized 1,000/20,000-history cases assert one narrow history query and exact EMA, not wall-clock speed.
- Existing `SrsMigrationTests` stays inside `SrsSqlIntegrationTests.cs`: exact discovery, empty migration chain, runtime/snapshot consistency, legacy row/null-metadata preservation, historical SrsProcessedAt non-replay, populated EF-history Down/Up with explicit metadata-loss assertions, and scheduling CHECK boundaries. Existing orphan and atomicity/diagnosis race coverage remains.
- Older assertions that allowed interval inflation or accepted different Quiz Finish payloads were corrected; same-payload replay fixtures now reuse StartedAt. Legacy migration seeding omits columns that do not yet exist. Existing valid rollback/evidence/transition assertions were retained.
- Frontend test source covers frozen full selections/sequence, shared in-flight request, failed-save navigation, same-key retry, stored pending-session recovery, and SRS early-review display/retry.

These tests have **not been executed**. SQL race tests use only the existing conditional disposable-database fixtures; InMemory tests are not presented as proof of SQL concurrency or atomicity.

## Owner commands — not executed by the agent

Prerequisites: .NET 8 SDK, Node/npm, SQL Server LocalDB/SqlLocalDB.exe and sqlcmd for database steps, and EF CLI 9.0.9 for rehearsal. Run from repository root. Review configuration and available RAM first; build/test commands below use serial execution where applicable.

```powershell
Set-Location D:\QuizArenaProject
dotnet restore .\QuizArena\QuizArena.csproj
dotnet restore .\QuizArena.Tests\QuizArena.Tests.csproj
dotnet build .\QuizArena.Tests\QuizArena.Tests.csproj --configuration Release --no-restore -m:1

# Non-SQL tests only; the HTTP integration cases start their own test host.
Remove-Item Env:QUIZARENA_HARDENING_SQLSERVER -ErrorAction SilentlyContinue
Remove-Item Env:QUIZARENA_TEST_SQLSERVER -ErrorAction SilentlyContinue
$nonSqlFilter = 'FullyQualifiedName!~HardeningSqlTests&FullyQualifiedName!~HardeningMigrationTests&FullyQualifiedName!~SrsSqlIntegrationTests&FullyQualifiedName!~SrsMigrationTests&FullyQualifiedName!~MisconceptionSqlServerTests&FullyQualifiedName!~LearningConcurrencySqlTests'
dotnet test .\QuizArena.Tests\QuizArena.Tests.csproj --configuration Release --no-build --no-restore --filter $nonSqlFilter --logger 'trx;LogFileName=learning-nonsql.trx' --results-directory .\TestResults\Learning -- RunConfiguration.MaxCpuCount=1

Push-Location .\quiz-app-frontend\quiz-app
npm ci
npx tsc --noEmit
npm run build
npm test -- src/hooks/useLearningSession.test.tsx src/pages/SrsReviewPage.test.tsx
Pop-Location
```

### Isolated SQL tests — creates and deletes disposable databases

**Never point these at an application/production instance or database.** Both fixtures reject anything except `(localdb)\QuizArenaHardeningTests` with integrated security and generate/delete their own test database names. Verify the named isolated instance first. If absent, create it intentionally; do not substitute the application's LocalDB instance.

```powershell
Set-Location D:\QuizArenaProject
sqllocaldb info QuizArenaHardeningTests
# Only if the dedicated instance does not already exist:
# sqllocaldb create QuizArenaHardeningTests
sqllocaldb start QuizArenaHardeningTests
$isolatedServer = '(localdb)\QuizArenaHardeningTests'
$isolatedConnection = 'Server=(localdb)\QuizArenaHardeningTests;Database=master;Integrated Security=true;TrustServerCertificate=true'
$env:QUIZARENA_HARDENING_SQLSERVER = $isolatedConnection
$env:QUIZARENA_TEST_SQLSERVER = $isolatedConnection
$sqlFilter = 'FullyQualifiedName~HardeningSqlTests|FullyQualifiedName~HardeningMigrationTests|FullyQualifiedName~SrsSqlIntegrationTests|FullyQualifiedName~SrsMigrationTests|FullyQualifiedName~MisconceptionSqlServerTests|FullyQualifiedName~LearningConcurrencySqlTests'
dotnet test .\QuizArena.Tests\QuizArena.Tests.csproj --configuration Release --no-build --no-restore --filter $sqlFilter --logger 'trx;LogFileName=learning-sql.trx' --results-directory .\TestResults\Learning -- RunConfiguration.MaxCpuCount=1
Remove-Item Env:QUIZARENA_HARDENING_SQLSERVER -ErrorAction SilentlyContinue
Remove-Item Env:QUIZARENA_TEST_SQLSERVER -ErrorAction SilentlyContinue
```

### Read-only real baseline inspection — explicit environment verification required

Use an account authorized for read-only inspection. Confirm the exact server/database with the owner before entering them. This script only reads persisted metadata/data; its INSERT/DELETE statements target local table variables. It does not repair data or insert migration history. A compatible classification is not permission to migrate.

```powershell
Set-Location D:\QuizArenaProject
$baselineServer = Read-Host 'Enter the verified server for authorized read-only inspection'
$baselineDatabase = Read-Host 'Enter the verified database name for authorized read-only inspection'
sqlcmd -S $baselineServer -d $baselineDatabase -E -b -i .\docs\sql\InspectMigrationBaseline.sql
```

### Isolated migration rehearsal — writes schema only to a newly named disposable database

Verify the dedicated instance above; do not reuse the baseline connection or application configuration. Run EF with an explicit connection. These commands create a fresh disposable database, exercise the tracked old chain, upgrade, inspect, then rehearse metadata rollback/re-upgrade. The populated-data EF migration tests above cover preservation/loss assertions. Rehearsing a sanitized copy of the real baseline remains a separate owner task; never copy production data without its normal authorization.

```powershell
Set-Location D:\QuizArenaProject
# Install once if EF CLI 9.0.9 is unavailable; use 'dotnet tool update' if already installed.
# dotnet tool install --global dotnet-ef --version 9.0.9
$rehearsalServer = '(localdb)\QuizArenaHardeningTests'
$rehearsalDatabase = 'QuizArena_Rehearsal_' + [Guid]::NewGuid().ToString('N')
if ($rehearsalServer -ne '(localdb)\QuizArenaHardeningTests' -or $rehearsalDatabase -notmatch '^QuizArena_Rehearsal_[a-f0-9]{32}$') { throw 'Refusing an unverified rehearsal target.' }
$rehearsalConnection = "Server=$rehearsalServer;Database=$rehearsalDatabase;Integrated Security=true;TrustServerCertificate=true"
dotnet ef database update 20261213002842_HardenSrsLearningFlow --project .\QuizArena\QuizArena.csproj --startup-project .\QuizArena\QuizArena.csproj --configuration Release --no-build --connection $rehearsalConnection
dotnet ef database update 20261213120000_FinalizeLearningConsistency --project .\QuizArena\QuizArena.csproj --startup-project .\QuizArena\QuizArena.csproj --configuration Release --no-build --connection $rehearsalConnection
sqlcmd -S $rehearsalServer -d $rehearsalDatabase -E -b -i .\docs\sql\InspectMigrationBaseline.sql
# Metadata rollback is destructive; only this disposable target is allowed here.
dotnet ef database update 20261213002842_HardenSrsLearningFlow --project .\QuizArena\QuizArena.csproj --startup-project .\QuizArena\QuizArena.csproj --configuration Release --no-build --connection $rehearsalConnection
dotnet ef database update 20261213120000_FinalizeLearningConsistency --project .\QuizArena\QuizArena.csproj --startup-project .\QuizArena\QuizArena.csproj --configuration Release --no-build --connection $rehearsalConnection
```

Retain rehearsal evidence and remove the disposable database through the owner's normal verified cleanup process. No application/production migration command is supplied.

### Local application startup — only after verifying local configuration/baseline

Backend uses `ConnectionStrings:DefaultConnection`; confirm it targets the owner's intended local database before startup. Startup does not automatically apply migrations. HTTPS launch profile is defined in `QuizArena/Properties/launchSettings.json`; the existing frontend API client defaults to https://localhost:7219.

```powershell
Set-Location D:\QuizArenaProject
dotnet run --project .\QuizArena\QuizArena.csproj --configuration Release --no-build --launch-profile https
```

In a second terminal:

```powershell
Set-Location D:\QuizArenaProject\quiz-app-frontend\quiz-app
# Set VITE_API_BASE_URL only if your verified backend endpoint differs from the existing default.
npm run dev -- --host 127.0.0.1
```

## Manual end-to-end checklist

1. Authenticate as two isolated test users. Check ownership/non-disclosure: missing data/other user's ClientKey, expired token and unauthorized routes.
2. Finish LEARN with a wrong answer before all questions are mastered; retain result, verify one session/all accepted attempts, then inspect mastery and diagnosis. Continue an intermediate round before finishing and verify it was not prematurely committed.
3. Exercise TEST/EXAM/SMART_PRACTICE/FLASHCARD, incorrect first attempts plus retries, complete MultipleCorrect sets and explicit Exit. Inspect canonical first-attempt objective accuracy separately from subjective self-assessment.
4. Simulate network failure during save, double-click and immediate navigation. Confirm unsaved notice/result retention, stable payload/key, retry after reconnect and pending-session recovery after same-tab reload. Verify a genuinely new finalized session uses a new key.
5. Review a due question in `/srs`, then practice it eight times early. Inspect unchanged schedule timestamps/EF/interval, increasing LearningEvent/mastery evidence, and SRS receipts. Fail once early, fail repeatedly early, then review exactly when due using isolated test data/clock fixtures; no repeated lapse penalty should occur early.
6. Same ClientKey/normalized payload returns the stored result; changed mode, start time, selection, timing or meaningful sequence returns 409. Legacy null-hash session remains owner-only replay. Standalone legacy HashVersion compatibility remains intact.
7. Run independent concurrent requests for the same user and different users/same question; inspect whole-operation retries, contiguous global attempts, exact EMA rebuild equality and final SQL calibration. Edit/approve/reject a question while calibration is being saved; stale editor gets controlled conflict and cannot overwrite calibration.
8. Open `/learning-progress`; confirm real zero versus no score, counts/timestamps, diagnosis pagination, evidence snapshots and transitions. Two distinct supporting questions activate; two distinct recovery questions resolve under existing rules. Repeated one-question or subjective evidence cannot satisfy the distinct threshold.
9. On disposable databases only, exercise constraint rollback and migration tests. Confirm no partial source/projection/evidence records, historical nullable metadata remains unknown, exact migration history and snapshot agreement, and documented metadata loss on populated Down/Up.
10. Save actual build logs and TRX/browser findings against the final commit when the owner chooses to commit. Prior PASS counts are not evidence for this implementation.

## Limits and status

Runtime correctness and EF SQL generation still require owner execution. Full mastery rebuild is intentionally O(user history); 20,000-event query/count test source is supplied, not a benchmark result. Original historical multi-selections and sequence cannot be recovered. Browser storage may be disabled, in which case pending payload retry is limited to the current mounted page. Abrupt tab/process closure cannot guarantee authenticated network completion; unfinished intermediate activity is not automatically submitted. Legacy sessions without hashes cannot be verified for payload equality. RESOLVED and EMA scores do not guarantee long-term retention.

Source implementation: COMPLETED
Frontend integration: COMPLETED
Test source implementation: COMPLETED
Build: NOT EXECUTED
Automated tests: NOT EXECUTED
Manual verification: PENDING PROJECT OWNER
Database migration applied: NO
Production migration: BLOCKED
Production deployment: NOT PERFORMED

## Modified/new file inventory

See the grouped paths below. New code is marked `A`, changed existing code `M`; no historical migration was rewritten.
