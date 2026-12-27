# Chấm phiếu kiểu Jev

Hình tương tác cho bài `jev`. Jev là mô hình đóng của TypeSafe AI; ở đây dựng lại ý tưởng bằng Qwen2.5-1.5B-Instruct.

Hình ô ly (`steps.ts`): (1) máy tự viết JSON từng mảnh, số đo thật; (2) đọc một lượt, chấm một lượt, số đo thật;
(3) chỉ tính điểm những chữ có trên phiếu; (4) đáp án có nhiều mảnh; (5) hai câu phụ thuộc nhau. Bước 3 tới 5 là số tự đặt.

Phần "Số đo thật" (`render.ts`, glass-lab) phát lại lần chạy trong `data/jev.json`, sinh bởi `scripts/llm-bake/jev.py`
trên GPU NVIDIA L4 (bfloat16). Phép tính và dữ liệu nằm trong `model.ts`.
