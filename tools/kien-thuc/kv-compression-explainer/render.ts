// Phần "Số đo thật" của bài nén KV cache: kho nặng bao nhiêu, các lớp có giống nhau không, được gì và mất gì.
import { glassLab, type Frame, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, ramp, seg, split, vn, type Rect } from '../../_shared/glass-lab/gfx';
import { barChart } from '../../_shared/glass-lab/views';
import { CONFIGS, GPU_GB, LONGBENCH, SEARCH, SITE, SPEED, WEIGHTS_GB, crossLayerSimilarity, effectiveRatio, estimatedSlowdown, kvMemoryGb, nominalRatio } from './model';

export const explainerKind = 'measured-replay';

const state = { ctxK: 256, cost: 'ms' as 'ms' | 'gb' | 'search' };
const tokens = () => state.ctxK * 1000;
const full = (n = tokens()) => kvMemoryGb(n, 1);
const packed = (k: number, n = tokens()) => kvMemoryGb(n, effectiveRatio(n, nominalRatio(CONFIGS[k])));
const room = GPU_GB - WEIGHTS_GB;
const gb = (v: number) => vn(v, v < 10 ? 2 : 1);

const chapter1: Scene = {
  title: 'Văn bản càng dài, kho ghi chép càng nặng',
  duration: 9,
  beats: () => [
    { at: 0, text: `Llama 3.1 cỡ 8 tỉ ghi 128 KB cho mỗi chữ đã đọc. Đọc ${vn(state.ctxK, 0)} nghìn chữ thì kho nặng ${gb(full())} GB, trong khi cả bộ não chỉ nặng ${WEIGHTS_GB} GB.` },
    { at: 3, text: `Một card ${GPU_GB} GB nạp xong bộ não thì còn ${room} GB. Đường xanh vượt mức ấy ở khoảng ${vn(room / kvMemoryGb(1000, 1), 0)} nghìn chữ, dù chỉ phục vụ một người.` },
    { at: 6, text: `Cất thẻ chung cho mỗi 16 tầng thì kho ấy còn ${gb(packed(0))} GB, hoặc ${gb(packed(1))} GB nếu viết mỗi số bằng 4 bit.` },
  ],
  formula: () => `KV gốc = ${vn(state.ctxK, 0)}.000 × 131.072 byte = ${gb(full())} GB\nMức nén thật = T / ((T − 68)/c + 68), với c = 32, 64, 128. Ở ${vn(state.ctxK, 0)} nghìn chữ: ${CONFIGS.map(c => `${vn(effectiveRatio(tokens(), nominalRatio(c)), 1)}×`).join(', ')}`,
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1.1] : [1, 1.1], narrow);
    barChart(f, left, `Kho nặng bao nhiêu GB, đọc ${vn(state.ctxK, 0)} nghìn chữ`, ['đủ sổ', 'nén 32×', 'nén 64×', 'nén 128×'], [full(), packed(0), packed(1), packed(2)], { reveal: 0.25 + 0.75 * seg(t, 0, 2), format: v => (narrow ? gb(v) : `${gb(v)} GB`), colors: [C.cyan, C.amber, C.amber, C.amber], accent: C.amber });
    g.panel(right.x, right.y, right.w, right.h, 'Kho lớn dần theo độ dài văn bản (GB)', C.cyan);
    const plot = new Plot(g, right, [0, 1000], [0, 140], { l: 44, r: 18, t: 42, b: 36 });
    plot.axes({ xTicks: [0, 250, 500, 750, 1000], yTicks: [0, 40, 80, 120], fx: v => vn(v, 0), fy: v => vn(v, 0), xLabel: 'nghìn chữ' });
    plot.line([[0, room], [1000, room]], C.red, { width: 1.6, dash: [5, 4] });
    g.text(`chỗ trống trên một card ${GPU_GB} GB`, plot.px(12), plot.py(room) - 10, { size: 11, color: C.red });
    const end = 40 + 960 * seg(t, 1, 4.5);
    plot.line([[0, 0], [end, full(end * 1000)]], C.cyan, { width: 3 });
    plot.line([[0, 0], [end, packed(0, end * 1000)]], C.amber, { width: 3 });
    if (end > 990) { g.text('đủ sổ', plot.px(870), plot.py(full(870_000)) - 12, { size: 12, color: C.cyan, weight: 700, align: 'right' }); g.text('nén 32×', plot.px(990), plot.py(packed(0, 990_000)) - 13, { size: 12, color: C.amber, weight: 700, align: 'right' }); }
    g.circle(plot.px(state.ctxK), plot.py(full()), 5, C.cyan, { stroke: C.bg0 });
    g.circle(plot.px(state.ctxK), plot.py(packed(0)), 5, C.amber, { stroke: C.bg0 });
  },
  metrics: () => [
    { label: 'Đủ sổ', value: `${gb(full())} GB`, tone: 'cyan' },
    { label: 'Nén 32×', value: `${gb(packed(0))} GB`, tone: 'amber' },
    { label: 'Nén 64×', value: `${gb(packed(1))} GB`, tone: 'amber' },
  ],
  table: () => ({ caption: 'KV cache của Llama-3.1-8B, số 16 bit, một người dùng.', headers: ['Độ dài', 'Đủ sổ (GB)', ...CONFIGS.map(c => `${c.name} (GB)`)], rows: [32, 128, 256, 512, 1000].map(k => [`${vn(k, 0)} nghìn`, gb(full(k * 1000)), ...CONFIGS.map((_, i) => gb(packed(i, k * 1000)))]) }),
};

/** Bản đồ giống nhau giữa các lớp: ô đậm là giống, ô trắng là không liên quan. */
function likeness(f: Frame, rect: Rect, reveal: number) {
  const { g } = f, m = SITE.simMatrixSample, n = m.length;
  g.panel(rect.x, rect.y, rect.w, rect.h, 'Đặt sổ mục lục của hai tầng cạnh nhau', C.violet);
  const side = Math.min(rect.w - 74, rect.h - 92), cell = side / n, x0 = rect.x + (rect.w - side) / 2 + 14, y0 = rect.y + 44;
  m.forEach((row, i) => row.forEach((v, j) => {
    if ((i + j) / (2 * n) > reveal) return;
    g.ctx.fillStyle = ramp(Math.abs(v));
    g.ctx.fillRect(x0 + j * cell, y0 + i * cell, cell - 1, cell - 1);
  }));
  for (const k of [0, 4, 9, 13]) {
    g.text(String(2 * k + 1), x0 - 8, y0 + (k + 0.5) * cell, { size: 11, color: C.muted, align: 'right' });
    g.text(String(2 * k + 1), x0 + (k + 0.5) * cell, y0 + side + 12, { size: 11, color: C.muted, align: 'center' });
  }
  g.text('tầng thứ mấy, cả hai chiều', x0 + side, y0 + side + 30, { size: 11, color: C.muted, align: 'right' });
}
const RUNS = SITE.sweep.filter(run => run.ratio > 1);
const run28 = RUNS.find(run => run.ratio === 28)!, run45 = RUNS.at(-1)!;
const chapter2: Scene = {
  title: 'Không giống nhau, mà vẫn chung một nguồn',
  duration: 9,
  beats: () => [
    { at: 0, text: `Trang này tự đo trên Qwen2.5-1.5B. Mỗi ô so sổ mục lục của hai tầng khi đọc cùng một chữ: đậm là giống. Ngoài đường chéo gần như trắng, độ giống trung bình chỉ ${vn(crossLayerSimilarity, 2)}.` },
    { at: 3, text: `Vậy mà dồn 14 tầng vào một thẻ chung, nhẹ đi 28 lần, vẫn dựng lại được mục lục giống ${vn(run28.cosK, 2)}. Các tầng không giống nhau, chúng chỉ chung một nguồn.` },
    { at: 6, text: `Quyển nội dung khó hơn: ${vn(run28.cosV, 2)} ở cùng mức nén, còn ${vn(run45.cosV, 2)} khi nhẹ đi 45 lần. Nó có nhiều chuyện riêng hơn. Đây là thẻ đổi tính bằng SVD, chưa được chữa lành.` },
  ],
  formula: () => 'Độ giống = cosin giữa hai vector: 1 là cùng hướng, 0 là không liên quan.\nĐo trên 1.024 token WikiText-2; SVD khớp và chấm trên cùng đoạn ấy nên con số hơi lạc quan.',
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1.15, 1] : [1, 1.25], narrow);
    likeness(f, left, 0.2 + 0.8 * seg(t, 0, 2));
    g.panel(right.x, right.y, right.w, right.h, 'Dựng lại từ thẻ chung thì giống bản gốc mấy phần', C.amber);
    const plot = new Plot(g, right, [-0.5, RUNS.length - 0.5], [0.7, 1.02], { l: 44, r: 18, t: 42, b: 36 });
    plot.axes({ xTicks: RUNS.map((_, i) => i), yTicks: [0.7, 0.8, 0.9, 1], fx: i => `${vn(RUNS[i].ratio, RUNS[i].ratio % 1 ? 1 : 0)}×`, fy: v => vn(v, 1), xLabel: 'nhẹ đi mấy lần' });
    const show = (key: 'cosK' | 'cosV', color: string, name: string, from: number) => {
      const on = seg(t, from, from + 1.5), pts = RUNS.map((run, i) => [i, run[key]] as const);
      plot.line(pts, color, { width: 3, alpha: 0.2 + 0.8 * on });
      pts.forEach(([x, y]) => { g.circle(plot.px(x), plot.py(y), 5, color, { stroke: C.bg0, alpha: on }); g.text(vn(y, 2), plot.px(x), plot.py(y) + (key === 'cosK' ? -15 : 17), { size: 12, color, align: 'center', weight: 700, alpha: on }); });
      g.text(name, plot.px(3) + 14, plot.py(pts[3][1]) + (key === 'cosK' ? -36 : 38), { size: 12, color, weight: 700, align: 'right', alpha: on });
    };
    show('cosK', C.red, 'mục lục (key)', 2.5); show('cosV', C.lime, 'nội dung (value)', 5);
  },
  metrics: () => [
    { label: 'Hai tầng khác nhau', value: vn(crossLayerSimilarity, 2), tone: 'violet' },
    { label: 'Mục lục, nhẹ đi 28×', value: vn(run28.cosK, 2), tone: 'red' },
    { label: 'Nội dung, nhẹ đi 28×', value: vn(run28.cosV, 2), tone: 'lime' },
  ],
  table: () => ({ caption: 'Qwen2.5-1.5B-Instruct, 28 lớp, 1.024 token, SVD chưa huấn luyện.', headers: ['Mức nén', 'Số lớp mỗi khối', 'Cosin K', 'Cosin V'], rows: RUNS.map(run => [`${vn(run.ratio, 1)}×`, run.blockSize, vn(run.cosK, 3), vn(run.cosV, 3)]) }),
};

/** Từng cặp cột: gốc và đã nén. */
function pairs(f: Frame, rect: Rect, title: string, labels: string[], values: readonly (readonly number[])[], reveal: number, names: [string, string], digits: (v: number) => number, xLabel: string) {
  const { g } = f;
  g.panel(rect.x, rect.y, rect.w, rect.h, title, C.amber);
  const box = { x: rect.x + 10, y: rect.y + 78, w: rect.w - 20, h: rect.h - 126 }, slot = box.w / labels.length, bw = Math.min(34, slot * 0.36), max = Math.max(...values.flat());
  g.line([[box.x, box.y + box.h], [box.x + box.w, box.y + box.h]], C.edge, { width: 1 });
  labels.forEach((label, i) => {
    const mid = box.x + slot * (i + 0.5);
    values[i].forEach((v, k) => {
      const h = box.h * v / max * reveal, x = mid + (k ? 2 : -bw - 2), color = k ? C.amber : C.cyan;
      g.ctx.fillStyle = color; g.ctx.fillRect(x, box.y + box.h - h, bw, h);
      g.text(vn(v, digits(v)), x + bw / 2, box.y + box.h - h - 10, { size: 11.5, color: C.ink, align: 'center', weight: 650 });
    });
    g.text(label, mid, box.y + box.h + 15, { size: 11, color: C.muted, align: 'center' });
  });
  g.text(xLabel, box.x + box.w, box.y + box.h + 34, { size: 11, color: C.muted, align: 'right' });
  g.text(names[0], rect.x + 6, rect.y + 46, { size: 12, color: C.cyan, weight: 700 });
  g.text(names[1], rect.x + 22 + g.measure(names[0], 12, 700), rect.y + 46, { size: 12, color: C.amber, weight: 700 });
}
const LEVELS = ['20× (cũ)', '27×', '47×', '74×'];
const mean = (k: number) => LONGBENCH.reduce((s, row) => s + row.kept[k], 0) / LONGBENCH.length;
const kilo = SPEED.map(row => `${Math.round(row.tokens / 1024)}K`);
const chapter3: Scene = {
  title: 'Nhẹ đi 27 lần thì mất gì?',
  duration: 9,
  beats: () => [
    { at: 0, text: `Bài thi đọc hiểu dài LongBench. Nhẹ đi 27 lần, ba mô hình giữ trung bình ${vn(mean(1), 1)}% điểm; 47 lần còn ${vn(mean(2), 1)}%. Cách cũ tốt nhất đạt ${vn(mean(0), 1)}% ở 20 lần. Qwen tụt nhanh hơn hai mô hình kia.` },
    { at: 3, text: 'Cái giá ở khung bên phải. Mỗi chữ mới, máy phải dựng lại cả quyển mục lục, nên viết chậm đi 1,6 tới 2,3 lần. Văn bản càng dài càng thấy rõ.' },
    { at: 6, text: 'Bấm các nút để xem ba mặt khác nhau: viết chậm hơn, nhẹ bộ nhớ hơn, và kém đi khi phải lục nhiều tài liệu cùng lúc.' },
  ],
  formula: () => `Trung bình ba mô hình: ${LEVELS.map((l, k) => `${l} ${vn(mean(k), 1)}%`).join('  ·  ')}\nViết chậm hơn, trung vị của Bảng 4: ${vn(estimatedSlowdown(27), 1)} lần`,
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1, 1.05], narrow);
    g.panel(left.x, left.y, left.w, left.h, 'Còn giữ mấy phần trăm điểm LongBench', C.violet);
    const plot = new Plot(g, left, [-0.35, 3.35], [88, 101], { l: 48, r: 14, t: 42, b: 36 }), show = 0.3 + 0.7 * seg(t, 0, 2);
    plot.axes({ xTicks: [0, 1, 2, 3], yTicks: [88, 92, 96, 100], fx: i => LEVELS[i], fy: v => `${v}%`, xLabel: 'kho nhẹ đi mấy lần' });
    plot.line([[0.5, 88], [0.5, 101]], C.edge, { width: 1, dash: [4, 4] });
    [C.cyan, C.lime, C.red].forEach((color, m) => {
      const { model, kept } = LONGBENCH[m];
      plot.line([1, 2, 3].map(k => [k, kept[k]] as const), color, { width: 3, alpha: show });
      kept.forEach((v, k) => g.circle(plot.px(k), plot.py(v), 5, color, { stroke: C.bg0, alpha: show }));
      g.text(model, plot.px(0.62), plot.py(92.6) + m * 19, { size: 12, color, weight: 700 });
    });
    if (state.cost === 'search') {
      g.panel(right.x, right.y, right.w, right.h, 'Lục nhiều tài liệu: mất mấy điểm chính xác', C.red);
      const box = { x: right.x + 10, y: right.y + 74, w: right.w - 20, h: right.h - 120 }, slot = box.w / SEARCH.length, bw = Math.min(34, slot * 0.32);
      g.text('nén 32×', right.x + 6, right.y + 46, { size: 12, color: C.amber, weight: 700 }); g.text('nén 64×', right.x + 86, right.y + 46, { size: 12, color: C.red, weight: 700 });
      g.line([[box.x, box.y], [box.x + box.w, box.y]], C.ink, { width: 1.2 });
      SEARCH.forEach((row, i) => { const mid = box.x + slot * (i + 0.5); row.change.forEach((v, k) => { const h = box.h * -v / 9, x = mid + (k ? 2 : -bw - 2); g.ctx.fillStyle = k ? C.red : C.amber; g.ctx.fillRect(x, box.y, bw, h); g.text(vn(v, 1), x + bw / 2, box.y + h + 11, { size: 11.5, color: C.ink, align: 'center', weight: 650 }); }); row.model.split(narrow ? ' ' : '|').forEach((part, line) => g.text(part, mid, right.y + right.h - (narrow ? 30 : 14) + line * 14, { size: 11, color: C.muted, align: 'center' })); });
    } else if (state.cost === 'gb') pairs(f, right, 'Bộ nhớ lúc đọc đề (GB)', kilo, SPEED.map(row => row.gb), 1, ['đủ sổ', 'nén 32×'], v => (v < 10 ? 1 : 0), 'văn bản dài mấy chữ');
    else pairs(f, right, 'Viết một chữ mất mấy phần nghìn giây', kilo, SPEED.map(row => row.ms), 0.3 + 0.7 * seg(t, 2.5, 5), ['đủ sổ', 'nén 32×'], () => 0, 'văn bản dài mấy chữ');
  },
  metrics: () => [
    { label: 'Nhẹ đi 27 lần', value: `${vn(mean(1), 1)}%`, tone: 'lime' },
    { label: 'Nhẹ đi 47 lần', value: `${vn(mean(2), 1)}%`, tone: 'lime' },
    { label: 'Viết chậm hơn', value: '1,6 tới 2,3 lần', tone: 'red' },
  ],
  table: () => ({ caption: 'Bảng 4 của bài báo: PiedPiperKV-32 trên Llama-3.1-8B. Ở 524.288 token bản gốc phải dùng hai GPU.', headers: ['Số token', 'ms mỗi chữ, đủ sổ', 'ms mỗi chữ, nén', 'Chậm hơn', 'GB, đủ sổ', 'GB, nén'], rows: SPEED.map(row => [vn(row.tokens, 0), row.ms[0], row.ms[1], `${vn(row.ms[1] / row.ms[0], 1)}×`, vn(row.gb[0], row.gb[0] < 10 ? 1 : 0), vn(row.gb[1], row.gb[1] < 10 ? 1 : 0)]) }),
};

export const initKvCompressionLab = () => glassLab('kv-compression', [chapter1, chapter2, chapter3], lab => {
  lab.range('ctx', v => `${vn(v, 0)} nghìn chữ`, v => { state.ctxK = v; });
  lab.on('[data-cost]', 'click', el => {
    state.cost = el.dataset.cost as typeof state.cost;
    lab.root.querySelectorAll<HTMLElement>('[data-cost]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    lab.invalidate();
  });
});
