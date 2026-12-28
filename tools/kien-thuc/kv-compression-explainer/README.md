# Nén KV cache xuyên lớp

Hình tương tác cho bài `nen-kv-cache-xuyen-lop-healing`.

Hình ô ly (`steps.ts`): bốn bạn ghi sổ cùng một chuyến đi, gom thành một thẻ chung và một thẻ đổi. Số tự đặt.

1. Bốn quyển sổ, mười hai số không giống nhau.
2. Chiếu lên hướng chung, chỉ còn ba số.
3. Dựng lại sổ của từng bạn.
4. Phần riêng của một bạn bị mất, trừ khi cất thêm một số.
5. Cộng trước đổi sau (value) so với đổi từng dòng (key).

Phần "Số đo thật" (`render.ts`, glass-lab): bộ nhớ tính từ cấu hình Llama-3.1-8B; độ giống nhau giữa các lớp đo bằng
`scripts/llm-bake/kv_healing_bench.py` trên Qwen2.5-1.5B-Instruct; điểm và tốc độ lấy từ Bảng 1, 4, 11 của arXiv:2612.15818.
Mọi phép tính và số liệu nằm trong `model.ts`.
