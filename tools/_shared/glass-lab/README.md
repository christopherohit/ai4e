# glass-lab

Khung cho các hình chạy theo từng bước trên canvas. Mỗi phần là một cảnh ngắn chia thành nhịp; người đọc bấm “Tiếp” để hình
chạy đúng một nhịp rồi dừng. Mới mở trang, hình đứng ở khung cuối với nút “Bắt đầu”, để thấy đích đến trước.

- `GlassLab.astro` / `glass.css`: khung (thanh phần, lời dẫn, canvas, số đo, điều khiển, bảng số liệu). Có `measured` thì
  khung thu vào một dòng “Số đo thật”, đặt dưới một hình “ô ly”.
- `engine.ts`: thời gian, nhịp, đổi phần, điều khiển, con trỏ, vòng vẽ, trạng thái chờ (`poster`).
- `gfx.ts`: bộ vẽ canvas. Màu đọc từ `C` lúc vẽ nên đổi nền sáng tối là đổi ngay. Tô nền vùng thì dùng `tint` hoặc `rampRgb`,
  đừng viết mã màu cứng.
- `first-look.ts`: câu hỏi và một câu chỉ dẫn cho từng hình.
- `regression.ts` / `views.ts`: bình phương tối thiểu hai tham số, bản đồ loss và đường đi, dùng cho nhóm bài tối ưu.
- `data/auto-mpg.json`: dùng chung cho gradient-descent và bias-variance.

Dữ liệu sinh bởi `scripts/ml-datasets/prepare.py` từ nguồn công khai và đối chiếu với scikit-learn. Hình mới nên dùng bộ
“ô ly” (`../o-ly/README.md`); glass-lab hợp với chuyển động liên tục, 3D và biểu đồ nhiều điểm.
