// Phần “Số đo thật”: phát lại lần chạy Qwen2.5-1.5B-Instruct trên GPU NVIDIA L4, tự viết JSON và chấm phiếu kiểu Jev.
import { glassLab, type Frame, type Scene } from '../../_shared/glass-lab/engine';
import { C, alpha, clamp, seg, split, vn } from '../../_shared/glass-lab/gfx';
import { FIELDS, FIELD_LABEL, JEV, answerTokens, invalidReason, kvBytes, parallelJson, type Doc } from './model';

export const explainerKind = 'measured-replay';

const state = { doc: 0, field: 0 };
let currentT = 0;
const doc = (): Doc => JEV.docs[state.doc];
const fieldColor = (k: number) => [C.amber, C.lime, C.cyan][k];
/** Show a token with its spaces visible: ‹␣true›. */
const tk = (t: string) => `‹${t.replace(/ /g, '␣')}›`;
const arValue = (d: Doc, field: string) => (d.autoregressive.text.match(new RegExp(`"${field}":\\s*"?([A-Za-z_0-9]+)`))?.[1] ?? '').toLowerCase();

/** Wrap text into lines that fit `width` at font `size`. */
function wrap(f: Frame, text: string, width: number, size: number) {
  const words = text.split(/\s+/), lines: string[] = [];
  let line = '';
  for (const w of words) { const next = line ? `${line} ${w}` : w; if (f.g.measure(next, size) > width && line) { lines.push(line); line = w; } else line = next; }
  if (line) lines.push(line);
  return lines;
}
function paragraph(f: Frame, text: string, x: number, y: number, width: number, size = 12.5, color: string = C.ink, maxLines = 99) {
  const lines = wrap(f, text, width, size).slice(0, maxLines);
  lines.forEach((l, i) => f.g.text(l, x, y + i * size * 1.45, { size, color }));
  return y + lines.length * size * 1.45;
}
function box(f: Frame, x: number, y: number, w: number, h: number, title: string, sub: string, color: string) {
  const { g } = f;
  g.ctx.save(); g.ctx.fillStyle = alpha(color, 0.12); g.ctx.strokeStyle = alpha(color, 0.7); g.ctx.lineWidth = 1.4;
  g.ctx.beginPath(); g.ctx.roundRect(x, y, w, h, 10); g.ctx.fill(); g.ctx.stroke(); g.ctx.restore();
  g.text(title, x + w / 2, y + h / 2 - (sub ? 7 : 0), { size: 13, color: C.ink, align: 'center', weight: 650 });
  if (sub) g.text(sub, x + w / 2, y + h / 2 + 10, { size: 11, color: C.muted, align: 'center' });
}

// ---------- Chapter 1: autoregressive ----------
const chapter1: Scene = {
  title: 'Tự viết cả tờ phiếu, từng mảnh một',
  tall: 770,
  duration: 14,
  beats: () => [
    { at: 0, text: 'Bên trái là lá thư thật đã đưa cho máy (bằng tiếng Anh) và mẫu phiếu ba câu hỏi. Máy phải viết câu trả lời từng mảnh một.' },
    { at: 2, text: 'Mỗi mảnh là một lượt chạy qua cả 28 tầng, và lượt sau phải chờ lượt trước.' },
    { at: 8, text: `Dấu ngoặc, dấu hai chấm và tên câu hỏi cũng tốn lượt: ${doc().autoregressive.forwardPasses} lượt cho ba câu trả lời.` },
    { at: 11.5, text: doc().autoregressive.valid ? 'Lần này máy tính đọc được tờ phiếu, nhưng không có gì bảo đảm lần sau cũng vậy.' : `Tờ phiếu này hỏng: ${invalidReason(doc())}. Máy đã bắt chước mẫu phiếu, nơi các lựa chọn được ghi không có ngoặc.` },
  ],
  formula: () => `${doc().autoregressive.forwardPasses} lượt nối nhau: lượt đầu ${vn(doc().autoregressive.ttft * 1000, 0)} ms, mỗi lượt sau ${vn(doc().autoregressive.perToken * 1000, 1)} ms, tổng ${vn(doc().autoregressive.seconds, 2)} giây (${JEV.device}, ${JEV.model.split('/')[1]})`,
  render(f) {
    const { g, t, narrow } = f; currentT = t;
    const d = doc();
    const [left, right] = split(f.safe, narrow ? [1, 1.52] : [1, 1.4], narrow);
    g.panel(left.x, left.y, left.w, left.h, `Lá thư: ${d.title}`, C.violet);
    let y = paragraph(f, d.text, left.x + 16, left.y + 52, left.w - 32, narrow ? 11.5 : 12.5, C.ink);
    g.text('Mẫu phiếu', left.x + 16, y + 18, { size: 11, color: C.muted, weight: 650 });
    paragraph(f, JEV.schemaText, left.x + 16, y + 38, left.w - 32, 11.5, C.amber, 4);
    // Right: token stream.
    g.panel(right.x, right.y, right.w, right.h, 'Máy viết ra: mỗi ô một lượt, ô tím là câu trả lời', C.amber);
    const tokens = d.autoregressive.tokens, shown = Math.floor(seg(t, 2, 11) * tokens.length);
    const cell = { w: narrow ? 64 : 88, h: narrow ? 34 : 46 }, answers = answerTokens(d), cols = Math.max(1, Math.floor((right.w - 32) / (cell.w + 8)));
    tokens.slice(0, shown).forEach((tok, i) => {
      const x = right.x + 16 + (i % cols) * (cell.w + 8), yy = right.y + 54 + Math.floor(i / cols) * (cell.h + 10);
      const structural = !answers[i];
      g.ctx.save(); g.ctx.fillStyle = alpha(structural ? C.white : C.violet, structural ? 0.04 : 0.24); g.ctx.strokeStyle = alpha(structural ? C.white : C.violet, structural ? 0.25 : 0.8);
      g.ctx.beginPath(); g.ctx.roundRect(x, yy, cell.w, cell.h, 7); g.ctx.fill(); g.ctx.stroke(); g.ctx.restore();
      g.text(JSON.stringify(tok).slice(1, -1).replace(/\\"/g, '"') || '␣', x + cell.w / 2, yy + cell.h / 2, { size: 12, color: structural ? C.muted : C.ink, align: 'center', mono: true });
      g.text(String(i + 1), x + 4, yy + 8, { size: 8.5, color: C.muted });
    });
    const rows = Math.ceil(tokens.length / cols), by = right.y + 54 + rows * (cell.h + 10) + 14;
    if (t > 11.5) {
      g.text('{' + d.autoregressive.text.slice(1), right.x + 16, by + (narrow ? 6 : 0), { size: 12.5, color: C.ink, mono: true });
      g.tag(d.autoregressive.valid ? 'đọc được' : 'hỏng, máy tính không đọc được', right.x + 16, by + (narrow ? 42 : 30), d.autoregressive.valid ? C.lime : C.red, 'left');
    }
  },
  metrics: () => { const a = doc().autoregressive; const n = Math.floor(seg(currentT, 2, 11) * a.tokens.length); return [{ label: 'Số lượt', value: `${Math.max(n, currentT > 2 ? 1 : 0)} / ${a.forwardPasses}`, tone: 'amber' }, { label: 'Thời gian', value: `${vn(a.seconds, 2)} giây`, tone: 'violet' }, { label: 'Tờ phiếu', value: a.valid ? 'đọc được' : 'hỏng', tone: a.valid ? 'lime' : 'red' }]; },
  table: () => ({ headers: ['Lá thư', 'Số mảnh', 'Số lượt', 'Thời gian', 'Đọc được', 'Máy viết ra'], rows: JEV.docs.map(d => [d.title, d.autoregressive.tokens.length, d.autoregressive.forwardPasses, `${vn(d.autoregressive.seconds, 2)} s`, d.autoregressive.valid ? 'có' : 'không', d.autoregressive.text]) }),
};

// ---------- Chapter 2: one prefill into the KV cache ----------
const chapter2: Scene = {
  title: 'Đọc lá thư đúng một lượt',
  duration: 11,
  beats: () => [
    { at: 0, text: `Lá thư và mẫu phiếu dài ${doc().parallel.promptTokens} mảnh. Thay vì viết ngay, máy đọc trọn phần này một lượt. Tiếng Anh gọi là prefill.` },
    { at: 2, text: 'Khi đọc, mọi mảnh cùng đi lên một lúc, hết tầng này tới tầng khác. Nhờ vậy đọc 196 mảnh cũng chỉ lâu bằng viết một mảnh.' },
    { at: 5, text: `Tầng nào cũng ghi nhớ về từng mảnh. Chồng ghi nhớ ấy (KV cache) nặng ${vn(kvBytes(doc().parallel.promptTokens) / 1e6, 1)} MB.` },
    { at: 8, text: `Cả ba câu hỏi dùng chung chồng ghi nhớ này, không phải đọc lại thư. Đo được: ${vn(doc().parallel.prefillSeconds * 1000, 0)} phần nghìn giây.` },
  ],
  formula: () => `KV cache = 2 × ${JEV.layers} lớp × ${JEV.kvHeads} đầu × ${JEV.headDim} chiều × ${doc().parallel.promptTokens} token × 2 byte (fp16) = ${vn(kvBytes(doc().parallel.promptTokens) / 1e6, 2)} MB`,
  render(f) {
    const { g, t, narrow } = f; currentT = t;
    const d = doc(), n = d.parallel.promptTokens, L = JEV.layers;
    const area = f.safe;
    g.panel(area.x, area.y, area.w, area.h, `${n} mảnh đi qua ${L} tầng cùng lúc`, C.violet);
    const gutter = narrow ? 0 : 48, left = area.x + 20 + gutter, top = area.y + 56, w = area.w - 40 - gutter, h = area.h - (narrow ? 142 : 110);
    const colW = w / n, rowH = h / L;
    const pass = seg(t, 2, 7.5) * (L + 2);
    for (let l = 0; l < L; l++) {
      const done = clamp(pass - l), y = top + (L - 1 - l) * rowH;
      g.ctx.fillStyle = alpha(C.violet, 0.08); g.ctx.fillRect(left, y + 1, w, rowH - 2);
      if (done > 0) {
        g.ctx.fillStyle = alpha(C.violet, 0.14 + 0.36 * done);
        g.ctx.fillRect(left, y + 1, w * done, rowH - 2);
      }
      if (!narrow && l % 3 === 0) g.text(`tầng ${l + 1}`, left - 4, y + rowH / 2, { size: 9, color: C.muted, align: 'right' });
    }
    // token strip
    for (let i = 0; i < n; i++) { g.ctx.fillStyle = alpha(C.white, 0.18 + 0.25 * ((i * 37) % 5) / 5); g.ctx.fillRect(left + i * colW, top + h + 10, Math.max(1, colW - 0.6), 12); }
    g.text(`${n} mảnh của lá thư và mẫu phiếu`, left, top + h + 38, { size: 11.5, color: C.muted });
    if (t > 5) g.tag('ghi nhớ của mọi tầng', area.x + area.w - 20, top + h + (narrow ? 68 : 38), C.lime, 'right');
  },
  metrics: () => [{ label: 'Số mảnh phải đọc', value: String(doc().parallel.promptTokens), tone: 'violet' }, { label: 'Thời gian đọc', value: `${vn(doc().parallel.prefillSeconds * 1000, 0)} ms`, tone: 'amber' }, { label: 'Chồng ghi nhớ', value: `${vn(kvBytes(doc().parallel.promptTokens) / 1e6, 2)} MB`, tone: 'lime' }],
};

// ---------- Chapter 3: scoring one field ----------
const chapter3: Scene = {
  title: 'Chấm một câu hỏi',
  tall: 740,
  duration: 15,
  beats: () => {
    const f = doc().parallel.fields[FIELDS[state.field]];
    return [
      { at: 0, text: `Đặt tiếp tên câu hỏi vào sau lá thư: ${f.suffixTokens.map(tk).join(' ')}. Máy đứng ngay trước chỗ phải điền.` },
      { at: 2.5, text: `Lúc này trong đầu máy có ${vn(JEV.hidden, 0)} con số. Đó là các ô bên trái, số thật: vàng là dương, xanh là âm.` },
      { at: 5, text: `Từ chừng ấy số, máy tính ra điểm cho cả ${vn(JEV.vocab, 0)} mảnh chữ nó biết.` },
      { at: 8, text: 'Ta chỉ nhặt điểm của những chữ có trên phiếu. Đáp án có nhiều mảnh, như T·IER·_·1, thì gộp điểm của mọi mảnh.' },
      { at: 11, text: `Chia phần trăm trên riêng các lựa chọn ấy: ${f.candidates.map(c => `${c.value} ${vn(c.p * 100, 1)}%`).join(', ')}. Không thể ra chữ nằm ngoài phiếu.` },
    ];
  },
  formula: () => `h = Transformer(cache, hậu tố)[-1] ∈ ℝ^${JEV.hidden},  z = W_lm · h ∈ ℝ^${JEV.vocab}\nscore(c) = Σ log p(token của c),  p(c) = softmax(score) chỉ trên các c hợp lệ`,
  render(f) {
    const { g, t, narrow } = f; currentT = t;
    const field = FIELDS[state.field], data = doc().parallel.fields[field], color = fieldColor(state.field);
    const [a, b, c] = split(f.safe, narrow ? [1, 0.95, 1.35] : [1, 0.75, 1.35], narrow, 12);
    // a: hidden state grid
    g.panel(a.x, a.y, a.w, a.h, `${vn(JEV.hidden, 0)} con số trong đầu máy`, C.violet);
    const cols = 48, rows = Math.ceil(data.hidden.length / cols), cs = Math.min((a.w - 32) / cols, (a.h - 120) / rows);
    const sorted = data.hidden.map(Math.abs).sort((x, y) => x - y), max = sorted[Math.floor(sorted.length * 0.95)], reveal = seg(t, 2.5, 4.5);
    data.hidden.forEach((v, i) => {
      if (i / data.hidden.length > reveal) return;
      const k = Math.min(1, Math.abs(v) / max);
      g.ctx.fillStyle = v >= 0 ? alpha(C.amber, k) : alpha(C.cyan, k);
      g.ctx.fillRect(a.x + 16 + (i % cols) * cs, a.y + 50 + Math.floor(i / cols) * cs, cs - 0.3, cs - 0.3);
    });
    paragraph(f, `lá thư, rồi ${data.suffixTokens.map(tk).join(' ')}`, a.x + 16, a.y + 60 + rows * cs, a.w - 32, 11.5, color, 2);
    // b: vocab strip with candidate rows
    g.panel(b.x, b.y, b.w, b.h, `Điểm của ${vn(JEV.vocab, 0)} mảnh`, C.amber);
    const sx = b.x + 18, sy = b.y + 50, sw = 26, sh = b.h - 90, show = seg(t, 5, 7);
    for (let i = 0; i < 120; i++) { g.ctx.fillStyle = alpha(C.white, (0.05 + 0.08 * ((i * 53) % 7) / 7) * show); g.ctx.fillRect(sx, sy + i * sh / 120, sw, sh / 120 - 0.5); }
    const pick = seg(t, 8, 10);
    data.firstTokenLogits.forEach((cand, k) => {
      const y = sy + cand.id / JEV.vocab * sh;
      g.ctx.fillStyle = alpha(color, show); g.ctx.fillRect(sx - 2, y - 2, sw + 4, 4);
      if (pick > 0) {
        const ly = sy + (narrow ? 12 + k * 26 : 20 + k * 30);
        g.line([[sx + sw + 2, y], [sx + sw + 24, ly]], alpha(color, 0.6 * pick), { width: 1 });
        g.text(`${tk(cand.token)} · ${vn(cand.logit, 1)}`, sx + sw + 28, ly, { size: 11, color: C.ink, mono: true, alpha: pick });
      }
    });
    g.text(`cao nhất ${vn(data.vocabLogitStats.max, 1)}, trung bình ${vn(data.vocabLogitStats.mean, 1)}`, narrow ? b.x + b.w - 6 : sx, b.y + b.h - (narrow ? 14 : 22), { size: 10.5, color: C.muted, align: narrow ? 'right' : 'left' });
    // c: candidate probabilities
    g.panel(c.x, c.y, c.w, c.h, FIELD_LABEL[field], C.lime);
    const bar = seg(t, 11, 13);
    const bx = c.x + 18, bw = c.w - 120, by0 = c.y + 56, bh = Math.min(42, (c.h - 120) / data.candidates.length);
    data.candidates.forEach((cand, k) => {
      const y = by0 + k * (bh + 10), best = cand.value === data.answer;
      g.text(cand.value, bx, y + bh / 2 - 6, { size: 13, color: best ? C.lime : C.ink, weight: 650, mono: true });
      g.text(`${cand.tokens.map(tk).join('')}  log p = ${vn(cand.logprob, 2)}`, bx, y + bh / 2 + 10, { size: 10.5, color: C.muted, mono: true });
      const x0 = bx + (narrow ? 156 : Math.min(200, bw * 0.5)), w = (c.x + c.w - 80 - x0) * cand.p * bar;
      g.ctx.save(); g.ctx.fillStyle = best ? C.lime : alpha(color, 0.75);
      g.ctx.fillRect(x0, y + 4, Math.max(1, w), bh - 8); g.ctx.restore();
      g.text(`${vn(cand.p * 100, cand.p < 0.01 ? 2 : 1)}%`, x0 + w + 8, y + bh / 2, { size: 12, color: C.ink, weight: 650 });
    });
    const freeY = by0 + data.candidates.length * (bh + 10) + 16;
    if (t > 11 && freeY + 40 < c.y + c.h) {
      g.text('Nếu để máy viết tự do, mảnh tiếp theo có thể là:', bx, freeY, { size: 11, color: C.muted });
      g.text(data.top.slice(0, 4).map(x => `${tk(x.token)} ${vn(x.p * 100, 1)}%`).join('   '), bx, freeY + 20, { size: 11, color: C.ink, mono: true });
    }
  },
  metrics: () => { const d = doc().parallel.fields[FIELDS[state.field]]; const best = d.candidates.find(c => c.value === d.answer)!; return [{ label: 'Câu hỏi', value: FIELDS[state.field], tone: 'violet' }, { label: 'Đáp án', value: d.answer, tone: 'lime' }, { label: 'Tự tin', value: `${vn(best.p * 100, 1)}%`, tone: 'amber' }]; },
  table: () => ({ headers: ['Lá thư', 'Câu hỏi', 'Lựa chọn', 'Các mảnh', 'Σ log p', 'Phần trăm'], rows: JEV.docs.flatMap(d => FIELDS.flatMap(fd => d.parallel.fields[fd].candidates.map(c => [d.title, fd, c.value, c.tokens.join(' · '), vn(c.logprob, 3), `${vn(c.p * 100, 2)}%`]))) }),
};

// ---------- Chapter 4: all fields in one pass, comparison ----------
const chapter4: Scene = {
  title: 'Chấm cả phiếu trong một lượt',
  duration: 13,
  beats: () => {
    const d = doc(), same = FIELDS.every(fd => arValue(d, fd) === d.parallel.fields[fd].answer.toLowerCase());
    return [
      { at: 0, text: `Chép chồng ghi nhớ ra ${d.parallel.rows} bản, mỗi bản thử điền một lựa chọn. Cả ${d.parallel.rows} bản được chấm trong cùng một lượt.` },
      { at: 3, text: 'Tờ phiếu do máy tính ghép từ các lựa chọn thắng, nên không bao giờ thiếu dấu và không bao giờ có chữ lạ.' },
      { at: 6, text: `Hai lượt thay cho ${d.autoregressive.forwardPasses} lượt: ${vn(d.parallel.seconds, 2)} giây so với ${vn(d.autoregressive.seconds, 2)} giây, nhanh hơn ${vn(d.autoregressive.seconds / d.parallel.seconds, 1)} lần.` },
      { at: 9.5, text: same ? 'Với lá thư này, hai cách cho cùng đáp án.' : 'Với lá thư này, câu “xử lý mức nào” lại khác nhau. Khi chấm song song, máy không biết hai câu kia đã được trả lời ra sao.' },
    ];
  },
  formula: () => { const d = doc(); return `chấm phiếu: đọc ${vn(d.parallel.prefillSeconds * 1000, 0)} ms + chấm ${d.parallel.rows} hàng ${vn(d.parallel.scoreSeconds * 1000, 0)} ms ≈ ${vn(d.parallel.seconds * 1000, 0)} ms\ntự viết: ${d.autoregressive.forwardPasses} lượt = ${vn(d.autoregressive.seconds * 1000, 0)} ms`; },
  render(f) {
    const { g, t, narrow } = f; currentT = t;
    const d = doc();
    const [top, bottom] = split(f.safe, narrow ? [1.3, 1] : [1.2, 1], true, 12);
    g.panel(top.x, top.y, top.w, top.h, 'Đọc một lượt, chấm mọi câu cùng lúc', C.violet);
    const bw = narrow ? 64 : 130, bh = narrow ? 42 : 50;
    const px = top.x + (narrow ? 4 : 20), py = top.y + top.h / 2 - bh / 2;
    box(f, px, py, bw, bh, 'Đọc thư', `${d.parallel.promptTokens} mảnh`, C.violet);
    if (!narrow) { box(f, px + bw + 26, py, bw, bh, 'Ghi nhớ', `${d.parallel.rows} bản`, C.cyan); g.arrow(px + bw + 2, py + bh / 2, px + bw + 24, py + bh / 2, C.muted, { width: 1.5 }); }
    const fx = narrow ? px + bw + 20 : px + 2 * bw + 70, fw = narrow ? 128 : 170, from = narrow ? px + bw + 2 : px + 2 * bw + 28, step = narrow ? 16 : 34, gap = (top.h - 70 - 3 * bh) / 2;
    FIELDS.forEach((fd, k) => {
      const y = top.y + 46 + k * (bh + gap), on = seg(t, 0.5 + k * 0.4, 1.5 + k * 0.4);
      g.ctx.globalAlpha = on;
      g.arrow(from, py + bh / 2, fx - 4, y + bh / 2, alpha(fieldColor(k), 0.7), { width: 1.4 });
      box(f, fx, y, fw, bh, fd, `${JEV.schema[fd].length} lựa chọn`, fieldColor(k));
      const ans = d.parallel.fields[fd], best = ans.candidates.find(c => c.value === ans.answer)!;
      g.arrow(fx + fw + 2, y + bh / 2, fx + fw + step - 3, y + bh / 2, alpha(fieldColor(k), 0.7), { width: 1.4 });
      box(f, fx + fw + step, y, narrow ? 74 : 130, bh, ans.answer, `${vn(best.p * 100, 0)}%`, C.amber);
      g.ctx.globalAlpha = 1;
    });
    if (t > 3) {
      const lines = parallelJson(d).split(', ').map((part, i, all) => part + (i < all.length - 1 ? ',' : '')), jx = fx + fw + 34 + 130 + 34;
      if (narrow) g.text('tờ phiếu do máy tính ghép', top.x + top.w - 12, top.y + top.h - 8, { size: 11, color: C.lime, align: 'right' });
      else { g.text('máy tính ghép thành tờ phiếu', jx, py - 14, { size: 12, color: C.muted }); lines.forEach((part, i) => g.text(part, jx + (i ? 10 : 0), py + 14 + i * 24, { size: 14, color: C.lime, weight: 650 })); }
    }
    // bottom: comparison bars
    g.panel(bottom.x, bottom.y, bottom.w, bottom.h, 'So trên cùng một GPU (NVIDIA L4)', C.amber);
    const rows: [string, number, number, string, string][] = [
      ['Số lượt', d.autoregressive.forwardPasses, d.parallel.forwardPasses, String(d.autoregressive.forwardPasses), '2'],
      ['Thời gian', d.autoregressive.seconds, d.parallel.seconds, `${vn(d.autoregressive.seconds, 2)} giây`, `${vn(d.parallel.seconds, 2)} giây`],
    ];
    const reveal = seg(t, 6, 8), lx = bottom.x + 18, x0 = bottom.x + (narrow ? 110 : 150), maxW = bottom.w - (x0 - bottom.x) - (narrow ? 104 : 140);
    rows.forEach(([label, a, b, sa, sb], k) => {
      const y = bottom.y + 50 + k * 60, m = Math.max(a, b);
      g.text(label, lx, y + 12, { size: 12, color: C.ink, weight: 650 });
      g.ctx.fillStyle = alpha(C.red, 0.8); g.ctx.fillRect(x0, y, maxW * a / m * reveal, 16);
      g.text(`tự viết ${sa}`, x0 + maxW * a / m * reveal + 6, y + 8, { size: 11, color: C.ink });
      g.ctx.fillStyle = alpha(C.lime, 0.85); g.ctx.fillRect(x0, y + 22, maxW * b / m * reveal, 16);
      g.text(`chấm phiếu ${sb}`, x0 + maxW * b / m * reveal + 6, y + 30, { size: 11, color: C.ink });
    });
    const yy = bottom.y + 50 + 2 * 60;
    if (yy + 20 < bottom.y + bottom.h) g.text(`Máy tính đọc được phiếu: tự viết thì ${d.autoregressive.valid ? 'lần này được' : 'không'}, chấm phiếu thì luôn được`, lx, yy + 6, { size: 12, color: d.autoregressive.valid ? C.ink : C.red });
  },
  metrics: () => { const d = doc(); return [{ label: 'Số lượt', value: `${d.parallel.forwardPasses} thay vì ${d.autoregressive.forwardPasses}`, tone: 'lime' }, { label: 'Nhanh hơn', value: `${vn(d.autoregressive.seconds / d.parallel.seconds, 1)} lần`, tone: 'amber' }, { label: 'Phiếu đọc được', value: 'luôn luôn', tone: 'lime' }]; },
  table: () => ({ headers: ['Lá thư', 'Tự viết', 'Chấm phiếu', 'Thời gian hai cách'], rows: JEV.docs.map(d => [d.title, d.autoregressive.text, parallelJson(d), `${vn(d.autoregressive.seconds, 2)} s / ${vn(d.parallel.seconds, 2)} s`]) }),
};

export const initJevLab = () => glassLab('jev', [chapter1, chapter2, chapter3, chapter4], lab => {
  lab.on('[data-doc]', 'click', el => { state.doc = Number(el.dataset.doc); document.querySelectorAll<HTMLElement>('[data-doc]').forEach(b => b.setAttribute('aria-pressed', String(b === el))); lab.invalidate(); });
  lab.on('[data-field]', 'click', el => { state.field = Number(el.dataset.field); document.querySelectorAll<HTMLElement>('[data-field]').forEach(b => b.setAttribute('aria-pressed', String(b === el))); lab.replay(); });
});

