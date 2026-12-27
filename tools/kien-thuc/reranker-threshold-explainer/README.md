# reranker-threshold-explainer

Hình tương tác cho bài `reranker-nguong-tu-choi`: tám câu hỏi, mỗi câu một trang đứng đầu, kéo vạch để thấy bốn ô
trả lời đúng, trả lời sai, từ chối đúng, từ chối oan; rồi giá của mỗi vạch, hiệu chỉnh bằng nhiệt độ, và đường rủi ro theo độ phủ.

- `model.ts`: dữ liệu ví dụ (tự đặt) và mọi phép tính; đoạn Python trong bài cho đúng những con số này.
- `render.ts`: năm bước, chữ cho ba cách đọc.
- `style.css`: danh sách câu hỏi vẽ thành thanh dài có vạch kéo được.
