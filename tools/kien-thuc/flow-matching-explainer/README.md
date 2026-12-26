# Flow matching và DiT

Hình tương tác cho bài `dit-va-flow-matching`.

1. Cong hay thẳng: một bạn đi từ (0, 0) tới (4, 8), hô N tiếng (bước Euler). Đường cong y = 8t² thiếu 8/N ô, đường thẳng thiếu 0.
2. Cả lớp cùng đi: bài toán một chiều N(0, 1) sang hai hàng ±2, hướng đi tính bằng công thức đóng, đi thật bằng bước Euler. Ba cách nối: kẻ thẳng,
   nối lại (reflow), và cong kiểu cũ (trộn cos, sin). Kẻ thẳng *không* lệch ít hơn cong kiểu cũ ở bài này; nối lại mới làm đường thẳng.
3. Cắt tranh thành ô: số token, Gflops, FID theo **Bảng 4** của DiT (arXiv:2212.09748), và phép tính của adaLN-Zero trên hai con số.
4. Số đo thật: **Bảng 1(a)** của Rectified Flow (arXiv:2209.03003), **Bảng 1 và 6** của Stable Diffusion 3 (arXiv:2403.03206), mật độ logit-normal.
