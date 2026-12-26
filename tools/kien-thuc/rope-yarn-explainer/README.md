# RoPE và YaRN

Hình tương tác cho bài `rope-yarn-long-context`.

1. Quay kim: điểm chú ý chỉ phụ thuộc khoảng cách giữa hai chữ (RoFormer, arXiv:2104.09864).
2. Chỉnh tốc độ kim: 64 cặp toạ độ chia ba nhóm theo số vòng quay được trong 4.096 chữ, hai ngưỡng α và β (YaRN, arXiv:2309.00071).
3. Vặn to tiếng: hệ số √(1/t) = 0,1·ln(s) + 1.
4. Đọc dài tới đâu: perplexity theo **Bảng 7** của bài báo YaRN. Chỗ mô hình vỡ, bài báo chỉ ghi chặn dưới (“>10²”), `model.ts` giữ đúng như vậy.
