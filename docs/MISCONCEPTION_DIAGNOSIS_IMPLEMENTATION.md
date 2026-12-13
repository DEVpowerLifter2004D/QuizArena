# Misconception Diagnosis System — báo cáo triển khai

> Báo cáo này ghi nhận phiên triển khai ban đầu. Kết quả sửa lỗi, kiểm thử và migration readiness mới nhất nằm trong [báo cáo Hardening & Stabilization](MISCONCEPTION_DIAGNOSIS_HARDENING.md); không dùng số test lịch sử dưới đây làm kết quả hardening. SQL fixtures hiện chỉ chấp nhận LocalDB riêng theo hướng dẫn trong báo cáo mới.

Ngày: 13/12/2026. Phạm vi: backend Phase 1, .NET 8 / EF Core 9 / SQL Server.

## 1. Audit và quyết định triển khai

Đã đọc `MISCONCEPTION_DIAGNOSIS_DESIGN.md`, đối chiếu code hiện tại trước khi sửa. Các quy tắc đã chốt trong yêu cầu được ưu tiên: tạo PENDING từ evidence đầu tiên; không tạo cycle mới khi ACTIVE nhận thêm supporting; REOPEN_PENDING giữ parent RESOLVED; không có API tự resolve; không lưu counter hay CurrentCycleId.

Convention giữ nguyên: Controller → Service → Repository, interface trong `Interfaces/`, DTO trong `DTOs/`, FluentValidation tự đăng ký từ assembly Program, AutoMapper profile đăng ký tại Program, controller dùng `ApiBaseController` và exception hiện có.

`QuestionConcept` có `Source`, `Confidence`, `CreatedAt`; nguồn chính thức là `ConceptMappingSources.Manual` / `Rule`. Query chẩn đoán lấy đầy đủ mapping và question/concept để tạo snapshot; hàm taxonomy hiện có chỉ trả concept ID nên không đủ metadata lịch sử. Chỉ dùng question approved, concept còn hoạt động và nguồn MANUAL/RULE. AI/IMPORTED, câu chưa approved, câu không mapping và kết quả tự đánh giá không tạo evidence.

StudySession đã chấm đáp án từ QuestionOptions ở server. SRS hiện suy IsCorrect từ rating SM2, không nhận đáp án khách quan. Vì vậy vẫn gọi diagnosis tại SRS nhưng event REVIEW chỉ nhận receipt, không tạo supporting/recovery. Giữ nguyên API, scheduler và cách ghi outcome cũ của SRS.

Cả hai luồng dùng chung scoped AppDbContext và một SaveChanges. Diagnosis được stage trước lần save đó; không cần outbox hoặc messaging. Test gốc trước triển khai: **331/331 pass**.

## 2. File tạo mới

| Lớp | File |
|---|---|
| Entity / constants | `QuizArena/Models/UserMisconception.cs` |
| Entity | `QuizArena/Models/MisconceptionCycle.cs` |
| Entity | `QuizArena/Models/MisconceptionEvidence.cs` |
| Entity | `QuizArena/Models/MisconceptionStateTransition.cs` |
| EF configuration | `QuizArena/Data/MisconceptionModelConfiguration.cs` |
| Repository interface | `QuizArena/Interfaces/IMisconceptionRepository.cs` |
| Read interface | `QuizArena/Interfaces/IMisconceptionService.cs` |
| Write interface | `QuizArena/Interfaces/IMisconceptionDiagnosisService.cs` |
| Repository | `QuizArena/Repositories/MisconceptionRepository.cs` |
| Read service | `QuizArena/Services/MisconceptionService.cs` |
| Lifecycle service | `QuizArena/Services/MisconceptionDiagnosisService.cs` |
| HTTP DTO | `QuizArena/DTOs/MisconceptionDtos.cs` |
| Query validators | `QuizArena/Validation/MisconceptionQueryValidators.cs` |
| AutoMapper | `QuizArena/Mappers/MisconceptionProfile.cs` |
| Controller | `QuizArena/Controllers/MisconceptionsController.cs` |
| Migration | `QuizArena/Migrations/20261212174340_AddMisconceptionDiagnosis.cs` |
| Migration metadata | `QuizArena/Migrations/20261212174340_AddMisconceptionDiagnosis.Designer.cs` |
| Bổ sung metadata migration SRS có sẵn | `QuizArena/Migrations/20261212000000_AddSrsIdempotencyTable.Designer.cs` |
| Business/integration tests | `QuizArena.Tests/MisconceptionTests.cs` |
| SQL Server tests | `QuizArena.Tests/MisconceptionSqlServerTests.cs` |
| HTTP/JWT tests | `QuizArena.Tests/MisconceptionHttpTests.cs` |
| Báo cáo | `docs/MISCONCEPTION_DIAGNOSIS_IMPLEMENTATION.md` |

## 3. File sửa đổi

| File | Thay đổi của module này |
|---|---|
| `QuizArena/Data/AppDbContext.cs` | Bốn DbSet và gọi configuration |
| `QuizArena/Models/LearningEvent.cs` | Thêm DiagnosisProcessedAt làm receipt/concurrency token |
| `QuizArena/Migrations/AppDbContextModelSnapshot.cs` | Đồng bộ model |
| `QuizArena/Program.cs` | Đăng ký ba interface/implementation và profile |
| `QuizArena/Services/StudySessionService.cs` | Stage evidence trước save; retry toàn bộ learning unit khi diagnosis conflict |
| `QuizArena/Services/SrsService.cs` | Tiêm diagnosis, stage cùng save; không suy rating thành evidence |

Workspace ban đầu có nhiều thay đổi SRS và tài liệu chưa commit. Danh sách trên chỉ mô tả phần sửa của nhiệm vụ này; giữ các thay đổi có sẵn, kể cả `Question.cs`. `SrsService.cs` đã tồn tại dưới dạng untracked trước khi bắt đầu.

## 4. Schema và migration

Thêm bốn bảng UserMisconceptions, MisconceptionCycles, MisconceptionEvidence, MisconceptionStateTransitions và cột nullable `LearningEvents.DiagnosisProcessedAt`.

- UserMisconceptions unique `(UserId, ConceptId)`, rowversion, index `(UserId, Status)`, `(ConceptId, Status)`.
- Cycles unique `(UserMisconceptionId, CycleNumber)` và filtered unique `(UserMisconceptionId) WHERE EndedAt IS NULL`: chỉ có một cycle chưa kết thúc.
- Evidence unique `(LearningEventId, UserMisconceptionId)`; index `(MisconceptionCycleId, Type, QuestionId)`, QuestionId và các FK.
- Một question có thể map nhiều concept. Grain evidence là **một event / một concept**, không phải một event trên toàn hệ thống. Receipt ở LearningEvent làm idempotency cho toàn bộ event, kể cả khi mapping đổi sau đó.
- Các attempt khác nhau cùng question vẫn được lưu để giữ lịch sử; threshold luôn đếm distinct QuestionId. Không dùng unique theo QuestionId/Type/Cycle của bản thiết kế cũ vì yêu cầu mới cần giữ supporting tiếp theo và idempotency theo LearningEvent.
- Composite FK từ evidence/transition tới `(CycleId, UserMisconceptionId)` ngăn gắn lịch sử vào cycle thuộc parent khác.
- FK lịch sử dùng Restrict. MappingIdSnapshot không phải FK: mapping có thể thay hoặc xóa mà evidence vẫn giải thích được.
- Snapshot gồm mapping ID/source/confidence/CreatedAt, tên concept, nội dung question, approval và outcome.
- CHECK constraints giới hạn parent status, cycle status/EndedAt, CycleNumber dương, evidence type và cấm transition cùng trạng thái.

Audit migration phát hiện `20261212000000_AddSrsIdempotencyTable.cs` có sẵn nhưng thiếu Designer/attributes nên EF không nhận diện. Đã bổ sung Designer đúng target model, không sửa thân migration cũ. Migration mới không tạo trùng bảng đó; đồng thời bổ sung hai FK đã có trong model SRS nhưng thiếu trong migration/snapshot cũ: UserReviewStates → Questions (Restrict, kèm index QuestionId), SrsIdempotencyRecords → Users (Cascade, đúng convention hiện có của model SRS).

Đã kiểm tra Up/Down trên database test riêng, gồm chạy lại migration SRS baseline trước upgrade; EF nhận diện đầy đủ migration và snapshot khớp runtime model. **Không apply migration lên database ứng dụng hoặc production.**

## 5. API

Tất cả endpoint yêu cầu JWT. UserId chỉ lấy từ ClaimTypes.NameIdentifier; dữ liệu của user khác trả 404, tránh lộ record. Query sai trả 400 qua FluentValidation, lỗi nghiệp vụ dùng error handler có sẵn.

| Method | Endpoint | Query |
|---|---|---|
| GET | `/api/misconceptions` | status, conceptId, page, pageSize |
| GET | `/api/misconceptions/{id}` | Không có |
| GET | `/api/misconceptions/{id}/evidence` | cycleId, type, page, pageSize |
| GET | `/api/misconceptions/{id}/transitions` | page, pageSize |

Page mặc định 1, pageSize mặc định 20, giới hạn 100. Page tối đa 1.000.000 để tránh overflow khi tính offset. Status dùng PENDING/ACTIVE/VERIFYING/RESOLVED; type dùng SUPPORTING/RECOVERY.

Ví dụ list response:

```json
{
  "items": [{
    "id": 42,
    "conceptId": 7,
    "conceptName": "Polymorphism",
    "subTopicId": 3,
    "status": "ACTIVE",
    "firstDetectedAt": "2026-12-13T01:00:00Z",
    "lastDetectedAt": "2026-12-13T01:05:00Z",
    "resolvedAt": null,
    "updatedAt": "2026-12-13T01:05:00Z"
  }],
  "page": 1,
  "pageSize": 20,
  "totalCount": 1,
  "totalPages": 1
}
```

Detail kế thừa các field của item và thêm:

```json
{
  "currentCycle": {
    "id": 51,
    "cycleNumber": 1,
    "status": "ACTIVE",
    "statusAtStart": "PENDING",
    "startedAt": "2026-12-13T01:00:00Z",
    "endedAt": null,
    "endReason": null
  },
  "evidenceSummary": {
    "supportingCount": 2,
    "recoveryCount": 0,
    "distinctSupportingQuestions": 2,
    "distinctRecoveryQuestions": 0
  }
}
```

`currentCycle` trả cycle mới nhất, kể cả cycle RESOLVED khi không còn cycle mở. Evidence/transition có pagination cùng envelope list; evidence hiển thị nội dung và source từ snapshot. Không expose RowVersion, UserId, payload nội bộ hoặc endpoint ghi trạng thái.

## 6. Detection, recovery và reopen

1. Supporting hợp lệ đầu tiên tạo parent/cycle PENDING. Sai lại cùng question giữ PENDING; sai question khác cùng cycle chuyển ACTIVE.
2. ACTIVE nhận thêm supporting thì giữ nguyên cycle. Recovery hợp lệ đầu tiên tự bắt đầu VERIFYING; recovery thứ hai từ question khác cùng cycle resolve parent/cycle, ghi ResolvedAt và transition.
3. Supporting trong VERIFYING đóng cycle cũ FAILED, tạo cycle mới ACTIVE; evidence gây thất bại chỉ nằm ở cycle mới. Recovery cũ không được tính lại.
4. RESOLVED nhận supporting đầu tiên mở REOPEN_PENDING, parent vẫn RESOLVED. Sai lặp lại cùng question không reopen. Supporting thứ hai khác question chuyển cycle/parent ACTIVE và xóa ResolvedAt hiện tại; thời điểm resolve cũ vẫn giữ trong cycle/transition.
5. Không tạo transition khi tạo parent PENDING hoặc chỉ mở REOPEN_PENDING; chỉ ghi thay đổi trạng thái parent thực tế, không ghi ACTIVE → ACTIVE.

Trường hợp Q1 sai, Q2 đúng, Q3 sai chỉ giữ PENDING nếu chưa có hai supporting question hợp lệ, ví dụ mapping Q3 là AI. Nếu Q1 và Q3 đều authoritative thì đã đủ hai supporting question và phải ACTIVE theo business rule; có test riêng cho cả hai trường hợp.

## 7. Transaction, idempotency và concurrency

`StageAsync` chỉ thêm/cập nhật tracked entity; không tự SaveChanges, không fire-and-forget. StudySession và SRS save learning event, receipt, evidence, parent/cycle và transition trong cùng một SaveChanges; SQL Server tự mở transaction cho các lệnh này. Lỗi ở bất kỳ write nào rollback toàn bộ.

`ProcessAsync(eventId)` là entry point nội bộ cho event đã persist, dùng khi unit of work không có thay đổi khác. Nó đọc event, stage, save; không có HTTP endpoint để client giả mạo IsCorrect.

Receipt DiagnosisProcessedAt cũng là optimistic concurrency token. Replay của event đã xử lý không đọc lại mapping để tạo thêm evidence. Receipt của event bị bỏ qua vẫn được ghi, nên mapping được thêm sau này không làm thay đổi ý nghĩa của replay.

Mỗi evidence mới buộc update UpdatedAt của parent để kiểm tra RowVersion, kể cả status không đổi. Khi xung đột rowversion hoặc unique index diagnosis, clear tracker, đọc dữ liệu đã commit và tính lại; tối đa **ba lần commit**. StudySession retry toàn bộ session/answer/event/diagnosis; standalone ProcessAsync retry toàn bộ event. Hết lượt trả ConflictException, có log. Các lỗi persistence khác được truyền ra, không bị nuốt hoặc quy thành concurrency.

SQL unique indexes là backstop giữa nhiều process; không dựa vào semaphore riêng của diagnosis. Gate StudySession hiện có vẫn giữ nguyên. Không cần transactional outbox vì không có transaction boundary hoặc hệ thống dữ liệu thứ hai.

## 8. Kiểm thử

Module có 38 test đã pass: 26 business/integration tests dùng EF InMemory, 11 SQL Server tests, một HTTP test chạy nhiều request với JWT thật, MVC binding và FluentValidation registration giống ứng dụng.

Đã kiểm tra: distinct-question detection/recovery/reopen; verification failure; isolation; rule/manual authority và AI/imported/unapproved exclusions; subjective SRS/flashcard exclusions; snapshot sau sửa/xóa mapping; event replay; event nhiều concept; retry tối đa ba lần; persistence failure propagation; ownership của cả bốn API; pagination và query validation; StudyFinish/SRS integration.

SQL Server tests tạo database riêng tên `QuizArena_MisconceptionTests_<guid>`, kiểm tra prefix trước khi xóa và không dùng appsettings của ứng dụng. Các bài concurrency có barrier buộc hai context đọc cùng trạng thái trước commit; bao gồm parent creation race, detection threshold rowversion race, duplicate event, concurrent StudyFinish khác mode và concurrent recovery. Kiểm tra rollback bằng lỗi CHECK constraint thực sự trong database.

Lệnh chạy:

```powershell
$env:QUIZARENA_TEST_SQLSERVER = 'Server=.\SQLEXPRESS;Integrated Security=True;TrustServerCertificate=True;Encrypt=False'
dotnet test QuizArena/QuizArena.sln --no-restore --logger 'console;verbosity=minimal'
dotnet build QuizArena/QuizArena.sln --no-restore --configuration Release
```

Nếu không có biến môi trường SQL Server, 11 SQL tests được báo skipped rõ ràng. Không giả lập rowversion/unique constraint bằng InMemory. Trong phiên triển khai này SQL tests đã thực sự chạy trên SQL Server Express 2019.

## 9. Kết quả xác minh cuối

| Kiểm tra thực sự đã chạy | Kết quả |
|---|---|
| Baseline trước thay đổi | 331 pass, 0 fail |
| Toàn bộ module (business + HTTP + SQL Server) | 38 pass, 0 fail, 0 skipped |
| Toàn bộ solution sau triển khai | **369 pass, 0 fail, 0 skipped**, khoảng 1 phút 13 giây |
| Build solution Release | **Thành công, 0 error**, 20 warning có sẵn |
| Migration discovery | Nhận diện cả migration idempotency SRS và migration diagnosis |
| Migration Up/Down và SRS baseline upgrade | Pass trên SQL Server test |
| EF snapshot/runtime model | Không có pending model change |
| Dọn database test | Không còn database mang prefix test sau khi suite kết thúc |

Không phát hiện regression trong 331 test cũ. Các warning build gồm cảnh báo NuGet với AutoMapper/MailKit/MimeKit, nullability, API FluentValidation obsolete và warning test có sẵn; không thay dependency trong nhiệm vụ này.

## 10. Giới hạn và technical debt

- SRS hiện chỉ có self-rating. Muốn nó tạo diagnosis evidence cần luồng trả lời được server chấm; không mở rộng API đó trong Phase 1 và không dùng AGAIN/HARD làm câu trả lời sai.
- Không tự backfill LearningEvent cũ; diagnosis tự động chạy cho event mới từ hai integration point. Có entry point nội bộ ProcessAsync cho xử lý event đã persist khi cần một tác vụ backfill riêng.
- Build còn cảnh báo package/nullability/API obsolete có sẵn; nâng dependency và sửa các module khác nằm ngoài phạm vi nhiệm vụ này.
- Chỉ tạo migration; rollout database ứng dụng/production chưa thực hiện.
