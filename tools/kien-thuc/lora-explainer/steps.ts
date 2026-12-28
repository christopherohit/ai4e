import { explorer, num, pct, vn, type Cell } from '../../_shared/o-ly/kit';
import { bars } from '../../_shared/o-ly/parts';

const N = 8;
const PICTURES = {
  H: '11000011|11000011|11000011|11111111|11111111|11000011|11000011|11000011',
  mat: '00111100|01000010|10100101|10000001|10100101|10011001|01000010|00111100',
  cheo: '10000000|01000000|00100000|00010000|00001000|00000100|00000010|00000001',
};
const parse = (text: string) => text.split('|').map((row) => [...row].map(Number));
const all = Array.from({ length: N }, (_, i) => i);

/** Phân tích thành các cặp cột × hàng, cặp quan trọng nhất trước. */
export function pairs(M: number[][], count: number) {
  const rest = M.map((row) => [...row]), out: { column: number[]; row: number[] }[] = [];
  for (let k = 0; k < count; k++) {
    // Khởi đầu từ hàng còn nhiều việc nhất, để ảnh đường chéo cho ra từng ô một.
    let v = [...rest.reduce((best, row) => (Math.hypot(...row) > Math.hypot(...best) + 1e-9 ? row : best))], u = all.map(() => 0), size = 0;
    if (Math.hypot(...v) < 1e-6) { out.push({ column: all.map(() => 0), row: all.map(() => 0) }); continue; }
    for (let t = 0; t < 300; t++) {
      u = rest.map((row) => row.reduce((sum, x, j) => sum + x * v[j], 0)); const a = Math.hypot(...u); u = u.map((x) => x / a);
      v = all.map((j) => rest.reduce((sum, row, i) => sum + row[j] * u[i], 0)); size = Math.hypot(...v); v = v.map((x) => x / size);
    }
    const sign = u.reduce((sum, x) => sum + x, 0) < 0 ? -1 : 1, half = Math.sqrt(size) * sign;
    out.push({ column: u.map((x) => x * half), row: v.map((x) => x * half) });
    for (const i of all) for (const j of all) rest[i][j] -= size * u[i] * v[j];
  }
  return out;
}

explorer('lora-steps', (ex) => {
  let name: keyof typeof PICTURES = 'H', r = 1, learned = true;
  const target = () => parse(PICTURES[name]);
  let cache: { key: string; list: ReturnType<typeof pairs> } | undefined;
  const list = () => { const key = `${name}${r}`; if (cache?.key !== key) cache = { key, list: pairs(target(), r) }; return cache!.list; };
  const B = (i: number, k: number) => (learned ? list()[k].column[i] : 0), A = (k: number, j: number) => list()[k].row[j];
  const made = (i: number, j: number) => list().reduce((sum, _, k) => sum + B(i, k) * A(k, j), 0);
  const alike = () => { let miss = 0, full = 0; for (const i of all) for (const j of all) { miss += (made(i, j) - target()[i][j]) ** 2; full += target()[i][j] ** 2; } return Math.max(0, 1 - miss / full); };
  const names = () => Array.from({ length: r }, (_, k) => (r > 1 ? `dải ${k + 1}` : ''));
  const short = (v: number) => (Math.abs(v) < 0.005 ? '0' : vn(v, 1));
  ex.graph([
    { id: 'd', tone: 'div', small: true, title: { beginner: 'Cần sửa thế này', engineer: 'ΔW cần có' }, note: { beginner: 'ô đậm là chỗ phải thêm 1', engineer: '8 × 8, 64 số' }, rows: () => N, cols: () => N, value: (i, j) => target()[i][j], text: () => '', where: (i, j) => `hàng ${i + 1}, cột ${j + 1}`,
      trace: (i, j) => ({ calc: { beginner: `Ở hàng ${i + 1}, cột ${j + 1} cần thêm <mark>${target()[i][j]}</mark>.`, engineer: `ΔW[${i}, ${j}] = <mark>${target()[i][j]}</mark>` } }) },
    { id: 'b', tone: 'q', small: true, from: [], title: { beginner: 'Dải đứng', engineer: 'B: 8 × r' }, rows: () => N, cols: () => names().map((_, k) => (r > 1 ? String(k + 1) : '')), value: (i, k) => B(i, k), text: (_, __, v) => short(v), where: (i, k) => `hàng ${i + 1}, dải ${k + 1}`,
      trace: (i, k) => ({ calc: { beginner: `Dải đứng thứ ${k + 1} nói: hàng ${i + 1} cần <mark>${vn(B(i, k))}</mark> phần.`, engineer: `B[${i}, ${k}] = <mark>${vn(B(i, k), 3)}</mark>${learned ? '' : '. B khởi tạo bằng 0'}` } }) },
    { id: 'a', tone: 'k', small: true, from: [], title: { beginner: 'Dải nằm', engineer: 'A: r × 8' }, rows: () => names().map((_, k) => (r > 1 ? String(k + 1) : '')), cols: () => N, value: (k, j) => A(k, j), text: (_, __, v) => short(v), where: (k, j) => `dải ${k + 1}, cột ${j + 1}`,
      trace: (k, j) => ({ calc: { beginner: `Dải nằm thứ ${k + 1} nói: cột ${j + 1} cần <mark>${vn(A(k, j))}</mark> phần.`, engineer: `A[${k}, ${j}] = <mark>${vn(A(k, j), 3)}</mark>` } }) },
    { id: 'p', tone: 'out', small: true, title: { beginner: 'Tấm vẽ ra', engineer: 'B·A' }, note: { beginner: 'mỗi ô = dải đứng × dải nằm' }, rows: () => N, cols: () => N, value: (i, j) => made(i, j), text: () => '', shade: (v) => Math.min(1, Math.abs(v)), where: (i, j) => `hàng ${i + 1}, cột ${j + 1}`,
      trace: (i, j) => ({ uses: [['b', names().map((_, k) => [i, k] as const)], ['a', names().map((_, k) => [k, j] as const)]] as [string, Cell[]][], calc: { beginner: `<span class="eq">${names().map((_, k) => `${num('q', B(i, k))}×${num('k', A(k, j))}`).join(' + ')} = <mark>${vn(made(i, j))}</mark></span>, cần có ${target()[i][j]}.`, engineer: `(B·A)[${i}, ${j}] = <span class="eq">${names().map((_, k) => `${num('q', B(i, k))}×${num('k', A(k, j))}`).join(' + ')} = <mark>${vn(made(i, j))}</mark></span>, mục tiêu ${target()[i][j]}` } }) },
    { ...bars('count', { beginner: 'Phải học bao nhiêu số?', engineer: 'Số tham số phải học' }, () => [{ label: 'sửa cả bảng', p: 1, text: '64', tone: 'div' }, { label: `${r} cặp dải`, p: (16 * r) / 64, text: String(16 * r), tone: 'q', hit: true }], { engineer: 'bảng 4.096 × 4.096 với r = 8: 65.536 thay cho 16,8 triệu', beginner: 'bảng thật có 16,8 triệu ô, tám cặp dải chỉ có 65 nghìn số' }) },
    { ...bars('like', { beginner: 'Giống bản cần sửa bao nhiêu?', engineer: 'Phần năng lượng giữ được' }, () => [{ label: 'giống', p: alike(), text: pct(alike()), tone: 'v' }]) },
  ], [['d'], ['b'], [{ op: '×' }], ['a'], [{ op: '=' }], ['p'], ['count', 'like']]);
  const shape = ex.choice<keyof typeof PICTURES>({ beginner: 'Bản cần sửa', engineer: 'ΔW' }, [['H', 'chữ H'], ['mat', 'mặt cười'], ['cheo', 'đường chéo']], 'H', (v) => { name = v; });
  const rank = ex.slider({ beginner: 'Số cặp dải', engineer: 'Hạng r' }, { min: 1, max: 4, step: 1, value: 1, format: (v) => String(v) }, (v) => { r = v; });
  const on = ex.toggle({ beginner: 'Đã học xong', engineer: 'Sau huấn luyện' }, true, (v) => { learned = v; });
  const use = (n: keyof typeof PICTURES, k: number, done = true) => { name = n; r = k; learned = done; shape.set(n); rank.set(k); on.set(done); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Sửa mà không viết lại cả bảng', engineer: 'Thay ΔW bằng B·A', expert: 'Giả thuyết: phần cần sửa có hạng thấp' }, text: { beginner: 'Bên trái là những chỗ cần sửa trong một bảng 64 ô. Thay vì học cả 64 số, ta chỉ học một dải đứng và một dải nằm.', engineer: 'Giữ nguyên W, học ΔW = B·A với B cỡ 8 × r, A cỡ r × 8. Tổng số tham số là 16r thay vì 64.', expert: 'LoRA đặt cược rằng thay đổi cần thiết nằm trong một không gian con nhỏ. Đúng với nhiều nhiệm vụ hẹp, chưa chắc đúng khi dạy kiến thức mới.' }, enter: () => use('H', 1), select: ['p', 0, 0] },
    { title: { beginner: 'Nhân hai dải ra cả tấm', engineer: 'Tích ngoài', expert: 'Hạng 1 nghĩa là mọi hàng cùng một kiểu' }, text: { beginner: 'Lấy số ở dải đứng nhân với số ở dải nằm là ra một ô. Hai dải 16 số phủ được cả 64 ô. Chữ H đã hiện ra, còn hơi lem.', engineer: 'Mỗi cặp cột và hàng cho một ma trận hạng 1. Một cặp giữ được 86% năng lượng của chữ H.', expert: 'Với r = 1, mọi hàng của ΔW là bội của cùng một vector. Đó là ràng buộc rất mạnh lên thứ mô hình có thể học.' }, enter: () => use('H', 1), select: ['p', 0, 2], sweep: 'p' },
    { title: { beginner: 'Thêm một cặp dải', engineer: 'Tăng hạng', expert: 'Hạng cao hơn không tự động tốt hơn' }, text: { beginner: 'Cặp thứ hai sửa những chỗ cặp thứ nhất làm sai. Chữ H giờ đúng hoàn toàn, chỉ với 32 số.', engineer: 'Chữ H có hạng đúng bằng 2, nên r = 2 dựng lại chính xác.', expert: 'Trong số đo thật bên dưới, r = 64 cho điểm thấp hơn r = 8 khi giữ nguyên hệ số α/r và tốc độ học. Đổi r là đổi cả bước học.' }, enter: () => use('H', 2), select: ['p', 0, 2] },
    { title: { beginner: 'Có thứ không gọn lại được', engineer: 'ΔW hạng đầy đủ', expert: 'Khi giả thuyết sai' }, text: { beginner: 'Đường chéo thì khác: mỗi hàng một kiểu. Hai cặp dải chỉ vẽ được hai ô. Muốn vẽ hết phải cần đủ tám cặp.', engineer: 'Ma trận đường chéo có hạng 8. Mọi xấp xỉ hạng 2 chỉ giữ được 25%.', expert: 'Dấu hiệu nhận biết: tăng r mà loss vẫn giảm đều. Khi đó nên tinh chỉnh toàn bộ, hoặc xem lại nhiệm vụ có đang đòi kiến thức mới không.' }, enter: () => use('cheo', 2), select: ['p', 0, 0] },
    { title: { beginner: 'Bắt đầu từ số 0', engineer: 'B = 0 lúc khởi tạo', expert: 'Khởi đầu đúng bằng mô hình gốc' }, text: { beginner: 'Trước khi học, dải đứng toàn số 0. Nhân gì với 0 cũng ra 0, nên lúc đầu mô hình y nguyên như cũ. Học xong thì cộng tấm vẽ vào bảng gốc.', engineer: 'A ngẫu nhiên, B = 0 nên B·A = 0. Sau huấn luyện, gộp W ← W + (α/r)·B·A: lúc chạy không chậm thêm chút nào.', expert: 'Vì B = 0, bước đầu chỉ có B nhận gradient. PiSSA khởi tạo từ thành phần chính của W để học nhanh hơn, đổi lại W đóng băng không còn là W gốc.' }, enter: () => use('H', 2, false), select: ['b', 0, 0] },
  ]);
});
