# pass-at-k-explainer

Hình tương tác cho bài `thu-nhieu-lan-pass-at-k`: năm bài toán, mỗi bài năm lần thử. Bốc k lần rồi đếm để ra pass@k và pass^k,
so với cách tính nhẩm từ điểm trung bình, cuối cùng là chọn bài nộp và so hai bạn theo cùng một ngân sách.

- `model.ts`: bảng đúng sai (ví dụ tự đặt) và mọi phép tính. Kiểm thử: `blog/tests/unit/pass-at-k.test.ts`.
- `render.ts`: năm bước, chữ cho ba cách đọc.
