# Gated DeltaNet: tấm bảng nhỏ biết sửa giá

Hình tương tác cho bài `gated-delta-net`.

1. Giấy và bảng: bộ nhớ theo số chữ đã đọc, tính từ cấu hình Qwen3.8-Flash-Next (dùng chung `model.ts` với hình của bài ấy).
2. Sửa giá: quy tắc “chỉ ghi phần lệch” trên bảng giá ba món, so với bảng chỉ biết cộng. Hai thanh kéo là α (giữ) và β (sửa).
3. Bảng chật: ghi N cặp ngẫu nhiên vào ma trận 32 × 32, đọc lại từng cặp, trung bình 12 lần chạy.
4. Lúc nào lau bảng: 40 cặp cũ rồi 12 cặp mới, so ba cách quên.
5. Vì sao giữ giấy: số đo trong arXiv:2412.06464 (Bảng 4) và arXiv:2608.30320 (Bảng 1).

Bộ nhớ 4 × 4 ở đầu `model.ts` không còn dùng trong hình, giữ lại vì `blog/tests/unit/sequence-labs.test.ts` kiểm tra nó.
