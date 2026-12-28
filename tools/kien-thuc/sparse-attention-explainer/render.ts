// Sparse attention lab: real attention maps and rows of Qwen2.5-0.5B (where the mass actually goes: attention sink,
// recent tokens, a few far spikes), fixed patterns (local window, sink + local), QSA's block selection step by step on
// a 32-token code example, and the measured coverage of each pattern by budget and by layer.
import { glassLab, type Frame, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, seg, split, vn, type Rect } from '../../_shared/glass-lab/gfx';
import { barChart, categoryChart } from '../../_shared/glass-lab/views';
import { BLOCK, BLOCKS, REAL, TOKENS, allowed, completeBlocks, coverage, indexerScores, tokenText, topBlocks, weights } from './model';

export const explainerKind = 'educational-simulation';

const state = { pic: 2, window: 64, budget: 64, toyBudget: 2 };
const pct = (v: number, d = 0) => `${vn(v * 100, d)}%`;
const pic = () => REAL.pictures[state.pic];
const O = REAL.overall;

// ---------- Chapter 1: a real attention map ----------
function heat(f: Frame, rect: Rect, map: number[][], reveal: number) {
  const { g } = f, n = map.length, s = Math.min(rect.w - 60, rect.h - 70), cell = s / n, ox = rect.x + (rect.w - s) / 2, oy = rect.y + 44;
  const peak = Math.max(...map.flat().filter((_, i) => i % (n + 1) !== 0)) || 1;
  const rows = Math.ceil(n * reveal);
  for (let i = 0; i < rows; i++) for (let j = 0; j <= i; j++) {
    const v = Math.min(1, Math.sqrt(map[i][j] / peak));
    g.ctx.fillStyle = `rgba(${Math.round(80 + 175 * v)},${Math.round(60 + 150 * v)},${Math.round(255 - 120 * v)},${0.08 + 0.92 * v})`;
    g.ctx.fillRect(ox + j * cell, oy + i * cell, cell + 0.4, cell + 0.4);
  }
  g.ctx.strokeStyle = alpha(C.ink, 0.18); g.ctx.strokeRect(ox, oy, s, s);
  g.text('chữ được nhìn, từ đầu tới cuối', ox + s, oy + s + 16, { size: 11, color: C.muted, align: 'right' });
  g.text('chữ hỏi', ox - 6, oy + 8, { size: 11, color: C.muted, align: 'right' });
  return { ox, oy, s };
}
const chapter1: Scene = {
  title: 'Máy thật nhìn vào đâu?',
  duration: 10,
  beats: () => [
    { at: 0, text: `Bản đồ chú ý thật của một mô hình khi đọc ${vn(REAL.seq)} chữ, lớp ${pic().layer + 1}. Mỗi hàng là một chữ đang hỏi, mỗi cột là một chữ được nhìn. Càng đậm là càng nhìn nhiều.` },
    { at: 3, text: 'Cách thường làm là tính hết mọi ô. Bài 1.024 chữ có 525 nghìn ô. Bài dài gấp 128 lần thì có 8,6 tỉ ô, nhiều hơn 16 nghìn lần.' },
    { at: 6, text: 'Nhưng chú ý không trải đều. Có một cột đậm ở chữ đầu tiên, một dải đậm sát đường chéo là các chữ ngay bên cạnh, và vài đốm lẻ ở xa. Phần còn lại gần như trắng.' },
    { at: 8.5, text: 'Vậy chỉ cần tính những ô có khả năng đậm. Khó ở chỗ: làm sao biết ô nào đậm khi chưa tính?' },
  ],
  formula: 'dense: T·(T+1)/2 tích vô hướng mỗi head     sparse: T·B (B = ngân sách token mỗi query)',
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1.2, 1] : [1.3, 1], narrow);
    g.panel(left.x, left.y, left.w, left.h, `Lớp ${pic().layer + 1}, head ${pic().head + 1}, đo thật`, C.violet);
    heat(f, left, pic().map, seg(t, 0, 3));
    const lens = [1024, 8192, 32768, 131072];
    barChart(f, right, 'Số ô phải tính khi bài dài ra (mỗi vạch gấp 10)', lens.map(n => (n >= 1024 ? `${n / 1024}K` : String(n))), lens.map(n => Math.log10(n * (n + 1) / 2)), { max: 11, reveal: seg(t, 3, 6), format: v => (10 ** v >= 1e9 ? `${vn(10 ** v / 1e9, 1)} tỉ` : `${vn(10 ** v / 1e6, 1)} tr`), color: C.red, accent: C.red });
  },
  metrics: () => [{ label: 'Số chữ', value: vn(REAL.seq, 0), tone: 'violet' }, { label: 'Lớp × head', value: `${REAL.layers} × ${REAL.heads}`, tone: 'cyan' }],
};

// ---------- Chapter 2: one real query row ----------
function rowView(f: Frame, rect: Rect, row: number[], keep: ((j: number) => boolean) | null, title: string, reveal = 1) {
  const { g } = f;
  g.panel(rect.x, rect.y, rect.w, rect.h, title, C.cyan);
  const plot = new Plot(g, rect, [0, row.length], [0, 1], { l: 16, r: 14, t: 40, b: 30 });
  plot.axes({ xTicks: [0, 256, 512, 768, 1023], yTicks: [], xLabel: 'chữ thứ mấy trong bài', fx: v => String(Math.round(v)) });
  const peak = Math.max(...row), n = Math.floor(row.length * reveal), w = plot.box.w / row.length;
  if (keep) for (let j = 0; j < row.length; j += REAL.block) if (keep(j)) { g.ctx.fillStyle = alpha(C.lime, 0.16); g.ctx.fillRect(plot.px(j), plot.box.y, w * REAL.block, plot.box.h); }
  for (let j = 0; j < n; j++) {
    const h = Math.sqrt(row[j] / peak) * plot.box.h;
    g.ctx.fillStyle = keep && !keep(j) ? alpha(C.red, 0.85) : C.cyan;
    g.ctx.fillRect(plot.px(j), plot.box.y + plot.box.h - h, Math.max(1, w), h);
  }
  return plot;
}
const chapter2: Scene = {
  title: 'Chữ cuối cùng nhìn lại những chữ nào?',
  duration: 11,
  beats: () => {
    const row = pic().row, top = [...row.keys()].sort((a, b) => row[b] - row[a]).slice(0, 4);
    return [
      { at: 0, text: `Lấy riêng hàng cuối của bản đồ, lớp ${pic().layer + 1}. Mỗi vạch là một chữ được nhìn. Chiều cao đã lấy căn bậc hai để vạch nhỏ cũng hiện ra.` },
      { at: 3, text: `Bốn chữ được nhìn nhiều nhất: ${top.map(j => `“${tokenText(j)}” ở vị trí ${j} (${pct(row[j], 1)})`).join(', ')}.` },
      { at: 6, text: `Chữ đầu bài nhận ${pct(row[0], 1)}. Mỗi chữ phải chia đủ 100% chú ý, nên phần thừa hay bị dồn vào chữ đầu, như vứt giấy vào thùng. Các lớp giữa hay làm thế; lớp đầu nhìn chữ bên cạnh, lớp cuối nhìn tản mát hơn.` },
      { at: 9, text: 'Bấm các nút bên dưới để xem lớp khác. Mỗi nơi nhìn một kiểu, không có mẫu nào đúng cho tất cả.' },
    ];
  },
  formula: () => { const row = pic().row; return `token đầu (sink): ${pct(row[0], 1)}   ·   64 token gần nhất: ${pct(row.slice(-64).reduce((s, v) => s + v, 0), 1)}   ·   phần còn lại: ${pct(1 - row[0] - row.slice(-64).reduce((s, v) => s + v, 0), 1)}`; },
  render(f) {
    const { t } = f;
    rowView(f, f.safe, pic().row, null, `Chữ cuối cùng nhìn đâu, lớp ${pic().layer + 1}, head ${pic().head + 1}`, seg(t, 0, 3));
  },
  metrics: () => { const row = pic().row; return [{ label: 'Chữ đầu bài', value: pct(row[0], 1), tone: 'violet' }, { label: '64 chữ gần nhất', value: pct(row.slice(-64).reduce((s, v) => s + v, 0), 1), tone: 'cyan' }]; },
};

// ---------- Chapter 3: fixed patterns ----------
const chapter3: Scene = {
  title: 'Chỉ nhìn gần, và nhìn gần cộng chữ đầu',
  duration: 10,
  beats: () => [
    { at: 0, text: `Mẹo thứ nhất: chỉ đọc ${state.window} chữ gần nhất. Tính trung bình cả mô hình, giữ được ${pct(O[`local${state.window}`])} phần chú ý.` },
    { at: 3.5, text: `Mẹo thứ hai: bớt 4 chữ gần, lấy 4 chữ đầu bài. Vẫn đọc ${state.window} chữ mà giữ được ${pct(O[`sink${state.window}`])}. Đây là cách của StreamingLLM.` },
    { at: 6.5, text: 'Phần còn thiếu nằm ở các chữ xa mà có liên quan: một cái tên được nhắc lại, một định nghĩa phía trước. Hai mẹo này không biết chúng ở đâu. Phải nhìn vào nội dung.' },
  ],
  formula: () => `độ phủ = Σ_{j ∈ tập đọc} A[i, j]   (A: softmax dense)     cửa sổ ${state.window}: ${pct(O[`local${state.window}`], 1)}  ·  sink + cửa sổ: ${pct(O[`sink${state.window}`], 1)}`,
  render(f) {
    const { t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.5, 1], narrow);
    const W = state.window, q = REAL.seq - 1;
    const keep = t < 3.5 ? (j: number) => j > q - W : (j: number) => j > q - (W - REAL.sink) || j < REAL.sink;
    rowView(f, left, pic().row, keep, `Vùng xanh là chữ được đọc (${t < 3.5 ? `${W} chữ gần nhất` : `4 chữ đầu và ${W - 4} chữ gần`})`);
    categoryChart(f, right, 'Giữ được bao nhiêu phần chú ý', REAL.windows.map(String), [
      { label: 'chữ gần', values: REAL.windows.map(w => O[`local${w}`]), color: C.red, format: v => pct(v) },
      { label: 'chữ đầu + chữ gần', values: REAL.windows.map(w => O[`sink${w}`]), color: C.amber, format: v => pct(v) },
    ], [0, 1], REAL.windows.indexOf(W), seg(t, 1, 6), v => pct(v), 'được đọc mấy chữ');
  },
  metrics: () => [{ label: 'Chỉ chữ gần', value: pct(O[`local${state.window}`], 1), tone: 'red' }, { label: 'Thêm 4 chữ đầu', value: pct(O[`sink${state.window}`], 1), tone: 'amber' }],
};

// ---------- Chapter 4: QSA step by step on 32 code tokens ----------
const Q = TOKENS.length - 1;
function toyStrip(f: Frame, rect: Rect, t: number) {
  const { g } = f, scores = indexerScores(Q), blocks = topBlocks(Q, state.toyBudget), keep = allowed('qsa', Q, state.toyBudget), w = weights(Q, keep);
  if (f.narrow) return toyRows(f, rect, t, scores, blocks, keep, w);
  const cw = (rect.w - 30) / TOKENS.length, y0 = rect.y + 54, ox = rect.x + 15, k = Math.min(1.9, Math.max(1, (rect.h - 176) / 118)); // kéo giãn cho đầy khung
  const s1 = seg(t, 2, 4), s2 = seg(t, 4.5, 6.5), s3 = seg(t, 7, 9);
  const maxScore = Math.max(...scores.map(s => s ?? 0)) || 1;
  for (let b = 0; b < BLOCKS; b++) {
    const x = ox + b * BLOCK * cw, picked = blocks.includes(b), complete = b < completeBlocks(Q);
    g.ctx.strokeStyle = alpha(picked && s2 > 0 ? C.lime : C.white, 0.25 + 0.5 * (picked ? s2 : 0)); g.ctx.lineWidth = picked ? 2 : 1;
    g.ctx.strokeRect(x + 1, y0 - 4, BLOCK * cw - 2, 40);
    if (complete && scores[b] !== null) {
      const h = 50 * k * (scores[b]! / maxScore) * s1;
      g.ctx.fillStyle = alpha(picked ? C.lime : C.violet, 0.8); g.ctx.fillRect(x + BLOCK * cw * 0.25, y0 + 60 + 50 * k - h, BLOCK * cw * 0.5, h);
      g.text(vn(scores[b]!, 1), x + BLOCK * cw / 2, y0 + 72 + 50 * k, { size: 10, color: C.muted, align: 'center', alpha: s1 });
    }
  }
  const top = Math.max(...w) || 1;
  TOKENS.forEach((tok, j) => {
    const x = ox + j * cw + cw / 2, on = keep.includes(j);
    g.text(tok.text, x, y0 + 16, { size: Math.min(12, cw * 0.8), color: on || s2 === 0 ? C.ink : C.faint, align: 'center', mono: true });
    const h = 60 * k * (w[j] / top) * s3;
    g.ctx.fillStyle = C.amber; g.ctx.fillRect(x - cw * 0.3, y0 + 104 + 116 * k - h, cw * 0.6, h);
  });
  g.text('điểm trợ lý chấm cho từng thẻ', ox, y0 + 58, { size: 11, color: C.violet, alpha: s1 });
  g.text('phần chú ý sau khi mở các thẻ đã chọn', ox, y0 + 100 + 50 * k, { size: 11, color: C.amber, alpha: s3 });
  g.text(`chữ đang hỏi: “${TOKENS[Q].text}”`, ox + rect.w - 30, y0 - 18, { size: 11.5, color: C.ink, align: 'right' });
}
/** Màn hẹp: bốn hàng, mỗi hàng hai thẻ; điểm của thẻ ở trên, cột chú ý nằm ngay dưới từng chữ. */
function toyRows(f: Frame, rect: Rect, t: number, scores: ReturnType<typeof indexerScores>, blocks: readonly number[], keep: readonly number[], w: readonly number[]) {
  const { g } = f, s1 = seg(t, 2, 4), s2 = seg(t, 4.5, 6.5), s3 = seg(t, 7, 9), rows = BLOCKS / 2, gap = 10, top = Math.max(...w) || 1, best = Math.max(...scores.map((s) => s ?? 0)) || 1;
  const card = (rect.w - gap) / 2, y0 = rect.y + 62, row = (rect.h - 70) / rows, cw = card / BLOCK, bar = Math.max(8, row - 66);
  g.text(`chữ đang hỏi: “${TOKENS[Q].text}”`, rect.x + rect.w - 4, rect.y + 13, { size: 11, color: C.ink, align: 'right' });
  g.text('điểm trợ lý chấm, viền xanh là thẻ được mở', rect.x + 4, rect.y + 42, { size: 11, color: C.violet, alpha: Math.max(0.3, s1) });
  for (let b = 0; b < BLOCKS; b++) {
    const x = rect.x + (b % 2) * (card + gap), y = y0 + Math.floor(b / 2) * row, picked = blocks.includes(b), score = scores[b];
    if (b < completeBlocks(Q) && score !== null) { g.ctx.fillStyle = alpha(picked ? C.lime : C.violet, 0.8); g.ctx.fillRect(x + 34, y + 3, (card - 40) * (score / best) * s1, 8); g.text(vn(score, 1), x + 28, y + 7, { size: 10, color: C.muted, align: 'right', alpha: s1 }); }
    g.ctx.strokeStyle = alpha(picked && s2 > 0 ? C.lime : C.white, 0.25 + 0.6 * (picked ? s2 : 0)); g.ctx.lineWidth = picked ? 2 : 1; g.ctx.strokeRect(x + 1, y + 18, card - 2, 28);
    for (let i = 0; i < BLOCK; i++) {
      const j = b * BLOCK + i, token = TOKENS[j]; if (!token) continue;
      const open = keep.includes(j), cx = x + cw * (i + 0.5), h = bar * (w[j] / top) * s3;
      g.text(token.text, cx, y + 32, { size: 11, color: open || s2 === 0 ? C.ink : alpha(C.muted, 0.45), align: 'center', max: cw - 2 });
      g.ctx.fillStyle = C.amber; g.ctx.fillRect(cx - cw * 0.3, y + 50, cw * 0.6, h);
    }
  }
}
const chapter4: Scene = {
  title: 'Trợ lý chấm thẻ trước, rồi mới đọc kỹ',
  duration: 11,
  beats: () => [
    { at: 0, text: 'Một đoạn mã 32 chữ, gom cứ 4 chữ thành một thẻ. Đây là cách làm của Qwen Sparse Attention, thu nhỏ lại cho dễ nhìn.' },
    { at: 2, text: 'Trợ lý chấm điểm từng thẻ bằng số trung bình của 4 chữ bên trong. Nhanh, vì số thẻ ít hơn số chữ 4 lần.' },
    { at: 4.5, text: `Giữ ${state.toyBudget} thẻ điểm cao nhất (khung xanh), cộng thẻ đang viết dở. Chữ nằm ngoài các thẻ ấy bị bỏ qua hẳn.` },
    { at: 7, text: `Đọc kỹ các chữ trong thẻ đã mở (cột vàng). Giữ được ${pct(coverage('qsa', Q, state.toyBudget))} phần chú ý so với khi đọc hết. Kéo thanh bên dưới để mở nhiều thẻ hơn.` },
  ],
  formula: 'điểm(b) = Σ_h ReLU(q_hᴵ · k̄_b),   k̄_b = trung bình 4 key của block b,   tập đọc = top-k block ∪ block hiện tại',
  render(f) {
    const { t } = f;
    f.g.panel(f.safe.x, f.safe.y, f.safe.w, f.safe.h, 'Ví dụ 32 chữ, số dựng sẵn', C.lime);
    toyStrip(f, f.safe, t);
  },
  metrics: () => [{ label: 'Số thẻ mở', value: `${state.toyBudget} / ${completeBlocks(Q)}`, tone: 'lime' }, { label: 'Giữ được', value: pct(coverage('qsa', Q, state.toyBudget)), tone: 'amber' }],
};

// ---------- Chapter 5: measured coverage by budget and layer ----------
const chapter5: Scene = {
  title: 'Cách nào giữ được nhiều nhất?',
  duration: 12,
  beats: () => {
    const B = state.budget;
    return [
      { at: 0, text: `Quay lại mô hình thật, mỗi chữ được đọc ${B} chữ. Lần này có thêm trợ lý chấm thẻ, nhưng là trợ lý chưa được dạy, chỉ so số trung bình.` },
      { at: 3, text: `Trợ lý giữ được ${pct(O[`index${B}`])}. Mẹo “chữ đầu và chữ gần” giữ ${pct(O[`sink${B}`])}. Người chọn hoàn hảo, biết trước đáp án, giữ ${pct(O[`oracle${B}`])}.` },
      { at: 6.5, text: `Được đọc 256 chữ thì trợ lý lên ${pct(O.index256)}, sát người hoàn hảo. Bài càng dài, 256 chữ càng là phần nhỏ, nên trợ lý giỏi hay dở càng quan trọng. Vì thế các mô hình mới dạy trợ lý cùng lúc với mô hình.` },
      { at: 9.5, text: 'Nhìn từng lớp: hai lớp cuối khó bỏ bớt nhất vì chúng nhìn tản mát. Các lớp giữa dễ nhất, vì phần lớn chú ý dồn vào chữ đầu bài.' },
    ];
  },
  formula: () => `ngân sách ${state.budget}: theo nội dung ${pct(O[`index${state.budget}`], 1)}  ·  giới hạn trên ${pct(O[`oracle${state.budget}`], 1)}  ·  sink + cửa sổ ${pct(O[`sink${state.budget}`], 1)}`,
  render(f) {
    const { t, narrow } = f;
    const [left, right] = split(f.safe, [1, 1.3], narrow);
    categoryChart(f, left, 'Giữ được bao nhiêu, theo số chữ được đọc', REAL.budgets.map(String), [
      { label: 'chữ đầu + chữ gần', values: REAL.budgets.map(b => O[`sink${b}`]), color: C.amber, format: v => pct(v) },
      { label: 'trợ lý chấm thẻ', values: REAL.budgets.map(b => O[`index${b}`]), color: C.lime, format: v => pct(v) },
      { label: 'chọn hoàn hảo', values: REAL.budgets.map(b => O[`oracle${b}`]), color: C.white, format: v => pct(v) },
    ], [0.4, 1], REAL.budgets.indexOf(state.budget), seg(t, 1, 6), v => pct(v), 'được đọc mấy chữ');
    const layers = REAL.perLayer.map((_, i) => String(i + 1));
    categoryChart(f, right, 'Từng lớp, được đọc 64 chữ', layers.map((l, i) => (i % 4 === 0 || i === layers.length - 1 ? l : '')), [
      { label: 'chữ gần', values: REAL.perLayer.map(l => l.local64), color: C.red, format: v => pct(v) },
      { label: 'chữ đầu + chữ gần', values: REAL.perLayer.map(l => l.sink64), color: C.amber, format: v => pct(v) },
      { label: 'trợ lý chấm thẻ', values: REAL.perLayer.map(l => l.index64), color: C.lime, format: v => pct(v) },
    ], [0, 1], null, seg(t, 9.5, 11.5), v => pct(v), 'lớp');
  },
  metrics: () => [{ label: 'Trợ lý chấm thẻ', value: pct(O[`index${state.budget}`], 1), tone: 'lime' }, { label: 'Chọn hoàn hảo', value: pct(O[`oracle${state.budget}`], 1), tone: 'violet' }],
  table: () => ({ headers: ['Lớp', 'Chữ gần, 64', 'Chữ đầu + chữ gần, 64', 'Trợ lý, 64', 'Hoàn hảo, 64', 'Trợ lý, 256'], rows: REAL.perLayer.map((l, i) => [i + 1, pct(l.local64, 1), pct(l.sink64, 1), pct(l.index64, 1), pct(l.oracle64, 1), pct(l.index256, 1)]), caption: 'Trung bình 14 head và 512 chữ hỏi ở nửa sau của bài.' }),
};

export const initSparseAttentionLab = () => glassLab('sparse-attention', [chapter1, chapter2, chapter3, chapter4, chapter5], lab => {
  lab.on('[data-pic]', 'click', el => { state.pic = Number(el.dataset.pic); document.querySelectorAll<HTMLElement>('[data-pic]').forEach(b => b.setAttribute('aria-pressed', String(b === el))); lab.invalidate(); });
  lab.range('window', v => `${REAL.windows[v]} chữ`, v => { state.window = REAL.windows[v]; lab.invalidate(); });
  lab.range('budget', v => `${REAL.budgets[v]} chữ`, v => { state.budget = REAL.budgets[v]; lab.invalidate(); });
  lab.range('toy', v => `${v} thẻ`, v => { state.toyBudget = v; lab.invalidate(); });
});
