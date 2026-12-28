# AI4E

Trang giải thích trí tuệ nhân tạo bằng tiếng Việt: https://christopherohit.github.io/ai4e/

Mỗi bài có một hình để bấm thử, tính thật ngay trong trình duyệt, và **ba cách đọc trong cùng một bài**: dễ hiểu (kể như
cho học sinh tiểu học), kỹ thuật (công thức, code, kiến thức liên quan) và chuyên gia (ưu, nhược, chỗ cần tối ưu).

## Cấu trúc

| Thư mục | Chứa gì |
| --- | --- |
| `blog/` | trang Astro: bài viết, giao diện, chỗ gắn công cụ |
| `tools/kien-thuc/`, `tools/du-an/` | mã nguồn của mọi hình minh hoạ |
| `tools/_shared/o-ly/` | bộ dựng hình “ô ly”: bảng số nối nhau, chỉ vào ô nào thấy phép tính của ô đó |
| `tools/_shared/glass-lab/` | hình canvas chạy từng bước: biểu đồ nhiều điểm, mặt cong 3D |
| `tools/_shared/radiance/` | cảnh 3D dựng từ mô hình đã huấn luyện (NeRF, 3DGS, SyncTalk, InsTaG) |
| `scripts/` | lệnh chung, tạo dữ liệu (`ml-datasets/`, `llm-bake/`, `medlab-atlas/`) |
| `docs/` | cách viết bài, kiến trúc, triển khai |

Tám công cụ gốc của [Polo Club of Data Science](https://poloclub.github.io/) nằm nguyên trong `tools/` và được dựng bằng
công thức ở `blog/scripts/viz-recipes/`; mã nguồn gốc không bị sửa.

## Chạy thử

```sh
npm ci --prefix blog
npm ci --prefix tools/_shared/radiance
cd blog
npm run build:tools    # CNN, Transformer, GAN Lab… chỉ cần chạy một lần
npm run dev            # http://localhost:4321/
```

Lệnh kiểm tra, chạy từ thư mục gốc:

```sh
node scripts/workspace.mjs verify
node scripts/workspace.mjs check
node scripts/workspace.mjs test
node scripts/workspace.mjs build
```

## Đọc tiếp

- [Viết bài ba cách đọc](docs/development/writing-articles.md)
- [Bộ dựng hình ô ly](tools/_shared/o-ly/README.md)
- [Cấu trúc dự án](docs/architecture/project-structure.md) và [blog](blog/README.md)
- [Triển khai lên GitHub Pages](docs/deployment/github-pages.md)
- [Quy ước cho người và cho trợ lý lập trình](AGENTS.md)
