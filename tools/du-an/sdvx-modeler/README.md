# SDVX Modeler: bút chì và bút mực

Hình ô ly cho bài `blog/src/content/posts/du-an/agent-ky-thuat/sdvx-modeler.mdx`, sáu bước:

1. Tám đề nghị đi qua 13 tầng kiểm tra, dừng ở tầng đầu tiên thất bại.
2. Áp lệnh sửa theo vị trí: từ đầu tới cuối thì hỏng, từ cuối lên đầu thì đúng.
3. Bốn cách ra luật trên một dự án đã có sẵn 253 lỗi.
4. Closure của một DID: 1 tệp nếu chỉ theo tham chiếu, 7 tệp nếu biết quy ước đặt tên.
5. Kết quả 40 yêu cầu, thời gian, và tỉ trọng token đọc vào.
6. Khử thiên lệch phiếu đánh giá bằng nghịch xác suất.

`model.ts` giữ tên tầng, mã từ chối, số đo và mọi phép tính; test ở `blog/tests/unit/sequence-labs.test.ts`.
Không dùng dữ liệu khách hàng, không chạy mô hình.
