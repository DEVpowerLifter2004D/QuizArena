# 🎮 QuizArena — Tóm tắt dự án & Yêu cầu video Hero

> Tài liệu này dành cho **Vivideo** — tạo video AI để nhét vào phần Hero của website QuizArena.

---

## 📌 Giới thiệu chung

QuizArena là một nền tảng **quiz đối kháng trực tuyến (real-time multiplayer quiz battle)**.
Người chơi vào phòng đấu, trả lời câu hỏi theo thời gian thực, càng nhanh càng được cộng nhiều điểm.
Hệ thống cập nhật bảng điểm **live qua SignalR** ngay khi người chơi chọn đáp án.

- **Backend:** ASP.NET Core + SignalR
- **Frontend:** React (Vite) + Tailwind CSS v3 + Material Symbols icon

---

## 🎨 Tông màu website (Dark Mode Gaming)

| Thành phần | Màu / Giá trị |
|---|---|
| **Nền** | Đen sâu `#0A0A0A` (xuyên suốt trang) |
| **Accent chính** | Đỏ-cam rực `#FF4D3D` (brand color — nút CTA, logo, icon, từ nhấn, glow) |
| **Text chính** | Trắng `#FFFFFF` (tiêu đề) |
| **Text phụ** | Trắng opacity `50–65%` (mô tả) |
| **Xanh lá** | Thành công / Practice mode |
| **Vàng** | Rank / Champion |
| **Xanh dương** | Thư viện / Flashcards |

**Hiệu ứng đặc trưng:**
- Glass morphism (panel mờ + viền `border-white/10`)
- Film grain / noise nhẹ
- Glow đỏ quanh nút CTA
- Gradient đỏ nhạt trang trí

**Phong cách tổng thể:** tối, điện tử, giống game esports / cyber-arena, tốc độ cao.

---

## ✍️ Phông chữ (Font)

- **Space Grotesk** — tiêu đề chính, logo, nút bấm
- **Pixelify Sans** — từ nhấn retro/gaming (VD: **"Win."**, **"conquer?"**), màu đỏ cam
- **Plus Jakarta Sans** — nội dung thân (body)
- **Material Symbols** — icon dạng lấp đầy, tô màu theo ngữ cảnh

---

## 🚀 Website đang phục vụ điều gì?

Giúp người chơi **thi đấu trí tuệ theo thời gian thực** với bạn bè hoặc người chơi toàn cầu,
đồng thời **học & ôn tập** qua câu hỏi có giải thích đáp án và bộ flashcard.

---

## 🕹️ Các chức năng hiện có

1. **Quick Play (Arena)** — tạo phòng / nhập mã phòng, đấu real-time, bảng điểm live, cộng điểm theo tốc độ trả lời
2. **Practice Mode** — luyện solo với bộ câu hỏi tùy chọn
3. **Quiz Sets** — bộ câu hỏi phân theo chủ đề (category), tạo bộ riêng (2–5 đáp án), bookmark câu khó
4. **Flashcards** — ôn tập dạng thẻ ghi nhớ
5. **AI Quiz (BETA)** — đấu với AI
6. **Leaderboard & Statistics** — bảng xếp hạng, thống kê wins / matches / accuracy
7. **Achievements & Community** — thành tích & cộng đồng
8. **Tài khoản** — đăng ký / đăng nhập / profile / dashboard / settings

---

## 🎬 Yêu cầu video cho Hero

### Thông số kỹ thuật
- **Định dạng:** 1920×1080 (16:9)
- **Cách phát:** autoplay + muted + loop
- **Độ dài gợi ý:** 10–15 giây (lặp vô hạn mượt mà, đầu–cuối nối khớp nhau)

### Phong cách thị giác
- Nền **tối**, điện tử, không khí **arena / esports**
- Ánh sáng **đỏ-cam `#FF4D3D`** trên nền đen `#0A0A0A`
- Tốc độ cao, năng lượng thi đấu căng thẳng
- Nhịp hành động nhanh, chuyển cảnh dứt khoát

### Chủ đề / hình ảnh đề xuất
- Đấu trường kiến thức: bóng đèn sáng / bộ não kết nối
- Dấu hỏi bay vút, lửa, tia điện
- Bảng điểm đang chạy (score ticking up)
- Huy chương / cúp vàng lấp lánh
- Chữ nổi 3D **"QuizArena"** xuất hiện cuối video
- Hiệu ứng glow đỏ xuyên suốt

### Kết thúc video
- Cúp / cảnh chiến thắng với **glow đỏ** — khớp slogan: **"Battle. Learn. Win."**

---

## 📝 Ghi chú

- Video nên có vùng tối / trống đủ để overlay **chữ tiêu đề trắng** và **2 nút CTA** của website ở giữa-trái.
- Tránh nội dung quá sáng hoặc quá nhiều chữ, để không đè lên nội dung Hero.
