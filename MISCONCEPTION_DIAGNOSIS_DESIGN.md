# BÁO CÁO THIẾT KẾ: Misconception Diagnosis System
## QuizArena — Intelligent Learning Platform

**Ngày:** 2026-12-13  
**Trạng thái:** Chỉ thiết kế & audit (không sửa source code, không tạo migration, không sửa database)  
**Kiến trúc mục tiêu:** Controller → Service → Repository (tuân thủ quy ước hiện tại)

---

## 1. REPOSITORY AUDIT REPORT

### 1.1 Cấu trúc thư mục hiện tại

| Thư mục | Vai trò |
|---------|---------|
| `Controllers/` | Endpoint HTTP, `[Authorize]`, kế thừa `ApiBaseController`, dùng `HandleActionWithErrorLoggingAsync` |
| `Services/` | Business logic, orchestration, gọi repository, không trả EF entity trực tiếp |
| `Repositories/` | Truy cập DB qua `AppDbContext`, implement interface, `SaveChangesAsync` mỗi thao tác |
| `Interfaces/` | Hợp đồng cho Service và Repository |
| `Models/` | EF Core entities, navigation properties, Data Annotations |
| `DTOs/` | Request/Response DTOs, camelCase JSON (theo `Program.cs`) |
| `Validation/` | FluentValidation `AbstractValidator<T>`, auto-register từ assembly `Program` |
| `Mappers/` | AutoMapper `Profile`, đăng ký bằng `AddAutoMapper(typeof(UserProfile), typeof(SrsProfile))` |
| `Data/` | `AppDbContext : DbContext`, fluent API trong `OnModelCreating` |
| `Exception/` | `QuizArenaException` + subclasses: `NotFoundException`, `ValidException`, `UnauthorizedException`, `ConflictException` |
| `Migrations/` | EF Core migrations, SQL Server, `SqlServer:Identity`, `datetime2`, `rowversion`, filtered unique indexes |

### 1.2 Existing entities có thể tái sử dụng

| Entity | File | Vai trò trong Misconception Diagnosis |
|--------|------|---------------------------------------|
| `User` | `Models/User.cs` | Subject của misconception (UserId FK) |
| `Question` | `Models/Question.cs` | Nguồn evidence (QuestionId FK), phải `IsApproved` |
| `Concept` | `Models/Concept.cs` | Đối tượng của misconception (ConceptId FK) |
| `QuestionConcept` | `Models/QuestionConcept.cs` | Mapping Question→Concept, nguồn evidence classification (MANUAL/RULE authoritative) |
| `UserConceptMastery` | `Models/UserConceptMastery.cs` | Trạng thái mastery hiện tại, dùng để quyết định misconception có cần chẩn đoán không |
| `LearningEvent` | `Models/LearningEvent.cs` | Nguồn event thô (answer attempt), Outcome, IsCorrect, AnsweredAt, DifficultySnapshot |
| `StudySession` | `Models/StudySession.cs` | Session chứa câu trả lời, có ClientKey idempotency |
| `StudyAnswer` | `Models/StudyAnswer.cs` | Đáp án chi tiết của một попытка trong session |
| `UserReviewState` | `Models/UserReviewState.cs` | SRS state, có RowVersion + unique index (UserId, QuestionId) — mô hình tham chiếu cho concurrency |
| `SrsIdempotencyRecord` | `Models/SrsIdempotencyRecord.cs` | Mô hình idempotency (UserId, Endpoint, Key unique) — tham chiếu |

### 1.3 Existing services có thể mở rộng / tích hợp

| Service | File | Liên hệ |
|---------|------|---------|
| `UserConceptMasteryService` | `Services/UserConceptMasteryService.cs` | Rebuild mastery từ LearningEvent, có thể gọi khi misconception RESOLVED |
| `TaxonomyService` + `TaxonomyRepository` | `Services/TaxonomyService.cs`, `Repositories/TaxonomyRepository.cs` | Cung cấp authoritative concept mapping (`GetAuthoritativeConceptIdsAsync`) |
| `SrsService` + `SrsRepository` | `Services/SrsService.cs`, `Repositories/SrsRepository.cs` | Mô hình idempotency key, RowVersion, atomic SaveChanges, LearningEvent write |

### 1.4 Architectural conventions cần tuân thủ

- **Controller**: Kế thừa `ApiBaseController`, lấy `UserId` từ `ClaimTypes.NameIdentifier`, không chứa business logic.
- **Service**: Tiêm repository qua interface, chứa business logic, không expose EF entity trong response.
- **Repository**: Chỉ truy cập DB, không business logic, async methods.
- **Validation**: FluentValidation, auto-discovery, validator nằm trong `Validation/`.
- **Exception**: Sử dụng `ValidException`, `NotFoundException`, `ConflictException`, `UnauthorizedException` từ `QuizArena.Exceptions`.
- **Mapping**: AutoMapper `Profile` trong `Mappers/`, không map entity trực tiếp vào response.
- **Concurrency**: RowVersion (`[Timestamp]` / `IsRowVersion()`) + unique index làm backstop (mô hình `UserReviewState`).
- **Idempotency**: Bảng idempotency record (UserId, Endpoint, Key unique), lưu response JSON để replay (mô hình `SrsIdempotencyRecord`).
- **Transaction**: Một `SaveChangesAsync()` nguyên tử cho nhiều thay đổi liên quan (SRS pattern).

### 1.5 Potential architectural conflicts

- `QuizArena.Exceptions` có cả `validException` (viết thường v) và `ValidException` (viết hoa V) — cần dùng `ValidException` để tránh confusion.
- `LearningEvent` đã có cột `QualityScore`, `ReviewMethod`, `ReviewRating` (thêm bởi migration SRS) — có thể tái sử dụng cho evidence, nhưng cần cột phân loại 증거 (supporting/recovery) và misconception linkage.
- `UserConceptMastery` được `UserConceptMasteryService.RebuildUserAsync` xóa toàn bộ và rewrite — misconception không nên phụ thuộc vào mastery row tồn tại vĩnh viễn mà nên đọc mastery tại thời điểm cần thiết.

### 1.6 Missing components (chưa có trong code)

- Không có entity/table nào cho Misconception (UserMisconception, MisconceptionCycle, MisconceptionEvidence, StateTransition).
- Không có service/repository/controller cho Misconception Diagnosis.
- Không có DTO/validator cho Misconception.
- Không có AutoMapper profile cho Misconception.
- Không có endpoint tự động chẩn đoán sau khi học.

### 1.7 Recommended integration points

- **Sau `StudySessionsController.Finish`**: sau khi lưu StudyAnswer + LearningEvent, gọi Misconception Diagnosis service để đánh giá xem có nên tạo/cập nhật misconception không.
- **Tương tự sau `SrsService.ProcessReviewAsync`**: sau review SRS, đánh giá misconception.
- **Dùng `ITaxonomyRepository.GetAuthoritativeConceptIdsAsync`**: để xác định concept nào liên kết với câu hỏi sai (chỉ MANUAL/RULE).
- **Dùng `IUserConceptMasteryService`**: để đọc mastery hiện tại khi quyết định gap/misconception.

---

## 2. EXISTING ARCHITECTURE INTEGRATION ANALYSIS

### 2.1 Luồng nghiệp vụ đề xuất (tích hợp vào hiện tại)

```
Learner submits answer
        |
        v
StudySessionService.FinishSessionAsync (hoặc SrsService.ProcessReviewAsync)
        |
        v
LearningEvent được ghi (IsCorrect = false, Outcome = INCORRECT)
        |
        v
MisconceptionDiagnosisService.EvaluateAsync(userId, questionId, learningEventId)
        |
        v
1. Lấy QuestionConcept (authoritative: MANUAL/RULE) của questionId
2. Nếu không có concept authoritative → bỏ qua (không chẩn đoán)
3. Với mỗi concept:
   a. Tìm UserMisconception (UserId, ConceptId, status = ACTIVE/VERIFYING)
   b. Nếu chưa có → tạo mới (ACTIVE, cycle 1), ghi evidence supporting
   c. Nếu ACTIVE → ghi evidence supporting, kiểm tra threshold (2 evidence, 2 distinct questions)
   d. Nếu VERIFYING → supporting evidence làm verify thất bại → quay ACTIVE, cycle mới
   e. Nếu RESOLVED → recovery evidence? Không, supporting evidence → reopen quy tắc 3.3
4. Lưu atomically (SaveChangesAsync một lần)
```

### 2.2 Tích hợp với StudySession (học đơn)

`StudySessionsController.Finish` hiện tại chỉ lưu StudySession + StudyAnswer + LearningEvent. Đề xuất: sau transaction này thành công, service Misconception Diagnosis được gọi trong cùng scope (hoặc event handler) để xử lý evidence. Nếu diagnosis thất bại, không làm thất패 whole request (giống SRS `IntegrateMasteryAsync` swallow exception) — hoặc làm thành phần bắt buộc tùy quyết định sản phẩm.

### 2.3 Tích hợp với SRS

SRS đã ghi `LearningEvent` với `Mode = "REVIEW"`, `ReviewRating`, `QualityScore`, `ReviewMethod`. Misconception diagnosis có thể đọc các event này làm evidence. Tuy nhiên, theo quy tắc 3.1, evidence phải từ câu trả lời sai (incorrect) — SRS rating AGAIN/HARD có thể được coi là supporting evidence tùy business rule xác định (cần clarify).

---

## 3. PROPOSED ERD (MERMAID)

```mermaid
erDiagram
    User ||--o{ UserMisconception : owns
    User ||--o{ MisconceptionEvidence : creates
    User ||--o{ MisconceptionStateTransition : triggers

    Concept ||--o{ UserMisconception : "diagnosed for"
    Concept ||--o{ QuestionConcept : mapped
    Concept ||--o{ UserConceptMastery : tracked

    Question ||--o{ QuestionConcept : "maps to"
    Question ||--o{ MisconceptionEvidence : "evidence source"

    QuestionConcept ||--o{ MisconceptionEvidence : "classifies"

    UserMisconception ||--o{ MisconceptionCycle : "has cycles"
    UserMisconception ||--o{ MisconceptionStateTransition : "history"

    MisconceptionCycle ||--o{ MisconceptionEvidence : "contains"
    MisconceptionCycle ||--o{ MisconceptionStateTransition : "transitions"

    LearningEvent ||--o{ MisconceptionEvidence : "source event"

    User {
        int Id PK
        string Username
        string Email
        string Role
    }

    Concept {
        int Id PK
        int SubTopicId FK
        string Name
        bool IsActive
    }

    Question {
        int Id PK
        string QuestionText
        bool IsApproved
    }

    QuestionConcept {
        int Id PK
        int QuestionId FK
        int ConceptId FK
        string Source (MANUAL/RULE/AI/IMPORTED)
    }

    UserMisconception {
        int Id PK
        int UserId FK
        int ConceptId FK
        string Status (ACTIVE/VERIFYING/RESOLVED)
        int CurrentCycleId FK (nullable)
        int DetectionEvidenceCount
        int DetectionDistinctQuestionCount
        int ResolutionEvidenceCount
        int ResolutionDistinctQuestionCount
        DateTime FirstDetectedAt
        DateTime? LastDetectedAt
        DateTime? ResolvedAt
        DateTime CreatedAt
        DateTime UpdatedAt
        byte[] RowVersion
    }

    UC(UserMisconception) || UserId + ConceptId unique (one active misconception per concept)

    MisconceptionCycle {
        int Id PK
        int UserMisconceptionId FK
        int CycleNumber
        string StatusAtStart (ACTIVE/VERIFYING/RESOLVED)
        string StatusAtEnd (ACTIVE/VERIFYING/RESOLVED)
        DateTime StartedAt
        DateTime? EndedAt
        string? EndReason
    }

    UC(MisconceptionCycle) || UserMisconceptionId + CycleNumber unique

    MisconceptionEvidence {
        int Id PK
        int UserMisconceptionId FK
        int MisconceptionCycleId FK
        int QuestionId FK
        int? LearningEventId FK (nullable)
        string Type (SUPPORTING / RECOVERY)
        DateTime DetectedAt
        string? Reason
    }

    UC(MisconceptionEvidence) || (UserMisconceptionId, MisconceptionCycleId, QuestionId, Type) unique (prevent duplicate per question per cycle per type)

    MisconceptionStateTransition {
        int Id PK
        int UserMisconceptionId FK
        int? MisconceptionCycleId FK
        string FromState
        string ToState
        string Reason
        DateTime CreatedAt
        int TriggeredByUserId FK (nullable, system = null)
    }

    UserConceptMastery {
        int Id PK
        int UserId FK
        int ConceptId FK
        double? MasteryScore
        int SeenCount
    }

    LearningEvent {
        int Id PK
        int UserId FK
        int QuestionId FK
        string Outcome
        bool? IsCorrect
        DateTime AnsweredAt
    }
```

**Chú thích quan trọng:**
- `UserMisconception.CurrentCycleId` là FK nullable đến `MisconceptionCycle`, cho biết cycle đang mở (ACTIVE hoặc VERIFYING).
- `MisconceptionCycle` thuộc về một `UserMisconception`, mỗi cycle có số thứ tự `CycleNumber` tăng dần.
- Mỗi `MisconceptionEvidence` thuộc về **đúng một cycle** (qua `MisconceptionCycleId`), không bao giờ được chia sẻ giữa các cycle.
- `MisconceptionEvidence` có thể trỏ đến `LearningEvent` (nếu có) để truy vết câu trả lời gốc.
- Unique constraint `(UserId, ConceptId)` trên `UserMisconception` đảm bảo một user không có hai misconception active cho cùng một concept cùng lúc.
- Unique constraint `(UserMisconceptionId, MisconceptionCycleId, QuestionId, Type)` trên `MisconceptionEvidence` đảm bảo một câu hỏi không được tính hai lần cho cùng loại evidence trong cùng một cycle.

---

## 4. ENTITY AND PROPERTY SPECIFICATION

### 4.1 `MisconceptionDefinition` (tùy chọn, dictionary)

| Property | Type | Nullable | Notes |
|----------|------|----------|-------|
| Id | int | No | PK |
| ConceptId | int | No | FK → Concepts |
| Code | string(50) | No | Mã misconception (ví dụ: "JAVA_POLYMORPHISM_COMPILE_RUNTIME") |
| Name | string(200) | No | Tên hiển thị |
| Description | string(1000) | Yes | Mô tả hiểu lầm |
| IsActive | bool | No | Default true |
| CreatedAt | datetime2 | No | |

*Lưu ý: Theo yêu cầu Phase 1, module Misconception Diagnosis là "New — Core Differentiator". Nếu product team chưa định sẵn danh sách misconception định nghĩa trước, entity này có thể được tạo sau. Đối với Phase 1, có thể bỏ qua và chỉ dùng `UserMisconception` liên kết trực tiếp với `Concept`. Tôi sẽ bao gồm nó trong thiết kế để hoàn chỉnh nhưng đánh dấu là tùy chọn.*

### 4.2 `UserMisconception`

| Property | Type | Nullable | Notes |
|----------|------|----------|-------|
| Id | int | No | PK, `SqlServer:Identity` |
| UserId | int | No | FK → Users |
| ConceptId | int | No | FK → Concepts |
| Status | string(20) | No | `ACTIVE` / `VERIFYING` / `RESOLVED` |
| CurrentCycleId | int | Yes | FK → MisconceptionCycle (cycle đang mở) |
| DetectionEvidenceCount | int | No | Default 0, đếm supporting evidence trong cycle hiện tại |
| DetectionDistinctQuestionCount | int | No | Default 0, số câu hỏi distinct có supporting evidence trong cycle hiện tại |
| ResolutionEvidenceCount | int | No | Default 0, đếm recovery evidence trong cycle VERIFYING |
| ResolutionDistinctQuestionCount | int | No | Default 0, số câu hỏi distinct có recovery evidence |
| FirstDetectedAt | datetime2 | No | Default `DateTime.UtcNow` |
| LastDetectedAt | datetime2 | Yes | Cập nhật khi có supporting evidence mới |
| ResolvedAt | datetime2 | Yes | Khi chuyển sang RESOLVED |
| CreatedAt | datetime2 | No | |
| UpdatedAt | datetime2 | No | |
| RowVersion | byte[] | No | `rowversion`, optimistic concurrency |

**Navigation:** `User`, `Concept`, `CurrentCycle`, `Cycles`, `Transitions`, `Evidences`.

**Unique constraint:** `(UserId, ConceptId)` — một user chỉ có một misconception record cho một concept (active hoặc resolved, không xóa).

**Indexes:** `(UserId, Status)`, `(ConceptId, Status)`, `(UserId, ConceptId)` unique.

### 4.3 `MisconceptionCycle`

| Property | Type | Nullable | Notes |
|----------|------|----------|-------|
| Id | int | No | PK, `SqlServer:Identity` |
| UserMisconceptionId | int | No | FK → UserMisconceptions |
| CycleNumber | int | No | 1-based, tăng dần per UserMisconception |
| StatusAtStart | string(20) | No | Trạng thái khi cycle bắt đầu |
| StatusAtEnd | string(20) | Yes | Trạng thái khi cycle kết thúc |
| StartedAt | datetime2 | No | Default `DateTime.UtcNow` |
| EndedAt | datetime2 | Yes | Khi cycle đóng |
| EndReason | string(200) | Yes | Lý do đóng (RESOLVED / REOPENED / VERIFY_FAILED / ...) |

**Navigation:** `UserMisconception`, `Evidences`, `Transitions`.

**Unique constraint:** `(UserMisconceptionId, CycleNumber)`.

**Index:** `(UserMisconceptionId)` để lấy cycle hiện tại nhanh.

### 4.4 `MisconceptionEvidence`

| Property | Type | Nullable | Notes |
|----------|------|----------|-------|
| Id | int | No | PK, `SqlServer:Identity` |
| UserMisconceptionId | int | No | FK → UserMisconceptions |
| MisconceptionCycleId | int | No | FK → MisconceptionCycles |
| QuestionId | int | No | FK → Questions |
| LearningEventId | int | Yes | FK → LearningEvents (nếu có) |
| Type | string(20) | No | `SUPPORTING` / `RECOVERY` |
| DetectedAt | datetime2 | No | Default `DateTime.UtcNow` |
| Reason | string(500) | Yes | Lý do evidence được ghi |

**Navigation:** `UserMisconception`, `Cycle`, `Question`, `LearningEvent`.

**Unique constraint:** `(UserMisconceptionId, MisconceptionCycleId, QuestionId, Type)` — một câu hỏi chỉ được ghi một lần cho mỗi loại evidence trong một cycle.

**Indexes:** `(UserMisconceptionId, MisconceptionCycleId)`, `(QuestionId)`, `(Type, DetectedAt)`.

**Delete behavior:** `Restrict` (không xóa evidence khi cycle đóng, phục vụ audit).

### 4.5 `MisconceptionStateTransition`

| Property | Type | Nullable | Notes |
|----------|------|----------|-------|
| Id | int | No | PK, `SqlServer:Identity` |
| UserMisconceptionId | int | No | FK → UserMisconceptions |
| MisconceptionCycleId | int | Yes | FK → MisconceptionCycles (cycle liên quan) |
| FromState | string(20) | No | Trạng thái trước |
| ToState | string(20) | No | Trạng thái sau |
| Reason | string(500) | No | Lý do chuyển đổi |
| CreatedAt | datetime2 | No | Default `DateTime.UtcNow` |
| TriggeredByUserId | int | Yes | FK → Users (null = system) |

**Navigation:** `UserMisconception`, `Cycle`, `TriggeredByUser`.

**Index:** `(UserMisconceptionId, CreatedAt)`, `(UserMisconceptionId, FromState, ToState)`.

**Delete behavior:** `Restrict` (luôn giữ lịch sử).

---

## 5. SQL SERVER CONSTRAINTS AND INDEX DESIGN

### 5.1 Unique indexes (business invariant enforcement)

| Table | Columns | Unique | Filter | Purpose |
|-------|---------|--------|--------|---------|
| `UserMisconceptions` | `(UserId, ConceptId)` | Yes | — | Một user không có hai misconception record cho cùng một concept |
| `MisconceptionCycles` | `(UserMisconceptionId, CycleNumber)` | Yes | — | Số cycle không trùng lặp trong một misconception |
| `MisconceptionEvidence` | `(UserMisconceptionId, MisconceptionCycleId, QuestionId, Type)` | Yes | — | Một câu hỏi không được tính hai lần cùng loại evidence trong cùng cycle |

### 5.2 Foreign keys & delete behavior

| FK | From → To | OnDelete | Reason |
|----|-----------|----------|--------|
| `UserMisconception.UserId` → `Users.Id` | Restrict | Không xóa user nếu còn misconception |
| `UserMisconception.ConceptId` → `Concepts.Id` | Restrict | Không xóa concept nếu còn misconception |
| `UserMisconception.CurrentCycleId` → `MisconceptionCycles.Id` | Restrict | Không xóa cycle đang được tham chiếu |
| `MisconceptionCycle.UserMisconceptionId` → `UserMisconceptions.Id` | Cascade | Xóa misconception → xóa cycle (tùy chọn: có thể Restrict để audit) |
| `MisconceptionEvidence.UserMisconceptionId` → `UserMisconceptions.Id` | Restrict | Không xóa misconception nếu còn evidence |
| `MisconceptionEvidence.MisconceptionCycleId` → `MisconceptionCycles.Id` | Restrict | Không xóa cycle nếu còn evidence |
| `MisconceptionEvidence.QuestionId` → `Questions.Id` | Restrict | Không xóa question nếu còn evidence |
| `MisconceptionEvidence.LearningEventId` → `LearningEvents.Id` | Restrict | Không xóa event nếu còn evidence |
| `MisconceptionStateTransition.UserMisconceptionId` → `UserMisconceptions.Id` | Restrict | Luôn giữ lịch sử chuyển trạng thái |
| `MisconceptionStateTransition.TriggeredByUserId` → `Users.Id` | SetNull | Nếu user bị xóa, giữ transition nhưng null user |

### 5.3 Additional indexes (performance)

| Table | Columns | Purpose |
|-------|---------|---------|
| `UserMisconceptions` | `(UserId, Status)` | Truy vấn misconception đang active/verifying của user |
| `UserMisconceptions` | `(ConceptId, Status)` | Truy vấn tất cả user đang mắc misconception của concept |
| `MisconceptionEvidence` | `(UserMisconceptionId, MisconceptionCycleId)` | Lấy toàn bộ evidence của một cycle |
| `MisconceptionEvidence` | `(QuestionId)` | Tìm evidence liên quan đến một câu hỏi |
| `MisconceptionStateTransition` | `(UserMisconceptionId, CreatedAt)` | Lịch sử chuyển trạng thái theo thời gian |
| `MisconceptionStateTransition` | `(UserMisconceptionId, FromState, ToState)` | Phân tích pattern chuyển trạng thái |

### 5.4 How constraints enforce business rules

1. **Một user không có duplicate active misconception cho cùng concept:** Unique index `(UserId, ConceptId)` trên `UserMisconceptions`. Nếu service cố insert hai row cùng UserId + ConceptId, SQL Server ném violation.

2. **Mỗi cycle thuộc đúng một UserMisconception:** FK `MisconceptionCycle.UserMisconceptionId` không nullable.

3. **Mỗi evidence thuộc đúng một cycle:** FK `MisconceptionEvidence.MisconceptionCycleId` không nullable.

4. **Evidence tham chiếu câu hỏi và event gốc:** FK `QuestionId` (bắt buộc) và `LearningEventId` (nullable, vì có thể evidence từ nguồn khác).

5. **Hai evidence cùng câu hỏi không tính hai lần cho distinct-question threshold:** Unique index `(UserMisconceptionId, MisconceptionCycleId, QuestionId, Type)` — service chỉ cần `COUNT(DISTINCT QuestionId)`, nhưng constraint này ngăn chặn việc insert trùng từ application level.

6. **Lịch sử evidence không bị xóa khi cycle đóng:** FK `OnDelete.Restrict` trên `MisconceptionEvidence` → `MisconceptionCycles`, và không có code xóa evidence.

7. **State transition giữ previous/next state + timestamp + reason:** Các cột `FromState`, `ToState`, `CreatedAt`, `Reason` đều bắt buộc (trừ `Reason` có thể để nullable nếu cần, nhưng thiết kế này bắt buộc).

8. **RowVersion optimistic concurrency:** `UserMisconception.RowVersion` là `rowversion`, EF Core sẽ kiểm tra khi `UpdateAsync`. Nếu hai request cùng cập nhật, người thua sẽ nhận `DbUpdateConcurrencyException` → ném `ConflictException`.

---

## 6. TRANSACTION AND CONCURRENCY STRATEGY

### 6.1 Transaction boundary

Tất cả thao tác misconception (tạo mới, cập nhật evidence, chuyển trạng thái, tạo cycle mới) được gói trong **một** `DbContext.SaveChangesAsync()` nguyên tử. Repository layer không gọi `SaveChangesAsync` nhiều lần riêng lẻ — giống mô hình `SrsService` (state + LearningEvent + idempotency record trong một transaction).

Ví dụ luồng detection:
```
BEGIN TRANSACTION (implicit via SaveChangesAsync)
  1. Đọc UserMisconception (không lock, dùng RowVersion cho update sau)
  2. Đọc MisconceptionCycle hiện tại
  3. Đọc MisconceptionEvidence của cycle hiện tại (group by QuestionId, Type)
  4. Insert MisconceptionEvidence mới (SUPPORTING)
  5. Cập nhật UserMisconception.DetectionEvidenceCount / DistinctQuestionCount
  6. Nếu đạt threshold → insert MisconceptionStateTransition (ACTIVE → ACTIVE, new cycle)
  7. Nếu tạo cycle mới → insert MisconceptionCycle
  8. Cập nhật UserMisconception.CurrentCycleId
COMMIT TRANSACTION
```

Nếu bất kỳ bước nào thất bại → toàn bộ rollback.

### 6.2 Optimistic concurrency

`UserMisconception` có `RowVersion` (`byte[]`, `IsRowVersion()`). Khi service cập nhật:
- Đọc entity kèm RowVersion.
- EF Core thêm `WHERE RowVersion = @origin` vào UPDATE.
- Nếu concurrent request đã cập nhật → `DbUpdateConcurrencyException` → service ném `ConflictException` ("A concurrent update is in progress. Please retry.").

Client nhận HTTP 409 và có thể retry.

### 6.3 Idempotency

Misconception diagnosis là một **read-evaluate-write** triggered sau câu trả lời. Để tránh duplicate evidence khi client retry submit answer:

- **Luồng chính (StudySession / SRS)** đã có idempotency: `StudySession.ClientKey` unique, `SrsIdempotencyRecord` (UserId, Endpoint, Key unique).
- **MisconceptionEvidence** có unique index `(UserMisconceptionId, MisconceptionCycleId, QuestionId, Type)` — ngay cả nếu application xử lý duplicate, database sẽ từ chối insert trùng.
- Nếu cần idempotency rõ ràng hơn cho diagnosis endpoint, có thêm bảng `MisconceptionDiagnosisIdempotency` (UserId, Endpoint, Key) theo mô hình `SrsIdempotencyRecord`.

### 6.4 Race condition prevention

| Problem | Prevention |
|---------|------------|
| Count same attempt multiple times | Unique index trên `MisconceptionEvidence` (QuestionId + Type + Cycle) |
| Count one question multiple times toward distinct-question | `COUNT(DISTINCT QuestionId)` trong query + unique index ngăn duplicate |
| Two concurrent requests create duplicate cycles | Unique index `(UserId, ConceptId)` trên `UserMisconception` + RowVersion; service đọc lại trước khi tạo cycle mới |
| Invalid state transitions | Service enforces state machine (ACTIVE→VERIFYING→RESOLVED, etc.), database không cho phép transition không hợp lệ vì service kiểm tra trước khi viết |
| Evidence counted across cycles | Mỗi evidence gắn `MisconceptionCycleId` FK; query chỉ lọc evidence trong `CurrentCycleId` |

---

## 7. API SPECIFICATION

Tất cả endpoint yêu cầu `[Authorize]`, `UserId` từ JWT (`ClaimTypes.NameIdentifier`). Không có endpoint public cho misconception (chỉ chủ sở hữu dữ liệu học tập mới truy cập được).

### 7.1 GET `/api/misconceptions` — Danh sách misconception của người dùng

| Thuộc tính | Giá trị |
|------------|---------|
| Mục đích | Lấy danh sách misconception (ACTIVE, VERIFYING, RESOLVED) của authenticated user |
| Query params | `status` (optional: ACTIVE/VERIFYING/RESOLVED), `conceptId` (optional), `page` (default 1), `pageSize` (default 20, max 100) |
| Request DTO | Không có (query params) |
| Response DTO | `GetMisconceptionsResponse` { Items: List<MisconceptionDto>, Page, PageSize, TotalCount, TotalPages } |
| MisconceptionDto | Id, ConceptId, ConceptName, SubTopicId, Status, CurrentCycleId, DetectionEvidenceCount, DetectionDistinctQuestionCount, ResolutionEvidenceCount, ResolutionDistinctQuestionCount, FirstDetectedAt, LastDetectedAt, ResolvedAt, UpdatedAt |
| Validation | page ≥ 1, pageSize 1..100 |
| Authorization | Authenticated user (chỉ xem của bản thân) |
| Exceptions | `ValidException` (400) |
| Service | `IMisconceptionService.GetUserMisconceptionsAsync(userId, status, conceptId, page, pageSize)` |
| Repository | `IMisconceptionRepository.GetUserMisconceptionsAsync(...)` |

### 7.2 GET `/api/misconceptions/{misconceptionId}` — Chi tiết một misconception

| Thuộc tính | Giá trị |
|------------|---------|
| Mục đích | Xem chi tiết misconception kèm cycle hiện tại và evidence tóm tắt |
| Path param | `misconceptionId` (int) |
| Response DTO | `MisconceptionDetailDto` { Id, UserId, ConceptId, ConceptName, Status, CurrentCycleId, Cycle: CycleDto, EvidenceSummary: { SupportingCount, RecoveryCount, DistinctSupportingQuestions, DistinctRecoveryQuestions }, Transitions: List<TransitionDto> } |
| Authorization | Authenticated user, phải là Owner của misconception |
| Exceptions | `NotFoundException` (404), `UnauthorizedException` (403 nếu không phải owner) |
| Service | `IMisconceptionService.GetMisconceptionDetailAsync(misconceptionId, userId)` |

### 7.3 GET `/api/misconceptions/{misconceptionId}/evidence` — Lịch sử evidence

| Thuộc tính | Giá trị |
|------------|---------|
| Mục đích | Xem tất cả evidence của một misconception (theo cycle) |
| Query params | `cycleId` (optional), `type` (optional: SUPPORTING/RECOVERY), `page`, `pageSize` |
| Response DTO | `GetEvidenceResponse` { Items: List<EvidenceDto>, ... } |
| EvidenceDto | Id, QuestionId, QuestionText, Type, DetectedAt, Reason, CycleNumber, LearningEventId |
| Authorization | Authenticated user, owner |
| Service | `IMisconceptionService.GetEvidenceAsync(misconceptionId, userId, cycleId, type, page, pageSize)` |

### 7.4 GET `/api/misconceptions/{misconceptionId}/transitions` — Lịch sử chuyển trạng thái

| Thuộc tính | Giá trị |
|------------|---------|
| Mục đích | Xem audit trail của state transitions |
| Response DTO | `List<TransitionDto>` { Id, FromState, ToState, Reason, CreatedAt, TriggeredByUserId } |
| Authorization | Authenticated user, owner |
| Service | `IMisconceptionService.GetTransitionsAsync(misconceptionId, userId)` |

### 7.5 POST `/api/misconceptions/{misconceptionId}/resolve` — Yêu cầu đánh dấu đã khắc phục (tùy chọn)

*Endpoint này có thể được bỏ qua nếu diagnosis hoàn toàn tự động. Nếu có, cho phép người dùng tự báo "tôi đã khắc phục" để bắt đầu cycle VERIFYING.*

| Thuộc tính | Giá trị |
|------------|---------|
| Mục đích | Người dùng báo đã khắc phục misconception, chuyển sang VERIFYING (nếu đang ACTIVE) |
| Request DTO | `ResolveMisconceptionRequest` { Reason } |
| Response DTO | `MisconceptionDto` (cập nhật) |
| Authorization | Authenticated user, owner |
| Exceptions | `ValidException` nếu status không phải ACTIVE |
| Service | `IMisconceptionService.RequestResolutionAsync(misconceptionId, userId, reason)` |

### 7.6 Tự động diagnosis sau answer (không cần API riêng)

Thay vì forcing người dùng gọi API diagnosis, hệ thống nên **tự động chạy** sau khi:

- `StudySessionsController.Finish` (học đơn) thành công → gọi `IMisconceptionDiagnosisService.EvaluateAnswerAsync(userId, questionId, learningEventId, isCorrect)`.
- `SrsService.ProcessReviewAsync` (nếu rating cho thấy không nắm vững) → gọi tương tự.

**Lý do:** Theo tài liệu thiết kế, "Không được coi một câu trả lời sai là bằng chứng chắc chắn rằng người học không hiểu một concept." Diagnosis phải dựa trên tích lũy evidence, không phải sự kiện đơn lẻ. Vì vậy, việc gọi diagnosis tự động sau mỗi câu trả lời là phù hợp — service sẽ kiểm tra threshold và chỉ tạo/cập nhật misconception khi đủ điều kiện.

### 7.7 Internal service interface (không expose ra HTTP)

```csharp
public interface IMisconceptionDiagnosisService
{
    // Gọi sau mỗi câu trả lời sai (tự động, không expose API public)
    Task EvaluateAnswerAsync(int userId, int questionId, int learningEventId, bool isCorrect);

    // Read-side (expose qua controller)
    Task<List<MisconceptionDto>> GetUserMisconceptionsAsync(int userId, string? status, int? conceptId, int page, int pageSize);
    Task<MisconceptionDetailDto?> GetMisconceptionDetailAsync(int misconceptionId, int userId);
    Task<List<EvidenceDto>> GetEvidenceAsync(int misconceptionId, int userId, int? cycleId, string? type, int page, int pageSize);
    Task<List<TransitionDto>> GetTransitionsAsync(int misconceptionId, int userId);
    Task RequestResolutionAsync(int misconceptionId, int userId, string reason);
}
```

### 7.8 Repository interface

```csharp
public interface IMisconceptionRepository
{
    Task<UserMisconception?> GetByUserAndConceptAsync(int userId, int conceptId);
    Task<UserMisconception?> GetByIdAsync(int id);
    Task AddAsync(UserMisconception misconception);
    Task UpdateAsync(UserMisconception misconception);
    Task<MisconceptionCycle?> GetCurrentCycleAsync(int userMisconceptionId);
    Task AddCycleAsync(MisconceptionCycle cycle);
    Task UpdateCycleAsync(MisconceptionCycle cycle);
    Task<List<MisconceptionEvidence>> GetEvidenceByCycleAsync(int cycleId);
    Task<bool> EvidenceExistsAsync(int userMisconceptionId, int cycleId, int questionId, string type);
    Task AddEvidenceAsync(MisconceptionEvidence evidence);
    Task AddTransitionAsync(MisconceptionStateTransition transition);
    Task<List<UserMisconception>> GetUserMisconceptionsAsync(int userId, string? status, int? conceptId, int page, int pageSize);
    Task<int> CountUserMisconceptionsAsync(int userId, string? status, int? conceptId);
}
```

---

## 8. TESTING STRATEGY

Sử dụng xUnit + Moq (hoặc framework hiện có trong repository) theo mô hình các test hiện có. Tất cả test chạy in-memory (`UseInMemoryDatabase`) hoặc SQL Server test container.

### 8.1 Detection

| Test case | Input | Expected |
|-----------|-------|----------|
| 2 supporting evidence từ 2 câu hỏi khác nhau | Ghi evidence SUPPORTING cho Q1 và Q2, cùng concept | UserMisconception status = ACTIVE, DetectionEvidenceCount = 2, DistinctQuestionCount = 2 |
| 2 records từ cùng 1 câu hỏi | Ghi 2 evidence SUPPORTING cho Q1 (cùng cycle, cùng type) | Unique index violation (hoặc service từ chối), DistinctQuestionCount vẫn = 1, không tạo misconception |
| Evidence từ câu hỏi không mapped concept | Question không có QuestionConcept authoritative | Không tạo misconception, không ghi evidence |
| Invalid/unmapped evidence | Type không phải SUPPORTING/RECOVERY | `ValidException` (400) |
| 1 evidence chưa đủ threshold | Chỉ 1 SUPPORTING evidence | Misconception được tạo (ACTIVE) nhưng chưa đủ threshold để... |

*Clarify cần thiết:* Theo quy tắc 3.1, "A misconception is detected when: At least 2 supporting evidence records exist. Evidence comes from at least 2 distinct questions." Câu hỏi: misconception record được tạo ngay khi evidence đầu tiên xuất hiện (status ACTIVE, count=1), hay chỉ tạo khi đã đủ 2 evidence? Tôi đề xuất: **tạo misconception ngay khi evidence đầu tiên xuất hiện (ACTIVE), và chỉ coi là "đã phát hiện" (đủ điều kiện xử lý tiếp theo) khi đạt threshold 2/2.** Cần確 nhận với product team.

### 8.2 Verification

| Test case | Input | Expected |
|-----------|-------|----------|
| First recovery evidence | Misconception ACTIVE, gọi resolve → VERIFYING, ghi 1 RECOVERY evidence | Status = VERIFYING, ResolutionEvidenceCount = 1 |
| Successful resolution | VERIFYING, 2 RECOVERY evidence từ 2 câu hỏi khác nhau | Status = RESOLVED, ResolvedAt set, cycle kết thúc |
| Verification failure | VERIFYING, có SUPPORTING evidence mới (câu trả lời sai lại) | Quay ACTIVE, cycle mới, cycle VERIFYING bị đóng (EndedAt, EndReason) |
| Recovery evidence from different cycle | Evidence thuộc cycle cũ không được tính vào cycle VERIFYING mới | Service chỉ lọc evidence theo `CurrentCycleId` |

### 8.3 Reopen

| Test case | Input | Expected |
|-----------|-------|----------|
| First supporting evidence while RESOLVED | RESOLVED, ghi 1 SUPPORTING evidence | Còn RESOLVED, evidence được ghi, count = 1 |
| Second supporting from distinct question | RESOLVED, ghi thêm SUPPORTING từ câu khác | Quay ACTIVE, cycle mới, DetectionEvidenceCount = 2 |
| Two records from same question | RESOLVED, 2 SUPPORTING từ cùng 1 câu | Unique index / distinct count = 1, không reopen |
| Evidence from previous cycles | Cycle cũ đã đóng, evidence cũ không được tính | Service chỉ đếm evidence trong `CurrentCycleId` |

### 8.4 Concurrency

| Test case | Input | Expected |
|-----------|-------|----------|
| Duplicate submissions | Hai request cùng payload cùng lúc | Chỉ 1 evidence được ghi (unique index), request thứ 2 nhận 409 Conflict hoặc idempotent replay |
| Simultaneous evidence creation | Hai thread ghi SUPPORTING cho cùng 1 question cùng cycle | Chỉ 1 thành công (unique index) |
| Simultaneous state transitions | Hai request cùng chuyển ACTIVE→VERIFYING | RowVersion conflict, 1 nhận 409 |
| Transaction rollback | Lỗi ở bước thứ 5 trong transaction | Toàn bộ rollback, không còn evidenceJu dùng nửa vời |

### 8.5 Integration

| Test case | Expected |
|-----------|----------|
| Sau StudySession finish (IsCorrect = false) | LearningEvent được ghi, sau đó MisconceptionDiagnosisService được gọi, evidence được đánh giá |
| Sau SRS review (rating = AGAIN) | Tương tự, nếu được coi là supporting evidence |

---

## 9. IMPLEMENTATION ROADMAP

### Phase 1 — Database & Core Entities (không deploy)

1. Tạo migration: `AddMisconceptionDiagnosisTables` (UserMisconceptions, MisconceptionCycles, MisconceptionEvidence, MisconceptionStateTransitions, tùy chọn MisconceptionDefinitions).
2. Thêm DbSet vào `AppDbContext`, cấu fluent API (FK, unique index, RowVersion, delete behavior).
3. Tạo Models: `UserMisconception.cs`, `MisconceptionCycle.cs`, `MisconceptionEvidence.cs`, `MisconceptionStateTransition.cs`.
4. Đăng ký DbSet trong `AppDbContext`.

### Phase 2 — Repository & Service Layer

5. Tạo `Interfaces/IMisconceptionRepository.cs`, `Repositories/MisconceptionRepository.cs`.
6. Tạo `Interfaces/IMisconceptionDiagnosisService.cs` (internal) + `Interfaces/IMisconceptionService.cs` (public read-side).
7. Tạo `Services/MisconceptionDiagnosisService.cs` (business logic state machine), `Services/MisconceptionService.cs` (read-side).
8. Tạo validators: `Validation/MisconceptionEvidenceValidator.cs`, `Validation/ResolveMisconceptionRequestValidator.cs`.
9. Tạo DTOs: `DTOs/MisconceptionDtos.cs` (request/response).
10. Tạo AutoMapper profile: `Mappers/MisconceptionProfile.cs`.

### Phase 3 — Controller & Integration

11. Tạo `Controllers/MisconceptionController.cs` (GET list, GET detail, GET evidence, GET transitions, POST resolve).
12. Đăng ký DI trong `Program.cs` (`AddScoped<IMisconceptionRepository, MisconceptionRepository>`, `AddScoped<IMisconceptionDiagnosisService, ...>`, `AddScoped<IMisconceptionService, ...>`, `AddAutoMapper(typeof(MisconceptionProfile))`).
13. Tích hợp vào `StudySessionsController.Finish` (sau lưu LearningEvent, gọi diagnosis service).
14. Tích hợp vào `SrsService.ProcessReviewAsync` (nếu cần, tự động đánh giá sau review).

### Phase 4 — Testing

15. Unit test cho service (state machine transitions, threshold logic).
16. Integration test cho controller (authorization, 404, 409).
17. Concurrency test (RowVersion, unique index).
18. Repository test (unique constraints, distinct question count).

### Phase 5 — Optional Enhancements

19. `MisconceptionDefinition` dictionary (quản lý danh sách misconception định nghĩa sẵn).
20. Endpoint `POST /api/misconceptions/{id}/resolve` (user self-resolution).
21. Tích hợp với `RecommendationsController` (gợi ý câu hỏi dựa trên misconception).

---

## 10. RISKS, UNRESOLVED QUESTIONS, AND RECOMMENDATIONS

### 10.1 Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| Application-level check alone không đủ cho concurrency | Duplicate evidence / race condition | Unique index + RowVersion làm backstop database |
| `UserConceptMastery.RebuildUserAsync` xóa toàn bộ và rewrite | Misconception dựa trên mastery row có thể mất sync | Misconception không nên phụ thuộc vào mastery row tồn tại vĩnh viễn; đọc mastery tại thời điểm cần thiết |
| SRS `IntegrateMasteryAsync` swallow exception | Misconception diagnosis nếu swallow exception sẽ mất sự kiện | Diagnosis nên là phần bắt buộc của transaction, không swallow silently (tùy quyết định sản phẩm) |
| `LearningEvent.Mode = "REVIEW"` từ SRS có thể được dùng làm evidence | Cần quy tắc rõ ràng rating nào counts as supporting | Clarify business rule: AGAIN/HARD có phải supporting evidence không |

### 10.2 Unresolved questions (cần approval từ product team)

1. **Khi nào tạo UserMisconception record?** Ngay khi evidence đầu tiên xuất hiện (ACTIVE, count=1), hay chỉ khi đủ 2 evidence (2 distinct questions)? Quy tắc 3.1 nói "detected when at least 2 evidence", nhưng cần record để đếm evidence → cần tạo sớm.
2. **SRS rating (AGAIN/HARD) có tính là supporting evidence cho misconception không?** Hay chỉ câu trả lời sai trong học đơn (IsCorrect = false)?
3. **MisconceptionDefinition entity có bắt buộc cho Phase 1 không?** Hay chỉ cần UserMisconception liên kết trực tiếp với Concept?
4. **Diagnosis service được gọi tự động sau mỗi câu trả lời (StudySession + SRS), hay chỉ khi người dùng gọi endpoint?**
5. **Khi reopen (RESOLVED → ACTIVE), có phải tạo UserMisconception mới hay dùng lại record cũ?** Thiết kế hiện tại dùng lại record (status quay ACTIVE, cycle mới), cần confirm.
6. **RowVersion trên UserMisconception có đủ cho concurrency, hay cần distributed lock?** EF Core RowVersion + unique index đã đủ cho hầu hết trường hợp, nhưng nếu nhiều instance cùng xử lý, có thể cần retry logic ở service.

### 10.3 Recommendations

1. **Tuân thủ mô hình SRS đã có sẵn:** Idempotency key, RowVersion, atomic SaveChanges, unique index backstop — đã được chứng minh hoạt động trong codebase.
2. **Không tạo duplicate entities/services:** Tái sử dụng `ITaxonomyRepository.GetAuthoritativeConceptIdsAsync`, `LearningEvent`, `UserConceptMastery` thay vì tạo mới.
3. **Diagnosis tự động, không expose write API public:** Tránh người dùng tự tạo evidence giả mạo. Chỉ expose read APIs + optional resolve.
4. **Cycle-based evidence là bắt buộc:** Mỗi evidence phải gắn `MisconceptionCycleId`, không bao giờ counted cross-cycle.
5. **Log tất cả state transition:** `MisconceptionStateTransition` lưu From/To/Reason/Timestamp để audit và debug.

---

## 11. PROPOSED NEW FILES (paths based on actual repository structure)

| File | Path | Content |
|------|------|---------|
| Model: UserMisconception | `QuizArena/Models/UserMisconception.cs` | Entity trạng thái misconception |
| Model: MisconceptionCycle | `QuizArena/Models/MisconceptionCycle.cs` | Entity cycle |
| Model: MisconceptionEvidence | `QuizArena/Models/MisconceptionEvidence.cs` | Entity evidence |
| Model: MisconceptionStateTransition | `QuizArena/Models/MisconceptionStateTransition.cs` | Entity audit transition |
| Model: MisconceptionDefinition (optional) | `QuizArena/Models/MisconceptionDefinition.cs` | Dictionary misconception |
| Interface: IMisconceptionRepository | `QuizArena/Interfaces/IMisconceptionRepository.cs` | Hợp đồng repository |
| Interface: IMisconceptionDiagnosisService | `QuizArena/Interfaces/IMisconceptionDiagnosisService.cs` | Internal diagnosis service |
| Interface: IMisconceptionService | `QuizArena/Interfaces/IMisconceptionService.cs` | Public read-side service |
| Repository | `QuizArena/Repositories/MisconceptionRepository.cs` | Implement repository |
| Service: Diagnosis | `QuizArena/Services/MisconceptionDiagnosisService.cs` | State machine business logic |
| Service: Read-side | `QuizArena/Services/MisconceptionService.cs` | Read-side logic |
| DTOs | `QuizArena/DTOs/MisconceptionDtos.cs` | Request/Response DTOs |
| Validator | `QuizArena/Validation/MisconceptionEvidenceValidator.cs` | FluentValidation |
| Validator | `QuizArena/Validation/ResolveMisconceptionRequestValidator.cs` | FluentValidation |
| AutoMapper Profile | `QuizArena/Mappers/MisconceptionProfile.cs` | Entity ↔ DTO mapping |
| Controller | `QuizArena/Controllers/MisconceptionController.cs` | Endpoints |
| Migration | `QuizArena/Migrations/YYYYMMDDHHMMSS_AddMisconceptionDiagnosis.cs` | (chỉ thiết kế, không tạo) |

---

**Kết luận:** Thiết kế trên tương thích hoàn toàn với kiến trúc hiện tại của QuizArena (Controller → Service → Repository, FluentValidation, AutoMapper, centralized exception handling, SQL Server + EF Core). Tất cả business rules về state machine, cycle-based evidence, distinct-question threshold, RowVersion concurrency và unique index idempotency đều được ánh xạ sang database constraints và service logic. Không file/source code nào bị sửa trong quá trình thiết kế này.
