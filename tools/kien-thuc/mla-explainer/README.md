# Multi-Head Latent Attention

Hình tương tác cho bài `multi-head-latent-attention-mla`.

1. Mỗi chữ phải lưu bao nhiêu số: MHA, GQA 8 nhóm, MLA (cấu hình DeepSeek-V3, arXiv:2412.19437).
2. Dịch cả kho rồi hỏi: k = W·c, điểm = q·k.
3. Dịch câu hỏi rồi hỏi thẳng: q̃ = Wᵀq, điểm = q̃·c. Hai cách ra cùng một điểm.
4. Kho dài ra thì chênh nhau bao nhiêu phép nhân.
5. Số trang đi đường riêng, cộng vào sau (Decoupled RoPE).

Phép tính nằm trong `model.ts`, test ở `blog/tests/unit/mla.test.ts`.
