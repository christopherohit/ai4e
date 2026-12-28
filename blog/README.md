# Blog AI4E

Trang tĩnh Astro 7 + MDX, 93 bài. Mỗi bài có ba cách đọc trong một tệp và một hình để bấm thử. Cách viết bài:
[`docs/development/writing-articles.md`](../docs/development/writing-articles.md).

## Yêu cầu

- Node.js ≥ 22.12.0, npm ≥ 9.6.5; `git` và `rsync` để build viz.
- Các repo nguồn nằm trong `../tools/kien-thuc/` và `../tools/du-an/`. Chỉ cần khi build lại viz.
- Google Chrome tại `/usr/bin/google-chrome` cho test e2e và `check-viz`.
  Nếu dùng trình duyệt khác, đặt `CHROME=/đường/dẫn/tới/tệp/thực/thi` khi chạy lệnh.
  `npx playwright install chromium` chỉ tải Chromium; vẫn cần đặt `CHROME` trỏ tới
  tệp thực thi đã tải vì cấu hình hiện tại không tự chọn trình duyệt này.

## Lệnh thường dùng

Chạy các lệnh từ thư mục `blog/` (nếu đang ở thư mục gốc `ai4e/`, chạy `cd blog`).
Lần đầu, cài phụ thuộc → build viz → build blog → preview theo đúng thứ tự:

```bash
npm install            # cài phụ thuộc
npm run build:tools    # dựng 8 công cụ gốc vào public/viz/ và public/native/ (lâu, cần npm)
npm run build:site     # dựng trang tĩnh vào dist/
npm run preview -- --host 127.0.0.1 --port 4323 --ignore-lock
                       # xem dist/ tại http://127.0.0.1:4323/
```

Khi soạn bài hoặc chỉnh giao diện, dùng `npm run dev` thay cho build + preview;
máy chủ phát triển mặc định ở `http://localhost:4321/`.

`npm run build:site` **không** dựng lại công cụ gốc. Nếu `public/viz/` và `public/native/` đã có, chỉ cần chạy lệnh này
khi sửa bài viết. Thiếu công cụ nào thì bài đó hiện thẻ dẫn tới bản demo gốc.
Preview dùng cổng 4323 để tách khỏi dev (4321) và Playwright (4322).
Không dừng tiến trình đang dùng cổng 4399/4400; nếu cổng preview bận, chọn cổng khác.

### Ba cách đọc

`src/lib/modes.ts` khai báo ba bản, `remark-modes.mjs` tách mục lục theo bản, `ModeSwitch.astro` vẽ ba thẻ đầu bài và thanh nhỏ
khi cuộn. Bản đang chọn nằm ở `<html data-mode>`, lưu trong `localStorage` (`ai4e-mode`) và ghi vào địa chỉ (`?doc=de-hieu`).
Hình nghe sự kiện `modechange` để đổi lời dẫn. Phần tử có `data-for="engineer expert"` chỉ hiện ở hai bản ấy.

### Công cụ được gắn vào bài thế nào

`src/pages/[category]/[slug].astro` nhìn trường `viz`:

- có trong `../tools/native-tools.mjs`: `LocalTool.astro` tự tìm `Tool.astro` của công cụ;
- `cnn-explainer`: `CnnTool.astro` mount thẳng vào trang, `cnn-locale.ts` Việt hoá nhãn;
- công cụ gốc khác: `ToolWorkspace.astro` nạp `public/native/<slug>/`. Nếu có hình tự dựng đi kèm (`companionOf`), hình ấy đứng
  trên và công cụ gốc thu vào một dòng, chỉ tải khi mở.

Không trang bài nào dùng iframe. CSS của công cụ gốc được cô lập trong `@scope (#native-tool-root)`.

### Build viz

```bash
node scripts/build-viz.mjs                  # build tất cả
npm run build:viz -- dodrio ganlab          # build một vài viz
node scripts/build-viz.mjs --skip-install   # dùng lại node_modules trong .viz-build/<slug>/
node scripts/build-viz.mjs --list           # liệt kê recipe và trạng thái
node scripts/check-viz.mjs dodrio           # mở viz trong Chrome, báo request lỗi + chụp màn hình
```

Repo nguồn **không bao giờ bị sửa**: driver sao chép từng repo sang `.viz-build/<slug>/`,
áp các bản vá (`viz-patches/<slug>/*.patch`) và thay thế chuỗi trong recipe
(`scripts/viz-recipes/<slug>.mjs`; driver báo lỗi ngay nếu mã nguồn đã thay đổi khiến
chuỗi không còn khớp), rồi build và chép kết quả sang `public/viz/<slug>/`.
Trạng thái được ghi vào `public/viz/manifest.json`. Công cụ chưa dựng được thì bài hiện thẻ `ToolMissing` dẫn tới bản demo gốc.
Mọi thư viện đi kèm lấy từ gói npm, không tải từ CDN lúc dựng.
Driver tiếp tục build các viz còn lại khi một viz lỗi, nhưng kết thúc với mã lỗi;
kiểm tra manifest và chạy lại slug bị lỗi trước khi build blog.
Lần build đầu có thể lâu và cần nhiều GB dung lượng cho bản sao nguồn, phụ thuộc,
mô hình, `public/viz/` và `dist/`. Một số recipe tải phụ thuộc hoặc tài nguyên qua
mạng; `--skip-install` chỉ bỏ cài phụ thuộc nếu bản sao đã có `node_modules`.

## Cấu trúc

```
src/
  content/posts/<category>/<topic>/<slug>.mdx   bài viết (MDX)
  content.config.ts          schema frontmatter (zod)
  assets/covers/             ảnh bìa (≤ 1600px, WebP)
  components/                Callout, KeyTerm, Figure, Toc, PostCard, …
  integrations/              CnnTool, ToolWorkspace, runtime/
  layouts/                   BaseLayout, PostLayout
  lib/                       topics, normalize, synonyms, tags, search (MiniSearch), …
  pages/                     /, /[category]/, /[category]/[slug]/, /chu-de/, /tim-kiem/, …
scripts/                     build-viz, check-viz, prepare-covers
tests/unit, tests/e2e        Vitest, Playwright
```

## Thêm bài viết mới

Xem [`docs/development/writing-articles.md`](../docs/development/writing-articles.md): khung ba bản, quy tắc cho từng bản, các thẻ có sẵn
và cách kiểm tra. Tóm tắt:

1. Tạo `src/content/posts/<category>/<topic>/<slug>.mdx`. Tên tệp quyết định địa chỉ; `topic` phải thuộc `category` theo
   `src/lib/topics.ts`.
2. Viết đủ `<Beginner>`, `<Engineer>`, `<Expert>`. Chạy thử mọi đoạn code.
3. Hình mới: dựng bằng `../tools/_shared/o-ly/`, đăng ký ở `../tools/native-tools.mjs`, đặt `viz` trong bài.
4. Muốn bài vào lộ trình ở trang chủ thì thêm vào `src/lib/path.ts`.
5. `npm run check && npm test && npm run build:site`.

Tìm kiếm (⌘K / Ctrl+K / `/`) tự động lập chỉ mục bài mới khi build; không cần dấu,
ví dụ "mang no ron" vẫn tìm ra CNN.

## Kiểm tra trước khi hoàn tất

```bash
npm test
npm run check
npm run build
npm run test:e2e
```

`npm test` chạy unit test bằng Vitest; `npm run check` kiểm tra Astro/TypeScript
và schema nội dung. Build phải hoàn tất trước khi chạy test e2e.

Playwright tự mở Astro preview của `dist/` trên cổng 4322; cổng này cần trống.
Nếu Chrome không ở vị trí mặc định, dùng `CHROME=/đường/dẫn/chrome npm run test:e2e`.
Các bài kiểm tra mở từng bài trong lộ trình ở cả ba cách đọc, bấm hết các bước của hình, thử tám công cụ gốc, tìm kiếm, nền
sáng tối và màn hình điện thoại. GPT-2 cần tải khoảng 600 MB ở lần đầu nên chỉ được thử khi có sẵn mô hình trên máy.

## Tích hợp công cụ

Adapter nằm trong `src/integrations/`, runtime và bản địa hoá nằm trong `src/integrations/runtime/`. Thuật ngữ chuyên
ngành giữ tiếng Anh; nút thao tác và hướng dẫn bằng tiếng Việt.

NeRF, 3DGS, SyncTalk và InsTaG có source trong `../tools/`, được nối bằng adapter
mỏng `LocalTool.astro`, không cần recipe bên ngoài. Công cụ kiến thức mới luôn
có hậu tố `-explainer`; công cụ dự án không bắt buộc hậu tố này. Bài viết vẫn
ở `src/content/posts/`, URL độc lập với tên công cụ. Đăng ký công cụ native ở
`../tools/native-tools.mjs`.
Dataset excerpt, cách tái tạo và giới hạn demo được mô tả trong
`../docs/development/radiance-labs.md`; đây không phải inference từ checkpoint.

Trước khi build trên máy mới, chạy `npm ci --prefix ../tools/_shared/radiance`
để cài Three.js, D3 và Open Props của package visualize. Bản mới dùng PLY thật,
scene 3D, pixel inspector và excerpt video/audio đã được phép công khai;
clip render đối chiếu là EmoTag có sẵn, không gán thành output SyncTalk/InsTaG.

### Build adapter native

`npm run build` build entry Svelte độc lập cho Transformer, chuẩn bị 7 adapter
trong `public/native/` rồi build Astro. Không sửa các repo nguồn hoặc bản standalone
trong `public/viz/`. Transformer dùng `scripts/transformer-native/` để bỏ router,
trang giới thiệu và theo dõi bên ngoài; giữ tokenizer và suy luận ONNX local.
Các adapter khác lấy HTML, script và CSS từ output viz, neo đường dẫn ảnh/dữ liệu
về `/viz/<slug>/`, bỏ video iframe và các script theo dõi/đề xuất.

Điều kiện: đã build đủ 8 viz và giữ phụ thuộc Transformer trong
`.viz-build/transformer-explainer/node_modules/` (tạo bằng `npm run build:viz`).
GAN Lab dùng font icon, Material Design Lite và dialog-polyfill local tại
`public/vendor/native/`. Dependency và vendor không thuộc phạm vi chỉnh sửa metadata của công cụ.
