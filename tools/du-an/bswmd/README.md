# BSWMD: số áo và cuốn sách luật

Hình ô ly cho bài `blog/src/content/posts/du-an/agent-ky-thuat/bswmd.mdx`, năm bước:

1. Tách một định nghĩa XML thành từng câu luật (facet).
2. Soát từng giá trị qua bốn câu luật, kể cả giá trị của người đọc.
3. Bốn nguồn luật cho bốn lời phán: PASS, FAIL, DEGRADED, CONFLICT.
4. Nhà cung cấp chỉ được thu hẹp luật chung.
5. Đạt chưa có nghĩa là được ghi: tệp do công cụ sinh ra luôn chỉ đọc.

Test của `model.ts` nằm ở `blog/tests/unit/sequence-labs.test.ts`.
