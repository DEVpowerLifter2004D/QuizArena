---
name: quizarena-design-system
description: Premium design system riêng cho QuizArena — nền tảng quiz đấu real-time. Áp dụng khi build/redesign landing page, dashboard, hoặc bất kỳ UI nào của QuizArena cần giữ đồng bộ tông "Modern Gaming & Tech".
---

# QuizArena — Premium Design System

Dựa trên phong cách "premium editorial-product" nhưng chuyển hướng sang **Modern Gaming & Tech**: tối, tương phản cao, gradient neon đỏ-cam, chữ vuông vức kiểu Web3/Gaming + điểm nhấn pixel font.

## 1. Thông tin nền tảng

- **Sản phẩm:** QuizArena — trivia battle real-time (1v1, tournament, AI battle, quiz sets)
- **Đối tượng:** người chơi trẻ, thích cạnh tranh, gaming/esports vibe
- **CTA chính:** "Start Battle" / "Create Free Account"
- **Tông màu:** Dark mode bắt buộc, nền gần đen (`#0a0a0a`), accent gradient đỏ→cam (`#FF5E36` → `#ff8a3d`), điểm nhấn phụ xanh lá/xanh dương/tím ở banner trang trí

## 2. Design DNA

- Nền tối tuyệt đối, không dùng nền trắng cho trang chính
- Typography vuông vức, hầm hố kiểu Web3/Gaming hiện đại — không dùng chữ mảnh/thanh lịch kiểu editorial
- Một điểm nhấn **pixel font** trong mỗi heading lớn — thay cho serif editorial hoặc chữ nghiêng, dùng cho đúng 1-2 từ khóa
- Nav dạng thanh ngang tối giản
- Card dùng nền tối `#121212`/`#151515`, viền mờ, không lạm dụng glass — chỉ dùng glass cho hero stat cluster nếu cần
- Ảnh nền/blob màu ở góc trang được giữ lại như một "signature" của theme

## 3. Typography

| Vai trò | Font | Dùng khi |
|---|---|---|
| Heading / Logo / Button | `Space Grotesk` (hoặc `Syne`) | H1 hero, section title, logo, nút bấm, số liệu |
| Accent Words (từ nhấn mạnh) | `Pixelify Sans` (hoặc `Press Start 2P`) | Từ khóa nhấn trong heading: "works", "conquer" |
| Body | `Plus Jakarta Sans` (hoặc `Inter`) | Mô tả, câu dẫn, nội dung card |

Quy tắc:
- Không quá 3 font family trên một trang.
- `Pixelify Sans` (pixel font) chỉ dùng cho 1–2 từ nhấn mỗi heading — không dùng cho cả câu vì khó đọc ở đoạn dài.
- Heading pattern: `[Từ khóa mạnh]. [Từ khóa mạnh]. [Từ nhấn pixel]?`
  ví dụ: `Compete. Learn. Conquer.` (chữ "Conquer" dùng Pixelify Sans màu cam)

```css
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500&family=Space+Grotesk:wght@500;700&family=Pixelify+Sans:wght@700&display=swap');

h1, h2, .logo {
    font-family: 'Space Grotesk', sans-serif;
    font-weight: 700;
}
.highlight-text {
    font-family: 'Pixelify Sans', sans-serif; /* Dùng cho từ "works", "conquer" */
    color: #FF5E36;
}
body, p {
    font-family: 'Plus Jakarta Sans', sans-serif;
}
```

## 4. Cấu trúc trang (landing page)

1. **Hero** — nav trong suốt/tối, headline lớn, mô tả ngắn, 2 CTA (`Start Battle` chính, `Spectate` phụ, viền trắng)
2. **Stats strip** — 3 số liệu lớn (Active players / Questions / Daily matches), font `Space Grotesk`
3. **Battle modes** — grid 4 card (Quick Match, Tournaments, AI Battle, Quiz Sets), icon + tiêu đề + mô tả ngắn
4. **How it works** — 3 bước đánh số lớn mờ phía sau (01/02/03)
5. **Final CTA band** — nền gradient đỏ-nâu tối, headline + 1 nút duy nhất
6. **Footer** — logo, link nhanh, copyright

## 5. Hero

- Nền tối tuyệt đối, có thể thêm dải màu trang trí góc trái/phải làm tín hiệu thương hiệu
- Headline dùng `Space Grotesk` bold, từ nhấn dùng `Pixelify Sans` màu cam
- CTA rõ ràng: nút chính gradient đỏ-cam bo tròn (`Space Grotesk` bold), nút phụ viền trắng nền trong suốt
- Không bắt buộc ảnh/video nền — nền màu thuần + gradient trang trí là đủ

## 6. Glass UI (dùng hạn chế)

Chỉ áp dụng glass cho card stat nổi trên hero nếu cần. 4 card battle-mode chính dùng nền solid tối để giữ độ rõ nét kiểu gaming UI:

```css
.glass-panel {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.12);
  backdrop-filter: blur(12px);
  border-radius: 20px;
}
```

## 7. Motion

- Reveal scroll: opacity + translateY 20px, 700–800ms, ease `cubic-bezier(0.22,1,0.36,1)`
- Hover card: nâng nhẹ 4–6px + border sáng lên, 250ms ease-out
- Số liệu stats: đếm số chạy (count-up) khi vào viewport
- Tránh hiệu ứng nảy/xoay quá đà

## 8. Màu sắc

```css
--bg: #0a0a0a;
--bg-card: #121212;
--border-soft: rgba(255,255,255,0.08);
--text-primary: #ffffff;
--text-muted: #9ca3af;
--accent-primary: #FF5E36;
--accent-gradient: linear-gradient(90deg, #FF5E36, #ff8a3d);
--decorative-1: #22c55e;
--decorative-2: #3b82f6;
--decorative-3: #a855f7;
```

## 9. Responsive

- Mobile: 4 card battle-mode chuyển thành 1 cột, stat strip co lại 3 cột nhỏ
- Headline dùng `clamp()`, không scale UI text nhỏ theo viewport
- Pixel font accent trên mobile giữ nguyên nhưng giảm size để không vỡ layout
- Nút CTA luôn full-width trên mobile

## 10. Copywriting

- Ngắn, mạnh, mang tính thách đấu: "Outsmart rivals", "Climb the global leaderboard"
- Mỗi card mô tả tối đa 1–2 câu

## 11. Checklist trước khi hoàn thiện

- [ ] Hero đọc rõ trên nền tối, không vỡ layout ở 390px/768px/1440px
- [ ] Gradient CTA hiển thị đúng
- [ ] 4 card battle-mode đều nhau
- [ ] Font `Space Grotesk` / `Pixelify Sans` / `Plus Jakarta Sans` load đủ weight cần dùng
- [ ] Pixel font chỉ xuất hiện ở từ nhấn, không dùng cho đoạn dài
- [ ] Build không lỗi console

## 12. Anti-pattern riêng cho theme này

- Không thêm nền trắng cho bất kỳ section nào
- Không dùng serif cổ điển hoặc chữ nghiêng viết tay — sai tông gaming/tech
- Không dùng pixel font cho body text hoặc nút bấm (khó đọc ở size nhỏ)
- Không nhồi quá 4 card trong 1 hàng trên mobile
