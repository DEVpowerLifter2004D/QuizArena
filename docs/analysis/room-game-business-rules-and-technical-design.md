# QuizArena — Room Game MVP: Business Rules & Technical Design

> **Trạng thái:** Bản đặc tả cuối cùng (Single Source of Truth) trước implementation.
> **Phạm vi:** Phân tích repository và thiết kế nghiệp vụ/kỹ thuật cho Realtime Room Game.
> **Không bao gồm:** Sửa source, migration, thay đổi schema, cài package, thay đổi QuickMatch, commit/push.
> **Ngày lập:** 2026-10-31
> **Nhánh khảo sát:** `fix/update-model`

Tài liệu này thay thế toàn bộ các bản nháp trước đó. Mọi con số, trạng thái và quy tắc trong tài liệu được xem là **đã chốt**, trừ các mục nằm trong `19. Remaining Open Questions`.

---

## 1. Executive Summary

### 1.1. Kết luận

Repository hiện tại đã có đủ khung Layered Architecture và UI Room Game để tái sử dụng, nhưng **logic gameplay đang do client dẫn dắt** và **chưa có mô hình match lifecycle đủ tin cậy**. Không thể bổ sung vài endpoint rồi coi là hoàn thành; cần thay lớp điều phối gameplay bằng một service phía server, trong khi giữ nguyên cấu trúc project và giao diện hiện có.

Ba vấn đề gốc cần xử lý trước khi viết gameplay:

1. **Điểm số đang tin client.** `RoomService.SubmitAnswerAsync` dùng `answerDto.SecondsLeft` để tính `1000 * ratio²` (`QuizArena/Services/RoomService.cs:132-136`). Client có thể gửi bất kỳ giá trị nào trong khoảng hợp lệ để nhận điểm tối đa.
2. **Không có server game loop.** `GameHub.NextQuestion` do Host gọi (`QuizArena/Hubs/GameHub.cs:27-80`), `GameplayRoom.tsx` tự chạy `setInterval` và tự chuyển câu (`:202-235`), không có deadline chung, không có grace period, không có reveal/advance tự động.
3. **Không có match lifecycle bền vững.** `Room` chỉ có `Waiting/Playing/Finished`; khi backend restart, không có cơ chế xác định trận nào đang dở và cũng không có trạng thái `Aborted` để ngăn cộng ranking/trao thưởng.

### 1.2. Phát hiện nghiêm trọng (đã xác minh lại trên source hiện tại)

| Mức | Phát hiện | Bằng chứng |
|---|---|---|
| P0 | Scoring dùng thời gian client gửi | `RoomService.cs:132-136` |
| P0 | Answer được insert **trước** khi validate `SecondsLeft`; đáp án sai vẫn ghi DB | `RoomService.cs:117-130` |
| P0 | Không có deadline/câu hỏi chung; client tự quyết định chuyển câu | `GameplayRoom.tsx:166-235` |
| P0 | Host có thể phát `NextQuestion` tùy ý; hub không kiểm tra trạng thái trận | `GameHub.cs:27-80` |
| P0 | Không có `OnDisconnectedAsync`, không có reconnect snapshot | `GameHub.cs` (không tồn tại override) |
| P0 | Không có trạng thái `Aborted`/`AbortReason`/`AbortedAt` | `Room.cs:41-44` |
| P1 | 50:50 chạy hoàn toàn ở client, chọn sai theo `selectedKeys` chứ không theo `IsCorrect` | `GameplayRoom.tsx:276-283` |
| P1 | UI hiển thị `COMBO 1.5X`, nút `SKIP`; không có business rule tương ứng | `GameplayRoom.tsx:461`, `:506` |
| P1 | Rival/leaderboard chỉ sort theo `score`, thiếu tie-break | `GameplayRoom.tsx:39-41`; `RoomService.cs:185-186` |
| P1 | `Result.AccuracyRate` là 0..1 nhưng UI in trực tiếp `%` | `GameplayRoom.tsx:324` |
| P1 | `JoinRoom` của hub cho bất kỳ user authenticated vào group, không kiểm tra membership | `GameHub.cs:99-113` |
| P1 | `StartGame`/`UpdateRoom` của hub không validate host/room | `GameHub.cs:135-143` |
| P1 | `PlayerAnswerRepository` lọc sai `pa.Id == roomId` | `PlayerAnswerRepository.cs:27` |
| P1 | Multi-select chỉ lưu option key đầu tiên | `RoomService.cs:120-125`; `PlayerAnswer.cs:31-35` |
| P2 | Không có unique index chống duplicate answer | `AppDbContext.cs` (không có index cho `PlayerAnswer`) |
| P2 | Hub và REST lấy câu hỏi với bộ lọc khác nhau (`IsApproved`) | `GameHub.cs:39-43` vs `RoomService.cs:442-448` |
| P2 | `AutoFinishGameAsync` tồn tại nhưng không được gọi | `RoomService.cs:165` |
| P2 | `RoomDto` backend thiếu `GameMode`, `CurrentQuestionIndex`, `StartedAt`, `EndedAt`; `PlayerDto` thiếu `AvatarUrl` | DTO backend vs `roomApi.ts:19-45` |
| P2 | Kết nối SignalR bị đóng khi vào Playing do `useGameHub(undefined)` | `WaitingRoom.tsx:63` |
| P2 | `RoomService.JoinRoomAsync` chỉ cho join khi `Waiting` | `RoomService.cs:257` |

### 1.3. Hướng thiết kế

- Giữ **một project ASP.NET Core 8**, luồng `Controller/Hub → Service → Repository → DbContext`.
- Tách trách nhiệm:
  - `RoomService`: lobby, join/leave, ready, settings, kick, reset.
  - `RoomGameService` (singleton): gameplay, scoring, timer, power-up, reveal, advance, finish, reconnect, abort.
  - `RoomGameState` (in-memory, per room): runtime state; **không** persist từng tick.
  - `RoomMatch` + `RoomQuestion` (DB): match lifecycle và thứ tự câu hỏi đóng băng.
- REST `POST /Rooms/{roomId}/answers` và SignalR `SubmitAnswer` **dùng chung một method service**, một validation, một scoring, một idempotency.
- Server là nguồn thời gian duy nhất. Client chỉ hiển thị đồng hồ từ `deadlineAt` và `serverTime`.
- Backend restart: mọi match còn `Active` bị chuyển `Aborted` với `AbortReason = Server_Restart_Interruption`; không phục hồi, không xếp hạng, không hoàn charge.

### 1.4. Điều kiện trước khi implement

Chỉ bắt đầu code khi:

1. Tài liệu này được duyệt.
2. Schema proposal ở mục 13 được duyệt (vì implementation gameplay cần `MatchId`, `RoomQuestion`, cột power-up).
3. Có quyết định cho các mục thực sự mở ở mục 19.

---

## 2. Actual Repository Architecture

### 2.1. Backend

Một project duy nhất: `QuizArena/QuizArena.csproj` (ASP.NET Core 8). Các thư mục thực tế:

```text
QuizArena/
  Controllers/     RoomsController, AuthController, QuestionsController, ...
  Data/            AppDbContext, AppDbContextFactory, seed
  DTOs/            RoomDto, PlayerAnswerDto, QuestionForGameDto, ...
  Exception/       ValidException, NotFoundException, UnauthorizedException, ...
  Hubs/            GameHub, QuickMatchHub
  Interfaces/      IRoomService, IRoomRepository, IPlayerAnswerRepository, ...
  Mappers/         AutoMapper profiles
  Migrations/      EF Core migrations (không sửa trong nhiệm vụ này)
  Models/          Room, RoomPlayer, PlayerAnswer, Result, Question, ...
  Repositories/    RoomRepository, PlayerAnswerRepository, QuestionRepository, ...
  Services/        RoomService, QuickMatchService, AuthService, ...
  Validation/      request validators
  Program.cs       DI, JWT, SignalR, middleware
```

Luồng hiện tại:

```text
HTTP Controller ─┐
                 ├─→ Service (scoped) ─→ Repository (scoped) ─→ AppDbContext (scoped) ─→ SQL Server
SignalR Hub ─────┘
```

Điểm quan trọng:

- `IRoomService` đang ở **global namespace** (không có `namespace QuizArena.Interfaces`), dù file nằm trong `Interfaces/`.
- `PlayerAnswerRepository` khai báo `namespace QuizArena.Data`, không phải `QuizArena.Repositories`.
- `RoomService` inject trực tiếp `AppDbContext` và `IHubContext<GameHub>` bên cạnh repository.
- `GameHub` inject trực tiếp `IUserRepository` và `AppDbContext`, tự query/update DB trong hub.
- `Program.cs` đăng ký `IRoomService` là **Scoped** (`Program.cs:159`), `IQuickMatchService` là **Singleton** (`:163`), `AddSignalR()` (`:162`), map hub `/gamehub` (`:233`).
- Không có Redis/Kafka/RabbitMQ. Không có distributed cache. Không có background worker.

### 2.2. Frontend

Frontend chính: `quiz-app-frontend/quiz-app` (React + TypeScript + Vite). `quiz-app-frontend/app` chỉ chứa CSS, không phải app chính.

```text
quiz-app-frontend/quiz-app/src/
  api/                 axiosClient, roomApi, authApi, ...
  features/room/
    components/        WaitingRoom.tsx, GameplayRoom.tsx
    hooks/             useGameHub.ts
  store/               Redux store (auth user)
```

Luồng hiện tại:

- `RoomsPage`/`WaitingRoom` quản lý lobby; khi `room.status === 'Playing'` render `GameplayRoom`.
- `WaitingRoom` gọi `useGameHub` với `lobbyHubRoomCode` chỉ khi `Waiting`; khi sang `Playing`, hook nhận `undefined` và **đóng kết nối** (`WaitingRoom.tsx:63`).
- `GameplayRoom` không import SignalR; tự gọi `roomApi.getRoomByCode`, `getQuestions`, `submitAnswer`, `finishGame`, `getResults`.
- `GameplayRoom` tự chạy timer 1 giây, tự chuyển câu sau 2 giây, tự kết thúc khi hết câu.
- `roomApi.ts` đã khai báo type client rộng hơn backend DTO (`gameMode`, `currentQuestionIndex`, `startedAt`, `endedAt`, `avatarUrl`), cho thấy type drift đã tồn tại.

### 2.3. Điểm có thể tái sử dụng

- `Room`, `RoomPlayer`, `PlayerAnswer`, `Result`, `Question`, `QuestionOption`.
- `RoomsController` và các endpoint lobby.
- `RoomRepository` (cần bổ sung method, không viết lại).
- `GameHub` (cần thay nội dung, giữ route `/gamehub`).
- `WaitingRoom`, `GameplayRoom` (giữ UI, thay nguồn state).
- `useGameHub` (mở rộng thành connection xuyên suốt lobby + gameplay).
- `QuickMatchService` chỉ dùng làm **tham khảo pattern** (singleton, state machine, lock); **không sửa, không tái sử dụng scoring**.

### 2.4. Ràng buộc kiến trúc

- Không tạo project `Domain`/`Application`/`Infrastructure`/`Presentation`.
- Không thêm layer trung gian chỉ để "trông sạch".
- Không đổi route hiện có nếu không cần.
- Không đổi UI ngoài phần bắt buộc bởi business rule (bỏ Skip/Combo, sửa số %, thêm trạng thái Aborted/Offline).
- Single-instance là giả định triển khai MVP. Mọi thiết kế in-memory phải nêu rõ giới hạn này.

---

## 3. Current Implementation Audit

Mục này chỉ ghi nhận **hành vi đang có trong source tại thời điểm khảo sát**. Không có kết luận nào dựa trên trí nhớ hoặc tài liệu cũ.

### 3.1. Bảng audit chi tiết

| ID | File / class / method | Hành vi hiện tại | Business rule liên quan | Khoảng cách | Hướng xử lý |
|---|---|---|---|---|---|
| A-01 | `QuizArena/Services/RoomService.cs` — `RoomService.SubmitAnswerAsync` (dòng 88-163) | `ratio = answerDto.SecondsLeft / room.TimePerQuestion`; `points = (int)(1000 * ratio * ratio)` (dòng 132-136) | Điểm phải tính từ thời gian còn lại **do server** xác định | Client kiểm soát điểm; có thể gửi `secondsLeft = timePerQuestion` để nhận 1000 | Bỏ hoàn toàn input thời gian khỏi scoring; dùng `ReceivedAt` và `DeadlineAt` của server |
| A-02 | Cùng method (dòng 117-130) | Insert `PlayerAnswer` **trước** khi kiểm tra `SecondsLeft`; với đáp án đúng, nếu thời gian không hợp lệ thì throw sau khi đã ghi DB | Chỉ ghi nhận đáp án hợp lệ; sai/timeout 0 điểm | Có thể tạo row rác, ảnh hưởng idempotency và accuracy | Validate toàn bộ trước; chỉ persist sau khi xác định hợp lệ; dùng transaction |
| A-03 | Cùng method (dòng 106-116) | `ChosenAnswer` CSV; `IsCorrect` dùng tất cả key; nhưng `ChosenOptionKey = chosenKeys.FirstOrDefault()` | Hỗ trợ multi-select đúng | Mất các key còn lại khi review/history | Thêm `ChosenOptionKeys` (chuẩn hóa, sort) hoặc bảng con |
| A-04 | Cùng method (dòng 149-160) | Đếm `answeredThisQuestion >= totalPlayers` để bắn `AllPlayersAnswered`, không xét connection/offline, không có reveal | Chỉ reveal khi tất cả người chơi **trong phạm vi xử lý** đã trả lời; offline không block | Không có khái niệm eligible/offline; không có reveal state | Đưa logic vào `RoomGameService`; eligible = connected/reconnecting; offline bị loại khỏi điều kiện early reveal |
| A-05 | `QuizArena/Services/RoomService.cs` — `SaveResultsAsync` (dòng 181-218) | Sort `Score desc`, `JoinedAt asc`; **không** có tie-break `UserId`; tạo `Result` mỗi lần gọi | Leaderboard phải deterministic: Points desc, JoinedAt asc, UserId ordinal asc | Hai người bằng điểm và cùng `JoinedAt` có thứ tự phụ thuộc DB | Thêm tie-break `UserId`; dùng cùng comparator cho live leaderboard, rival và kết quả cuối |
| A-06 | `QuizArena/Services/RoomService.cs` — `AutoFinishGameAsync` (dòng 165-179) | Private method tồn tại nhưng **không được gọi** ở đâu | Server tự kết thúc sau câu cuối + reveal delay | Client gọi `POST /finish`; trận có thể treo nếu client không gọi | Xóa/không dùng; finish do game loop quyết định; endpoint finish chỉ là deprecated/không cấp quyền |
| A-07 | `QuizArena/Services/RoomService.cs` — `StartGameAsync` (dòng 280-294) | Chỉ đổi `Status = Playing`, set `StartedAt`, bắn `GameStarted`; không freeze câu hỏi, không tạo match, không start timer | Server phải đóng băng thứ tự câu hỏi và bắt đầu game loop | Không có match identity; nguồn câu hỏi vẫn query động | Gọi `IRoomGameService.StartMatchAsync`; tạo `RoomMatch` + `RoomQuestion`, khởi tạo state, start câu 1 |
| A-08 | `QuizArena/Services/RoomService.cs` — `JoinRoomAsync` (dòng 254-278) | Chỉ cho join khi `Status == "Waiting"` | Open Door Reconnect cho phép vào lại khi `Playing` bất kỳ lúc nào | Người chơi mất kết nối không thể reconnect qua REST join | Tách `ReconnectRoomAsync`; không nới lỏng join lobby để tránh người mới vào giữa trận |
| A-09 | `QuizArena/Services/RoomService.cs` — `ResetRoomAsync` (dòng 296-325) | Xóa `PlayerAnswers`/`Results` theo `RoomId`, reset score; không có match | Reset phải tạo match mới, không trộn dữ liệu trận cũ | Nếu thêm `MatchId` mà vẫn xóa theo `RoomId` sẽ xóa lịch sử nhiều trận | Xóa theo `MatchId` hoặc chỉ reset state của match hiện tại; quyết định retention ở mục 13 |
| A-10 | `QuizArena/Hubs/GameHub.cs` — `GameHub` constructor (dòng 18-24) | Inject `AppDbContext` trực tiếp | Hub không nên chứa business/DB logic | Hub phụ thuộc EF, khó test, dễ vi phạm transaction | Hub chỉ gọi service; bỏ `AppDbContext` khỏi hub |
| A-11 | `GameHub.NextQuestion` (dòng 27-80) | Host gọi, query câu hỏi không lọc `IsApproved`, cập nhật `CurrentQuestionIndex`, broadcast `NextQuestion` | Server quyết định chuyển câu; không có host advance | Host có thể nhảy câu, phát lại câu, hoặc chuyển khi trận chưa bắt đầu | Xóa method; thay bằng event `QuestionStarted` do server phát |
| A-12 | `GameHub.JoinRoom` (dòng 99-113) | Add connection vào group theo `roomCode` mà không kiểm tra user có trong room | Phải xác thực membership | User bất kỳ có thể nghe leaderboard/chat của room khác | Validate `RoomPlayer` tồn tại và room tồn tại; nếu Playing thì chỉ cho reconnect, không thêm player mới |
| A-13 | `GameHub.StartGame` (dòng 135-138) | Broadcast `GameStarted` vô điều kiện | Chỉ host, đúng trạng thái, đủ điều kiện | Bất kỳ ai gọi được cũng bắt đầu trận | Xóa; start qua REST `POST /Rooms/{id}/start` hoặc service có authorization |
| A-14 | `GameHub.UpdateRoom` (dòng 140-143) | Broadcast `RoomDto` do client gửi | Server không được tin state client | Có thể giả leaderboard/settings | Xóa; broadcast từ service sau khi đọc DB |
| A-15 | `GameHub` — không có `OnDisconnectedAsync` | Không đánh dấu offline, không dọn group, không có grace 15s | Disconnect → Reconnecting 15s → Offline; không forfeit | Không có trạng thái kết nối | Override `OnDisconnectedAsync`, báo `RoomGameService.HandleDisconnectedAsync` |
| A-16 | `GameHub` — không có `SubmitAnswer`/snapshot/power-up | Gameplay chỉ qua REST | REST và SignalR dùng chung service | Không có realtime answer/reveal | Thêm method mỏng gọi cùng service |
| A-17 | `QuizArena/Repositories/PlayerAnswerRepository.cs` — `GetAnswersByRoomAndUserAsync` (dòng 24-30) | `Where(pa => pa.Id == roomId && ...)` | Phải lọc theo `RoomId` | Trả sai/không trả dữ liệu | Sửa thành `pa.RoomId == roomId` (khi được phép sửa source) |
| A-18 | `QuizArena/Models/PlayerAnswer.cs` (dòng 31-42) | `ChosenOptionKey` max 5; `TimeSpent`; không có `PointsAwarded`, `MatchId`, `QuestionIndex` | Cần lưu điểm từng câu, thời gian phản hồi, match | Không thể audit điểm; không chống duplicate theo match | Bổ sung cột theo mục 13 |
| A-19 | `QuizArena/Models/Room.cs` (dòng 41-44) | `Status` chỉ `Waiting/Playing/Finished`; không có `Aborted`, `AbortReason`, `AbortedAt`, `MatchId` | Cần Aborted state và match lifecycle | Backend restart không có cách đánh dấu trận dở | Thêm `RoomMatch` và/hoặc cột theo mục 13 |
| A-20 | `QuizArena/Models/RoomPlayer.cs` (dòng 25-34) | Chỉ `JoinedAt`, `IsReady`, `Score` | Cần trạng thái power-up và connection | Không thể reconnect khôi phục 50:50/Double Points | Thêm cột power-up/connection theo mục 13 |
| A-21 | `QuizArena/Data/AppDbContext.cs` — `OnModelCreating` | Có index `RoomCode`, `Email`, `Token`, các index QuickMatch; **không** có unique index cho `(RoomId, UserId, QuestionId)` | Chống duplicate answer | Race có thể tạo 2 row | Thêm unique index theo `MatchId` |
| A-22 | `QuizArena/Services/RoomService.cs` — `GetQuestionsForRoomAsync` (dòng 439-468) | Lọc `q.IsApproved`, sort `Id`, trả **tất cả** câu | Danh sách câu phải khớp thứ tự đã freeze và `QuestionCount` | Hub không lọc `IsApproved`; client tự slice | Một nguồn duy nhất: `RoomQuestion` của match |
| A-23 | `GameplayRoom.tsx` (dòng 202-235) | `setInterval` giảm `timeLeft`; khi 0 tự chuyển câu | Server-authoritative timer | Client tự quyết định timeout/advance | Bỏ timer tự chuyển; chỉ render từ snapshot/deadline |
| A-24 | `GameplayRoom.tsx` (dòng 166-183) | Sau khi trả lời, tự chuyển câu sau 2s; câu cuối tự `gameFinished` | Reveal 3000ms, server advance | Mỗi client chuyển câu khác thời điểm | Bỏ; chờ `QuestionRevealed`/`QuestionAdvanced` |
| A-25 | `GameplayRoom.tsx` (dòng 237-250) | Client gọi `finishGame` rồi `getResults` | Finish do server, idempotent, transaction | Client có thể finish sớm/muộn | Bỏ lời gọi; nhận `GameFinished` từ server |
| A-26 | `GameplayRoom.tsx` (dòng 276-283) | 50:50 chọn 2 option **không nằm trong selectedKeys**, không dựa trên `IsCorrect`; có thể loại đáp án đúng | Server chọn 2 đáp án sai; chỉ gửi cho caller | Sai nghiệp vụ và lộ đáp án | Gọi service; nhận eliminated keys từ server |
| A-27 | `GameplayRoom.tsx` (dòng 26, 116, 178, 228) | Reset `fiftyFiftyUsed` mỗi câu | 1 charge/trận | Có thể dùng 50:50 mọi câu | State power-up lấy từ snapshot; không reset theo câu |
| A-28 | `GameplayRoom.tsx` (dòng 461) | Hiển thị `COMBO 1.5X` | Không có Combo/Streak/Speed Bonus | UI giả lập | Xóa |
| A-29 | `GameplayRoom.tsx` (dòng 506-511) | Nút `SKIP` | Không có Skip | UI/UX sai rule | Xóa hoàn toàn |
| A-30 | `GameplayRoom.tsx` (dòng 39-44) | Leaderboard chỉ `sort((a,b) => b.score - a.score)`; rival không có | Tie-break bắt buộc; rival = người ngay trên | Thứ tự không deterministic; rival giả | Dùng `leaderboard`/`rival` từ server |
| A-31 | `GameplayRoom.tsx` (dòng 146-154) | Feedback dựa trên `isCorrect` từ question client; nhưng API không trả `isCorrect`, nên luôn `0 PTS` | Chỉ reveal sau khi server công bố | Feedback sai/lộ sớm | Chờ `QuestionRevealed`; dùng `pointsAwarded` server |
| A-32 | `GameplayRoom.tsx` (dòng 324) | In `accuracyRate` trực tiếp kèm `%` | `AccuracyRate` là 0..1 | Hiển thị sai (0.8% thay vì 80%) | `Math.round(accuracyRate * 100)` |
| A-33 | `WaitingRoom.tsx` (dòng 63) | `useGameHub` nhận `undefined` khi Playing → đóng connection | Một connection xuyên suốt lobby + gameplay | Mất realtime khi vào trận; reconnect không có snapshot | Giữ connection theo `roomCode`; chỉ đổi handler theo phase |
| A-34 | `useGameHub.ts` (dòng 60-190) | Chỉ đăng ký event lobby; reconnect gọi lại `JoinRoom`; không có snapshot | Reconnect phải khôi phục state | Vào lại chỉ join group, không biết đang câu nào | Thêm `ReconnectRoom` + `RoomSnapshot`; xử lý `MatchAborted` |
| A-35 | `roomApi.ts` (dòng 74-79) | Payload gửi `secondsLeft`, `timeSpent` | Server không tin các field này | Client vẫn tưởng mình tính điểm | Giữ field để tương thích nhưng **bỏ qua**; đánh dấu deprecated |
| A-36 | `RoomsController.cs` (dòng 109-116) | `POST /Rooms/{roomId}/answers` gọi `RoomService.SubmitAnswerAsync` | Phải dùng chung service với SignalR | Hai đường sẽ lệch logic nếu thêm SignalR | Controller gọi `IRoomGameService.SubmitAnswerAsync` |
| A-37 | `RoomsController.cs` (dòng 153-161) | `POST /Rooms/{roomId}/finish` cho host kết thúc | Finish server-authoritative | Client/host kết thúc sớm; không idempotent | Deprecate/khóa; chỉ trả trạng thái, không tạo kết quả |
| A-38 | `RoomService.LeaveRoomAsync` (dòng 431) | Kiểm tra `Status != "Closed"` nhưng `Room` không có flow `Closed` | Trạng thái phải nhất quán | Nhánh chết/không rõ nghĩa | Không dùng `Closed`; xử lý theo lifecycle mới (mục 19) |
| A-39 | `Program.cs` (dòng 159, 162-163, 233) | `IRoomService` scoped; SignalR đã bật; chưa có `IRoomGameService` | Singleton game service cần đăng ký đúng | Nếu đăng ký scoped, mất state giữa request | `AddSingleton<IRoomGameService, RoomGameService>` + `IServiceScopeFactory` |
| A-40 | `QuizArena.Tests/` | Test hiện có tập trung QuickMatch | Cần test Room scoring/timer/concurrency | Không có regression test cho Room | Bổ sung test theo mục 16 |
| A-41 | `QuizArena/DTOs/RoomDto.cs` | `Status` mặc định `"Open"`; thiếu `GameMode`, `CurrentQuestionIndex`, `StartedAt`, `EndedAt` | Client cần các field này (`roomApi.ts:19-45`) | Type drift; trạng thái mặc định không khớp `Room.Waiting` | Bổ sung field/mapping; không dùng `Open` cho Room |
| A-42 | `QuizArena/DTOs/PlayerDto.cs`, `UserBasicDto` | Không có `AvatarUrl`; `roomApi.ts` mong đợi `avatarUrl` | UI cần avatar | Avatar không hiển thị/không đồng bộ | Thêm `AvatarUrl` vào DTO/mapping |
| A-43 | `RoomService.GetResultsAsync` (dòng 69-86), `GetMyAnswersAsync` (dòng 33-67) | Nhận `roomId` và trả dữ liệu; `GetResults` không kiểm tra caller có trong room | Chống IDOR | User authenticated có thể đọc kết quả room khác | Kiểm tra membership trước khi trả |
| A-44 | `RoomService.FinishGameAsync` (dòng 327-341) và `EndRoomAsync` (dòng 479-488) | Hai đường kết thúc trùng chức năng, không thống nhất lưu kết quả | Một finish path duy nhất | Dễ gọi sai/không lưu Result | Hợp nhất về game service; endpoint cũ trả trạng thái |

### 3.2. Tổng hợp mức độ

- **P0 (chặn gameplay):** A-01, A-02, A-07, A-11, A-15, A-19, A-23, A-25, A-36.
- **P1 (sai nghiệp vụ/không thể reconnect):** A-05, A-08, A-09, A-12, A-17, A-20, A-24, A-26, A-27, A-28, A-29, A-30, A-31, A-33, A-34, A-37, A-43.
- **P2 (chất lượng/hiển thị):** A-06, A-13, A-14, A-18, A-21, A-22, A-32, A-35, A-38, A-40, A-41, A-42, A-44.

### 3.3. Ghi chú kiểm chứng

- Các số dòng nêu trên tương ứng source tại thời điểm khảo sát; implementation có thể làm chúng dịch chuyển. Khi sửa, ưu tiên tên method/class hơn số dòng.
- Không có kết luận nào về hành vi runtime (ví dụ tần suất lỗi) nếu chưa có log/test; các nhận định chỉ dựa trên code đọc được.

---

## 4. Finalized Business Rules

Phần này là nguồn duy nhất cho logic nghiệp vụ. Mọi mục khác trong tài liệu phải tuân theo phần này.

### 4.1. Hằng số và trạng thái

| Tên | Giá trị | Ghi chú |
|---|---:|---|
| `PointsBase` | 1000 | Điểm tối đa một câu |
| `SubmissionGraceMs` | 500 | Dung sai độ trễ request; **không** cộng vào đồng hồ hiển thị |
| `RevealDelayMs` | 3000 | Thời gian hiển thị kết quả trước khi chuyển câu |
| `OfflineGraceMs` | 15000 | Chỉ để chuyển trạng thái `Offline`; không phải hạn chót reconnect |
| `FinalizeSafetyMarginMs` | 50 | Nội bộ server, không mở rộng grace; xem 6.6 |
| `DefaultTimePerQuestion` | 30 | Kế thừa `Room.TimePerQuestion` |

Trạng thái câu hỏi (runtime, per room):

```text
Pending → Open → Closing → Revealed → Completed
                    ↑           │
                    └─ (early) ─┘
```

- `Pending`: đã freeze nhưng chưa phát.
- `Open`: từ `QuestionStartedAt` đến `DeadlineAt`; nhận đáp án.
- `Closing`: từ `DeadlineAt` đến `DeadlineAt + 500ms`; **vẫn nhận** đáp án nếu `ReceivedAt <= DeadlineAt + 500ms`.
- `Revealed`: đã công bố đáp án/kết quả; **khóa** đáp án và power-up.
- `Completed`: đã advance sang câu kế hoặc trận kết thúc.

Trạng thái match:

```text
Active → Finished
   └───→ Aborted   (chỉ do backend restart/interruption)
```

Trạng thái phòng:

```text
Waiting → Playing → Finished
              └───→ Aborted
Waiting ←──────── Finished/Aborted (chỉ qua reset hợp lệ)
```

Trạng thái kết nối người chơi:

```text
Online ⇄ Reconnecting → Offline → Online (reconnect bất kỳ lúc nào trước khi trận kết thúc)
```

### 4.2. Room Scoring — bắt buộc

Công thức duy nhất:

```text
ratio = clamp(remainingTime / timePerQuestion, 0, 1)
Score = (int)(1000 * ratio * ratio)
```

- `remainingTime` do server tính: `DeadlineAt - ReceivedAt`, đơn vị ms (chia cho `timePerQuestion * 1000` để ra ratio).
- Không dùng `secondsLeft`, `timeSpent`, `score`, `answeredAt`, `clientTimestamp` do client gửi.
- Trả lời đúng: cộng điểm theo công thức.
- Trả lời sai: 0 điểm, không trừ điểm.
- Timeout/NoAnswer: 0 điểm.
- `(int)` là ép kiểu lấy phần nguyên (truncation), không làm tròn.
- Clamp trước khi tính; không để ratio âm hoặc > 1.

Ví dụ với 20 giây:

| Thời gian còn lại | Ratio | Điểm |
|---:|---:|---:|
| 20s | 1.00 | 1000 |
| 15s | 0.75 | 562 |
| 10s | 0.50 | 250 |
| 5s | 0.25 | 62 |
| 0s | 0.00 | 0 |

Tuyệt đối không dùng cho Room:

- `100 + speed + streak`.
- Speed Bonus cộng thêm ngoài công thức.
- Streak/Combo multiplier.
- Công thức `QuickMatchRules`.
- Multiplier ngẫu nhiên.

### 4.3. Không có Streak/Combo/Speed Bonus

MVP không có:

- Streak, Combo, Streak Bonus, Combo Multiplier.
- Speed Bonus cộng thêm (thời gian đã nằm trong `ratio²`).
- Multiplier ngẫu nhiên.
- UI giả lập các thành phần trên.

### 4.4. Power-up 50:50

- 1 charge/người chơi/trận. Không cooldown.
- Chỉ dùng khi câu hiện tại đang `Open` hoặc `Closing` và người chơi chưa trả lời câu đó.
- Server chọn ngẫu nhiên **hai đáp án sai** (`Option.IsCorrect == false`).
- Chỉ gửi danh sách key bị loại cho người kích hoạt; không broadcast, không đưa vào payload chung.
- Không tiết lộ đáp án đúng.
- Nếu số đáp án sai < 2: từ chối, **không** tiêu charge.
- Sau khi tiêu charge: `FiftyFiftyUsed = true`; không dùng lại.
- Reconnect khôi phục `FiftyFiftyUsed` và kết quả eliminated của câu đã dùng (nếu còn trong trận).
- Chống 2 request đồng thời/retry: chỉ một request thắng, request còn lại nhận trạng thái đã dùng, không tiêu charge lần hai.

### 4.5. Power-up Double Points

- 1 charge/người chơi/trận. Không cooldown.
- Áp dụng cho **câu kế tiếp** trong thứ tự câu hỏi đã freeze khi bắt đầu trận.
- **Được phép kích hoạt ở câu cuối cùng.**
- Chỉ nhân đôi điểm của đúng câu mục tiêu, khi trả lời đúng.
- Sai/Timeout: 0 điểm (không nhân đôi số 0 thành số khác).
- Không ảnh hưởng người chơi khác.
- Server gắn `TargetQuestionId` cụ thể tại thời điểm kích hoạt.
- Không tiêu charge hai lần do retry/concurrency.
- Reconnect khôi phục `DoublePointsUsed` và `DoublePointsTargetQuestionId`.
- Không dùng trước khi trận kết thúc → hết hiệu lực, không hoàn.
- Trận `Aborted` → không hoàn charge đã dùng.
- **Quy ước câu cuối:** kích hoạt được, charge bị tiêu, `TargetQuestionId = null` vì không có câu kế tiếp; không có điểm nào được nhân đôi. Đây là hệ quả trực tiếp của "áp dụng cho câu kế tiếp" + "cho phép ở câu cuối", không phải rule mới.

### 4.6. Không có Skip

Không tồn tại:

- Skip button/UI.
- Skip API.
- Skip SignalR event.
- Skip method.
- Skip DTO.
- Skip charge.
- State `Skipped`.
- Logic bỏ qua câu riêng từng người.

Người không trả lời chờ hết Global Timer; server ghi nhận `NoAnswer`/`Timeout`, 0 điểm, tiếp tục loop chung. Timeout của một người **không** chuyển cả phòng sang câu tiếp theo.

### 4.7. Global Timer và Game Loop

- Tất cả người chơi dùng chung: `QuestionId`, `QuestionIndex`, `DeadlineAt`, `QuestionStartedAt`, game loop.
- Server là nguồn thời gian duy nhất.
- Client chỉ hiển thị đồng hồ từ `deadlineAt` + `serverTime`; không tự quyết định deadline/chuyển câu.
- Trả lời sớm phải chờ người còn lại hoặc chờ deadline.
- Phân biệt event: `AnswerSubmitted`, `NoAnswer`/`Timeout`, `QuestionRevealed`, `QuestionAdvanced`.
- Khi tất cả người chơi **trong phạm vi xử lý** đã trả lời → có thể reveal sớm.
- Nếu chưa đủ → chờ deadline, xử lý timeout cho người chưa trả lời.

### 4.8. Submission Grace Period

- `SubmissionGraceMs = 500`.
- `ReceivedAt` được ghi tại **điểm tiếp nhận request của game service**, trước khi chờ lock/DB.
- Chấp nhận nếu `ReceivedAt <= DeadlineAt + 500ms`.
- Không dùng timestamp client.
- Tại `DeadlineAt`: câu hỏi chuyển `Closing`; vẫn nhận đáp án hợp lệ.
- Sau `DeadlineAt + 500ms`: khóa; người chưa trả lời = `NoAnswer`/`Timeout`, 0 điểm.
- Request trùng không ghi điểm nhiều lần.
- Grace chỉ dung sai độ trễ; không cộng vào UI countdown.
- Phải đồng bộ an toàn giữa `SubmitAnswer` và `TimerExpired`.

### 4.9. Reveal và Auto Advance

- `RevealDelayMs = 3000`.
- Reveal khi: tất cả eligible đã trả lời **hoặc** grace kết thúc.
- Khi reveal, server công bố: đáp án đúng, giải thích (nếu có), kết quả từng người, điểm câu, tổng điểm.
- Client hiển thị 3000ms.
- Sau 3000ms server tự chuyển câu; không cần Host.
- Không nhận đáp án/power-up cho câu đã reveal.
- Server quyết định thời điểm advance.
- Chống reveal/advance trùng.
- Phải xử lý an toàn khi SubmitAnswer, TimerExpired, Reveal, Advance xảy ra đồng thời.

### 4.10. Rival và Leaderboard

Thứ tự bắt buộc:

1. `Points` giảm dần.
2. `JoinedAt` tăng dần.
3. `UserId` tăng dần theo ordinal comparison.

- Rival = người ngay trên người chơi hiện tại.
- Nếu người chơi hạng 1 → rival là người hạng 2.
- Nếu không có đối thủ thực sự → `null`.
- Không fake rival/head-to-head.
- Không thêm tiêu chí phá hòa khác.
- Frontend ẩn UI khi `null`.
- Implementation comparator: `OrderByDescending(p => p.Score).ThenBy(p => p.JoinedAt).ThenBy(p => p.UserId.ToString(), StringComparer.Ordinal)`; dùng **cùng** comparator cho live leaderboard, rival và kết quả cuối.

### 4.11. Disconnect và Open Door Reconnect

- SignalR disconnect → bắt đầu 15s; hết 15s không reconnect → `Offline`.
- 15s **chỉ** đổi trạng thái; không phải hạn cuối reconnect.
- Reconnect bất kỳ lúc nào trước khi trận kết thúc, kể cả sau 1 phút/nhiều câu.
- Không forfeit, không tự kết thúc trận, không xóa player khỏi room khi Offline.
- Room tiếp tục cho người còn lại.
- Reconnect phải:
  - Xác thực token/Claims; không tin `UserId` client.
  - Khôi phục room, match status, question id/index, **deadline gốc**, remaining time, score, leaderboard, answer history, power-up state, connection status.
  - Không reset timer.
  - Không replay câu đã bỏ lỡ.
  - Không cộng điểm câu đã bỏ lỡ.
  - Nếu câu hiện tại còn mở và chưa trả lời → cho trả lời theo deadline gốc + grace.
  - Nếu câu đã đóng → không cho trả lời lại.
  - Đồng bộ về câu chung hiện tại.
  - Finished → chỉ trả kết quả cuối.
  - Aborted → trả trạng thái Aborted, không cho tiếp tục.

### 4.12. Backend Restart — Aborted

Khi backend restart trong lúc match `Active`:

- Không phục hồi từ RAM, không tự tiếp tục.
- Match → `Aborted`.
- `AbortReason = Server_Restart_Interruption`.
- Ghi `AbortedAt`.

Persistence tối thiểu:

- Trạng thái `Active`, `StartedAt`, `MatchId`, `RoomId` phải bền vững khi bắt đầu trận.
- Chi tiết gameplay (deadline, phase, eliminated keys tạm) được phép chỉ nằm trong RAM.
- Không cần ghi DB mỗi tick.

Startup recovery:

1. Tìm match/room `Active`/`Playing` còn sót.
2. Đánh dấu `Aborted`.
3. Ghi `AbortedAt`.
4. Ghi `AbortReason = Server_Restart_Interruption`.
5. Không khởi tạo lại loop.
6. Không cho tiếp tục.
7. Idempotent.
8. Nếu lỗi giữa chừng, lần khởi động sau tiếp tục xử lý phần còn `Active`.

Không tính điểm/trao giải:

- Không đánh dấu `Finished`.
- Không suy đoán thắng/thua.
- Không công nhận ranking.
- Không cộng ranking points.
- Không trao thưởng.
- Không dùng RAM đã mất để suy đoán.

Power-up:

- Không hoàn charge đã dùng.
- Không reset charge để tránh exploit.
- Match Aborted không tạo kết quả xếp hạng.

Client notification:

- `MatchAbortedEvent` gồm `RoomId`, `MatchId`, `Status`, `AbortReason`, `Message`.
- Message: "Trận đấu bị gián đoạn do sự cố kết nối máy chủ."
- Cơ chế 1: SignalR nếu client còn kết nối.
- Cơ chế 2: reconnect → gọi API trạng thái → server đọc DB nếu không có RAM → trả Aborted/Finished/lỗi phù hợp.
- Không kết luận Aborted chỉ vì không thấy session trong RAM.
- Client nhận Aborted: dừng timer/animation, xóa state tạm, hiển thị thông báo, về Lobby khi xác nhận, không hiển thị thắng/thua.

Ghi kết quả cuối:

- Chỉ ghi khi thực sự `Finished`.
- Dùng transaction.
- Chống ghi trùng khi Finish gọi nhiều lần.
- Không broadcast thành công trước khi commit.
- DB lỗi → retry hoặc trạng thái chờ ghi; không âm thầm mất kết quả.

### 4.13. Những điều bị cấm trong toàn bộ implementation

- Sửa `QuickMatchRules` hoặc scoring QuickMatch.
- Dùng scoring QuickMatch cho Room.
- Tin thời gian/điểm client.
- Cho client advance/reveal/finish.
- Thêm Skip/Streak/Combo dưới bất kỳ tên nào.
- Kết luận Aborted chỉ vì RAM trống.
- Cộng ranking/trao thưởng cho Aborted.
- Hoàn charge power-up khi Aborted hoặc khi hết trận.
- Broadcast kết quả trước khi DB commit.
- Tạo nhiều scoring path giữa REST và SignalR.

## 5. Room Scoring Design

### 5.1. Công thức và nguồn dữ liệu

```text
ReceivedAt     = thời điểm game service nhận request (server clock, UTC)
DeadlineAt     = QuestionStartedAt + TimePerQuestion
remainingMs    = clamp(DeadlineAt - ReceivedAt, 0, TimePerQuestion * 1000)
ratio          = remainingMs / (TimePerQuestion * 1000)
questionPoints = isCorrect ? (int)(1000 * ratio * ratio) : 0
finalPoints    = questionPoints * (isDoublePointsTarget ? 2 : 1)
```

Quy tắc:

- `TimePerQuestion` lấy từ **match snapshot** (`RoomMatch.TimePerQuestion`), không đọc lại `Room.TimePerQuestion` giữa trận.
- `ReceivedAt` ghi ngay khi vào method service, trước `await` lock/DB.
- `DeadlineAt` lấy từ `RoomGameState`, không lấy từ client.
- Không dùng `answerDto.SecondsLeft`, `answerDto.TimeSpent`, `answerDto.AnsweredAt` cho scoring.
- `isCorrect` do server tính từ `QuestionOption.IsCorrect` và tập key client gửi.
- Không trừ điểm khi sai; không cộng điểm khi timeout.
- Điểm lưu vào `PlayerAnswer.PointsAwarded` và cộng vào `RoomPlayer.Score` trong cùng transaction.

### 5.2. Ví dụ kiểm chứng

Với `TimePerQuestion = 20`:

| `ReceivedAt` (giây sau start) | remaining | ratio | correct | points |
|---:|---:|---:|---|---:|
| 0.0 | 20.0 | 1.000 | true | 1000 |
| 5.0 | 15.0 | 0.750 | true | 562 |
| 10.0 | 10.0 | 0.500 | true | 250 |
| 15.0 | 5.0 | 0.250 | true | 62 |
| 20.0 | 0.0 | 0.000 | true | 0 |
| 20.4 | 0.0 | 0.000 | true | 0 (trong grace, nhưng hết thời gian) |
| 20.6 | — | — | — | bị từ chối (`QuestionClosed`) |
| bất kỳ | — | — | false | 0 |

### 5.3. Double Points

- Khi player kích hoạt ở câu hiện tại, server xác định câu kế tiếp trong `RoomQuestion` đã freeze.
- `TargetQuestionId` được lưu ngay khi kích hoạt.
- Khi chấm điểm câu mục tiêu: `points *= 2` **chỉ khi** `isCorrect == true`.
- Sai/timeout vẫn 0.
- Câu cuối: `TargetQuestionId = null`, charge bị tiêu, không có điểm nhân đôi.
- Không nhân đôi điểm của câu trước đó, không áp dụng toàn trận.

### 5.4. Change Card C-01 — Server-authoritative scoring

| Mục | Nội dung |
|---|---|
| **Vấn đề hiện tại** | `RoomService.SubmitAnswerAsync` dùng `answerDto.SecondsLeft` để tính điểm (`RoomService.cs:132-136`); client có thể gửi giá trị tối đa. |
| **Lý do** | Scoring phải công bằng, chống gian lận, và là nguồn duy nhất cho mọi client. |
| **Giải pháp** | Chuyển scoring vào `RoomGameService.SubmitAnswerAsync`; dùng `ReceivedAt`/`DeadlineAt`; clamp ratio; lưu `PointsAwarded`; trả điểm cho client **chỉ sau Reveal**. |
| **Ảnh hưởng Backend** | Bỏ nhánh scoring trong `RoomService`; `PlayerAnswerDto` không còn là nguồn thời gian; thêm `PointsAwarded`. |
| **Ảnh hưởng Frontend** | Không tự tính điểm; bỏ `estimatePoints`; hiển thị `pointsAwarded` từ event Reveal/snapshot. |
| **Ảnh hưởng Database** | Thêm `PlayerAnswer.PointsAwarded`, `ResponseTimeMs`, `MatchId`, `QuestionIndex`. |
| **Rủi ro** | Sai lệch clock server; request đến đúng biên grace; thay đổi công thức do dùng ms thay vì giây (kết quả phải giống hệt với sai số < 1 điểm do truncation). |
| **Kiểm thử** | Test bảng 5.2; test gửi `secondsLeft` giả (1, 999) không ảnh hưởng điểm; test biên 0/500/501ms. |

### 5.5. Change Card C-02 — Một đường chấm điểm cho REST và SignalR

| Mục | Nội dung |
|---|---|
| **Vấn đề hiện tại** | REST gọi `RoomService`; SignalR chưa có `SubmitAnswer`; nếu thêm riêng sẽ có nguy cơ hai logic. |
| **Lý do** | Tránh lệch validation, idempotency, concurrency, scoring. |
| **Giải pháp** | Cả `RoomsController.SubmitAnswer` và `GameHub.SubmitAnswer` gọi duy nhất `IRoomGameService.SubmitAnswerAsync`. |
| **Ảnh hưởng Backend** | Controller/hub mỏng; service chứa toàn bộ logic. |
| **Ảnh hưởng Frontend** | Có thể chuyển dần sang SignalR; REST vẫn hoạt động. |
| **Ảnh hưởng Database** | Không thêm ngoài C-01. |
| **Rủi ro** | Hai entry point khác cách map lỗi; cần chuẩn hóa error code. |
| **Kiểm thử** | Cùng một payload gửi qua REST và SignalR cho kết quả giống nhau; không tạo 2 row. |

---

## 6. Global Timer and Game Loop

### 6.1. State machine của một câu

```text
             StartQuestion
Pending ───────────────────→ Open
                               │  (DeadlineAt)
                               ▼
                            Closing  (nhận nếu ReceivedAt <= DeadlineAt+500)
                               │  (DeadlineAt+500 [+50ms finalize])
                               ▼
                            Revealed (khóa answer/power-up, broadcast kết quả)
                               │  (RevealDelayMs = 3000)
                               ▼
                            Completed → StartQuestion(next)
```

Reveal sớm: khi tất cả eligible đã trả lời, từ `Open`/`Closing` → `Revealed` ngay; hủy timer close/finalize.

**Định nghĩa eligible:** người chơi có `ConnectionStatus == Online` tại thời điểm đánh giá. `Reconnecting` và `Offline` **không** block reveal sớm hay timeout. Nếu họ reconnect trước khi câu đóng, answer vẫn được nhận bình thường; nếu câu đã reveal sớm, họ không được trả lời lại (câu đã đóng).

### 6.2. Bắt đầu trận

1. Host gọi `POST /Rooms/{roomId}/start`.
2. `RoomService` validate host, `Waiting`, tất cả ready, còn player.
3. `RoomService` gọi `IRoomGameService.StartMatchAsync(roomId, hostId)`.
4. Service tạo `MatchId`, đọc câu hỏi **approved**, sort ổn định theo `Question.Id`, lấy tối đa `Room.QuestionCount` câu; nếu quiz set có ít hơn thì dùng số thực tế. Ghi `RoomMatch` + `RoomQuestion` trong transaction, set `Room.Status = Playing`, `StartedAt`.
5. Khởi tạo `RoomGameState`, phase `Active`, index 0.
6. Broadcast `GameStarted` + `QuestionStarted` cho câu 0.
7. Start timer cho câu 0.

Không broadcast `GameStarted` trước khi transaction commit.

### 6.3. Bắt đầu một câu

- `QuestionStartedAt = now`; `DeadlineAt = QuestionStartedAt + TimePerQuestion`.
- Reset `AnsweredUserIds` của câu (chỉ trong RAM).
- Broadcast payload:

```json
{
  "roomId": 12,
  "matchId": "…",
  "questionIndex": 3,
  "totalQuestions": 10,
  "question": { "id": 101, "questionText": "…", "imageUrl": null,
                "questionType": "SingleCorrect", "options": [ ... ] },
  "startedAt": "2026-10-31T10:00:00.000Z",
  "deadlineAt": "2026-10-31T10:00:20.000Z",
  "serverTime": "2026-10-31T10:00:00.050Z",
  "timePerQuestion": 20
}
```

- Không gửi `isCorrect` trước Reveal.
- Client tính countdown từ `deadlineAt - (serverTime + elapsedLocal)`; chỉ hiển thị.

### 6.4. Nhận đáp án

Thứ tự trong `SubmitAnswerAsync`:

1. Ghi `ReceivedAt = timeProvider.GetUtcNow()`.
2. Lấy state theo `roomId`; nếu không có → `MatchStateUnavailable` (không suy đoán Aborted).
3. Acquire room gate (`SemaphoreSlim`).
4. Validate: match `Active`, user là member, question id trùng câu hiện tại, phase `Open`/`Closing`.
5. Nếu `ReceivedAt > DeadlineAt + 500ms` → từ chối `QuestionClosed`, không ghi DB.
6. Nếu đã có answer (RAM hoặc DB) → trả `duplicate = true`, không cộng điểm.
7. Chuẩn hóa key: trim, uppercase, distinct, sort; validate key tồn tại trong câu.
8. Tính `isCorrect` = tập key gửi **bằng đúng** tập key đúng (kể cả multi-select).
9. Tính `remainingMs = clamp(deadline - ReceivedAt, 0, timePerQuestionMs)`.
10. Tính `points`; nếu Double Points target → `*2` khi đúng.
11. Persist `PlayerAnswer` + cộng `RoomPlayer.Score` trong transaction.
12. Cập nhật RAM: `AnsweredUserIds`, answer result (điểm **chưa** broadcast).
13. Release gate.
14. Broadcast `AnswerSubmitted` (chỉ `questionId`, `accepted`, `duplicate`; **không** kèm đúng/sai/điểm). Không broadcast leaderboard có điểm câu hiện tại trước Reveal để tránh lộ kết quả; leaderboard công khai cập nhật tại `QuestionRevealed`.
15. Nếu tất cả eligible đã trả lời → trigger Reveal sớm.

### 6.5. Timeout/NoAnswer

- Khi finalize, mọi người chơi chưa có answer (kể cả `Offline`) → `NoAnswer`/`Timeout`.
- Không tạo row `PlayerAnswer` cho timeout (xem 13.4); accuracy tính trên `RoomQuestion` đã hoàn thành.
- Không cộng điểm; không đổi `Score`.
- Broadcast `QuestionRevealed` có `results[]` gồm cả người `answered: false`, `pointsAwarded: 0`, `isCorrect: false`.
- Offline player cũng nhận 0 cho câu đã đóng; không block.

### 6.6. Đóng câu và race với SubmitAnswer

Vấn đề: request đến trong 500ms cuối nhưng chờ lock/DB, trong khi timer đã chuyển `Revealed`.

Giải pháp:

- Timer finalize được đặt tại `DeadlineAt + SubmissionGraceMs + FinalizeSafetyMarginMs` (50ms nội bộ).
- `ReceivedAt` vẫn phải `<= DeadlineAt + 500ms`; margin **không** mở rộng quyền trả lời.
- Trong 50ms đó, request đã vào service có cơ hội acquire gate và xử lý.
- Finalize acquire gate, kiểm tra phase vẫn `Closing`; nếu đã Revealed/Completed thì bỏ qua (idempotent).
- Nếu request đến sau khi finalize đã acquire → phase `Revealed` → từ chối.

Đây là biện pháp kỹ thuật để tôn trọng `ReceivedAt`, không phải thay đổi grace.

### 6.7. Reveal

Điều kiện:

- Tất cả eligible đã trả lời (không cần chờ deadline), **hoặc**
- Finalize tại `DeadlineAt + 500ms` (+50ms nội bộ).

Trong gate:

1. Kiểm tra phase `Open`/`Closing`; nếu đã `Revealed` → return.
2. Set phase `Revealed`, `RevealedAt`.
3. Hủy timer close/finalize.
4. Xác định đáp án đúng, explanation.
5. Tổng hợp kết quả từng player (điểm câu, tổng, đúng/sai, answered).
6. Broadcast `QuestionRevealed`:

```json
{
  "roomId": 12, "matchId": "…", "questionIndex": 3, "questionId": 101,
  "correctOptionKeys": ["B"], "explanationText": "…",
  "results": [
    { "userId": 5, "answered": true, "chosenOptionKeys": ["B"],
      "isCorrect": true, "pointsAwarded": 562, "totalScore": 2312 }
  ],
  "leaderboard": [ { "userId": 5, "points": 2312, "rank": 1, "joinedAt": "…", "connectionStatus": "Online" } ],
  "revealAt": "…", "advanceAt": "…"
}
```

7. Schedule advance sau 3000ms.
8. Release gate, broadcast.

Không broadcast trước khi điểm đã persist (nếu persist lỗi, xử lý theo 9.7).

### 6.8. Advance

Trong gate:

1. Kiểm tra phase `Revealed` và đúng `questionId`/`questionIndex` (chống stale timer).
2. Nếu còn câu: set câu hiện tại `Completed`, tăng index, start câu kế.
3. Nếu hết câu: chuyển sang finalize match (mục 9.7), không start câu mới.
4. Broadcast `QuestionAdvanced` hoặc `GameFinished`.
5. Timer advance chỉ chạy một lần; nếu đã advance → bỏ qua.

### 6.9. Timer implementation

- Mỗi room có `RoomGameState` chứa `CancellationTokenSource` cho câu hiện tại (`closeCts`, `revealCts`) và `questionGeneration` (int tăng mỗi câu).
- Callback kiểm tra `state.QuestionGeneration == capturedGeneration` và `state.Phase` trước khi hành động.
- Dùng `TimeProvider` (built-in .NET 8) để test không cần sleep thật; production dùng `TimeProvider.System`.
- Không dùng `Task.Delay` không cancellation; không dùng một `Timer` toàn cục.
- Không giữ lock khi `await` broadcast; broadcast sau khi release.
- Timer callback phải bắt exception, log, và không làm chết process.

### 6.10. Client timer

- Client nhận `deadlineAt`, `serverTime`.
- Tính offset một lần: `offset = serverTime - localNow`.
- Countdown = `deadlineAt - (localNow + offset)`.
- Khi countdown ≤ 0: disable input; hiển thị 0. Không tự reveal/advance.
- Nếu tab sleep/background, khi quay lại tính lại từ deadline, không trừ dồn tick.
- Nếu lệch quá lớn (> 2s), gọi snapshot để đồng bộ lại.

### 6.11. Change Card C-03 — Server game loop

| Mục | Nội dung |
|---|---|
| **Vấn đề hiện tại** | Không có deadline chung; `GameplayRoom` tự chuyển câu; Host gọi `NextQuestion`. |
| **Lý do** | Đồng bộ công bằng, chống gian lận, đảm bảo reveal/advance một lần. |
| **Giải pháp** | `RoomGameService` sở hữu state machine; timer server; event `QuestionStarted/Revealed/Advanced`; bỏ `NextQuestion`. |
| **Ảnh hưởng Backend** | Thêm singleton service, state, timer, lock; sửa `GameHub`; `RoomService.StartGameAsync` delegate. |
| **Ảnh hưởng Frontend** | Bỏ timer tự chuyển; render theo event/snapshot; giữ UI. |
| **Ảnh hưởng Database** | `RoomMatch`, `RoomQuestion`; không cần ghi mỗi tick. |
| **Rủi ro** | Race tại reveal/advance; timer drift; broadcast lỗi; memory leak nếu không cleanup. |
| **Kiểm thử** | Test đồng thời submit/timer/reveal/advance; test 2 timer trùng; test client ngủ; test room nhiều player. |

### 6.12. Change Card C-04 — Grace period

| Mục | Nội dung |
|---|---|
| **Vấn đề hiện tại** | Không có grace; client tự quyết định hết giờ. |
| **Lý do** | Dung sai độ trễ mạng mà không kéo dài đồng hồ hiển thị. |
| **Giải pháp** | `ReceivedAt` server; accept đến `DeadlineAt+500ms`; phase `Closing`; finalize margin 50ms nội bộ. |
| **Ảnh hưởng Backend** | Thêm `ReceivedAt`/`Closing`/finalize; cần clock nhất quán. |
| **Ảnh hưởng Frontend** | Không đổi countdown; disable ở 0; không hiển thị 500ms. |
| **Ảnh hưởng Database** | Không thêm cột bắt buộc; có thể lưu `ResponseTimeMs`. |
| **Rủi ro** | Request biên; clock jump; lock contention. |
| **Kiểm thử** | 499ms accepted, 500ms accepted, 501ms rejected; request đến trước nhưng xử lý sau finalize. |

---

## 7. Power-up Design

### 7.1. Trạng thái lưu trữ

Trên `RoomPlayer` (theo match hiện tại) hoặc bảng `RoomPlayerPowerUp` nếu muốn tách:

| Field | Kiểu | Ý nghĩa |
|---|---|---|
| `FiftyFiftyUsed` | bool | Đã tiêu charge trong trận |
| `FiftyFiftyQuestionId` | int? | Câu đã dùng 50:50 |
| `FiftyFiftyEliminatedKeys` | string? | CSV key bị loại (chỉ của người chơi) |
| `DoublePointsUsed` | bool | Đã tiêu charge |
| `DoublePointsTargetQuestionId` | int? | Câu mục tiêu; `null` nếu kích hoạt ở câu cuối |
| `DoublePointsActivatedAt` | DateTime? | Audit |

Runtime state bổ sung:

- `Dictionary<int, PowerUpRuntime>` theo userId (nếu cần cache).
- `AnsweredUserIds` của câu.
- `EliminatedOptionsByUser` (chỉ dùng để trả snapshot cho chính user).

Reset khi:

- Bắt đầu match mới (sau `ResetRoom` hoặc tạo trận mới): reset toàn bộ.
- Không reset giữa các câu.
- Không reset khi reconnect.
- Không reset khi Aborted (nhưng trận Aborted không tạo kết quả).
- Reset room tạo **match mới** với charge mới; đây không phải hoàn trả charge của trận Aborted cũ.

### 7.2. 50:50 — luồng server

1. Client gọi `UseFiftyFifty()` (SignalR) hoặc `POST /Rooms/{roomId}/powerups/fifty-fifty` (REST tùy chọn; MVP ưu tiên SignalR).
2. Ghi `ReceivedAt`; acquire gate.
3. Validate: member, match `Active`, phase `Open`/`Closing`, chưa trả lời câu hiện tại, `FiftyFiftyUsed == false`.
4. Lấy câu hiện tại; danh sách `wrong = options.Where(!IsCorrect)`.
5. Nếu `wrong.Count < 2` → trả `PowerUpNotApplicable`, **không** đổi state, **không** tiêu charge.
6. Random chọn 2 phần tử từ `wrong` (dùng `RandomNumberGenerator` hoặc `Random.Shared`; không dùng `Guid` để random).
7. Persist `FiftyFiftyUsed = true`, `FiftyFiftyQuestionId`, `FiftyFiftyEliminatedKeys` (sort).
8. Cập nhật runtime.
9. Release gate.
10. Gửi riêng cho caller `FiftyFiftyApplied { questionId, eliminatedKeys }` qua `Clients.User(userId)` hoặc `Clients.Caller`.

Không gửi eliminated keys cho group. Không gửi correct key. Không đưa eliminated keys vào leaderboard/snapshot của người khác.

### 7.3. 50:50 — idempotency và concurrency

- Hai request đồng thời: gate đảm bảo một request thấy `Used == false`; request sau thấy `true` → trả trạng thái hiện tại (kèm eliminated keys của chính họ) với `alreadyUsed = true`; không tiêu charge lần hai.
- Retry sau timeout mạng: nếu charge đã dùng cho đúng câu hiện tại, trả lại kết quả cũ; nếu dùng cho câu trước, trả `alreadyUsed` nhưng không áp dụng cho câu hiện tại.
- DB update dùng `UPDATE ... WHERE FiftyFiftyUsed = 0` (optimistic) hoặc transaction + row version; nếu affected = 0 → coi như đã dùng.
- Không cho dùng sau khi đã submit answer câu hiện tại (vì không còn tác dụng); server reject `AnswerAlreadySubmitted`.

### 7.4. Double Points — luồng server

1. Client gọi `UseDoublePoints()`.
2. `ReceivedAt`; acquire gate.
3. Validate: member, match `Active`, phase `Open`/`Closing`, `DoublePointsUsed == false`. Không yêu cầu đã/chưa trả lời câu hiện tại, vì power-up áp dụng cho câu kế tiếp.
4. Xác định câu kế tiếp trong `RoomQuestion`:
   - Nếu tồn tại: `targetQuestionId = next.QuestionId`.
   - Nếu câu hiện tại là cuối: `targetQuestionId = null`.
5. Persist `DoublePointsUsed = true`, `DoublePointsTargetQuestionId`, `DoublePointsActivatedAt`.
6. Release gate; gửi `DoublePointsArmed { targetQuestionId, isFinalQuestion }` cho caller (có thể broadcast trạng thái "đã dùng" cho người khác? Không cần; chỉ caller).
7. Khi chấm điểm câu target: nếu đúng → `points * 2`; sau đó có thể giữ target để snapshot/audit.

Lưu ý câu cuối:

- Kích hoạt hợp lệ, charge bị tiêu, `targetQuestionId = null`.
- Không có câu nào được nhân đôi.
- UI hiển thị cảnh báo "Không còn câu kế tiếp — charge sẽ không có hiệu lực" **trước khi xác nhận** nếu sản phẩm muốn; đây là UX, không thay đổi rule. Nếu không có cảnh báo, vẫn phải tuân theo rule.

### 7.5. Double Points — idempotency

- Hai request đồng thời: gate + `DoublePointsUsed` check; một request thắng.
- Retry: trả `alreadyUsed = true` kèm `targetQuestionId` hiện tại; không đổi target.
- Không cho kích hoạt lại để đổi target.
- Nếu kích hoạt ở câu N, target là N+1; nếu câu N+1 không bao giờ diễn ra do Aborted → không hoàn, không áp dụng.

### 7.6. Reconnect và snapshot power-up

Snapshot trả:

```json
"powerUps": {
  "fiftyFifty": { "used": true, "questionId": 101, "eliminatedKeys": ["A","D"] },
  "doublePoints": { "used": true, "targetQuestionId": 102, "isFinalQuestion": false }
}
```

- Chỉ trả eliminated keys của **chính** người gọi.
- Nếu 50:50 dùng ở câu cũ, vẫn trả `used=true`, `questionId` cũ; client không hiển thị eliminated cho câu hiện tại.
- Nếu đang ở đúng câu đã dùng, client khôi phục các option bị loại.
- Nếu Double Points target là câu hiện tại, client hiển thị trạng thái armed.

### 7.7. Change Card C-05 — 50:50 server-side

| Mục | Nội dung |
|---|---|
| **Vấn đề hiện tại** | Client tự chọn option để loại, dựa trên `selectedKeys`, có thể loại đáp án đúng; reset mỗi câu. |
| **Lý do** | Đúng nghiệp vụ, không lộ đáp án, chống gian lận. |
| **Giải pháp** | Server chọn 2 wrong options; chỉ caller nhận; 1 charge/trận; reject nếu <2 wrong. |
| **Ảnh hưởng Backend** | Thêm method/service, state, persist. |
| **Ảnh hưởng Frontend** | Nút gọi server; render eliminated từ response; disable theo `used`; bỏ logic random. |
| **Ảnh hưởng Database** | Cột `RoomPlayer` (hoặc bảng riêng). |
| **Rủi ro** | Rò rỉ eliminated qua broadcast; request trùng; câu ít option. |
| **Kiểm thử** | Câu 2 option (1 đúng/1 sai) reject; câu 3 option (1 đúng/2 sai) OK; 2 request đồng thời; reconnect. |

### 7.8. Change Card C-06 — Double Points server-side

| Mục | Nội dung |
|---|---|
| **Vấn đề hiện tại** | Chưa triển khai; UI chỉ có placeholder/không có logic; không có target question. |
| **Lý do** | Cần nhân đôi đúng một câu, chống retry, hỗ trợ câu cuối. |
| **Giải pháp** | Server gắn `TargetQuestionId`; nhân đôi khi đúng; cho phép câu cuối với target null. |
| **Ảnh hưởng Backend** | State + persist + scoring. |
| **Ảnh hưởng Frontend** | Nút kích hoạt; hiển thị armed; thông báo câu cuối. |
| **Ảnh hưởng Database** | Cột `RoomPlayer`. |
| **Rủi ro** | Nhân đôi nhầm câu; retry đổi target; câu cuối gây nhầm lẫn. |
| **Kiểm thử** | Kích hoạt câu N, đúng câu N+1 → x2; sai → 0; câu cuối → charge used, không x2; 2 request đồng thời. |

---

## 8. Disconnect and Open Door Reconnect

### 8.1. Theo dõi kết nối

- `GameHub.OnConnectedAsync`: xác thực claim; chưa join group.
- `GameHub.JoinRoom(roomCode)`:
  - Nếu match `Waiting`: cho join lobby nếu là member hoặc join hợp lệ.
  - Nếu `Playing`: chỉ cho **reconnect** nếu user đã là `RoomPlayer`; không thêm người mới.
  - Nếu `Finished`/`Aborted`: trả snapshot trạng thái, không join gameplay.
- `OnDisconnectedAsync`:
  - Map `ConnectionId → (roomId, userId)` (hub giữ dictionary hoặc service tra theo connection).
  - Gọi `RoomGameService.HandleDisconnectedAsync(roomId, userId, connectionId)`.
  - Set `Reconnecting`, `DisconnectedAt`; schedule 15s.
  - Broadcast `PlayerConnectionChanged { userId, status: "Reconnecting" }`.
  - **Không** xóa player, không forfeit, không finish.
- Sau 15s nếu vẫn không có connection mới: set `Offline`; broadcast.
- Reconnect thành công: set `Online`, cancel timer, broadcast; gửi snapshot.

Lưu ý: một user có thể có nhiều tab/connection. MVP giữ **một connection hoạt động** cho gameplay; nếu có nhiều, connection mới nhất thắng, connection cũ bị loại khỏi group (hoặc đánh dấu). Chỉ đánh dấu `Reconnecting` khi **không còn** connection active nào của user; nếu còn tab khác, giữ `Online`.

**Phân biệt disconnect và leave:** disconnect (mất mạng/đóng tab ngoài ý muốn) **không** xóa player; `LeaveRoom` chủ động vẫn theo hành vi lobby hiện tại (remove). Nếu muốn cấm leave giữa trận, cần quyết định sản phẩm (xem mục 19).

### 8.2. Reconnect flow

```text
Client mất mạng
  → SignalR onreconnecting / onclose
  → UI hiển thị "Đang kết nối lại…", khóa input
  → SignalR automatic reconnect
  → onreconnected: invoke ReconnectRoom(roomCode)
  → Server xác thực claim + membership
  → Server lấy state RAM
       ├─ có state → snapshot đầy đủ
       ├─ không có state → đọc DB
       │     ├─ Finished → trả kết quả cuối
       │     ├─ Aborted → trả Aborted
       │     └─ Active/không xác định → lỗi MatchStateUnavailable (không fake)
  → Client render lại theo snapshot
```

REST fallback: `GET /Rooms/{roomId}/game-state` dùng cùng logic, cho trường hợp SignalR không kết nối được hoặc token vừa refresh.

### 8.3. Snapshot bắt buộc

```json
{
  "room": { "id": 12, "roomCode": "AB12", "title": "…", "status": "Playing", "hostId": 5 },
  "match": { "matchId": "…", "status": "Active", "startedAt": "…", "abortReason": null, "abortedAt": null },
  "phase": "Open",
  "question": {
    "index": 3,
    "total": 10,
    "id": 101,
    "questionText": "…",
    "imageUrl": null,
    "questionType": "SingleCorrect",
    "options": [ { "key": "A", "text": "…", "displayOrder": 1 } ]
  },
  "timing": {
    "startedAt": "…", "deadlineAt": "…", "serverTime": "…",
    "remainingMs": 8421, "graceMs": 500, "revealDelayMs": 3000
  },
  "me": {
    "userId": 7, "score": 2312, "rank": 2, "connectionStatus": "Online",
    "answer": { "questionId": 101, "chosenOptionKeys": ["B"], "answered": true, "accepted": true },
    "answerHistory": [
      { "questionId": 99, "questionIndex": 1, "chosenOptionKeys": ["A"], "isCorrect": true, "pointsAwarded": 800 },
      { "questionId": 100, "questionIndex": 2, "chosenOptionKeys": ["C"], "isCorrect": false, "pointsAwarded": 0 }
    ],
    "powerUps": { "fiftyFifty": { "used": false }, "doublePoints": { "used": true, "targetQuestionId": 101 } }
  },
  "leaderboard": [
    { "userId": 5, "points": 3000, "rank": 1, "joinedAt": "…", "connectionStatus": "Online" },
    { "userId": 7, "points": 2312, "rank": 2, "joinedAt": "…", "connectionStatus": "Online" }
  ],
  "rival": { "userId": 5, "points": 3000, "rank": 1 },
  "reveal": null
}
```

Nếu phase `Revealed`: `reveal` chứa `correctOptionKeys`, `explanationText`, `results`, `advanceAt`; `question.options` vẫn không chứa `isCorrect` (correct keys tách riêng).

Nếu `Finished`: trả `results` cuối, không có câu hiện tại.
Nếu `Aborted`: trả `match.status = Aborted`, `abortReason`, `abortedAt`, message; không có gameplay state.

### 8.4. Các tình huống

| Tình huống | Hành vi |
|---|---|
| Reconnect trước 15s | `Online`; snapshot; có thể trả lời nếu câu mở |
| Reconnect sau 15s | `Online`; snapshot; không forfeit |
| Reconnect sau nhiều câu | Đồng bộ câu hiện tại; không replay; không cộng điểm câu bỏ lỡ |
| Reconnect khi câu còn thời gian | Trả lời được nếu chưa trả lời, theo deadline gốc + grace |
| Reconnect khi đã grace | Không trả lời; xem kết quả reveal nếu đã reveal |
| Reconnect khi Revealed | Nhận kết quả reveal; chờ advance |
| Reconnect sau Finished | Chỉ kết quả cuối |
| Reconnect sau Aborted | Thông báo Aborted; không tiếp tục |
| Reconnect đúng lúc Advance | Gate đảm bảo snapshot nhất quán (câu cũ hoặc câu mới, không lẫn) |
| Offline không reconnect | Vẫn nằm trong leaderboard, nhận 0 các câu bỏ lỡ; không block loop |

### 8.5. JWT hết hạn

Hiện chưa có `/auth/refresh`. Nếu token hết hạn trong trận:

- SignalR reconnect có thể thất bại.
- REST snapshot trả 401.
- MVP: yêu cầu đăng nhập lại; sau đăng nhập, mở lại room → snapshot.
- Không lưu token mới trong localStorage mà không có flow refresh chuẩn.
- Ghi nhận là limitation (mục 17), không tự thêm auth flow trong nhiệm vụ này.

### 8.6. Change Card C-07 — Connection lifecycle và reconnect

| Mục | Nội dung |
|---|---|
| **Vấn đề hiện tại** | Hub không có `OnDisconnectedAsync`; đóng connection khi vào Playing; reconnect chỉ join group. |
| **Lý do** | Open Door Reconnect là yêu cầu bắt buộc; người chơi không được mất trận vì mạng. |
| **Giải pháp** | Giữ connection xuyên suốt; connection registry; 15s status; snapshot; REST fallback. |
| **Ảnh hưởng Backend** | Hub/service state; timer 15s; snapshot builder; DB fallback. |
| **Ảnh hưởng Frontend** | `useGameHub` sống ở WaitingRoom cha; `GameplayRoom` nhận props/state; reconnect UI. |
| **Ảnh hưởng Database** | Có thể persist `ConnectionStatus`/`DisconnectedAt` (không bắt buộc cho MVP). |
| **Rủi ro** | Nhiều tab; token hết hạn; race disconnect/advance; memory leak connection map. |
| **Kiểm thử** | Mục 16.4; test 14s/16s; test reconnect khi Reveal/Advance. |

---

## 9. Backend Restart and Aborted State

### 9.1. Mô hình dữ liệu lifecycle

Đề xuất `RoomMatch` (1 match = 1 lần chơi của room):

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `Id` | Guid (PK) | `MatchId` |
| `RoomId` | int FK | |
| `Status` | string(20) | `Active`, `Finished`, `Aborted` |
| `StartedAt` | DateTime UTC | |
| `EndedAt` | DateTime? | chỉ Finished |
| `AbortedAt` | DateTime? | chỉ Aborted |
| `AbortReason` | string(50)? | `Server_Restart_Interruption` |
| `QuestionCount` | int | snapshot |
| `TimePerQuestion` | int | snapshot |
| `QuizSetId` | int | snapshot |

Ràng buộc:

- Unique filtered index `(RoomId)` WHERE `Status = 'Active'`: một room chỉ có tối đa một match active.
- `Room.Status` thêm `Aborted`; map 1-1 với match status khi vận hành.
- `RoomQuestion` tham chiếu `MatchId`.

Nếu không muốn thêm bảng, có thể thêm cột vào `Room` (`ActiveMatchId`, `AbortedAt`, `AbortReason`), nhưng sẽ mất khả năng giữ nhiều trận/room và làm reset phức tạp. Đề xuất chọn `RoomMatch`; tên/kiểu chính xác vẫn cần duyệt trước migration (mục 19).

### 9.2. Persistence tối thiểu

Khi bắt đầu trận, trong một transaction:

1. Tạo `RoomMatch` `Active`, `StartedAt`, snapshot `QuestionCount/TimePerQuestion/QuizSetId`.
2. Tạo `RoomQuestion` cho từng câu đã freeze.
3. Set `Room.Status = Playing`, `StartedAt`.
4. Commit.
5. Sau commit mới khởi tạo RAM + broadcast.

Không cần ghi deadline/phase mỗi tick. Nếu process chết, RAM mất; DB vẫn có match `Active`.

### 9.3. Startup recovery

`RoomMatchRecoveryService : IHostedService` (hoặc `BackgroundService` chạy một lần):

```text
scope = scopeFactory.CreateScope()
db = scope.GetRequiredService<AppDbContext>()

matches = db.RoomMatches.Where(m => m.Status == "Active").ToList()
foreach match in matches:
    match.Status = "Aborted"
    match.AbortedAt = now
    match.AbortReason = "Server_Restart_Interruption"
    room = db.Rooms.Find(match.RoomId)
    if room != null && room.Status == "Playing":
        room.Status = "Aborted"
        // Không set EndedAt: thời điểm kết thúc trận Aborted lấy từ match.AbortedAt
db.SaveChanges()

// idempotent: lần sau không còn Active → no-op
```

Yêu cầu:

- Chạy **trước** khi nhận traffic gameplay (trong `StartAsync` hoặc hosted service được start trước app ready); health/ready chỉ báo sẵn sàng sau khi recovery xong.
- Idempotent: chỉ update `Active`; chạy lặp không đổi gì.
- Nếu lỗi giữa chừng: transaction theo batch; lần khởi động sau tiếp tục.
- Không khởi tạo `RoomGameState` cho match Aborted.
- Không gọi `SaveResultsAsync`.
- Không cộng `MatchesPlayed`/`Wins`.
- Không hoàn power-up.

### 9.4. Không kết luận Aborted chỉ vì RAM trống

Khi snapshot/reconnect:

1. Nếu có `RoomGameState` → dùng.
2. Nếu không:
   - Query `RoomMatch` mới nhất của room.
   - `Aborted` → trả Aborted.
   - `Finished` → trả kết quả.
   - `Active` nhưng không có RAM → trạng thái không nhất quán (recovery chưa chạy xong hoặc lỗi). Trả `409 MatchStateUnavailable` kèm message; **không** tự đánh dấu Aborted, **không** tạo kết quả.
   - Không có match → `404 MatchNotFound` hoặc trạng thái lobby tùy room status.
3. Tuyệt đối không suy đoán winner/points.

### 9.5. MatchAbortedEvent

```json
{
  "roomId": 12,
  "matchId": "5f0c…",
  "status": "Aborted",
  "abortReason": "Server_Restart_Interruption",
  "message": "Trận đấu bị gián đoạn do sự cố kết nối máy chủ."
}
```

- Gửi qua `IHubContext<GameHub>.Clients.Group(roomCode)` nếu process còn sống và phát hiện được (ví dụ shutdown graceful).
- Restart đột ngột: không gửi được; client reconnect → snapshot/API trả Aborted.
- Client hiển thị message; không hiển thị thắng/thua; nút "Về phòng chờ".
- Nếu client đang ở màn hình kết quả giả (local), xóa state đó.

### 9.6. Không ranking/reward

- `SaveResultsAsync` chỉ gọi khi match chuyển `Finished` thành công.
- Không tạo `Result` cho Aborted.
- Không update `User.MatchesPlayed`, `User.Wins`.
- Nếu có hệ thống reward/ranking khác, guard bằng `match.Status == Finished`.
- `Result` cần `MatchId` + unique `(MatchId, UserId)` để chống ghi trùng.

### 9.7. Finish transaction và lỗi DB

Khi câu cuối reveal xong, sau `RevealDelayMs`:

1. Acquire gate; kiểm tra match `Active`, phase `Revealed`, index cuối.
2. Set runtime `FinishPending = true` (chặn input).
3. Trong transaction:
   - Set `RoomMatch.Status = Finished`, `EndedAt`.
   - Set `Room.Status = Finished`, `EndedAt`.
   - Tạo `Result` cho từng player (rank theo comparator), `AccuracyRate = correctCount / totalQuestions`, trong đó `totalQuestions` là số câu thực tế đã freeze của match (không dùng `Room.QuestionCount` nếu quiz set thiếu câu).
   - Update user stats (`MatchesPlayed++`, `Wins++` cho rank 1).
4. Commit.
5. Set runtime `Finished`; release gate; broadcast `GameFinished` + kết quả.
6. Nếu DB lỗi: rollback; giữ `FinishPending`, trả lỗi; retry có giới hạn (ví dụ 3 lần, backoff); không broadcast thành công; client thấy "Đang hoàn tất…" và có thể gọi snapshot.
   - Sau khi hết retry: giữ match `Active` + `FinishPending`, log critical, không tạo kết quả giả; client nhận lỗi `FinishPending`/`MatchStateUnavailable`. Lần restart sau, startup recovery sẽ chuyển match thành `Aborted` (vì chưa commit Finished).
7. Nếu process chết trước commit: lần sau startup thấy match `Active` → `Aborted` (không có kết quả). Nếu chết sau commit trước broadcast: startup thấy `Finished` → reconnect trả kết quả.
8. Idempotent: nếu đã `Finished`, trả kết quả hiện có; không tạo `Result` lần hai (unique index bảo vệ).

### 9.8. Change Card C-08 — Aborted lifecycle + startup recovery

| Mục | Nội dung |
|---|---|
| **Vấn đề hiện tại** | Không có `Aborted`, `AbortReason`, `AbortedAt`; restart làm mất state vô hình. |
| **Lý do** | Cần phân biệt rõ Finished/Aborted, không trao giải sai. |
| **Giải pháp** | `RoomMatch` + recovery hosted service + snapshot DB fallback + event. |
| **Ảnh hưởng Backend** | Entity, DbContext, service, startup hook, guard finish. |
| **Ảnh hưởng Frontend** | Xử lý `MatchAbortedEvent`/snapshot Aborted; dừng game; về lobby. |
| **Ảnh hưởng Database** | Bảng `RoomMatch`, cột `Room.Status` cho phép `Aborted`, index. |
| **Rủi ro** | Recovery chạy khi có instance khác; update hàng loạt; nhầm Finished thành Aborted. |
| **Kiểm thử** | Mục 16.5; chạy recovery 2 lần; kill giữa chừng; nhiều active room; DB lỗi finish. |

### 9.9. Change Card C-09 — Finish idempotent + transaction

| Mục | Nội dung |
|---|---|
| **Vấn đề hiện tại** | `FinishGameAsync` do host gọi, không idempotent, `SaveResultsAsync` có thể ghi trùng; `AutoFinishGameAsync` không dùng. |
| **Lý do** | Kết quả phải chính xác, không mất, không nhân đôi. |
| **Giải pháp** | Server tự finish; transaction; unique `(MatchId, UserId)`; trạng thái `FinishPending`; retry. |
| **Ảnh hưởng Backend** | Sửa `RoomService`, thêm service method, repository. |
| **Ảnh hưởng Frontend** | Bỏ gọi `finishGame`; chờ `GameFinished`; xử lý lỗi hoàn tất. |
| **Ảnh hưởng Database** | `Result.MatchId`, unique index. |
| **Rủi ro** | Transaction dài; deadlock; broadcast sau commit bị lỗi. |
| **Kiểm thử** | Gọi finish 2 lần; 2 request đồng thời; DB fail giữa transaction; restart sau commit. |

---

## 10. REST and SignalR Integration

### 10.1. Nguyên tắc

- Một service method cho answer: `IRoomGameService.SubmitAnswerAsync`.
- Controller và Hub chỉ:
  - Lấy `userId` từ Claims.
  - Map request → command.
  - Gọi service.
  - Map kết quả/lỗi.
- Không có scoring/validation/idempotency riêng ở controller/hub.

### 10.2. REST endpoints

| Method | Path | Trạng thái | Mục đích |
|---|---|---|---|
| POST | `/Rooms/{roomId}/answers` | Giữ | Answer trong trận; dùng chung service |
| GET | `/Rooms/{roomId}/game-state` | Thêm | Snapshot/reconnect fallback |
| POST | `/Rooms/{roomId}/powerups/fifty-fifty` | Tùy chọn | Fallback nếu không dùng SignalR |
| POST | `/Rooms/{roomId}/powerups/double-points` | Tùy chọn | Fallback |
| POST | `/Rooms/{roomId}/finish` | Deprecate | Không còn quyền kết thúc; trả trạng thái/409 |
| POST | `/Rooms/{roomId}/start` | Giữ, sửa | Gọi `StartMatchAsync` |
| POST | `/Rooms/{roomCode}/join` | Giữ | Chỉ lobby `Waiting` |
| POST | `/Rooms/{roomId}/reconnect` | Tùy chọn | Snapshot qua REST nếu không dùng game-state |

Answer request (canonical):

```json
{
  "questionId": 101,
  "chosenOptionKeys": ["B"]
}
```

Tương thích:

- Vẫn nhận `chosenAnswer` CSV nếu `chosenOptionKeys` thiếu.
- Bỏ qua `secondsLeft`, `timeSpent`; không trả lỗi nếu client cũ vẫn gửi.
- Không nhận `userId`, `score`, `isCorrect`, `deadline` từ body.

Answer response:

```json
{ "accepted": true, "duplicate": false, "answerId": 9001, "receivedAt": "…" }
```

Không trả `isCorrect`/`pointsAwarded` trước Reveal. Sau Reveal, client lấy từ event/snapshot.

Lỗi chuẩn:

| HTTP | Code | Khi nào |
|---:|---|---|
| 400 | `InvalidAnswer` | Key rỗng/không tồn tại/không hợp lệ |
| 401 | `Unauthorized` | Không có token/claim |
| 403 | `NotRoomMember` | Không phải member |
| 404 | `MatchNotFound` | Không có match |
| 409 | `QuestionClosed` | Câu đã Revealed/Completed hoặc quá grace |
| 409 | `MatchAborted` | Trận Aborted |
| 409 | `MatchStateUnavailable` | DB Active nhưng RAM không có |
| 429 | `TooManyRequests` | Rate limit (nếu có) |

### 10.3. SignalR methods

Client → Server:

| Method | Payload | Ghi chú |
|---|---|---|
| `JoinRoom` | `roomCode` | Lobby; validate membership |
| `ReconnectRoom` | `roomCode` | Trả snapshot |
| `SubmitAnswer` | `{ questionId, chosenOptionKeys }` | Cùng service |
| `UseFiftyFifty` | `{ questionId }` | Trả riêng cho caller |
| `UseDoublePoints` | `{ questionId }` | Trả riêng |
| `SendMessage` | `roomCode, message` | Giữ, cần rate limit |
| `LeaveRoom` | `roomCode` | Lobby/leave hợp lệ |

Server → Client:

| Event | Payload chính | Khi nào |
|---|---|---|
| `RoomSnapshot` | snapshot đầy đủ | Reconnect/join khi Playing |
| `GameStarted` | room + match | Bắt đầu trận |
| `QuestionStarted` | câu + deadline + serverTime | Mỗi câu |
| `AnswerSubmitted` | questionId, userId, accepted, duplicate | Sau submit (không kèm đúng/sai/điểm) |
| `NoAnswer` | questionId, userId, reason | Khi finalize, người chơi không trả lời (Timeout/NoAnswer) |
| `AnswerRejected` | questionId, code, message | Sai/đóng |
| `LeaderboardUpdated` | leaderboard + rival | Chỉ tại Reveal; không gửi trước Reveal để tránh lộ điểm câu |
| `QuestionRevealed` | correct keys, results, advanceAt | Reveal |
| `QuestionAdvanced` | index mới + question | Chuyển câu |
| `GameFinished` | results cuối | Finish |
| `MatchAbortedEvent` | MatchAbortedEvent | Aborted |
| `FiftyFiftyApplied` | questionId, eliminatedKeys | Chỉ caller |
| `DoublePointsArmed` | targetQuestionId, isFinalQuestion | Chỉ caller |
| `PowerUpRejected` | code, message | Không đủ điều kiện |
| `PlayerConnectionChanged` | userId, status | Disconnect/reconnect |
| `PlayerJoined` / `PlayerLeft` | username | Lobby |
| `RoomUpdated` | RoomDto | Settings/ready |
| `KickedFromRoom` | roomCode | Host kick |

Mapping event cũ:

- `NextQuestion` → thay bằng `QuestionStarted`; không còn client invoke.
- `AllPlayersAnswered` → server dùng nội bộ; có thể bỏ event.
- `AllQuestionsFinished` → `GameFinished` sau khi lưu kết quả.
- `GameFinished` giữ tên.
- `RoomUpdated` giữ tên.

### 10.4. Change Card C-10 — Shared answer path + contracts

| Mục | Nội dung |
|---|---|
| **Vấn đề hiện tại** | REST đi qua `RoomService`; SignalR chưa có; event chưa thống nhất. |
| **Lý do** | Tránh hai logic, dễ test, frontend chuyển đổi dần. |
| **Giải pháp** | Controller/hub gọi chung service; chuẩn hóa payload/error/event; giữ REST trong giai đoạn chuyển tiếp. |
| **Ảnh hưởng Backend** | `RoomsController`, `GameHub`, interface/DTO. |
| **Ảnh hưởng Frontend** | `roomApi` cập nhật type; `useGameHub` thêm handler; có thể dùng REST fallback. |
| **Ảnh hưởng Database** | Không. |
| **Rủi ro** | Client cũ gửi payload cũ; event trùng; lỗi map HTTP/SignalR khác nhau. |
| **Kiểm thử** | Cùng payload qua 2 đường; contract test; client cũ với `chosenAnswer`/`secondsLeft`. |

---

## 11. Proposed Backend Design

### 11.1. Thành phần

| Thành phần | Lifetime | Trách nhiệm |
|---|---|---|
| `IRoomService` / `RoomService` | Scoped | Lobby, lifecycle REST, join/leave/ready/settings/kick/reset |
| `IRoomGameService` / `RoomGameService` | Singleton | Gameplay, scoring, timer, power-up, reveal, advance, finish, reconnect, abort |
| `RoomGameState` | In-memory per room | Match runtime: phase, question, deadline, answers, power-up runtime, gate |
| `ConcurrentDictionary<int, RoomGameState>` | Singleton | Registry room đang active |
| `IRoomMatchRepository` | Scoped | `RoomMatch`, `RoomQuestion`, finish transaction |
| `RoomMatchRecoveryService` | Hosted | Startup recovery |
| `IHubContext<GameHub>` | Singleton-safe | Broadcast |
| `IServiceScopeFactory` | Singleton | Tạo scope cho DbContext/repository trong game service |
| `TimeProvider` | Singleton | Clock/timer testable |

Không để `RoomGameService` giữ `AppDbContext`/repository scoped trực tiếp.

### 11.2. Contract đề xuất

```csharp
public interface IRoomGameService
{
    Task<MatchStartResult> StartMatchAsync(int roomId, int hostId);
    Task<AnswerResult> SubmitAnswerAsync(int roomId, int userId, SubmitAnswerCommand command);
    Task<GameSnapshot> GetSnapshotAsync(int roomId, int userId);
    Task<GameSnapshot> ReconnectAsync(int roomCode, int userId, string connectionId);
    Task<PowerUpResult> UseFiftyFiftyAsync(int roomId, int userId, int questionId);
    Task<PowerUpResult> UseDoublePointsAsync(int roomId, int userId, int questionId);
    Task HandleDisconnectedAsync(int roomId, int userId, string connectionId);
    Task HandleConnectedAsync(int roomId, int userId, string connectionId);
    Task AbortMatchAsync(Guid matchId, string reason);
    Task CleanupRoomAsync(int roomId);
}
```

`RoomService.StartGameAsync` gọi `StartMatchAsync`; controller/hub không gọi trực tiếp các method nội bộ timer.

### 11.3. `RoomGameState`

```csharp
public sealed class RoomGameState
{
    public int RoomId { get; init; }
    public string RoomCode { get; init; }
    public Guid MatchId { get; init; }
    public MatchStatus Status { get; set; }          // Active/Finished/Aborted
    public int CurrentIndex { get; set; }
    public int QuestionGeneration { get; set; }
    public QuestionPhase Phase { get; set; }
    public FrozenQuestion CurrentQuestion { get; set; }
    public DateTime QuestionStartedAt { get; set; }
    public DateTime DeadlineAt { get; set; }
    public DateTime? RevealedAt { get; set; }
    public HashSet<int> AnsweredUserIds { get; } = new();
    public Dictionary<int, AnswerRuntime> Answers { get; } = new();
    public Dictionary<int, PowerUpRuntime> PowerUps { get; } = new();
    public SemaphoreSlim Gate { get; } = new(1, 1);
    public CancellationTokenSource? CloseCts { get; set; }
    public CancellationTokenSource? RevealCts { get; set; }
    public bool FinishPending { get; set; }
}
```

`FrozenQuestion` chứa `QuestionId`, `Index`, options (key/text/displayOrder/**IsCorrect**), explanation. `IsCorrect` chỉ nằm server-side, không serialize cho client trước Reveal.

### 11.4. Locking protocol

- Mọi mutation gameplay đi qua `await state.Gate.WaitAsync(timeout)`.
- Timeout hợp lý (ví dụ 5s) → trả lỗi `Busy`; không treo request.
- Không dùng global lock.
- Không giữ gate khi broadcast; snapshot dữ liệu cần broadcast trong gate rồi release.
- DB write trong gate để đảm bảo thứ tự; nếu hiệu năng là vấn đề, có thể tách outbox, nhưng MVP ưu tiên đúng.
- `ConcurrentDictionary` chỉ bảo vệ registry, không thay thế gate.

### 11.5. Timer protocol

- Mỗi câu: tạo `CancellationTokenSource` cho close và reveal.
- Close callback tại `DeadlineAt` set phase `Closing` (nếu chưa reveal).
- Finalize callback tại `DeadlineAt + 500 + 50ms`.
- Reveal schedule tại thời điểm reveal + 3000ms.
- Trước mỗi hành động: kiểm tra `generation`, `phase`, `questionId`.
- Hủy token khi early reveal/advance/abort/cleanup.
- Không dùng timer callback để giữ state sau khi room cleanup.

### 11.6. DI

```csharp
builder.Services.AddSingleton<IRoomGameService, RoomGameService>();
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddHostedService<RoomMatchRecoveryService>();
builder.Services.AddScoped<IRoomMatchRepository, RoomMatchRepository>();
```

`RoomGameService` constructor nhận `IServiceScopeFactory`, `IHubContext<GameHub>`, `TimeProvider`, `ILogger<RoomGameService>`.

### 11.7. File impact (dự kiến)

| File | Thay đổi |
|---|---|
| `Services/RoomGameService.cs` | Mới |
| `Interfaces/IRoomGameService.cs` | Mới (đúng namespace) |
| `Services/RoomGameState.cs` | Mới (hoặc `Services/Game/`) |
| `Services/RoomGameRules.cs` | Mới: scoring, comparator, constants |
| `Hubs/GameHub.cs` | Viết lại method gameplay; bỏ DB trực tiếp; thêm disconnect/snapshot |
| `Controllers/RoomsController.cs` | Answer → game service; thêm game-state; finish deprecate |
| `Services/RoomService.cs` | Start delegate; bỏ scoring/answer; giữ lobby |
| `Repositories/RoomMatchRepository.cs` | Mới |
| `Interfaces/IRoomMatchRepository.cs` | Mới |
| `Models/RoomMatch.cs`, `RoomQuestion.cs` | Mới |
| `Models/PlayerAnswer.cs`, `RoomPlayer.cs`, `Room.cs` | Thêm cột |
| `Data/AppDbContext.cs` | DbSet + index + quan hệ |
| `Program.cs` | DI + hosted service |
| `Mappers/*` | Snapshot/result mapping |
| `QuizArena.Tests/*` | Test Room |

Không tạo project mới, không tạo layer mới.

### 11.8. Luồng phối hợp

```text
RoomsController.StartGame
  → RoomService.StartGameAsync (validate host/ready)
  → IRoomGameService.StartMatchAsync
      → RoomMatch + RoomQuestion transaction
      → Room.Status = Playing
      → RoomGameState + start question
      → broadcast GameStarted/QuestionStarted

GameHub.SubmitAnswer
  → IRoomGameService.SubmitAnswerAsync
      → gate → validate → score → persist → update RAM
      → maybe early reveal
      → broadcast AnswerSubmitted; leaderboard công khai chỉ cập nhật tại Reveal

Timer
  → Finalize → Reveal → broadcast QuestionRevealed
  → +3000ms → Advance/Finish → broadcast
```

## 12. Proposed Frontend Design

### 12.1. Nguyên tắc

- Giữ `GameplayRoom` và design hiện tại; chỉ thay nguồn dữ liệu và bỏ thành phần không có rule.
- Một SignalR connection sống xuyên suốt lobby → gameplay → kết quả (trong cùng room).
- Không tự tính điểm, không tự quyết định deadline/chuyển câu/finish.
- Không tạo mock score/rival/leaderboard/50:50.
- Server state là nguồn duy nhất; UI là hàm render của snapshot/event.

### 12.2. Connection lifecycle

Hiện tại `WaitingRoom` gọi `useGameHub` và truyền `undefined` khi `Playing` (`WaitingRoom.tsx:63`). Sửa tối thiểu:

```tsx
// WaitingRoom giữ nguyên component cha
const hub = useGameHub(room?.status === 'Waiting' || room?.status === 'Playing' ? roomCode : undefined, {
  // lobby handlers
  onGameStarted,
  onRoomUpdated,
  // gameplay handlers chuyển tiếp xuống GameplayRoom
});
```

- `WaitingRoom` vẫn mounted khi render `GameplayRoom`, nên connection không bị đóng.
- Truyền `hub` (hoặc state gameplay đã chuẩn hóa) xuống `GameplayRoom` qua props; không tạo context mới nếu không cần.
- Nếu sau này tách `RoomPage`, có thể lift hook lên đó; không bắt buộc trong MVP.
- Khi unmount khỏi room: gọi `LeaveRoom` nếu là chủ động rời; đóng connection.

### 12.3. State model phía client

```ts
type GamePhase = 'Waiting' | 'Open' | 'Closing' | 'Revealed' | 'Finished' | 'Aborted';

interface GameViewState {
  room: RoomDto;
  match: { matchId: string; status: 'Active' | 'Finished' | 'Aborted'; abortReason?: string };
  question?: QuestionForGameDto;
  questionIndex: number;
  totalQuestions: number;
  deadlineAt?: string;
  serverOffsetMs: number;
  selectedKeys: string[];
  submitted: boolean;
  reveal?: { correctOptionKeys: string[]; explanationText?: string; results: RevealResult[]; advanceAt: string };
  leaderboard: LeaderboardEntry[];
  rival: LeaderboardEntry | null;
  myPowerUps: { fiftyFifty: { used: boolean; questionId?: number; eliminatedKeys?: string[] }; doublePoints: { used: boolean; targetQuestionId?: number | null } };
  connectionStatus: 'Online' | 'Reconnecting' | 'Offline';
  phase: GamePhase;
  error?: string;
}
```

- `serverOffsetMs` tính từ `serverTime` khi nhận event/snapshot.
- Countdown là derived value, không lưu `timeLeft` như state nghiệp vụ.
- `selectedKeys` chỉ là UI state; reset khi `questionIndex` đổi.

### 12.4. Mapping event → UI

| Event | UI |
|---|---|
| `RoomSnapshot` | Thay toàn bộ state; tính lại countdown; khôi phục selected/eliminated/armed |
| `GameStarted` | Chuyển sang gameplay |
| `QuestionStarted` | Hiển thị câu mới, reset selected/submitted, bật input, bắt đầu countdown |
| `AnswerSubmitted` | Khóa input; hiển thị "Đã ghi nhận"; không hiện đúng/sai/điểm |
| `NoAnswer` | Đánh dấu người chơi chưa trả lời (nếu UI cần); không cộng điểm |
| `QuestionRevealed` | Hiện đáp án đúng, giải thích, điểm câu/tổng, leaderboard; countdown 3s tới advance |
| `QuestionAdvanced` | Chuyển câu theo server; không tự tăng index |
| `GameFinished` | Hiện kết quả cuối từ server |
| `MatchAbortedEvent` | Dừng timer/animation; xóa state gameplay; hiện thông báo; về lobby |
| `FiftyFiftyApplied` | Disable 2 option theo key server gửi |
| `DoublePointsArmed` | Hiện badge; nếu `isFinalQuestion` hiện cảnh báo |
| `PlayerConnectionChanged` | Cập nhật chấm Online/Offline trong leaderboard |

### 12.5. `GameplayRoom` thay đổi cụ thể

| Hiện tại | Thay đổi |
|---|---|
| `useEffect` boot gọi `getQuestions` và tự set câu 0 (`:97-121`) | Bỏ; nhận snapshot/`QuestionStarted` |
| `confirmAnswer` tự estimate điểm và tự chuyển câu (`:123-184`) | Chỉ gọi `submitAnswer`/hub; chờ server |
| `setInterval` (`:202-208`) | Thay bằng countdown derived từ deadline; chỉ render |
| Timeout tự chuyển câu (`:210-235`) | Bỏ |
| `handleGameFinished` gọi API finish (`:237-250`) | Bỏ; nhận `GameFinished` |
| 50:50 client (`:276-283`) | Gọi server; render eliminated keys |
| `fiftyFiftyUsed` reset mỗi câu (`:116`, `:178`, `:228`) | Lấy từ snapshot; không reset |
| `COMBO 1.5X` (`:461`) | Xóa |
| `SKIP` (`:506`) | Xóa |
| Leaderboard sort client (`:39-41`) | Dùng `leaderboard` server; rival server |
| `myResult.accuracyRate` in `%` (`:324`) | `Math.round(rate * 100)` |
| Feedback dựa trên `isCorrect` client (`:146-154`) | Chỉ hiện sau `QuestionRevealed` |
| Không có reconnect UI | Thêm banner "Đang kết nối lại…" + nút "Tải lại trạng thái" |
| `requestNextQuestion`/`NextQuestion` handler (`useGameHub.ts:197-200`) | Xóa; server tự advance |
| Không có Aborted UI | Thêm modal/thông báo + về lobby |

Không đổi layout, màu, asset, hay animation ngoài các điểm trên.

### 12.6. Timer hiển thị

```ts
const remainingMs = Math.max(0, Date.parse(deadlineAt) - (Date.now() + serverOffsetMs));
const seconds = Math.ceil(remainingMs / 1000);
const percent = Math.max(0, Math.min(100, remainingMs / (timePerQuestion * 1000) * 100));
```

- Cập nhật bằng `requestAnimationFrame` hoặc interval 250ms; không trừ dồn.
- `seconds === 0` → disable option; không submit.
- Không cộng 500ms grace vào UI.
- Khi tab visible lại → tính lại ngay.
- Nếu `remainingMs` âm kéo dài mà chưa có Reveal → gọi snapshot (server có thể đang finalize).

### 12.7. 50:50 UI

- Nút hiển thị `used` từ snapshot.
- Disable khi: `used`, chưa có câu, đã submit, phase không Open/Closing.
- Khi bấm: gọi `UseFiftyFifty`; loading; nhận `eliminatedKeys`.
- Chỉ disable đúng 2 key đó; không tự đoán.
- Nếu `PowerUpRejected` (ít hơn 2 sai): hiện message, giữ nút enabled (charge chưa tiêu).
- Không reset khi sang câu mới.

### 12.8. Double Points UI

- Nút hiển thị `used`, `targetQuestionId`.
- Disable khi `used` hoặc phase không Open/Closing (không disable chỉ vì đã submit câu hiện tại, vì power-up áp dụng cho câu kế tiếp).
- Nếu là câu cuối: hiện xác nhận "Không còn câu kế tiếp, charge sẽ không có hiệu lực" (UX); server vẫn chấp nhận theo rule.
- Badge "x2" khi câu hiện tại là target.
- Không tự nhân đôi điểm hiển thị.

### 12.9. Rival/Leaderboard

- Render `leaderboard` từ server (đã sort).
- Rival = `rival`; nếu `null` → ẩn block.
- Không tự tính rank bằng `sort` client.
- Hiển thị connection status.
- Không hiển thị rival giả khi chỉ có 1 người.

### 12.10. Kết quả

- `GameFinished` trả `results` đã sort/rank.
- `accuracyRate` 0..1 → nhân 100 khi hiển thị.
- Không gọi `finishGame`/`getResults` để tự tạo kết quả.
- Nếu `GameFinished` đến muộn, snapshot vẫn trả kết quả.

### 12.11. Aborted UI

- Nhận `MatchAbortedEvent` hoặc snapshot Aborted.
- Dừng countdown, khóa input, xóa reveal/selected tạm.
- Hiện message: "Trận đấu bị gián đoạn do sự cố kết nối máy chủ."
- Không hiện bảng thắng/thua, không hiện điểm như kết quả chính thức.
- Nút "Về phòng chờ" → navigate lobby; room có thể reset nếu host.
- Nếu đang ở WaitingRoom khi nhận Aborted (match cũ), hiện trạng thái room Aborted.

### 12.12. Type/API alignment

- `RoomDto`: bổ sung/đảm bảo backend trả `gameMode`, `currentQuestionIndex`, `startedAt`, `endedAt` (client đã khai báo).
- `RoomPlayerDto`: backend trả `avatarUrl`.
- `PlayerAnswerPayload`: giữ `chosenAnswer`/`secondsLeft` để tương thích nhưng đánh dấu deprecated; thêm `chosenOptionKeys?: string[]`.
- Thêm type `GameSnapshot`, `RevealResult`, `PowerUpState`, `MatchAbortedEvent`.
- `normalizeRoomDto` giữ nguyên; không tạo mock.

### 12.13. Change Card C-11 — Frontend server-driven

| Mục | Nội dung |
|---|---|
| **Vấn đề hiện tại** | Timer/advance/finish/50:50/điểm đều client; connection đóng khi vào trận; UI có Skip/Combo. |
| **Lý do** | Đồng bộ, công bằng, đúng rule, hỗ trợ reconnect. |
| **Giải pháp** | Giữ connection; state từ snapshot/event; bỏ logic client; thêm Aborted/Offline UI. |
| **Ảnh hưởng Backend** | Cần event/snapshot đầy đủ (mục 10-11). |
| **Ảnh hưởng Frontend** | `WaitingRoom`, `GameplayRoom`, `useGameHub`, `roomApi`. |
| **Ảnh hưởng Database** | Không trực tiếp. |
| **Rủi ro** | Regression UI; event đến sai thứ tự; countdown lệch; reconnect loop. |
| **Kiểm thử** | Mục 16.4/16.7; test UI với snapshot; test mất mạng; test Aborted. |

---

## 13. Database Changes Proposal

> Đây là **đề xuất**, không phải migration. Không chạy, không sửa `Migrations/` trong nhiệm vụ này.

### 13.1. Đánh giá nhu cầu

| Nhu cầu | Cần persist? | Lý do |
|---|---|---|
| Room lifecycle | Có | `Room` đã có; thêm `Aborted` |
| Match lifecycle | Có | Cần `MatchId`, `Active/Finished/Aborted`, `StartedAt/EndedAt/AbortedAt/AbortReason` |
| Thứ tự câu hỏi | Có | Freeze tại start; tránh thay đổi QuizSet giữa trận |
| Multi option key | Có | Review/history đúng |
| `QuestionIndex` | Có | Audit/order |
| `PointsAwarded` | Có | Audit điểm từng câu, chống tính lại |
| `ResponseTimeMs` | Có | Audit/analytics; không dùng làm nguồn scoring |
| `AnswerStatus` | **Chưa cần** | `IsCorrect` + sự hiện diện của row đủ cho MVP; timeout suy ra từ việc thiếu row |
| Power-up state | Có | Reconnect/abuse; 1 charge/trận |
| `TargetQuestionId` | Có | Double Points đúng câu |
| `AbortedAt`/`AbortReason` | Có | Phân biệt Aborted/Finished |
| Unique answer | Có | Chống duplicate |
| Unique active match | Có | Chống 2 match active/room |
| Finish transaction/idempotency | Có | `Result.MatchId` + unique |

### 13.2. Schema đề xuất

#### `RoomMatch` (mới)

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `Id` | uniqueidentifier | PK |
| `RoomId` | int | FK Room, index |
| `QuizSetId` | int | snapshot |
| `Status` | nvarchar(20) | `Active/Finished/Aborted` |
| `StartedAt` | datetime2 | |
| `EndedAt` | datetime2? | Finished |
| `AbortedAt` | datetime2? | Aborted |
| `AbortReason` | nvarchar(50)? | |
| `QuestionCount` | int | |
| `TimePerQuestion` | int | |
| `CreatedAt` | datetime2 | |

Index:

- `IX_RoomMatch_RoomId_Status (RoomId, Status)`.
- Unique filtered: `UX_RoomMatch_ActivePerRoom ON RoomMatches(RoomId) WHERE Status = 'Active'`.

#### `RoomQuestion` (mới)

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `Id` | int | PK |
| `MatchId` | uniqueidentifier | FK RoomMatch |
| `QuestionId` | int | FK Question |
| `QuestionIndex` | int | 0-based |
| `OptionOrderJson` | nvarchar(max)? | snapshot thứ tự option (nếu cần) |

Index:

- Unique `(MatchId, QuestionIndex)`.
- Unique `(MatchId, QuestionId)`.
- Index `(MatchId)`.

#### `PlayerAnswer` (mở rộng)

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `MatchId` | uniqueidentifier? | NULL cho dữ liệu cũ; filter unique |
| `QuestionIndex` | int? | |
| `ChosenOptionKeys` | nvarchar(50)? | CSV chuẩn hóa, sort |
| `PointsAwarded` | int | default 0 |
| `ResponseTimeMs` | int | `ReceivedAt - QuestionStartedAt` |

Giữ `ChosenOptionKey` trong giai đoạn chuyển tiếp (backfill key đầu tiên) để không phá code cũ.

Index:

- Unique filtered `(MatchId, UserId, QuestionId) WHERE MatchId IS NOT NULL`.
- Index `(RoomId, QuestionId)`.
- Index `(MatchId, UserId)`.

#### `RoomPlayer` (mở rộng)

| Cột | Kiểu |
|---|---|
| `FiftyFiftyUsed` | bit default 0 |
| `FiftyFiftyQuestionId` | int? |
| `FiftyFiftyEliminatedKeys` | nvarchar(50)? |
| `DoublePointsUsed` | bit default 0 |
| `DoublePointsTargetQuestionId` | int? |
| `DoublePointsActivatedAt` | datetime2? |
| `ConnectionStatus` | nvarchar(20)? (tùy chọn; runtime có thể đủ) |
| `DisconnectedAt` | datetime2? (tùy chọn) |

Unique `(RoomId, UserId)` (đề xuất; xem 19).

#### `Result` (mở rộng)

| Cột | Kiểu |
|---|---|
| `MatchId` | uniqueidentifier? |
| `AccuracyRate` | float (giữ 0..1) |

Unique filtered `(MatchId, UserId) WHERE MatchId IS NOT NULL`.

#### `Room` (mở rộng/tùy chọn)

- `Status` cho phép `Aborted`.
- Có thể thêm `ActiveMatchId` (uniqueidentifier?) nếu không muốn query `RoomMatch`.
- Không thêm `AbortReason` vào `Room` nếu đã có trên `RoomMatch` (tránh trùng nguồn).

### 13.3. Dữ liệu runtime vs persist

| Dữ liệu | Nơi lưu |
|---|---|
| `MatchId`, status, started/ended/aborted | DB (`RoomMatch`) |
| Thứ tự câu | DB (`RoomQuestion`) |
| Điểm từng câu, response time | DB (`PlayerAnswer`) |
| Tổng điểm, power-up used/target | DB (`RoomPlayer`) |
| Kết quả cuối | DB (`Result`) |
| Phase câu, deadline, answered set | RAM |
| 50:50 eliminated keys (runtime) | RAM + DB (last result) |
| Connection status | RAM (DB tùy chọn) |
| Timer/generation | RAM |
| FinishPending/retry | RAM |

Không persist từng tick; không cần event sourcing.

### 13.4. Quyết định về `AnswerStatus` và timeout

- MVP **không** tạo row cho timeout/NoAnswer.
- `AnswerStatus` không thêm; `IsCorrect` + có/không có row là đủ.
- Accuracy = số câu đúng / `QuestionCount` của match.
- Nếu sau này cần audit timeout chi tiết, thêm bảng `PlayerQuestionOutcome` (future), không làm trong MVP.
- Lý do: tránh write burst cuối mỗi câu và tránh unique index chặn answer đến muộn (nếu tạo row timeout trước khi finalize).

### 13.5. Backfill và migration (đề xuất, chưa chạy)

1. Tạo bảng mới.
2. Thêm cột nullable vào bảng cũ.
3. Backfill dữ liệu cũ nếu cần (match cũ không có `MatchId` → để NULL; không tạo match giả).
4. Tạo index (unique filtered để bỏ qua NULL).
5. Không đổi/xóa cột cũ trong cùng release; deprecate sau.
6. Rollback: drop index/bảng mới, cột nullable.

Rủi ro migration:

- Bảng `PlayerAnswers` lớn → tạo index lâu; chạy ngoài giờ.
- Dữ liệu trùng `(RoomId, UserId, QuestionId)` cũ có thể làm unique index fail; cần query kiểm tra trước.
- `RoomPlayer` có thể trùng `(RoomId, UserId)`; kiểm tra trước khi thêm unique.

### 13.6. Ảnh hưởng `ResetRoom`

- `ResetRoomAsync` hiện xóa `PlayerAnswers`/`Results` theo `RoomId` (`RoomService.cs:313-317`).
- Với match: reset nên:
  - Chỉ cho reset khi match `Finished`/`Aborted`; sửa `ResetRoomAsync` để chấp nhận cả `Aborted` (hiện chỉ nhận `Finished` tại `RoomService.cs:300`).
  - Tạo match mới khi start; không xóa lịch sử match cũ nếu muốn giữ.
  - Nếu MVP muốn "chơi lại sạch", xóa theo `MatchId` của trận hiện tại, không xóa toàn bộ room.
- Reset phải xóa/khởi tạo lại `RoomGameState`, timer, power-up runtime; không để state cũ cạnh match mới.
- Quyết định retention ở mục 19.

### 13.7. Change Card C-12 — Schema tối thiểu cho gameplay

| Mục | Nội dung |
|---|---|
| **Vấn đề hiện tại** | Không có match, không freeze câu, không lưu điểm câu, không power-up, không Aborted. |
| **Lý do** | Cần lifecycle bền vững, audit, idempotency, reconnect. |
| **Giải pháp** | `RoomMatch`, `RoomQuestion`, cột mở rộng, index unique. |
| **Ảnh hưởng Backend** | Entity/DbContext/repository. |
| **Ảnh hưởng Frontend** | Snapshot có match/phase/power-up. |
| **Ảnh hưởng Database** | Bảng/cột/index mới; migration riêng. |
| **Rủi ro** | Lock bảng, dữ liệu trùng, backfill sai, tăng độ phức tạp. |
| **Kiểm thử** | Migration dry-run; query trùng; test unique; test finish transaction. |

---

## 14. Concurrency, Idempotency and Race Conditions

### 14.1. Cơ chế

1. **Per-room gate** (`SemaphoreSlim(1,1)`): tuần tự hóa mutation gameplay.
2. **Question generation**: mỗi câu tăng số; callback cũ bị bỏ.
3. **Phase check**: mọi hành động kiểm tra phase trước khi đổi.
4. **DB unique index**: chốt cuối chống duplicate answer/result/match.
5. **Transaction**: answer + score; finish + result; start + match/question.
6. **Idempotency response**: request trùng trả trạng thái hiện tại, không tái tạo hiệu ứng.
7. **Cancellation**: hủy timer khi reveal/advance/abort/cleanup.
8. **FinishPending**: chặn input khi đang ghi kết quả.

Không dùng global lock. Không dựa vào `ConcurrentDictionary` để bảo vệ logic.

### 14.2. Ma trận tình huống

| # | Tình huống | Cơ chế | Kết quả |
|---:|---|---|---|
| 1 | Hai người submit đồng thời | Gate tuần tự; mỗi người một row | Cả hai được ghi; điểm độc lập |
| 2 | Một người gửi nhiều request | Gate + unique `(MatchId,UserId,QuestionId)` + `AnsweredUserIds` | 1 row; request sau `duplicate=true`; không cộng điểm |
| 3 | Submit cạnh tranh TimerExpired | `ReceivedAt` + phase + finalize margin | Trong grace được nhận; sau grace reject |
| 4 | TimerExpired chạy trùng | `questionGeneration` + phase | Chỉ lần đầu finalize |
| 5 | Reveal chạy trùng | Phase check `Revealed` | Chỉ broadcast một lần |
| 6 | Advance chạy trùng | Phase `Revealed` + index/generation | Chỉ advance một lần |
| 7 | Hai request 50:50 | Gate + `FiftyFiftyUsed` + conditional update | 1 charge; request sau nhận kết quả cũ |
| 8 | Hai request Double Points | Gate + `DoublePointsUsed` | 1 charge; target không đổi |
| 9 | Reconnect trong Reveal | Gate; snapshot đọc phase | Snapshot `Revealed`; không join lại câu |
| 10 | Reconnect trong Advance | Gate; snapshot nhất quán | Câu cũ hoặc câu mới, không lẫn |
| 11 | Offline player | Eligible set loại offline | Không block early reveal/timeout |
| 12 | Finish đồng thời reconnect | Gate; match status | Reconnect nhận Finished; không tạo state mới |
| 13 | Startup recovery chạy lặp | Chỉ update `Active` | Lần 2 no-op |
| 14 | Recovery lỗi giữa chừng | Transaction batch; chạy lại | Phần còn Active được xử lý |
| 15 | Finish gọi nhiều lần | `Status == Finished` + unique Result | Trả kết quả cũ; không ghi trùng |
| 16 | DB lỗi khi finish | Rollback; `FinishPending`; retry | Không broadcast success; không mất âm thầm |
| 17 | Answer đến sau khi Aborted | Match status | `MatchAbortedEvent`/reject; không ghi |
| 18 | Power-up sau khi Revealed | Phase check | Reject; không tiêu charge |
| 19 | 50:50 khi câu <2 sai | Count check | Reject; không tiêu charge |
| 20 | Broadcast lỗi | Log; snapshot là nguồn phục hồi | Điểm vẫn đúng; client đồng bộ lại |

### 14.3. Idempotency answer

- Key nghiệp vụ: `(MatchId, UserId, QuestionId)`.
- Kiểm tra RAM trước, DB unique sau.
- Request trùng:
  - Nếu câu còn mở: trả `accepted=true, duplicate=true`, không đổi điểm.
  - Nếu câu đã reveal: trả `accepted=true, duplicate=true` + snapshot reveal (client đã có thể thấy kết quả).
  - Nếu khác câu hiện tại: `QuestionClosed`/`QuestionMismatch`.
- Không trả `pointsAwarded` trước reveal.

### 14.4. Idempotency power-up

- Key: `(MatchId, UserId, PowerUpType)`.
- Cột `Used` + conditional update/transaction.
- Retry trả kết quả đã lưu (50:50 keys, double target).
- Không cho đổi target.

### 14.5. Transaction boundaries

| Nghiệp vụ | Trong transaction |
|---|---|
| Start match | `RoomMatch` + `RoomQuestion` + `Room.Status/StartedAt` |
| Submit answer | `PlayerAnswer` + `RoomPlayer.Score` |
| Finish | `RoomMatch` + `Room` + `Result[]` + `User` stats |
| Abort | `RoomMatch` + `Room.Status` |
| Reset | theo `MatchId` (nếu xóa) hoặc chỉ reset state |

### 14.6. Deadlock/lock ordering

- Luôn acquire `state.Gate` trước khi query/update DB trong gameplay.
- Không acquire gate của room khác.
- Startup recovery không acquire gate (không có state sau restart).
- Finish transaction ngắn; không gọi broadcast trong transaction.
- Nếu cần lock DB, dùng `UPDLOCK`/row version cho `RoomPlayer` power-up; tránh lock toàn bảng.

### 14.7. Cleanup

- Khi match Finished/Aborted: giữ state một thời gian ngắn để reconnect nhận kết quả (ví dụ 5 phút), sau đó remove khỏi dictionary và dispose gate/CTS.
- Nếu room reset: remove state cũ trước khi tạo match mới.
- Không để timer cũ chạy sau cleanup.

---

## 15. Security and Abuse Prevention

### 15.1. Xác thực và phân quyền

- Mọi endpoint/hub gameplay yêu cầu `[Authorize]`.
- `userId` lấy từ `ClaimTypes.NameIdentifier`; không nhận từ body/query.
- Kiểm tra membership `RoomPlayer(RoomId, UserId)` cho mọi thao tác.
- Host-only: start, settings, kick, reset.
- Không cho user A đọc snapshot/answer/power-up của user B.
- SignalR group chỉ add sau khi validate membership; disconnect remove group.

### 15.2. Trust boundaries

| Dữ liệu | Tin client? |
|---|---|
| `questionId` | Chỉ dùng để đối chiếu câu hiện tại; không tin thứ tự |
| `chosenOptionKeys` | Có, nhưng validate thuộc câu hiện tại |
| `secondsLeft`/`timeSpent` | **Không** |
| `score`/`isCorrect` | **Không** |
| `userId` | **Không** |
| `deadline`/`serverTime` | **Không** |
| `roomCode` | Có, nhưng validate room + membership |

### 15.3. Answer integrity

- Server tính đúng/sai.
- Không gửi `isCorrect` trong `QuestionStarted`/`getQuestions`.
- Không gửi điểm câu trước Reveal.
- Không cho trả lời câu cũ/khác index.
- Không cho trả lời sau grace.
- Không cho sửa answer sau khi gửi (MVP không có đổi đáp án).

### 15.4. Power-up integrity

- 50:50 chỉ gửi eliminated cho caller.
- Không log eliminated keys ở mức thông tin công khai.
- Double Points target do server xác định.
- Không cho kích hoạt khi đã submit/reveal.
- Charge persist; không reset qua reconnect.
- Chống replay bằng idempotency + unique/conditional update.

### 15.5. IDOR và room isolation

- Không dùng `roomCode` đơn thuần để cho vào gameplay; phải membership.
- Snapshot kiểm tra user thuộc room.
- Không trả dữ liệu room khác qua `roomId`.
- `GetResults`/`GetMyAnswers` kiểm tra membership (hiện cần rà lại; `GetResultsAsync` chưa check).

### 15.6. Rate limiting / abuse

Đề xuất MVP (chưa có hạ tầng):

- Answer: tối đa 1 request hợp lệ/câu/người; các request thừa bị idempotent/reject.
- Power-up: 1 request/charge; request thừa reject.
- Chat: giới hạn tần suất (ví dụ 5 msg/5s) và độ dài.
- Join: giới hạn theo IP/user (nếu có middleware).
- Không thêm package mới trong nhiệm vụ này; ghi nhận là open question/implementation phase.

### 15.7. Logging và dữ liệu nhạy cảm

- Log `matchId`, `roomId`, `userId`, `questionId`, `receivedAt`, `phase`, `errorCode`.
- Không log token, mật khẩu, toàn bộ payload nhạy cảm.
- Không log eliminated keys ở mức chia sẻ.
- Có correlation id cho request.

### 15.8. CORS/HTTPS/SignalR

- Giữ cấu hình hiện tại; đảm bảo origin frontend được phép.
- WebSocket qua HTTPS khi production.
- Token qua `accessTokenFactory` (đã có).
- Không bật `AllowAnyOrigin` nếu đang hạn chế.

### 15.9. Change Card C-13 — Security hardening

| Mục | Nội dung |
|---|---|
| **Vấn đề hiện tại** | Hub thiếu membership; JoinRoom tự do; scoring tin client; power-up lộ; chưa rate limit. |
| **Lý do** | Chống gian lận, IDOR, rò rỉ đáp án. |
| **Giải pháp** | Claims + membership + server scoring + privacy + idempotency + rate limit. |
| **Ảnh hưởng Backend** | Auth checks, service validation, logging. |
| **Ảnh hưởng Frontend** | Không gửi userId/score; xử lý 401/403/409. |
| **Ảnh hưởng Database** | Unique/index hỗ trợ. |
| **Rủi ro** | Chặn nhầm user hợp lệ; token hết hạn; chat abuse. |
| **Kiểm thử** | Mục 16.6; test IDOR; test payload giả; test 2 user. |

---

## 16. Test Scenarios and Acceptance Criteria

### 16.1. Scoring

| ID | Kịch bản | Kỳ vọng |
|---|---|---|
| S-01 | Đúng trước deadline, còn 15/20s | 562 điểm |
| S-02 | Sai trước deadline | 0 điểm; có row `IsCorrect=false`; không trừ |
| S-03 | Đúng ở 10/20s | 250 |
| S-04 | Đúng sát deadline (remaining 0) | 0 |
| S-05 | Client gửi `secondsLeft=20` nhưng server nhận ở 15s | 562, không phải 1000 |
| S-06 | Client gửi `secondsLeft` âm/lớn | Không ảnh hưởng; server dùng ReceivedAt |
| S-07 | Đúng trong grace 499/500ms | Accepted; remaining 0 → 0 điểm |
| S-08 | Đúng ở 501ms | Reject `QuestionClosed` |
| S-09 | Double Points câu N+1 đúng | Điểm x2 |
| S-10 | Double Points câu N+1 sai/timeout | 0, không âm |
| S-11 | Double Points câu cuối | Accepted; used=true; target=null; không x2 |
| S-12 | Multi-select đúng đủ key | Điểm theo công thức |
| S-13 | Multi-select thiếu/thừa key | Sai, 0 |
| S-14 | Không dùng công thức QuickMatch | Không có `100+speed+streak` trong code/test |

### 16.2. Game Loop

| ID | Kịch bản | Kỳ vọng |
|---|---|---|
| GL-01 | Tất cả trả lời sớm | Reveal ngay; không chờ deadline |
| GL-02 | Một người timeout | Reveal sau grace; người đó 0; người khác giữ điểm |
| GL-03 | Nhiều người timeout | Tất cả 0 cho câu; loop tiếp |
| GL-04 | Offline player | Không block early reveal; nhận 0 câu bỏ lỡ |
| GL-05 | Reveal 2 lần | Chỉ 1 event |
| GL-06 | Advance 2 lần | Chỉ 1 lần; không nhảy câu |
| GL-07 | Submit cạnh tranh TimerExpired | Đúng grace; không double score |
| GL-08 | Request trùng | 1 row; không cộng điểm lần 2 |
| GL-09 | Câu cuối reveal | Sau 3000ms → Finished, không advance |
| GL-10 | Host không bấm gì | Trận vẫn chạy/advance/finish |

### 16.3. Power-up

| ID | Kịch bản | Kỳ vọng |
|---|---|---|
| PU-01 | 50:50 câu 1 đúng + 1 sai | Reject; charge còn |
| PU-02 | 50:50 câu 1 đúng + 2 sai | Loại đúng 2 sai; charge dùng |
| PU-03 | 50:50 chỉ caller nhận keys | User khác không nhận |
| PU-04 | 2 request 50:50 đồng thời | 1 charge; 1 kết quả |
| PU-05 | 50:50 sau khi submit | Reject; không tiêu charge |
| PU-06 | Double Points 2 request đồng thời | 1 charge; target ổn định |
| PU-07 | Double Points retry | Không đổi target/không tiêu lần 2 |
| PU-08 | Reconnect sau 50:50 | Khôi phục used + eliminated (nếu cùng câu) |
| PU-09 | Reconnect sau Double | Khôi phục used + target |
| PU-10 | Double ở câu cuối | Used=true; target=null; không x2 |

### 16.4. Reconnect

| ID | Kịch bản | Kỳ vọng |
|---|---|---|
| RC-01 | Reconnect trước 15s | Online; snapshot; trả lời được nếu mở |
| RC-02 | Reconnect sau 15s | Online; không forfeit |
| RC-03 | Reconnect sau nhiều câu | Đúng câu hiện tại; không replay/cộng điểm bỏ lỡ |
| RC-04 | Reconnect khi câu còn thời gian | Trả lời theo deadline gốc |
| RC-05 | Reconnect sau grace | Không trả lời; nhận reveal |
| RC-06 | Reconnect khi Revealed | Nhận kết quả; chờ advance |
| RC-07 | Reconnect sau Finished | Chỉ kết quả cuối |
| RC-08 | Reconnect sau Aborted | Aborted; không tiếp tục |
| RC-09 | Reconnect đúng lúc advance | Snapshot nhất quán |
| RC-10 | Nhiều tab | Không nhân đôi điểm; connection mới nhất thắng |

### 16.5. Backend Restart

| ID | Kịch bản | Kỳ vọng |
|---|---|---|
| BR-01 | Restart khi nhiều room Active | Tất cả → Aborted |
| BR-02 | Recovery chạy 2 lần | Lần 2 no-op |
| BR-03 | Recovery lỗi giữa chừng | Lần sau xử lý phần còn Active |
| BR-04 | Match Active cũ | Aborted + reason + AbortedAt |
| BR-05 | Match Aborted | Không start lại loop |
| BR-06 | Aborted | Không Result/ranking/reward |
| BR-07 | Aborted | Power-up không hoàn |
| BR-08 | Client mất SignalR khi restart | Reconnect → snapshot Aborted |
| BR-09 | RAM trống, DB Active | `MatchStateUnavailable`, không fake Aborted/Finished |
| BR-10 | DB lỗi khi finish | Không broadcast success; retry/không mất |
| BR-11 | Restart sau commit trước broadcast | Reconnect nhận Finished + kết quả |
| BR-12 | Restart trước commit | Aborted; không kết quả |

### 16.6. Security

| ID | Kịch bản | Kỳ vọng |
|---|---|---|
| SEC-01 | User ngoài room submit | 403 |
| SEC-02 | User ngoài room join hub | Không vào group |
| SEC-03 | Gửi `userId` khác trong body | Bị bỏ qua; dùng claims |
| SEC-04 | Gửi `score`/`isCorrect` | Bị bỏ qua |
| SEC-05 | Đọc snapshot người khác | 403 |
| SEC-06 | Đọc eliminated của người khác | Không có trong payload |
| SEC-07 | Trả lời câu đã reveal | 409 |
| SEC-08 | Kích hoạt power-up câu đã reveal | 409 |
| SEC-09 | Host kick/start khi không phải host | 403 |
| SEC-10 | Token hết hạn | 401; reconnect sau login |

### 16.7. Frontend

| ID | Kịch bản | Kỳ vọng |
|---|---|---|
| FE-01 | Vào Playing | Connection không đóng |
| FE-02 | Countdown | Khớp deadline server; không tự chuyển câu |
| FE-03 | Submit | Khóa input; không hiện đúng/sai trước reveal |
| FE-04 | Reveal | Hiện đáp án/điểm/leaderboard |
| FE-05 | 50:50 | Chỉ disable 2 key server gửi |
| FE-06 | Double | Badge đúng target |
| FE-07 | Rival null | Ẩn block |
| FE-08 | Accuracy | 0.8 → 80% |
| FE-09 | Mất mạng | Banner reconnect; snapshot phục hồi |
| FE-10 | Aborted | Dừng game; thông báo; về lobby |
| FE-11 | Không còn Skip/Combo | Không render |
| FE-12 | Kết quả | Không gọi finish; nhận từ server |

### 16.8. Acceptance checklist

- [ ] Scoring đúng `1000 * ratio²`; không dùng QuickMatch.
- [ ] Không còn `100 + speed + streak`, Streak, Combo, Speed Bonus.
- [ ] Không còn Skip dưới mọi hình thức.
- [ ] `SubmissionGraceMs = 500`, theo `ReceivedAt`.
- [ ] `RevealDelayMs = 3000`, auto advance.
- [ ] Double Points dùng được câu cuối; kết quả đúng quy ước.
- [ ] 50:50 server-side, 1 charge, chỉ caller nhận keys.
- [ ] Leaderboard tie-break đủ 3 tiêu chí; rival đúng/null.
- [ ] Global Timer server-authoritative; client chỉ hiển thị.
- [ ] Open Door Reconnect độc lập 15s.
- [ ] Backend restart → Aborted; không ranking/reward; idempotent recovery.
- [ ] REST + SignalR chung service/validation/scoring/idempotency.
- [ ] Finish transaction + idempotent + không broadcast trước commit.
- [ ] Không có mâu thuẫn giữa các mục tài liệu.

---

## 17. Known Limitations of MVP

1. **Single-instance**: in-memory `RoomGameState` không chia sẻ giữa nhiều instance; scale-out cần Redis/backplane (không làm bây giờ).
2. **Mất state khi restart**: trận Active bị Aborted; không resume. Đây là chính sách, không phải bug.
3. **Không replay câu bỏ lỡ**: reconnect chỉ đồng bộ câu hiện tại.
4. **Không có refresh token**: JWT hết hạn giữa trận có thể buộc đăng nhập lại.
5. **Timer dựa trên wall clock**: clock jump có thể ảnh hưởng; cần NTP/TimeProvider; không có monotonic clock xuyên process.
6. **Không có rate limiting hạ tầng**: chỉ có idempotency/validation; abuse chat/join có thể cần middleware.
7. **Không lưu timeout row**: accuracy/history suy ra; không audit chi tiết từng timeout.
8. **Không có spectator/observer**.
9. **Không có matchmaking/room discovery mới** ngoài lobby hiện có.
10. **Không hỗ trợ nhiều tab chính thức**: connection mới nhất thắng; có thể có hành vi lạ.
11. **Không có offline push**: người chơi offline không nhận thông báo ngoài app.
12. **Không có distributed lock**: recovery giả định một instance; nếu chạy nhiều instance, cần cơ chế ownership.
13. **DB write mỗi answer**: chấp nhận được ở quy mô lớp học nhỏ; chưa tối ưu batch.
14. **Không có đổi đáp án**: một khi submit là chốt.
15. **UI hiện tại có thể còn thành phần trang trí** (reaction, nhạc) không thuộc gameplay; giữ nguyên nếu không ảnh hưởng rule.

---

## 18. Future Improvements

- Redis backplane + distributed cache cho `RoomGameState`; cho phép nhiều instance.
- Durable match event log/outbox để phục hồi chính xác hơn và audit.
- Background job retry finish/result; dead-letter.
- Rate limiting middleware + per-user/per-IP quota.
- Refresh token flow và session revocation.
- Spectator mode, stream delay.
- Match history UI, replay từ `PlayerAnswer` + `RoomQuestion`.
- Timeout outcome table/analytics.
- Anti-cheat nâng cao (device fingerprint, anomaly detection).
- Server-side question randomization có seed công khai.
- Horizontal scaling cho SignalR.
- Metrics/tracing (OpenTelemetry) cho timer/reveal/finish.
- Internationalization cho message Aborted/Offline.
- Accessibility cho countdown/reveal.

---

## 19. Remaining Open Questions

Chỉ các mục dưới đây **chưa được chốt**. Không mục nào được phép thay đổi các rule ở mục 4.

| # | Câu hỏi | Ảnh hưởng | Đề xuất mặc định | Chặn implementation? |
|---:|---|---|---|---|
| OQ-01 | Tên/kiểu chính xác của bảng match: `RoomMatch` (Guid) hay mở rộng `Room`? | Migration, repository, reset | `RoomMatch` + Guid | Có (schema) |
| OQ-02 | Có giữ `Room.Status = "Closed"` (đang được check ở `RoomService.cs:431`) hay chuẩn hóa bỏ? | Lifecycle, dữ liệu cũ | Bỏ `Closed`; dùng Waiting/Playing/Finished/Aborted | Không (dọn dẹp) |
| OQ-03 | Có persist timeout/NoAnswer thành row không? | Dung lượng, accuracy, audit | Không (MVP); suy ra từ `RoomQuestion` | Không |
| OQ-04 | Reset room xóa lịch sử theo `RoomId` hay giữ nhiều match? | Dữ liệu, UI history | Giữ match; reset tạo match mới | Có (schema/reset) |
| OQ-05 | `POST /Rooms/{roomId}/finish` giữ cho admin/khẩn cấp hay bỏ hẳn? | API compatibility | Giữ nhưng trả 409 khi Active; không tạo kết quả | Không |
| OQ-06 | Có thêm REST fallback cho power-up hay chỉ SignalR? | API surface | Chỉ SignalR; REST là optional | Không |
| OQ-07 | Ngưỡng rate limit chat/join cụ thể? | Security, UX | Chat 5 msg/5s; join 10/phút/user | Không (có thể sau) |
| OQ-08 | UX khi kích hoạt Double Points ở câu cuối: cảnh báo trước hay im lặng chấp nhận? | UX, tránh nhầm | Cảnh báo trước khi xác nhận | Không |
| OQ-09 | Thời gian giữ snapshot sau Finished/Aborted trước khi cleanup RAM? | Bộ nhớ, reconnect | 5 phút | Không |
| OQ-10 | Có hiển thị tổng điểm realtime trong lúc chờ Reveal không? | Công bằng/UX | Chỉ cập nhật leaderboard tại Reveal | Không |
| OQ-11 | Nếu **tất cả** người chơi disconnect, trận tiếp tục đến hết hay dừng? | Game loop, kết quả | Tiếp tục theo Global Timer đến hết; không forfeit, không Aborted | Không |
| OQ-12 | Có cho phép `LeaveRoom` chủ động giữa trận không? | Công bằng, host migration | Giữ hành vi hiện tại (remove); ghi nhận nếu cần siết | Không |

