# QuizArena — Typography Guide (Modern Gaming & Tech)

Font system cho theme dark + gradient neon (đỏ-cam-tím-xanh) như trong ảnh hiện tại.

---

## 1. Bộ font sử dụng

| Vai trò | Font | Nguồn | Lý do chọn |
|---|---|---|---|
| **Heading / Logo / Button** | `Space Grotesk` (hoặc `Syne`) | Google Fonts | Nét vuông vức, hầm hố, chuẩn style Web3/Gaming hiện đại |
| **Accent Words (từ nhấn mạnh: "works", "conquer"...)** | `Pixelify Sans` (hoặc `Press Start 2P`) | Google Fonts | Pixel font đúng chất Quiz Game, thay cho kiểu chữ viết tay/nghiêng |
| **Body text** | `Plus Jakarta Sans` (hoặc `Inter`) | Google Fonts | Dễ đọc, hiện đại, trung tính, dùng cho mô tả, câu dẫn |
| **Số liệu / Stats (50K+, 1M+...)** | `Space Grotesk` (Bold 700) | Google Fonts | Số cần cảm giác "mạnh", đập vào mắt |
| **UI / Nav nhỏ** | `Plus Jakarta Sans` (Medium 500) | Google Fonts | Gọn, rõ, hợp nav/menu |

> Lưu ý: `Pixelify Sans` chỉ dùng cho 1–2 từ nhấn mỗi heading (VD: "conquer", "works") — không dùng cho cả câu vì pixel font khó đọc ở đoạn dài.

---

## 2. Import font

### Cách 1: Google Fonts link (đặt trong `index.html` hoặc `@import` trong CSS)
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600&family=Space+Grotesk:wght@500;700&family=Pixelify+Sans:wght@400;700&display=swap" rel="stylesheet">
```

Hoặc trực tiếp trong CSS:
```css
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500&family=Space+Grotesk:wght@700&family=Pixelify+Sans:wght@700&display=swap');
```

### Cách 2: `@fontsource` (khuyên dùng cho Vite/React, không phụ thuộc mạng ngoài)
```bash
npm install @fontsource/space-grotesk @fontsource/pixelify-sans @fontsource/plus-jakarta-sans
```
```js
// main.tsx hoặc App.tsx
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
```

---

## 3. CSS variables (đặt trong `index.css` / `globals.css`)

```css
:root {
  --font-heading: 'Space Grotesk', sans-serif;
  --font-accent: 'Pixelify Sans', sans-serif;
  --font-body: 'Plus Jakarta Sans', sans-serif;

  /* Màu theo tông ảnh */
  --color-bg: #0a0a0a;
  --color-bg-soft: #121212;
  --color-accent-primary: #FF5E36;   /* cam hiện tại của bạn */
  --color-accent-gradient: linear-gradient(90deg, #FF5E36, #ff8a3d);
  --color-text-primary: #ffffff;
  --color-text-muted: #9ca3af;
}

body {
  font-family: var(--font-body);
  background-color: var(--color-bg);
  color: var(--color-text-primary);
}

h1, h2, .logo {
    font-family: var(--font-heading);
    font-weight: 700;
}
.highlight-text {
    font-family: var(--font-accent);
    color: var(--color-accent-primary);
}
```

---

## 4. Áp dụng cụ thể theo từng phần trong ảnh

```css
/* Hero: "Compete. Learn. Conquer." */
.hero-title {
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: clamp(2.5rem, 6vw, 4.5rem);
  letter-spacing: -0.01em;
  line-height: 1.1;
}
/* Từ nhấn trong hero, VD "Conquer" */
.hero-title .accent {
  font-family: var(--font-accent);
  font-weight: 700;
  color: var(--color-accent-primary);
}

/* Mô tả dưới hero: "Outsmart rivals in real-time..." */
.hero-subtitle {
  font-family: var(--font-body);
  font-weight: 400;
  font-size: 1.125rem;
  color: var(--color-text-muted);
}

/* Nút "Start Battle" / "Sign Up" / "Create Free Account" */
.btn {
  font-family: var(--font-heading);
  font-weight: 700;
  letter-spacing: 0.01em;
}

/* Nav: Modes / How it works / Join / Login */
.nav-link {
  font-family: var(--font-body);
  font-weight: 500;
  font-size: 0.95rem;
}

/* Stats: 50K+ / 1M+ / 4K+ */
.stat-number {
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: 2.25rem;
}
.stat-label {
  font-family: var(--font-body);
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
  font-size: 0.8rem;
}

/* Heading section: "Pick your battle mode" / "Ready to conquer?" */
.section-title {
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: clamp(1.8rem, 4vw, 2.75rem);
}
/* Từ nhấn pixel bên trong: "mode", "conquer?" */
.section-title .accent {
  font-family: var(--font-accent);
  font-weight: 700;
  color: var(--color-accent-primary);
}

/* Card title: "Quick Match", "Tournaments", "AI Battle", "Quiz Sets" */
.card-title {
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: 1.25rem;
}
.card-desc {
  font-family: var(--font-body);
  font-weight: 400;
  font-size: 0.95rem;
  color: var(--color-text-muted);
}

/* Step number to lớn (01, 02, 03) */
.step-number {
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: 2.5rem;
  color: rgba(255, 255, 255, 0.15);
}
```

---

## 5. Tailwind config (nếu dùng TailwindCSS)

```js
// tailwind.config.js
module.exports = {
  theme: {
    extend: {
      fontFamily: {
        heading: ['Space Grotesk', 'sans-serif'],
        accent: ['Pixelify Sans', 'sans-serif'],
        body: ['Plus Jakarta Sans', 'sans-serif'],
      },
    },
  },
};
```
Dùng trong JSX:
```jsx
<h1 className="font-heading font-bold text-5xl">
  Compete. Learn. <span className="font-accent text-[#FF5E36]">Conquer.</span>
</h1>
```

---

## 6. Quy tắc chung khi vibe-code

1. **Không quá 3 font family** trong 1 trang — dễ loạn.
2. Heading/logo/button luôn dùng `Space Grotesk` (hoặc `Syne`), không mix.
3. `Pixelify Sans` chỉ dùng cho 1–2 từ khóa nhấn mỗi heading — không dùng cho cả câu hoặc đoạn dài (pixel font khó đọc).
4. Body text giữ `Plus Jakarta Sans` weight 400, line-height 1.6 để dễ đọc trên nền tối.
5. Nút bấm dùng `Space Grotesk` bold để tạo độ tương phản CTA, không dùng pixel font cho nút vì khó đọc ở size nhỏ.
