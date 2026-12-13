# SRS — Full Implementation & Hardening

Ngày: 13/12/2026, Asia/Saigon. Repository: `D:\QuizArenaProject`. Branch đầu/cuối phiên: `fix/update-model`.

## 1. Executive summary

Đã kiểm tra lại source thực và triển khai scheduling đúng SM-2, một thuật toán mastery chung, optimistic concurrency theo user, Quiz Finish tích hợp từ chính LearningEvent đã chấm, atomic commit, idempotency, due/history/statistics, cancellation và migration integrity. Không triển khai UI mới, không tạo public evidence/resolve endpoint và không chuyển REVIEW self-rating thành objective diagnosis evidence.

Kết quả kiểm chứng cuối: **479 PASS, 0 FAIL, 0 SKIPPED**, Release suite 2m46s, exit code 0; **57 SQL Server cases thực chạy**. Release rebuild: **0 errors, 19 warnings**, 29.32s, exit code 0. EF offline: không có pending model changes, nhận diện đủ 16 migrations và không query applied status của DB ứng dụng. Đây là kết quả phiên triển khai SRS hiện tại, không lấy số test của phiên misconception trước làm bằng chứng.

Database ứng dụng hiện hữu **BLOCKED về migration readiness**: baseline chưa được kiểm tra; không kết nối/apply migration vào DB đó. Production deployment/migration **NOT RUN**, chưa được cấp phép. Không commit/push/deploy/reset Git hoặc thay secrets.

## 2. Findings confirmed from source

Đã đọc controller/service/repository/interfaces, DTO/validator/Profile, SM2Scheduler, mastery rebuild, Study Finish, LearningEvent, diagnosis và hai báo cáo hardening trước, migration chain/Snapshot, frontend QuizPlayPage và infrastructure tests. Working tree đã dirty và có nhiều file untracked trước task.

| Mức | Finding được xác nhận | Source chính trước khi sửa |
|---|---|---|
| HIGH | EF delta dùng quality−5, HARD/GOOD tăng EF sai | SM2Scheduler |
| HIGH | Quiz finish không cập nhật scheduling; API review tạo session/event riêng | StudySessionService, SrsService, QuizPlayPage |
| HIGH | Hai question cùng concept có thể ghi đè counter mastery | SrsService, UserConceptMastery model |
| MEDIUM | SRS dùng ratio, rebuild dùng EMA | SrsService, UserConceptMasteryService |
| MEDIUM | Eligibility chạy trước receipt, hash chưa normalize, key chưa validate | SrsService, SrsController |
| MEDIUM | Due chưa lọc approved và phân trang trong RAM | SrsRepository, SrsService |
| MEDIUM | totalMastered thực chất là tracked; overdue khác nghĩa; stats nhiều query | SrsService, SrsRepository |
| MEDIUM | History thiếu tie-breaker/date validation/overflow protection | SrsRepository, SrsController |
| MEDIUM | Thiếu FK review state → user; thiếu cancellation | AppDbContext và interfaces/call sites |
| LOW | Rounding/lapse/bounds chưa thống nhất; Profile chưa dùng | SM2Scheduler, SrsProfile |

## 3. Findings fixed

| Finding | Triển khai thực tế | Kiểm chứng |
|---|---|---|
| HIGH — scheduler | Đúng công thức mọi q=0..5, clamp/bounds, UTC, ceiling, safe conflict cho invalid stored state | SrsSchedulerTests |
| HIGH — Quiz Review | Stage SRS từ chính server-graded events trong Finish, có scheduling receipt | SrsLearningIntegrationTests, SrsHttpTests, SrsSqlIntegrationTests |
| HIGH — mastery lost update | UserLearningProgress.Version + full-unit reload/retry; first insert được unique PK bảo vệ | SQL first/existing aggregate races, stale projection rejection |
| MEDIUM — mastery mismatch | Cùng MasteryCalculator cho learning writes và rebuild | EMA ordering/dedup/equivalence tests |
| MEDIUM — idempotency | Replay trước eligibility; canonical hash; key validation; legacy compatibility | Unit/HTTP và SQL concurrent duplicate/scope tests |
| MEDIUM — due/history/stats | SQL pagination/projection; stable sorting; consistent short read transaction; corrected metrics | Unit, SQL query interception và HTTP |
| MEDIUM — integrity/cancellation | FK/CHECK + preflight; token qua SRS/Finish/mastery/diagnosis writes tới EF | SQL migration/negative tests; cancellation test |
| LOW — mappings/edge cases | Dùng SrsProfile cho state/history; protect counter/date/attempt overflow | Mapper validation, unit boundaries và SQL UTC reads |

Trạng thái execution đầy đủ nằm tại mục 16; không xem việc chỉ đọc code là PASS.

## 4. Findings not fixed and reasons

- **BLOCKED:** baseline và constraints thực tế của DB ứng dụng; yêu cầu bảo vệ DB đó không cho phép tự apply migration. Cung cấp preflight/rehearsal ở mục 18.
- **NOT RUN:** production migration/deployment, kiểm thử UI bằng browser, benchmark tải/p95/plan analysis trên production-sized data. Có kiểm chứng HTTP pipeline và SQL Server thật nhưng không suy ra production readiness.
- Không có tiêu chí sản phẩm hợp lệ cho "mastered question"; không tạo threshold mới. API trả `totalMastered: null` và `masteryCriterion: "NOT_DEFINED"`.
- Không có response time server đáng tin cậy hoặc recall rating trong quiz UX. Không chế thời gian hay ngưỡng tốc độ. MVP mapping ở mục 9 được thực thi; không tuyên bố đo recall difficulty chính xác.

## 5. Final SRS architecture

Controller → Service → Repository → scoped AppDbContext. SrsController chỉ xử lý HTTP/auth/header; SrsService điều phối explicit review; QuizReviewService chỉ stage scheduling. SrsRepository sở hữu EF của SRS. MasteryRepository sở hữu EF của mastery; UserConceptMasteryService và MasteryCalculator sở hữu orchestration/EMA. Constructor cũ của mastery service được giữ cho compatibility, nhưng cũng đi qua cùng repository/calculator.

StudySessionService giữ kiến trúc DbContext/UoW đã có; các projection được stage trước save. Production DI đăng ký đủ mastery/quiz/diagnosis. Default construction của StudySessionService cũng có mastery và quiz staging; không còn tùy chọn vô tình bỏ mastery khi không truyền hook. Diagnosis vẫn có thể được thay bằng dependency kiểm thử; production đăng ký service thật.

SrsProfile được dùng cho state/history mapping; due dùng SQL DTO projection. CancellationToken của action được ASP.NET Core bind từ RequestAborted, truyền tới services/repositories, queries/save, gate waits và các vòng lặp projection. OperationCanceledException được rethrow, không đổi thành business conflict hoặc swallow như refresh cũ.

## 6. SM-2 formula and product-specific deviations

Mapping giữ AGAIN=0, HARD=3, GOOD=4, EASY=5. Chấp nhận quality 0..5 ở scheduler; public standalone API chỉ nhận bốn ratings.

```text
difference = 5 - quality
EFdelta = 0.1 - difference * (0.08 + difference * 0.02)
newEF = clamp(oldEF + EFdelta, 1.30, 99.99)
```

Từ EF=2.50: q0→1.70, q1→1.96, q2→2.18, q3→2.36, q4→2.50, q5→2.60. Formula áp dụng cả lapse, thay fixed −0.2. Success tăng repetition; hai successful intervals đầu là 1 và 6 ngày; lần sau ceiling(previous interval × previous EF). Failure reset repetition=0, interval=1, lapse+1.

Product/safety policies được chốt rõ:

- Minimum EF giữ 1.30. Upper EF 99.99 theo precision decimal(4,2) hiện hữu, tránh DB numeric overflow.
- Không đặt horizon sản phẩm tùy ý. Absolute interval bound là 3.652.058 ngày (capacity của DateTime); mỗi lần tính còn cap theo số ngày thực tế từ review time đến 31/12/9999. Điều này chỉ bảo vệ calendar/int overflow; không tự thêm chính sách tối đa mười năm hay mastery threshold.
- Không thêm learning queue lặp lại trong ngày; AGAIN hẹn ngày kế tiếp theo behavior hiện hữu. Cho phép explicit review trước due date; một submission hợp lệ vẫn là review mới.
- Giữ mode/rating UX; không tự reset theo ngày/session. Repetition/lapse counters gần int overflow và AttemptNo cạn capacity được trả safe conflict.
- Stored state có negative counters, EF/interval ngoài bounds hoặc repetition>0 với interval=0 bị từ chối, không tự clamp/sửa lịch sử. Review time phải UTC và không sát DateTime.MaxValue đến mức có thể overflow.
- Khi đọc SQL datetime2, SRS DTO dates được gắn UTC rõ ràng để JSON không vô tình biểu diễn giờ local. UTC filters được validate; không nhận ngày giờ mơ hồ không có timezone ở service.

## 7. Authoritative mastery algorithm

Giữ weighted EMA của domain hiện có: prior 0.5, alpha 0.3; CORRECT/SELF_MASTERED x=1, INCORRECT/SELF_NOT_MASTERED x=0. Objective quiz có weight=1. Flashcard và standalone REVIEW self-rating có weight=0.5, phù hợp cùng chính sách self-assessment. Unknown outcome bị bỏ qua. Chỉ MANUAL/RULE concept mappings tham gia.

```text
mastery = before + 0.3 * weight * (x - before)
```

MasteryCalculator dùng lịch sử persisted + events mới đang staged, dedup bằng unique stream key `(UserId, QuestionId, Mode, AttemptNo)` rồi sort `(AnsweredAt, Mode ordinal, QuestionId, AttemptNo)`. Đây là tie-breaker durable trước/sau khi SQL cấp identity; không dựa vào temporary ID hoặc thứ tự insert. Với timestamps khác nhau vẫn theo thời gian source. Không tuyên bố tái tạo chronology thật của các câu cùng timestamp.

Mỗi accepted repeated attempt có stream key mới nên được tính một lần. Receipt replay không tạo event; rebuild lặp lại cùng history/mappings không tăng count. Không dùng distinct QuestionId để bỏ các lần luyện hợp lệ. Counts, score và LastSeen/Correct/Wrong được tạo lại bằng đúng calculator, cập nhật rows tại chỗ; bỏ rows không còn concept evidence theo semantics rebuild cũ.

Equivalence/determinism áp dụng cho score, counts và source-derived LastSeen/Correct/Wrong. UpdatedAt là thời điểm tính projection, còn GUID Version là metadata concurrency; chúng có thể đổi khi explicit rebuild cùng history và không phải evidence mới.

Thiết kế chọn **recompute projection**, không giữ một incremental formula khác: learning writes tính lại từ canonical event stream trong transaction sắp commit; explicit rebuild dùng cùng đường stage. Đổi MANUAL/RULE mappings có thể đổi kết quả rebuild theo policy taxonomy hiện hữu; mapping edits không được tự biến thành immutable history snapshots trong task này.

Trade-off: tính toán O(history) theo user, đổi lại xử lý được out-of-order events và không cần event watermark/counter phụ dễ lệch. Chưa có production benchmark; cần đo và tối ưu projection nếu history lớn.

Difficulty calibration giữ thresholds hiện có, tổng hợp global counts tại SQL rồi cộng events objective đang staged; không materialize toàn bộ history của mọi user. Standalone REVIEW/self-rating bị loại khỏi objective calibration, dù legacy event vẫn có IsCorrect suy từ rating. Subjective evidence vẫn tham gia mastery với weight 0.5.

## 8. Concurrency strategy and retry semantics

UserLearningProgress có PK UserId, FK → Users và GUID Version là EF concurrency token. Mọi mastery writer đọc/touch fence **trước khi đọc history**, sau đó tính projection. Rival learning commit đổi Version nên stale UPDATE bị DbUpdateConcurrencyException. Nếu hai writer tạo aggregate lần đầu, unique PK/unique mastery index chặn duplicate; loser reload.

SRS scheduling vẫn dùng SQL Server RowVersion trên UserReviewState, unique `(UserId,QuestionId)` và unique event attempt stream. Retry của standalone SRS, Quiz Finish và explicit mastery rebuild: tối đa **3 commit attempts / 2 retries**; clear tracking, nạp lại receipt/state/history, tính lại cả unit. Không save riêng projection hoặc trả replay chỉ vì thấy duplicate SQL.

Chỉ retry optimistic conflict và đúng SQL 2601/2627 thuộc allowlist. FK/CHECK/deadlock/connection/unknown persistence errors không bị đổi tất cả thành 409 hoặc retry vô nghĩa. Exhaustion trả safe 409; unexpected errors có generic response và traceId/server log.

```mermaid
sequenceDiagram
    participant A as Learning writer A
    participant DB as SQL Server
    participant B as Learning writer B
    A->>DB: Read user Version V and history
    B->>DB: Read user Version V and history
    A->>DB: Commit event + EMA + Version V1
    B->>DB: Commit with original Version V
    DB-->>B: Concurrency conflict / unique first-insert conflict
    B->>DB: Reload receipt, history, states, Version V1
    B->>DB: Commit own event once + recalculated EMA + V2
```

Giới hạn: retry hữu hạn nên contention cao vẫn có thể trả 409. Các backend cũ không dùng fence không được chạy hỗn hợp với backend mới trong rollout.

## 9. Quiz Review integration flow

Frontend hiện gửi `/api/study-sessions/finish`; giữ request/response đó, không cần gọi public SRS review sau finish. Server tiếp tục chấm đáp án bằng QuestionOptions, không tin client correctness.

Đã so sánh ba policy:

| Policy | Đánh giá |
|---|---|
| Correctness deterministic | Dữ liệu backend đáng tin; không đổi UX; không đo được subjective difficulty |
| Correctness + response time | Payload hiện không có measured time đáng tin; threshold mới thiếu bằng chứng; fast guess/slow correct có thể bị đánh giá sai |
| Explicit recall rating | Phù hợp standalone API; quiz UX chưa thu rating và cần thiết kế sản phẩm riêng |

MVP chọn **correct → GOOD/q4, incorrect → AGAIN/q0**. Không tự suy EASY, không dùng TimeSpentSeconds=null như số 0. Standalone API tiếp tục nhận subjective ratings. Các limits/thiên lệch của correctness mapping cần được đánh giá bằng dữ liệu sau này.

Mỗi eligible objective event được gán ReviewMethod=QUIZ, QualityScore và SrsProcessedAt; ReviewRating để null để không giả user rating. FLASHCARD không update SRS từ self-assessment. Repeated question có các attempt riêng, mỗi attempt được stage một lần theo canonical batch. Unanswered dùng grading rules cũ (chosen set rỗng so với correct set), không có scheduling rule riêng bịa thêm. Finish vẫn từ chối question missing/unapproved như contract hiện hữu; không commit một phần quiz. Quiz projection cũng kiểm tra eligible IDs khi stage.

```mermaid
flowchart TD
    A[Authenticated Quiz Finish] --> B[Validate and server-grade answers]
    B --> C[Stage one StudySession and StudyAnswers]
    C --> D[Stage one LearningEvent per accepted attempt]
    D --> E[Mastery: canonical weighted EMA + user version]
    D --> F[Misconception: objective cycle evidence]
    D --> G[SRS: GOOD or AGAIN + scheduling receipt]
    E --> H[One atomic SaveChanges]
    F --> H
    G --> H
    H --> I[Existing Finish response]
```

## 10. LearningEvent reuse and duplicate prevention

QuizReviewService chỉ nhận event đang stage, không tạo event/session/StudyAnswer và không save. Scheduling receipt cùng RowVersion/unique constraints bảo vệ replay và races. Normal Finish replay theo ClientKey trả owner result trước mọi projection, không advance lịch/mastery/diagnosis lần nữa. Cross-user key guard vẫn giữ.

Standalone review tạo đúng một REVIEW event và một session theo contract cũ, không tự tạo StudyAnswer giả. Its outcome vẫn là legacy self-rating representation; mastery nhận subjective weight và diagnosis chỉ ghi ignored receipt. Không biến REVIEW thành objective evidence dù có IsCorrect được suy từ rating.

## 11. Transaction boundaries

Một scoped AppDbContext chứa session, answers, LearningEvents, UserReviewStates, UserConceptMasteries, UserLearningProgress, diagnosis evidence/cycles/transitions/receipt và standalone idempotency record. Các projection đều stage trước duy nhất SaveChanges. Không còn mastery refresh sau commit/swallow failure trong Quiz Finish.

Reads trước SaveChanges không nằm trong một write transaction dài; RowVersion/version fence và constraints bắt stale work lúc commit. EF SQL Server SaveChanges đảm bảo atomic writes. CHECK/FK failure ở bất kỳ projection nào rollback cả unit, kể cả những inserts SQL đã thực hiện trước lỗi.

```mermaid
flowchart TD
    A[POST SRS review: auth, validate, normalize] --> B{Persisted receipt?}
    B -- No --> C[Load approved question and current review state]
    B -- Yes --> K[Validate payload and return original result or 409]
    C --> D[Compute SM2 and stage state]
    D --> E[Stage one REVIEW session and LearningEvent]
    E --> F[Stage common mastery projection and ignored diagnosis receipt]
    F --> G[Stage serialized success receipt]
    G --> H[Atomic SaveChanges]
    H --> I[Return stored success result]
    H -- Known conflict --> J[Clear tracking and reload whole unit]
    J --> B
```

## 12. Idempotency behavior

Scope vẫn `(UserId, Endpoint, Key)`. Key optional; nếu có, yêu cầu một header duy nhất, 1..200 ký tự ASCII printable không có spaces/control characters. Không có key thì không bảo đảm exactly-once qua các HTTP request độc lập bị mất response.

New HashVersion=1 hash SHA-256 của DTO canonical: QuestionId và Rating đã Trim/UpperInvariant. Same semantic rating replay cùng response JSON trước eligibility; question unapprove sau thành công không phá replay. Khác question/rating trả 409, không chạy business write. Receipt chỉ tồn tại nếu toàn transaction thành công.

Legacy HashVersion=0 giữ nguyên PayloadHash/ResponseJson. Vì request cũ có đúng hai trường và successful response lưu cả hai trong Data, legacy semantic replay có thể đối chiếu với authoritative persisted result; không sửa history/hash hàng loạt. Legacy result thiếu/corrupt Data không được tự đoán payload. New records bắt buộc canonical hash match, không dùng legacy fallback tùy tiện.

```mermaid
flowchart TD
    A[User + endpoint + validated key] --> B[Load persisted receipt]
    B --> C{Receipt exists?}
    C -- No --> D[Execute and commit review + successful receipt atomically]
    C -- Yes --> E{Canonical payload matches?}
    E -- Yes --> F[Deserialize original result; no eligibility recheck or writes]
    E -- No --> G{Legacy v0 and stored result proves same request?}
    G -- Yes --> F
    G -- No --> H[409 payload conflict]
```

Receipt retention/expiration chưa có; records được giữ durable. Không thêm cleanup gây mất replay history. Key case sensitivity vẫn theo collation DB hiện hữu; không đổi semantics bằng migration collation ngoài phạm vi.

## 13. API contract changes

Giữ năm routes hiện tại, auth/JWT owner scoping và Quiz Finish response. Thay đổi có chủ đích:

- `totalMastered`: trước là integer copy tracked count; nay nullable, `null` khi chưa có domain criterion. Thêm `masteryCriterion: "NOT_DEFINED"`. Đây là correction có ảnh hưởng client: không hiển thị null thành zero/mastered, dùng `totalTrackedQuestions` cho tracked metric. Frontend hiện không có SRS metric consumer cần đổi trong source đã tìm.
- History/statistics bao gồm standalone REVIEW và objective events ReviewMethod=QUIZ, dùng lại cùng event, không duplicate rows. History `nextReviewAt/intervalDays` vẫn null vì chưa có historical scheduling snapshot.
- ReviewsByRating chỉ tổng hợp explicit ratings; quiz có ReviewRating=null nên tổng các nhóm rating không nhất thiết bằng TotalReviewed. SuccessRate là tỷ lệ IsCorrect=true trên review events, bao gồm legacy self-rating representation; không quảng bá nó là objective quiz accuracy riêng.
- Due chỉ trả approved actionable questions. Stats tracked/due/overdue dùng cùng approved scope; historical review counts vẫn giữ history cũ. Due là `NextReviewAt <= nowUtc`, overdue là `< nowUtc` ở cả hai endpoint. Today là UTC half-open day `[start, next day)`.
- Invalid page/pageSize/date/rating/key trả validation 400, thay vì clamp page hoặc để lỗi DB 500. PageSize 1..100, page positive, offset không vượt Int32. History order `(AnsweredAt DESC, Id DESC)`, due `(NextReviewAt ASC, Id ASC)`.
- Date filters phải biểu diễn UTC rõ ràng; SRS dates đọc từ SQL xuất UTC. Unexpected persistence errors không lộ schema/SQL/secrets.

Due filter/order/projection/paging chạy tại SQL, không load toàn bộ states. Due/history count+page dùng short Serializable transaction; statistics dùng một SQL projection cùng short Serializable transaction để tránh torn aggregates trên locking READ COMMITTED. Không đổi database-wide isolation. Outer read transaction yếu bị từ chối; có thể reuse Serializable/Snapshot. Locking có thể block writer, cần benchmark.

## 14. Database migration changes

Migration mới: **`20261213002842_HardenSrsLearningFlow`**, kèm Designer và Snapshot cập nhật.

- Thêm `LearningEvents.SrsProcessedAt` nullable, không backfill scheduling cho event cũ.
- Thêm `SrsIdempotencyRecords.HashVersion` non-null default 0 cho records cũ; code mới ghi 1.
- Tạo UserLearningProgress với PK/FK UserId và GUID Version concurrency token.
- Thêm FK UserReviewStates.UserId → Users.Id, Restrict.
- Thêm CHECK scheduling cho nonnegative/bounded counters, EF/interval và positive interval khi repetition>0.
- Preflight trước DDL dừng nếu orphan user hoặc scheduling ngoài bounds; không sửa/xóa/clamp dữ liệu để vượt constraint.

Không sửa bất kỳ migration cũ/Designer cũ đã có lúc bắt đầu task. Không thu hẹp ReviewMethod hoặc xóa history. Down bỏ metadata/fence/constraints mới, vì vậy không được coi Down là rollback production không mất metadata; cần reviewed backup/restore plan.

## 15. Indexes and constraints

Giữ unique review state `(UserId,QuestionId)`, index due `(UserId,NextReviewAt)`, event unique `(UserId,QuestionId,Mode,AttemptNo)`, receipt unique `(UserId,Endpoint,Key)` và diagnosis constraints hiện hữu. Reuse event recency `(UserId,AnsweredAt)` cùng identity key cho history; không thêm index ReviewMethod làm cột nvarchar(max) bị thu hẹp. Version fence có PK UserId; FK user dùng index prefix hiện có.

Source model mới không tự chứng minh DB ứng dụng đã có các constraints. Script `docs/sql/InspectMigrationBaseline.sql` đã thêm migration ID thứ 16 cho preflight discovery/history; B vẫn chỉ là tracked-prefix check, không là proof schema equivalence.

## 16. Test matrix and actual results

Status chỉ dùng PASS khi thực chạy; PARTIAL khi verification chưa đủ, NOT RUN khi không chạy, BLOCKED khi thiếu dependency, FAIL cho lượt chạy lỗi.

| Nhóm | Bằng chứng thực thi | Trạng thái |
|---|---|---|
| Scheduler bước đầu | 22 cases PASS | PASS |
| Focused unit/domain | 136 cases PASS, 0 fail/skip | PASS |
| Lượt SQL ban đầu | 73 PASS / 7 FAIL: fixture seed legacy schema dùng cột HashVersion chưa tồn tại | FAIL, đã sửa fixture đúng schema |
| SQL/HTTP/migration focused sau sửa | 81 PASS, 0 fail/skip | PASS |
| Full regression trước bổ sung UTC/capacity boundary | 475 PASS, 0 fail/skip, 2m34s | PASS cho revision đó |
| Full regression cuối | 479 PASS, 0 FAIL, 0 SKIPPED; Release suite 2m46s, exit code 0; 57 SQL Server cases thực chạy | PASS |
| Release rebuild cuối | Build succeeded, 0 errors, 19 warnings; Release rebuild 29.32s, exit code 0 | PASS |
| EF offline model/discovery | Không có pending model changes; discovery đủ 16 migrations, không query applied status của DB ứng dụng | PASS |
| DB ứng dụng upgrade | Không kết nối/apply, baseline chưa xác minh | BLOCKED |
| Browser UI / production load / production deployment | Không chạy | NOT RUN |

Các file test mới: SrsSchedulerTests (all qualities, invalid state/overflow/UTC/rounding), SrsLearningIntegrationTests (EMA, repeated attempts, rebuild/replay, hash/key, due/history/stats, cancellation, attempt capacity), SrsHttpTests (JWT/MVC/FluentValidation, năm APIs và Quiz Finish), SrsSqlIntegrationTests/SrsMigrationTests (real SQL races, version rejection, rollback từng projection, SQL paging/projection, large due list, consistent read during write, receipt scopes, upgrade/preflight/FK/CHECK).

55 cases mới: scheduler 24, learning integration 14, HTTP 1, SQL integration 12 và migration 4. Full suite thực chạy lại toàn bộ 424 cases có sẵn cùng 55 cases mới. Tổng SQL thực chạy gồm 41 cases có sẵn và 16 cases mới; không dùng SQLite thay cho concurrency SQL Server.

Test cũ không bị disable hoặc bỏ assertions để che lỗi. Điều chỉnh cần thiết: Moq expressions nhận CancellationToken rõ ràng; fixture migration seed/read đúng cột của schema cũ; raw Down/Up bao gồm migration mới; test default Finish không-hook nay yêu cầu **có** atomic mastery và kiểm tra cả EMA/count; performance test vẫn đếm đúng một diagnosis mapping query, phân biệt với mapping query mới của mastery.

Exact commands đã dùng, từ repository root:

```powershell
$env:DOTNET_PROCESSOR_COUNT = '2'
dotnet test QuizArena/QuizArena.sln --no-restore --filter FullyQualifiedName~SrsSchedulerTests --logger 'console;verbosity=minimal' -m:1 /p:UseSharedCompilation=false /nodeReuse:false
dotnet test QuizArena/QuizArena.sln --no-restore --filter 'FullyQualifiedName~SrsSchedulerTests|FullyQualifiedName~SrsLearningIntegrationTests|FullyQualifiedName~HardeningTests|FullyQualifiedName~MasteryTests|FullyQualifiedName~MisconceptionTests|FullyQualifiedName~StudySessionTests' --logger 'console;verbosity=minimal' -m:1 /p:UseSharedCompilation=false /nodeReuse:false
$env:QUIZARENA_HARDENING_SQLSERVER = 'Server=(localdb)\QuizArenaHardeningTests;Integrated Security=True;TrustServerCertificate=True;Encrypt=False'
$env:QUIZARENA_TEST_SQLSERVER = $env:QUIZARENA_HARDENING_SQLSERVER
dotnet test QuizArena/QuizArena.sln --no-restore --filter 'FullyQualifiedName~Srs|FullyQualifiedName~HardeningMigrationTests|FullyQualifiedName~MisconceptionSqlServerTests' --logger 'console;verbosity=minimal' -m:1 /p:UseSharedCompilation=false /nodeReuse:false
dotnet test QuizArena/QuizArena.sln --no-restore --logger 'console;verbosity=minimal' -m:1 /p:UseSharedCompilation=false /nodeReuse:false
dotnet build QuizArena/QuizArena.sln -c Release --no-restore -t:Rebuild -m:1 /p:UseSharedCompilation=false /nodeReuse:false
dotnet test QuizArena/QuizArena.sln -c Release --no-build --no-restore --logger 'console;verbosity=minimal'
dotnet ef migrations has-pending-model-changes --project QuizArena/QuizArena.csproj --configuration Release --no-build
dotnet ef migrations list --project QuizArena/QuizArena.csproj --configuration Release --no-build --no-connect
```

Migration được scaffold offline bằng `dotnet ef migrations add HardenSrsLearningFlow --project QuizArena/QuizArena.csproj --no-build`, rồi review/chỉnh migration mới trước khi test. Cảnh báo generated narrowing column đã được xử lý bằng bỏ index không cần thiết, không apply destructive draft.

SQL environment: LocalDB **riêng** QuizArenaHardeningTests, xác minh IsLocalDB và ban đầu chỉ bốn system databases. Fixture guard exact instance + integrated auth + generated GUID database name/prefix trước create/drop. Không lấy app connection string cho test. Instance có cấu hình giới hạn memory/thread từ phiên trước; .NET processor count=2 giảm RAM. Sau lượt cuối đã xác minh chỉ còn master/tempdb/model/msdb, không còn test database; instance đã stopped.

## 17. Remaining risks, files and Git status

Các rủi ro còn lại: application baseline BLOCKED; chưa có production benchmark cho full-history EMA/Serializable reads; contention cao có thể hết 3 attempts; không tự retry deadlock/connection failure; không có retention worker; quiz correctness không đo recall difficulty. Global CalibratedDifficulty vẫn là derived calibration của kiến trúc cũ, không phải aggregate per-user được version fence bảo vệ; có thể cần rebuild sau cạnh tranh giữa nhiều users. Taxonomy mapping edits không tham gia user learning fence.

Build warnings còn lại được ghi theo kết quả build thực; dependency advisories AutoMapper/MailKit/MimeKit và compiler warnings có sẵn không được nâng package/refactor ngoài phạm vi để che warning. Không tuyên bố production-ready chỉ vì tests xanh.

Files theo feature, so với manifest SHA256 đầu task:

- Scheduling/API: SM2Scheduler, SrsInput mới, SrsService, SrsRepository, ISrsService/ISrsRepository, SrsController, SrsProfile, SubmitSrsReviewRequestValidator, SrsReviewStatisticsDto.
- Mastery: MasteryCalculator/MasteryRepository/IMasteryRepository/UserLearningProgress mới; UserConceptMasteryService/IUserConceptMasteryService/MasteryController; DI tại Program.
- Quiz/diagnosis: QuizReviewService/IQuizReviewService mới; StudySessionService/IStudySessionService/StudySessionsController, LearningEvent; token propagation và QUIZ metadata eligibility trong diagnosis service/interface/repository. State machine thresholds/cycle semantics giữ nguyên.
- Schema: migration HardenSrsLearningFlow + Designer mới, AppDbContext, Snapshot, HashVersion trong SrsIdempotencyRecord; inspection SQL expected history cập nhật.
- Safety: ApiBaseController rethrow cancellation, giữ safe unexpected error handler.
- Tests: bốn file mới nêu trên; các legacy tests/fixtures được điều chỉnh như mục 16.
- Documentation: file này.

Manifest đầu task đối chiếu SHA256: **14 added + 32 modified, 0 deleted; 0 migrations/Designer cũ bị sửa**. Không xóa source files. Branch giữ `fix/update-model`; working tree vẫn dirty/untracked để review. Git stat với HEAD gộp cả thay đổi cũ nên không dùng nó làm số dòng riêng của task. Không git add/commit/push/reset, không sửa frontend/config secrets hoặc migrations cũ.

## 18. Safe migration and deployment checklist

Đây là checklist cho người dùng thực hiện sau review, không phải các bước đã chạy vào DB ứng dụng:

1. Chọn rõ development target; chạy read-only `docs/sql/InspectMigrationBaseline.sql` bằng tài khoản đọc metadata/data. Kiểm tra đúng DB_NAME/history, schema và FK trust. Không kết luận B là đủ an toàn upgrade.
2. Kiểm tra dữ liệu user/scheduling trước migration mới (chỉ đọc):

```sql
SELECT s.Id, s.UserId FROM dbo.UserReviewStates s
LEFT JOIN dbo.Users u ON u.Id=s.UserId WHERE u.Id IS NULL;
SELECT Id, UserId, QuestionId FROM dbo.UserReviewStates WHERE NOT (
  RepetitionCount BETWEEN 0 AND 2147483646 AND LapseCount BETWEEN 0 AND 2147483646
  AND IntervalDays BETWEEN 0 AND 3652058 AND EaseFactor BETWEEN 1.30 AND 99.99
  AND (RepetitionCount=0 OR IntervalDays>0));
```

3. Có orphan/out-of-range/missing history/schema mismatch: **STOP**, bảo toàn dữ liệu, tìm provenance và lập reconciliation/repair được review. Không DELETE/truncate, INSERT history hoặc clamp lịch sử tự động. Thiếu history của SRS baseline không được chữa chỉ bằng migration cuối.
4. Backup/restore vào môi trường riêng; rehearsal từ **đúng applied baseline**, so sánh sessions/answers/events/receipts/state/mastery/diagnosis trước/sau. Tests synthetic đã chạy không thay thế rehearsal dữ liệu thật.
5. Review SQL upgrade offline, ví dụ `dotnet ef migrations script <VERIFIED_BASELINE> 20261213002842_HardenSrsLearningFlow --project QuizArena/QuizArena.csproj --output <REVIEW_PATH>`; không dùng database update vào app DB để "kiểm tra".
6. Dừng/coordinated rollout toàn bộ learning writers. Không chạy backend cũ không dùng mastery fence cùng backend mới. Không tự backfill SrsProcessedAt để chạy lại quiz lịch sử; không sửa diagnosis cycles hoặc receipts.
7. Frontend/client consumer phải xử lý nullable totalMastered và validation 400; smoke test owner replay, changed eligibility, quiz replay, five read/write APIs, UTC và unexpected errors trên dev đã migrate hợp lệ.
8. Production migration/deployment cần approval riêng, load/locking review, dependency advisory review, backup/rollback plan. Chưa có approval hoặc baseline thì **NO-GO**.

Development DB mới: có thể dùng full migration chain đã kiểm chứng trên SQL test riêng. Development DB đang có dữ liệu: BLOCKED đến khi inspect/rehearsal. Frontend/backend integration: dùng dev schema hợp lệ; actual browser acceptance NOT RUN. Production migration/deployment: NOT RUN / NO-GO trong phiên này.
