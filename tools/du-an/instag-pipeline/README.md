# instag-pipeline

Hình năm phần cho bài `blog/src/content/posts/du-an/nhan-vat-so/instag-tung-buoc.mdx` (khung `tools/_shared/glass-lab`).

- Phần 1 (tô một chấm), phần 2 (mượn sổ chung) và cái miệng vẽ tay ở phần 4: số tự đặt, tính trong trình duyệt (`model.ts`).
  Các con số mặc định (177; 1,2 lần; 12 mm; −2 mm; 1 + 3 = 4) được nhắc lại trong bài, đổi ở đây thì đổi cả bài.
- Phần 3 và biểu đồ bên phải của phần 4: đo trên mô hình InsTaG của trang, 25 khung hình chưa dùng để học. `bake_motion_map.py`
  rút `tools/_shared/radiance/data/trained/instag` thành `motion-map.json`; không chạy lại mô hình.
- Phần 5: điểm hai mô hình của trang (`docs/development/radiance-labs.md`), Bảng 2 và Bảng 5 của arXiv:2502.20387.

Mô hình thật chạy cạnh video gốc nằm ở `tools/du-an/instag`.
