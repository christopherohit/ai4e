# encoder-update-explainer

Hình tương tác cho bài `cap-nhat-encoder-giu-classifier`: 40 ngôi nhà trên bản đồ cũ và bản đồ mới (hai encoder), một luật
giao báo (bộ phân loại tuyến tính đã khoá), và ba cách dùng tiếp luật ấy: cắm thẳng, xoay bản đồ (Procrustes), viết lại luật (hồi quy điểm cũ).

- `model.ts`: các ngôi nhà (tự đặt), phép xoay và co giãn, hai phép khớp viết bằng công thức cho hai chiều.
- `render.ts`: năm bước, chữ cho ba cách đọc.
