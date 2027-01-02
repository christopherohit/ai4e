# prefix-cache-explainer

Hình cho bài `prefix-cache-cho-agent`: cô Lan đọc sổ của từng bạn nhỏ. Bốn bước: đọc lại hay giữ sổ mở, chỗ nào còn dùng lại được sau khi
một trang bị sửa, giữ chỗ trên bàn bao lâu, và chia cho nhiều cô đọc thì mất gì.

- `model.ts`: phép đếm trang và lợi ích của thời gian giữ, ví dụ tự đặt. Kiểm thử: `blog/tests/unit/prefix-cache.test.ts`.
- `render.ts`: bốn bước, chữ cho ba cách đọc.
