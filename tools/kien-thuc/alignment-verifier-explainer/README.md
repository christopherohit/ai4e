# Mô hình học lệch từ đâu?

Hình tương tác cho bài `pretraining-misalignment-va-verifiable-oracle`.

1. 250 tờ giấy: kết quả gài cửa hậu theo số tài liệu độc và cỡ mô hình (arXiv:2510.07192, mục 3.2), cạnh phép đếm vì sao tài liệu độc không bị pha loãng.
2. Lọc hay dạy lại: số đo của Anthropic Alignment, 9/12/2026. Hai khung đo hai nhóm mô hình khác nhau.
3. Giám khảo: ba câu trả lời tự đặt cho 17 × 6, năm cách chấm. Khung phải là trung bình bốn reward model (arXiv:2612.16238, Bảng 1 và 2).
4. Máy kiểm: VeriTune (arXiv:2612.15841). Tỉ lệ dựng được tăng mạnh, tỉ lệ làm đúng việc thấp hơn nhiều.
