# Misconception Diagnosis Phase 1 — Hardening & Stabilization

Ngày kiểm chứng: 13/12/2026, Asia/Saigon. Repository: `D:\QuizArenaProject`.

## 1. Executive Summary

Đã sửa H1, H2, M1–M5 và document Low finding trong source hiện tại, bổ sung kiểm thử hồi quy, SQL Server và migration. Giữ lifecycle Phase 1, SM2 scheduler, authentication, các GET diagnosis và atomic SaveChanges. Không triển khai Phase 2, frontend, public write API, backfill LearningEvent, commit/push hoặc deployment.

**H3 đối với database ứng dụng hiện hữu: BLOCKED.** Migration discovery, model và các baseline giả lập đã được kiểm chứng; không có bằng chứng về baseline thật vì không kết nối database ứng dụng/production. Không kết luận database hiện tại đang hỏng và không tuyên bố H3 đã RESOLVED.

Kết quả cuối: **424 passed, 0 failed, 0 skipped**, gồm 41 SQL Server cases thực chạy. Release build: 0 errors, 19 warnings. EF offline: không có pending model changes; nhận diện đủ 15 migrations. Xem mục 10–11 cho phạm vi và giới hạn bằng chứng.

### Finding Resolution Matrix

| Finding | Root Cause | Files Changed | Fix | Regression Test | Status |
|---|---|---|---|---|---|
| H1 | SRS ghi REVIEW AttemptNo=1 cho mọi lần review | SrsService, ISrsRepository, SrsRepository, SqlServerWriteConflicts | Cấp số theo stream; unique index + RowVersion; reload toàn bộ và tính lại sau race; tối đa 3 commit attempts | Repeated reviews, concurrent distinct/same keys, replay payload, rollback trên SQL Server | FIXED |
| H2 | Lookup ClientKey toàn cục trả kết quả mà chưa kiểm tra owner | StudySessionService | Mọi đường tạo response qua guard UserId; giữ global unique ClientKey; sai owner trả 404 an toàn | Owner replay, initial denial, concurrent cross-user winner/loser, không lộ metrics | FIXED |
| H3 | Schema SRS có thể tồn tại nhưng thiếu history; discovery không chứng minh baseline | Hai migration mới, inspection script, HardeningMigrationTests | Full EF Migrate, upgrade có dữ liệu và các baseline A–E trên DB dùng một lần; script chỉ đọc và quy trình reconciliation | Empty chain, tracked upgrade, missing foundation/idempotency history, EnsureCreated, orphan/schema mismatch, old diagnosis history | BLOCKED — baseline ứng dụng chưa xác minh; phần công cụ/kiểm chứng giả lập đã hoàn tất |
| M1 | Chưa có ranh giới source event giữa các cycle; thứ tự array ảnh hưởng batch | Diagnosis service/repository/interfaces, StudySessionService, models, migrations | Canonical batch; UTC và timestamp validation; source time/ID boundary; receipt cho event bị bỏ qua | Late supporting/recovery, same-time identity, permutations, failed-cycle boundary, multiple transitions, concurrent events | FIXED |
| M2 | FK đơn không ràng buộc cùng owner và QuestionId | Model configuration, evidence/transition models, migration | Identity bridge UserId và composite alternate keys/FKs; giữ cycle-parent FK và one-open index | SQL Server từ chối khác owner/question/parent/cycle và duplicate evidence/open cycle | FIXED |
| M3 | Detail dùng nhiều SELECT có thể đọc các phiên bản khác nhau | MisconceptionRepository, IMisconceptionRepository, MisconceptionService | Một projection, transaction Serializable ngắn cho aggregate; không đổi cấu hình DB | Detail đồng thời resolve/failure/reopen; kiểm tra một SELECT; từ chối outer transaction yếu | FIXED |
| M4 | Unexpected exception trả raw message; heuristic text có thể bypass phân loại | ApiBaseController | Typed business status; unexpected 500 generic + traceId; full exception chỉ ở server log | Cả generic/nongeneric handler, business statuses, SRS/Study controllers, provider/FV errors | FIXED |
| M5 | IsUniqueIndexViolation luôn true; catch quá rộng | SrsService, StudySessionService, SqlServerWriteConflicts, Diagnosis service | SQL errors 2601/2627 + đúng tên index cho phép; RowVersion riêng; FK/CHECK/deadlock/unknown propagate | Known indexes, optimistic retry/reload/exhaustion, SQL 547, deadlock 1205 thật, unknown DbUpdateException | FIXED |
| Low | currentCycle thực tế là latest, kể cả đã đóng | MisconceptionDtos, tài liệu này | Giữ field; document EndedAt/status; summary của latest cycle | Closed latest cycle vẫn trả trong detail | FIXED |

## 2. High Findings Resolution

### H1 — SRS AttemptNo và atomic retry

`LearningEvent.AttemptNo` là số thứ tự toàn bộ stream `(UserId, QuestionId, Mode)`, khác số lượt trong một StudySession. REVIEW mới đọc số lớn nhất + 1. Việc cấp số được bảo vệ bằng unique index hiện hữu và RowVersion của review state, không dựa riêng vào kết quả MAX. Cạnh tranh insert/update khiến SaveChanges rollback; service xóa tracking, nạp lại idempotency receipt và review state rồi chạy lại SM2/cấp AttemptNo. Tối đa **3 commit attempts = 2 retries**.

Cùng key chỉ replay sau khi tìm được persisted receipt theo user/endpoint/key và so sánh payload hash. Khác payload trả ConflictException. Unique violation tự nó không chứng minh replay. Review state, session, LearningEvent, mastery và receipt vẫn lưu bằng một SaveChanges. Bỏ catch nuốt lỗi mastery để persistence failure không để lại kết quả review giả thành công. `SM2Scheduler.cs` không thay đổi trong task này.

### H2 — ownership ở mọi replay path

Giữ unique ClientKey toàn hệ thống. `ToResult` bắt buộc authenticated UserId và kiểm tra owner trước khi đọc các trường trả về. Initial lookup, winner lookup sau conflict và normal result đều gọi guard này. Sai owner nhận 404 với message `StudySession với mã 'requested' không tồn tại.`; không đưa ClientKey, UserId, SessionId, score, accuracy hoặc duration của chủ sở hữu vào lỗi.

Không chuyển schema sang user-scoped key. User B muốn ghi session riêng phải dùng key riêng. Các validate input vẫn có thể trả lỗi trước lookup, nhưng không dựa vào nội dung session của A.

### H3 — không tự ép migration history

Đã đọc chain SRS/diagnosis, Designer, Snapshot, indexes/FKs và kiểm tra discovery offline. Các migration cũ có sẵn trước task này, gồm cả SRS Designer, **không bị sửa**. Hai migration bổ sung chỉ được apply vào generated databases trong LocalDB riêng.

Không có câu lệnh reconciliation tự động, không thêm history row vào DB thật, không xóa SRS để chạy lại. Tình huống C/D được cố ý tạo trong DB test; EF thất bại thay vì âm thầm nhận schema đó là đã migrate. Baseline thật còn BLOCKED; cần quy trình mục 14 trước khi cho phép upgrade DB hiện hữu.

## 3. Medium Findings Resolution

### M1 — semantics của event ordering

Phase 1 dùng processing order cho event hợp lệ, với những ràng buộc sau:

1. Chỉ kết quả objective do server chấm ở LEARN/TEST/EXAM/SMART_PRACTICE; không dùng REVIEW/FLASHCARD hoặc review self-rating làm evidence. Authoritative MANUAL/RULE mapping, question approved và concept active được kiểm tra ở repository và service.
2. StudySession gán `AnsweredAt` và `CreatedAt` từ server khi finish. Client không cung cấp AnsweredAt cho diagnosis. Không suy thời điểm từng câu từ client StartedAt hay tự tạo timestamp xen kẽ.
3. Trong session, canonical order là `(input AttemptNo, QuestionId)`, sau khi đã chấm đáp án và kiểm tra duplicate. Input AttemptNo là round hiện có, không phải bằng chứng thời gian. LearningEvent được tạo theo thứ tự này; array permutations cho cùng dữ liệu không thay lifecycle.
4. Batch sắp theo UTC AnsweredAt; persisted event đồng thời dùng durable ID; unsaved events đồng thời giữ canonical order của caller. SQL datetime2 trả Kind=Unspecified được hiểu là UTC. Local DateTime chuyển sang UTC.
5. Timestamp default, AnsweredAt lớn hơn CreatedAt hoặc lớn hơn thời điểm server xử lý bị receipt `IGNORED_TIMESTAMP`. Không sửa timestamp nguồn. `DiagnosisProcessedAt` là processing time; FirstDetectedAt/LastDetectedAt/transition CreatedAt cũng là thời điểm xử lý.
6. `LastEvidenceAnsweredAt/LastEvidenceLearningEventId` giữ **source lớn nhất đã chấp nhận**, không phải ngưỡng loại bỏ mọi event out-of-order trong cùng cycle. Khi resolve/fail, thời điểm đóng dùng source lớn nhất đó để không tạo EndedAt trước evidence đã ghi. Trigger chuyển state vẫn được giữ trên transition.
7. Cycle kế tiếp có boundary riêng `EvidenceNotBefore/EvidenceBoundaryEventId`, exclusive theo `(AnsweredAt, durable ID)` của lần đóng trước. Event thuộc vùng cycle cũ không resolve/fail/reopen cycle mới. Recovery trước StartedAt của cycle luôn bị loại. Event cùng timestamp nhưng ID trước first evidence của cycle không được dùng để recovery.
8. Supporting đến không theo thứ tự trong reopen window nhưng sau boundary của lần resolve vẫn được tính. Với cycle phát hiện đầu tiên, supporting request đã bắt đầu xử lý trước khi competing writer tạo parent được giữ hợp lệ khi retry; replay bắt đầu muộn không có ngoại lệ này. Không có ngoại lệ cho recovery trước start hoặc event xuyên boundary của cycle trước.

Receipt có kết quả `APPLIED`, `IGNORED_RESULT`, `IGNORED_MAPPING`, `IGNORED_STATE`, `IGNORED_LATE`, `IGNORED_TIMESTAMP`. Với event map nhiều concept, APPLIED nghĩa là ít nhất một concept được áp dụng; không phải receipt riêng cho từng mapping. Event có receipt không được xử lý lại. Migration không chạy diagnosis trên LearningEvent lịch sử.

Giới hạn: không có thời điểm server xác nhận từng câu trước finish nên canonical order là quy tắc deterministic, không tuyên bố tái tạo chronology thực tế của các câu trả lời. Cần đồng hồ UTC nhất quán giữa các backend nodes. Không tự viết lại lifecycle lịch sử nếu dữ liệu cũ đã out-of-order.

### M2 — DB invariants và application invariants

DB bảo vệ bằng composite keys/FKs:

| Quan hệ | Bảo vệ |
|---|---|
| Evidence → parent | `(UserMisconceptionId, UserId)` cùng identity parent |
| Evidence → source | `(LearningEventId, UserId, QuestionId)` khớp source event |
| Transition → parent/source | Cùng UserId với parent và event |
| Evidence/transition → cycle | Composite `(CycleId, UserMisconceptionId)` hiện hữu |
| Parent → max source | `(LastEvidenceLearningEventId, UserId)` khớp owner |
| Cycle → boundary source | FK EventId bảo đảm event tồn tại |
| Uniqueness | Một open cycle, cycle number, một evidence/event/parent, transition dedup và event attempt stream |

`UserId` trên evidence/transition là identity bridge có lý do cụ thể: SQL Server cần cùng cột để ràng buộc hai FK. Không thêm counter hoặc CurrentCycleId.

Application service vẫn chịu trách nhiệm về concept mapping authority/snapshot, state machine, source timestamp tương ứng với boundary, lựa chọn đúng boundary owner và loại objective evidence. FK boundary của cycle chỉ kiểm tra event tồn tại; không tuyên bố FK đó bảo vệ mọi semantics về thời gian/user. MANUAL/RULE mappings có thể đổi sau này, nên snapshot lịch sử không được ép khớp mapping hiện tại bằng FK nghiệp vụ.

Các test identity/duplicate nêu trong matrix dùng SQL Server thật; setup chọn source chưa được dùng để tránh unique violation che mất FK violation cần kiểm tra. Các test authority/lifecycle là application tests riêng.

### M3 — detail nhất quán

Parent fields, latest cycle, ResolvedAt/EndedAt và bốn summary aggregates được EF dịch trong **một SELECT**. Trên SQL Server dùng locking READ COMMITTED, một SELECT phức tạp không tự bảo đảm mọi phần cùng phiên bản khi writer có thể chạy xen kẽ; vì vậy repository giữ transaction Serializable chỉ trong aggregate read rồi commit ngay. Không bật RCSI/SNAPSHOT toàn DB và không dùng dirty reads.

Nếu caller đã có transaction, chỉ chấp nhận Serializable hoặc Snapshot; outer transaction yếu bị từ chối rõ ràng. Test SQL giữ read đang mở, chạy concurrent resolve/verification failure/reopen, xác minh writer đợi read hoàn tất, response trước/sau đều hợp lệ. Không cam kết không có blocking/deadlock; read transaction cần ngắn và phải đo trên tải thực trước production. Không dùng NoTracking thay cho isolation.

### M4 — exception disclosure

Cả hai overload handler giữ typed validation 400, unauthorized 401, not found 404 và business conflict 409. FluentValidation exception trả 400 với message cố định; raw DbUpdateConcurrencyException trả 409 với message cố định. Unexpected exception trả 500 `{ error, traceId }`, không đưa message/stack/inner exception/SQL/connection string ra client. Server Serilog nhận đầy đủ exception và cùng TraceId.

Bỏ heuristic tìm chuỗi `already in use`/`do not match`: unexpected exception chứa những chuỗi đó vẫn là 500 an toàn. Đây là thay đổi bảo mật có chủ đích; code muốn trả business 400 phải ném typed validation exception. Không redesign error framework. Existing Study/SRS controllers và full regression đã chạy lại.

### M5 — SQL Server classification

`SqlServerWriteConflicts` chỉ nhận SQL 2601/2627 nếu message có đúng tên constraint/index trong allowlist của unit đang commit. Đọc từng SqlError trong collection. DbUpdateConcurrencyException được nhận riêng.

FK/CHECK 547, deadlock 1205, connection errors, unknown DbUpdateException và duplicate ở index ngoài allowlist được propagate, không đổi tất cả thành 409 và không retry vô nghĩa. Handler ngoài cùng ghi log/500 generic cho unexpected. SQL test tạo deadlock 1205 thật bằng hai transaction, kiểm tra classifier và SRS không tự retry nó. Lỗi connection/unknown được kiểm tra ở nhánh propagate bằng test exception; không cố gây mất kết nối DB ứng dụng.

Diagnosis, Study và SRS dùng chung limit 3 commit attempts. Retry luôn xóa tracking và tái tạo unit từ dữ liệu mới; không save riêng evidence/receipt. Study giữ compatibility cho InvalidOperationException collision của InMemory tests, nhưng SQL duplicate retry yêu cầu đúng event-attempt index và có rival event thực sự.

## 4. Low Finding Resolution

`currentCycle` tiếp tục là **latest cycle, bao gồm cycle đã đóng**. `evidenceSummary` là summary của latest cycle đó. Frontend kiểm tra `endedAt != null` và status để nhận biết đã đóng; không suy open từ tên field. Khi đang REOPEN_PENDING, parent vẫn RESOLVED cho đến supporting thứ hai từ question khác; parent status và cycle status có thể khác nhau một cách hợp lệ. XML DTO và regression test ghi nhận contract này. Không đổi tên/xóa field.

## 5. Database Schema Changes

Chỉ thêm hai migrations cùng Designer và cập nhật Snapshot:

- `20261212225140_HardenMisconceptionPhaseOne`: thêm identity bridges, composite keys/FKs, metadata max source trên parent, nullable DiagnosisResult nvarchar(40), index `(UserId, UpdatedAt, Id)` cho list. Preflight từ chối orphan/mismatched evidence/transition, cycle-parent FKs thiếu/disabled/untrusted và one-open filtered index không đúng. UserId được thêm nullable, derive từ parent đã kiểm tra rồi chuyển required; không dùng default 0.
- `20261212231434_AddMisconceptionCycleEvidenceBoundary`: thêm nullable EvidenceNotBefore/EventId, index/FK boundary. Derive từ source evidence đã ghi của cycle trước; cycle ACTIVE sau failed verification còn xét supporting trigger của cycle mới. Cycle >1 thiếu source boundary khiến migration dừng, không chế timestamp hoặc rewrite status/history.

Các metadata mới derive từ evidence đã tồn tại để bảo vệ schema/ordering; không tạo diagnosis/evidence từ raw LearningEvents cũ. Receipt cũ vẫn nguyên, DiagnosisResult cũ nullable. Không xóa learning data. Down của migration mới bỏ metadata/constraints mới; raw Up/Down được kiểm tra trên disposable DB. Down không phải phương án rollback production tự động.

## 6. Migration Readiness

| Baseline | Đã kiểm chứng trong test | Hướng xử lý |
|---|---|---|
| A — DB trống | Full **EF Migrate**, đủ history 15 migrations; seed và diagnosis chạy được | GO cho development DB mới đã xác nhận đúng target |
| B — history prefix hợp lệ | Upgrade từ SRS baseline có review state, session, event và receipt; giữ dữ liệu, review tiếp tạo AttemptNo=2; upgrade cả diagnosis history/failed cycle có sẵn | Cần inspect/schema comparison và rehearsal trên bản sao của DB thực |
| C — SRS có table nhưng thiếu history | Kiểm tra cả foundation UserReviewStates và idempotency table; inspector trả C; EF không tự baseline, dữ liệu còn nguyên khi migrate lỗi | STOP; đối chiếu schema/provenance, lập reconciliation riêng |
| D — schema từ EnsureCreated | Inspector nhận schema untracked; Migrate thất bại, không tự ghi history để hợp thức hóa | STOP; schema không chứng minh nguồn tạo là EnsureCreated hay manual |
| E — orphan/schema mismatch | Orphan bị phát hiện, upgrade FK rollback; index/key schema lệch bị phát hiện trước upgrade; evidence identity sai bị migration preflight chặn | STOP; sửa theo kế hoạch có review/backup |

Inspector trả B chỉ nghĩa là tracked prefix không vi phạm các kiểm tra đã lập trình, không chứng minh toàn bộ historical schema tương đương migration. Cần đọc result sets metadata và so sánh schema đầy đủ. Test EnsureCreated chỉ phục vụ mô phỏng D hoặc kiểm tra constraints ở fixture khác; bằng chứng full migration/upgrade dùng EF Migrate thật.

Database ứng dụng hiện hữu **chưa được inspect**. Không tự suy applied/pending từ `migrations list --no-connect`; lệnh đó chỉ kiểm tra discovery. Hai migration mới không thể chữa missing history ở migration cũ, vì EF cần đi qua migration đó trước.

## 7. API Contract Changes

Giữ nguyên routes/DTO của Phase 1 GET, SRS review và Study finish. Không có public resolve/evidence write endpoint mới. SRS same-key trả đúng response đã lưu; Study owner replay giữ `wasAlreadyRecorded`. Cross-user ClientKey trả 404 an toàn thay vì lộ session.

Unexpected response 500 thêm traceId và message generic; typed business errors giữ status/message an toàn. Raw concurrency/FV exception có status/message cố định như mục 3. `currentCycle` giữ semantics latest, không đổi shape. Source receipt/boundary/identity bridges là metadata backend, không đưa implementation fields mới vào product flow.

## 8. Security Improvements

Ownership được kiểm tra ở cổng response dùng chung cho mọi replay path. Authenticated UserId vẫn lấy từ authentication hiện hữu. Server grading và mapping authority giữ nguyên. Composite FKs chặn việc ghi source của user/question khác ngay cả khi bypass service. Error handler không gửi persistence internals ra client; chi tiết chỉ nằm trong log server có trace để đối chiếu.

SQL fixtures chỉ chấp nhận `(localdb)\QuizArenaHardeningTests` với integrated security, xác minh IsLocalDB qua master, tự sinh tên DB có prefix riêng và kiểm tra source/prefix trước cleanup. Không lấy connection string ứng dụng để chạy destructive tests.

## 9. Performance Improvements

Batch load authoritative mappings một lần cho distinct QuestionIds trong processing scope; parent đã load/stage được dùng lại trong DbContext. SQL test một session 1.000 answers đo đúng **1 mapping SELECT**, tạo 1.000 evidence; detail dùng **1 SELECT**, summary chính xác 1.000.

Threshold distinct questions dùng `Distinct().Take(2)` ở SQL và union phần staged rồi cap; không materialize toàn bộ lịch sử chỉ để hỏi đã đủ hai câu hay chưa. Chỉ load first evidence của open cycle cho equal-time identity check, không load toàn bộ evidence. Index user/UpdatedAt/Id hỗ trợ list order.

Giới hạn còn lại: nhiều concept/cycle vẫn có thể phát sinh query cho parent/cycle/count; không tuyên bố mọi N+1 đã biến mất. OFFSET sâu vẫn có chi phí. Mastery rebuild đọc lịch sử theo kiến trúc hiện có, không bị viết lại trong task. Không có production load benchmark, query-plan survey hoặc xác nhận throughput/p95; test query count không thay thế benchmark.

## 10. Test Results

**424 passed, 0 failed, 0 skipped; tổng 424, thời gian 2 phút 13 giây** ở lượt full suite cuối, VSTest exit code 0.

Suite hiện tại gồm 369 cases đã có trước task và 55 cases mới: 25 HardeningTests, 19 HardeningSqlTests, 11 HardeningMigrationTests. **41 SQL Server cases thực chạy** gồm 11 SQL cases cũ + 19 hardening SQL + 11 migration; không lấy kết quả 369/369 cũ làm bằng chứng phiên này.

Coverage mới: H2 owner replay/cross-user race; H1 repeated/concurrent attempts, exact replay/hash mismatch và atomic rollback; M1 late/out-of-order/equal-time/batch nhiều transitions và concurrency; M2 SQL identity/uniqueness failures; M3 read trong resolve/failure/reopen và outer isolation guard; M4 typed/generic/nongeneric/controller errors; M5 optimistic reload, exhaustion, exact duplicate classifier, SQL FK/CHECK và real deadlock.

Migration cases kiểm tra chain mới từ empty DB, preserved SRS data, missing history ở hai giai đoạn SRS, untracked schema, orphan/schema mismatch, preserved old diagnosis metadata, historical identity mismatch và failed-cycle boundary. Test cũ kiểm tra raw migration Up/Down đã được mở rộng cho hai migrations mới; không thay expected lifecycle để ép PASS.

Môi trường: .NET 8 SDK 8.0.412, SQL Server LocalDB riêng `QuizArenaHardeningTests`, database sinh GUID rồi xóa sau test. Instance này được tạo riêng trong task, ban đầu chỉ có bốn system databases. Vì máy gặp memory/thread pressure, instance test được giới hạn max server memory 512 MB, max worker threads 128 và affinity mask 3; không đổi cấu hình instance ứng dụng. Các lần fail pre-login/memory ở môi trường được xử lý trước khi lấy kết quả cuối.

Một lượt full suite trước đó đạt 423/423; sau khi thêm case missing foundation history, lượt chạy tiếp bị ngắt cùng đợt máy thiếu RAM và không được tính PASS. Lượt cuối dùng trực tiếp VSTest trên Debug assembly vừa compile từ source hiện tại, với `DOTNET_PROCESSOR_COUNT=2` để giảm tài nguyên; kết quả chính thức ở trên chỉ lấy từ lượt hoàn tất này.

Chưa chạy: browser/frontend integration thực, benchmark tải production, nâng cấp bản sao DB ứng dụng thực, migration/deployment production. Test mô phỏng không xác minh dữ liệu thật.

## 11. Build Results

`dotnet build QuizArena/QuizArena.sln -c Release --no-restore`: **Build succeeded, 0 errors, 19 warnings**.

Đã rebuild Release lần cuối sau case test bổ sung bằng `-t:Rebuild -m:1 /p:UseSharedCompilation=false /nodeReuse:false` và `DOTNET_PROCESSOR_COUNT=2`: exit code 0, vẫn 19 warnings/0 errors, 28 giây.

Warnings gồm 5 package advisory warnings đã có trong dependencies (3 AutoMapper high, MailKit moderate, MimeKit moderate), 11 compiler warnings backend ở AnalyticsService, UserDtoTestResponse, Program, QuestionService, RoomService, RoomGameService, và 3 warnings test ở RecommendationTests/AiBattlePersistenceTests/ServerTimingTests. Không có warning trỏ vào code hardening mới. Không nâng dependency ngoài phạm vi task; những advisory này cần xử lý riêng trước quyết định production.

`dotnet ef migrations has-pending-model-changes --project QuizArena/QuizArena.csproj --no-build`: không có model changes sau migration cuối. `migrations list --no-connect`: đủ 15 IDs; không truy vấn applied status của DB ứng dụng. `git diff --check`: không có whitespace errors; Git có thông báo LF/CRLF cho hai file hiện hữu.

## 12. Remaining Risks

- H3 baseline ứng dụng còn BLOCKED; script preflight không phải schema equivalence proof hoặc repair tool.
- UserId bridge required khiến backend cũ ghi evidence/transition không còn tương thích với schema mới. Cần phối hợp dừng writer/rollout schema và backend, không mặc định rolling deployment hỗn hợp an toàn.
- Lịch sử cũ không được tự hồi tố. Migration dừng khi thiếu boundary source/identity sai; cần điều tra dữ liệu thay vì bỏ constraint.
- Retry giới hạn 3 attempts; tải tranh chấp cao vẫn có thể trả 409. Deadlock/connection failure propagate qua generic 500; không có retry worker/background reprocessing mới.
- Serializable detail có thể block writer hoặc gặp deadlock; chưa đo trên workload production. Mapping authority validation và boundary semantics vẫn do service bảo vệ như mục M2.
- Timestamp cần UTC và clock consistency; canonical session order không chứng minh chronology thật. Không có historical LearningEvent backfill.
- Mastery architecture và deep pagination chưa tối ưu toàn diện. Package/compiler warnings còn tồn tại; không có kết luận hệ thống tuyệt đối không còn bug.

## 13. Files Added/Modified

Phân loại dưới đây so với hash source lúc bắt đầu hardening, không phải so với Git HEAD (working tree đã có nhiều file Phase 1/SRS untracked).

**11 file mới:**

- `QuizArena/Data/SqlServerWriteConflicts.cs`.
- `QuizArena/Migrations/20261212225140_HardenMisconceptionPhaseOne.cs` và `.Designer.cs`.
- `QuizArena/Migrations/20261212231434_AddMisconceptionCycleEvidenceBoundary.cs` và `.Designer.cs`.
- `QuizArena.Tests/HardeningTests.cs`, `HardeningSqlTests.cs`, `HardeningMigrationTests.cs`, `HardeningSqlDatabase.cs`.
- `docs/sql/InspectMigrationBaseline.sql`.
- `docs/MISCONCEPTION_DIAGNOSIS_HARDENING.md`.

**21 file có sẵn được sửa:**

- `QuizArena/Controllers/ApiBaseController.cs`.
- `QuizArena/Data/MisconceptionModelConfiguration.cs`.
- `QuizArena/DTOs/MisconceptionDtos.cs`.
- `QuizArena/Interfaces/IMisconceptionDiagnosisService.cs`, `IMisconceptionRepository.cs`, `ISrsRepository.cs`.
- `QuizArena/Migrations/AppDbContextModelSnapshot.cs`.
- `QuizArena/Models/LearningEvent.cs`, `MisconceptionCycle.cs`, `MisconceptionEvidence.cs`, `MisconceptionStateTransition.cs`, `UserMisconception.cs`.
- `QuizArena/Repositories/MisconceptionRepository.cs`, `SrsRepository.cs`.
- `QuizArena/Services/MisconceptionDiagnosisService.cs`, `MisconceptionService.cs`, `SrsService.cs`, `StudySessionService.cs`.
- `QuizArena.Tests/MisconceptionSqlServerTests.cs`, `QuizArena.Tests/QuizArena.Tests.csproj`.
- `docs/MISCONCEPTION_DIAGNOSIS_IMPLEMENTATION.md`: chỉ thêm chỉ dẫn tới báo cáo hardening; giữ kết quả lịch sử riêng.

## 14. Manual Verification Instructions

### Read-only baseline inspection — do người dùng thực hiện

Chọn rõ **development instance và database cần kiểm tra**, dùng tài khoản chỉ đọc metadata/data. Chưa apply migration. Ví dụ từ repository root, thay placeholder bằng development target đã xác minh:

```powershell
sqlcmd -S '<DEVELOPMENT_INSTANCE>' -d '<DEVELOPMENT_DATABASE>' -E -b -i 'docs/sql/InspectMigrationBaseline.sql'
```

Script chỉ SELECT metadata/data và dùng table variables để tổng hợp kết quả, không sửa persisted schema/data/history. Đọc toàn bộ result sets: BaselineCode/DatabaseName, issues, history IDs, indexes và FK trust. Nếu thiếu quyền hoặc script lỗi vì schema lệch nặng, kết quả là chưa xác minh; không suy B. Không dùng placeholder production.

A/B: xác nhận provenance/history đầy đủ và so sánh schema với migration target. B vẫn cần backup/restore vào môi trường riêng, chạy upgrade rehearsal trên bản sao, so sánh row counts và SRS state/event/receipt/diagnosis history trước/sau. C/D/E: dừng upgrade; xác định migration/schema thực đã được provision thế nào, lập kế hoạch reconciliation có review, giữ backup và kiểm chứng trên bản sao. Không tự INSERT history, DROP SRS hoặc EnsureCreated để vượt lỗi. Không cung cấp repair SQL chung khi chưa biết baseline.

Sau khi rehearsal đạt, review SQL upgrade script của **đúng baseline**, coordinated backend/schema rollout và rollback plan. Có thể tạo script offline (không apply DB):

```powershell
dotnet ef migrations script <VERIFIED_BASELINE_MIGRATION> 20261212231434_AddMisconceptionCycleEvidenceBoundary --project QuizArena/QuizArena.csproj --output <REVIEW_SQL_PATH>
```

Không chạy `database update` vào DB ứng dụng như một bước kiểm tra. Task này chưa thực hiện bước đó.

### Chạy lại automated verification

Instance test riêng đã được giữ ở trạng thái stopped sau cleanup; không còn database test. Khi muốn chạy lại trên máy này:

```powershell
sqllocaldb start QuizArenaHardeningTests
$env:QUIZARENA_HARDENING_SQLSERVER = 'Server=(localdb)\QuizArenaHardeningTests;Integrated Security=True;TrustServerCertificate=True;Encrypt=False'
$env:QUIZARENA_TEST_SQLSERVER = $env:QUIZARENA_HARDENING_SQLSERVER
$env:DOTNET_PROCESSOR_COUNT = '2'
dotnet test QuizArena/QuizArena.sln --no-restore --logger 'console;verbosity=minimal'
dotnet build QuizArena/QuizArena.sln -c Release --no-restore
dotnet ef migrations has-pending-model-changes --project QuizArena/QuizArena.csproj --no-build
dotnet ef migrations list --project QuizArena/QuizArena.csproj --no-build --no-connect
sqllocaldb stop QuizArenaHardeningTests
```

Trên máy khác, tạo LocalDB instance **riêng** mang tên này sau khi xác minh tên chưa được dùng cho ứng dụng; không trỏ env sang SQLEXPRESS hay connection string ứng dụng. Nếu không đặt hai env, SQL tests sẽ skip; kết quả đó không tương đương lần kiểm chứng SQL thực của báo cáo này.

### Manual API smoke trên development DB đã migrate hợp lệ

User A finish với key K, A replay nhận lại kết quả, B dùng K chỉ nhận 404 và không có metrics của A. SRS cùng question với key khác phải có AttemptNo tăng, cùng key không thêm row, cùng key khác payload trả 409. Detail sau resolve vẫn trả latest closed currentCycle; kiểm tra endedAt. Khi reopen pending, parent RESOLVED và cycle REOPEN_PENDING là hợp lệ. Unexpected internal failure chỉ trả generic error/traceId, tra chi tiết bằng log server. Không inject evidence qua public API vì không có endpoint đó.

## 15. Git Diff Summary

Working tree đã dirty/untracked trước khi task bắt đầu. So hash baseline: hardening có **11 added + 21 modified, 0 deleted** sau khi thêm báo cáo/link tài liệu. Không tính các file Phase 1/SRS có sẵn thành file mới của hardening. `Program.cs`, `AppDbContext.cs`, `Question.cs`, SM2Scheduler và toàn bộ migrations cũ/Designer giữ nguyên hash đầu task.

`git diff --stat` chỉ phản ánh tracked diff với HEAD và gộp cả thay đổi có sẵn; untracked implementation không hiện đủ ở stat đó. Vì vậy không dùng số dòng Git HEAD để tuyên bố toàn bộ là thay đổi task này. Không git add/commit/push/reset, không sửa secrets/appsettings. Log build/test tạm của task được dọn sau khi ghi nhận kết quả; report này là bản tổng hợp kiểm chứng.

### Final decisions

| Mục tiêu | Quyết định | Điều kiện/lý do |
|---|---|---|
| Development database mới | **GO** | Target mới/riêng được xác nhận; full EF chain đã chạy trên SQL LocalDB; migration ứng dụng vẫn do người dùng chủ động thực hiện |
| Development database đang có dữ liệu | **NO-GO / BLOCKED** | Chưa inspect baseline thật, chưa rehearsal trên bản sao; không suy từ baseline giả lập |
| Frontend Integration Phase 1 | **GO** | Dùng development DB đã migrate hợp lệ; tuân currentCycle/endedAt và safe errors; không bao gồm frontend redesign |
| Phase 2 | **NO-GO cho triển khai trong task này** | Ngoài phạm vi; chưa có yêu cầu thiết kế/acceptance/review cho Phase 2 |
| Production Migration | **NO-GO** | Baseline thật, data validation, coordinated rollout/rollback và rehearsal chưa được xác minh |
| Production Deployment | **NO-GO** | Chưa xác minh production readiness/load, schema rollout và các dependency advisory còn tồn tại |
