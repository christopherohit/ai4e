# FlashAttention: đọc hết, nhưng đọc khéo

Hình tương tác cho bài `flash-attention-3-hopper`.

1. Kho xa, bàn nhỏ: bảng điểm N × N so với một viên gạch, cạnh số đo GPT-2 trên A100 (arXiv:2205.14135, Hình 2).
2. Sổ nhỏ hai ô: softmax cơ số 2 đi từng rổ, chia một lần ở cuối, so với cách bày cả bảng.
3. Đổi ca bên bếp: lịch mười rổ với một đầu bếp, thêm người chạy kho (TMA), thêm đầu bếp thứ hai (ping-pong). Đo thật: arXiv:2407.08608, Bảng 2.
4. Trộn rồi cân: phép trộn Hadamard bốn số trước khi làm tròn. Đo thật: Bảng 3 của cùng bài.

Bản trước ước lượng lượng dữ liệu ra vào bộ nhớ bằng một công thức tự hiệu chỉnh và gắn mức tận dụng cho lịch vẽ tay; đã thay bằng số đo của bài báo.
