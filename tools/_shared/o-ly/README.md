# Bộ dựng hình “ô ly”

Mỗi hình là một chuỗi bảng số nối nhau, từ đầu vào bên trái tới kết quả bên phải. Chỉ vào một ô thì các ô nguồn sáng lên và
dòng phép tính hiện ra. Mọi con số tính thật trong trình duyệt. Cách làm này lấy từ hai công cụ tốt nhất trên trang: CNN Explainer
(bấm một điểm ảnh để thấy phép nhân sinh ra nó) và Transformer Explainer (nhìn cả đường đi trước, rồi mở từng khối).

| Tệp | Việc |
| --- | --- |
| `Explorer.astro` | khung: câu hỏi, chỉ dẫn, điều khiển, lời dẫn, hình, phép tính, giới hạn |
| `kit.ts` | lớp `Explorer`: bảng số, dây nối, bước, thanh trượt; hàm `vn`, `pct`, `num`, `softmax`… |
| `parts.ts` | `bars` (thanh ngang) và `Plane` (mặt phẳng toạ độ SVG) |
| `attention.ts` | các bảng dùng chung cho nhóm bài attention |
| `o-ly.css` | ô vở, màu vai trò, bố cục máy tính và điện thoại |

## Một hình tối thiểu

```astro
---
import Explorer from '../../_shared/o-ly/Explorer.astro';
---
<Explorer id="ten-hinh-explainer" title="Câu hỏi mà hình trả lời" hint="Chỉ vào một ô để…" scope="Số nào là ví dụ, số nào đo thật." />
<script>import './render';</script>
```

```ts
import { explorer, num, vn } from '../../_shared/o-ly/kit';

explorer('ten-hinh-explainer', (ex) => {
  let gain = 2;
  const x = [1, 3, 5], y = () => x.map((v) => v * gain);
  ex.graph([
    { id: 'x', tone: 'q', title: 'Đầu vào', rows: () => ['a', 'b', 'c'], cols: () => 1, value: (i) => x[i] },
    { id: 'y', tone: 'out', title: { beginner: 'Kết quả', engineer: 'y = g·x' }, rows: () => ['a', 'b', 'c'], cols: () => 1, value: (i) => y()[i],
      trace: (i) => ({ uses: [['x', [[i, 0]]]], calc: `${num('q', x[i])} × ${gain} = <mark>${vn(y()[i])}</mark>` }) },
  ], [['x'], [{ op: '× g' }], ['y']]);
  ex.slider('Hệ số g', { min: 1, max: 5, step: 1, value: 2 }, (v) => { gain = v; });
  ex.setSteps([
    { title: 'Bước một', text: { beginner: '…', engineer: '…', expert: '…' }, focus: ['x'], select: ['y', 0, 0] },
  ]);
});
```

- Chữ nào cũng có thể là chuỗi, hoặc `{ beginner, engineer, expert }` để đổi theo cách đọc. Thiếu bản nào thì lấy bản gần nhất.
- `tone` là vai trò, không phải trang trí: `q` xanh dương, `k` đỏ cam, `v` xanh lá, `w` tím, `out` vàng đất.
- `small` cho bảng lớn, `pixel` cho tranh chấm. Khung hẹp thì cả hình tự co, dưới 1000px thì xếp dọc.
- `<Try step={2}>` trong bài mở đúng bước 2; `<Try cell="y,0,0">` chọn đúng một ô.
- Tách phần tính ra `model.ts` hoặc hàm `export`, rồi viết test trong `blog/tests/unit/` cho đúng những con số bài viết nhắc tới.
- Hình minh hoạ và số đo thật phải nói rõ là cái nào, ở `scope`.
- Chữ trong `Plane` tự phóng lên khi hình bị thu nhỏ trên màn hẹp. Biểu đồ rộng thì đặt ở hàng riêng (`ex.stage.after(…)`), đừng
  nhét vào cột cuối. Xong thì chạy `npm run check:figures -- ten-bai` trong `blog/`.
