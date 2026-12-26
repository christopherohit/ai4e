import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, clamp, seg, split, vn, type Gfx } from '../../_shared/glass-lab/gfx';
import {
  AIME_SIZE, BUDGET, LEVELS, MATH_PICK, MEMORY, SOLUTIONS, WAIT_TWICE,
  atLeastOne, ceiling, drafts, group, picked, wholeScore, written, CUT, type GradeId, type LevelId,
} from './model';

export const explainerKind = 'analytical-simulation';

const state = { tries: 16, wrong: 20, level: 'medium' as LevelId, grade: 'answer' as GradeId, size: 4, right: 1, look: 0, cap: 2 };
const share = (x: number) => `${vn(x * 100, x * 100 < 9.95 && Math.abs(x * 100 - Math.round(x * 100)) > 0.04 ? 1 : 0)}%`;
const signed = (x: number) => (x > 0.004 ? `+${vn(x, 2)}` : vn(x, 2));
const levelNow = () => ({ ...LEVELS[state.level], e: state.wrong / 100 });

function block(g: Gfx, x: number, y: number, w: number, h: number, fill: string) {
  g.ctx.fillStyle = fill;
  g.ctx.fillRect(x, y, Math.max(0, w), Math.max(0, h));
}
/** Dấu đúng hoặc dấu sai, vẽ bằng nét bút. */
function sign(g: Gfx, x: number, y: number, ok: boolean, color: string, r = 5) {
  if (ok) g.line([[x - r, y], [x - r * 0.25, y + r * 0.75], [x + r, y - r * 0.8]], color, { width: 2.2 });
  else { g.line([[x - r * 0.75, y - r * 0.75], [x + r * 0.75, y + r * 0.75]], color, { width: 2 }); g.line([[x + r * 0.75, y - r * 0.75], [x - r * 0.75, y + r * 0.75]], color, { width: 2 }); }
}

const many: Scene = {
  title: 'Làm lại nhiều lần thì đúng được bao nhiêu?',
  duration: 11,
  beats: () => {
    const { p, e, label } = levelNow(), d = drafts(p, e), n = state.tries;
    return [
      { at: 0, text: `${label}: mỗi lần làm có ${share(p)} cơ hội đúng. Làm ${n} lần thì cơ hội có ít nhất một bài đúng là ${share(atLeastOne(p, n))}. Đó là đường đứt nét.` },
      { at: 3.8, text: e === 0
        ? 'Người chấm không bao giờ nhầm thì cứ có bài đúng là nhặt ra được, nên hai đường trùng nhau. Kéo thanh “Người chấm nhầm” lên để xem điều gì xảy ra ngoài đời.'
        : `Nhưng phải có người nhặt ra bài đúng ấy. Trong 100 bài nháp, người chấm nhầm ${state.wrong}% sẽ gật ${vn(d.rightNod, d.rightNod % 1 ? 1 : 0)} bài đúng và gật nhầm ${vn(d.wrongNod, d.wrongNod % 1 ? 1 : 0)} bài sai. Vì thế đường liền dừng ở ${share(ceiling(p, e))}, làm thêm nữa cũng vậy.` },
      { at: 7.4, text: 'Đo thật cũng thế: Snell và cộng sự thấy bài dễ và bài vừa thì làm thêm rất đáng, có lúc hơn cả mô hình to gấp 14 lần. Ở nhóm bài khó nhất, thử thêm bao nhiêu cũng gần như không nhích.' },
    ];
  },
  formula: () => {
    const { p, e } = levelNow(), n = state.tries;
    return `Có ít nhất một bài đúng: 1 − (1 − ${vn(p, 2)})^${n} = ${share(atLeastOne(p, n))}\nCao nhất có thể: ${vn(p, 2)} × ${vn(1 - e, 2)} : (${vn(p, 2)} × ${vn(1 - e, 2)} + ${vn(1 - p, 2)} × ${vn(e, 2)}) = ${share(ceiling(p, e))}`;
  },
  render(f) {
    const { g, t, narrow } = f, { p, e } = levelNow(), n = state.tries, d = drafts(p, e);
    const [left, right] = split(f.safe, narrow ? [1.12, 1] : [1.42, 1], narrow, narrow ? 10 : 30);
    const nod = seg(t, 3.8, 5.6), top = ceiling(p, e);

    g.panel(left.x, left.y, left.w, left.h, 'Cơ hội đúng khi làm từ 1 tới 64 lần', C.lime);
    const plot = new Plot(g, left, [0, 6], [0, 104], { l: 48, r: 14, t: 38, b: 40 });
    plot.axes({ xTicks: [0, 1, 2, 3, 4, 5, 6], yTicks: [0, 25, 50, 75, 100], fx: v => String(2 ** v), fy: v => `${v}%`, xLabel: 'Số lần làm' });
    if (nod > 0) {
      plot.line([[0, top * 100], [6, top * 100]], alpha(C.lime, 0.45 * nod), { width: 1.2, dash: [2, 4] });
      g.text(`cao nhất ${share(top)}`, plot.box.x + plot.box.w - 4, plot.py(top * 100) - 10, { size: 11.5, color: C.lime, align: 'right', weight: 650, alpha: nod });
    }
    plot.curve(x => atLeastOne(p, 2 ** x) * 100, C.cyan, { width: 2.4, dash: [7, 5] }, 90, 0, 6 * Math.max(0.02, seg(t, 0, 2.6)));
    if (nod > 0) plot.curve(x => picked(p, 2 ** x, e) * 100, C.lime, { width: 3.4 }, 90, 0, 6 * nod);
    const x = Math.log2(n);
    g.line([[plot.px(x), plot.box.y], [plot.px(x), plot.box.y + plot.box.h]], alpha(C.ink, 0.35), { width: 1.2, dash: [3, 3] });
    g.circle(plot.px(x), plot.py(atLeastOne(p, n) * 100), 5, C.bg0, { stroke: C.cyan, width: 2.4 });
    if (nod > 0) g.circle(plot.px(x), plot.py(picked(p, n, e) * 100), 6, C.lime, { alpha: nod });
    // Chú giải đứng ở góc mà đường không đi qua. Màn hẹp thì hai số đo cùng màu ngay dưới hình thay cho nó.
    if (!narrow) {
      const lx = plot.box.x + (state.level === 'hard' ? 14 : plot.box.w * 0.44), ly = state.level === 'hard' ? plot.box.y + 18 : plot.box.y + plot.box.h - 52, first = `có ít nhất một bài đúng: ${share(atLeastOne(p, n))}`;
      block(g, lx - 6, ly - 11, 46 + g.measure(first, 12.5, 600), 48, C.bg0);
      g.line([[lx, ly], [lx + 24, ly]], C.cyan, { width: 2.4, dash: [6, 4] });
      g.text(first, lx + 32, ly, { size: 12.5, color: C.cyan, weight: 600 });
      g.line([[lx, ly + 25], [lx + 24, ly + 25]], C.lime, { width: 3.4 });
      g.text(`nhặt trúng bài đúng: ${share(picked(p, n, e))}`, lx + 32, ly + 25, { size: 12.5, color: C.lime, weight: 700 });
    }

    g.panel(right.x, right.y, right.w, right.h, '100 bài nháp, người chấm gật những bài nào', C.amber);
    const cell = Math.floor(narrow ? (right.h - 42) / 10 : Math.min((right.w - 8) / 10, (right.h - 128) / 10));
    const gx = right.x + 4, gy = right.y + 38;
    for (let i = 0; i < 100; i++) {
      const good = i < Math.round(d.right), order = good ? i : i - Math.round(d.right);
      const nodded = order < Math.round(good ? d.rightNod : d.wrongNod);
      const color = good ? C.lime : nodded ? C.red : C.muted, strong = nodded ? nod : 0;
      block(g, gx + (i % 10) * cell, gy + Math.floor(i / 10) * cell, cell - 3, cell - 3, alpha(color, (good ? 0.24 : nodded ? 0.14 : 0.14) + 0.7 * strong));
    }
    const num = (v: number) => vn(v, v % 1 ? 1 : 0), sum = d.rightNod + d.wrongNod;
    const tx = narrow ? gx + cell * 10 + 12 : gx, ty = narrow ? gy + 10 : gy + cell * 10 + 16, gap = narrow ? 24 : 25;
    const legend = [[C.lime, `đúng, được gật: ${num(d.rightNod)}`], [C.red, `sai mà được gật: ${num(d.wrongNod)}`]] as const;
    legend.forEach(([color, text], i) => {
      const at = narrow ? [tx, ty + i * gap] : [tx + i * Math.min(210, right.w / 2), ty];
      block(g, at[0], at[1] - 6, 13, 13, alpha(color, 0.94 * Math.max(0.3, nod)));
      g.text(text, at[0] + 20, at[1], { size: 12.5, weight: 600 });
    });
    if (nod > 0) {
      const lines = narrow ? ['nhặt một bài được gật', `đúng ${num(d.rightNod)} trên ${num(sum)}`, `tức ${share(top)}`] : [`Nhặt một bài được gật: đúng ${num(d.rightNod)} trên ${num(sum)}, tức ${share(top)}`];
      lines.forEach((text, i) => g.text(text, tx, ty + (narrow ? 2 : 1) * gap + i * 19 + (narrow ? 4 : 2), { size: narrow ? 12 : 13.5, weight: 700, alpha: nod }));
    }
  },
  metrics: () => {
    const { p, e } = levelNow();
    return [
      { label: 'Có ít nhất một bài đúng', value: share(atLeastOne(p, state.tries)), tone: 'cyan' },
      { label: 'Nhặt trúng bài đúng', value: share(picked(p, state.tries, e)), tone: 'lime' },
      { label: 'Làm bao nhiêu lần cũng không quá', value: share(ceiling(p, e)), tone: 'amber' },
    ];
  },
  table: () => {
    const { p, e, label } = levelNow();
    return {
      caption: `${label}, mỗi lần đúng ${share(p)}, người chấm nhầm ${state.wrong}%. Tính đúng, không mô phỏng.`,
      headers: ['Số lần làm', 'Có ít nhất một bài đúng', 'Nhặt trúng bài đúng'],
      rows: [1, 2, 4, 8, 16, 32, 64].map(n => [n, share(atLeastOne(p, n)), share(picked(p, n, e))]),
    };
  },
};

const GRADES: Record<GradeId, { score: string; title: string }> = {
  answer: { score: 'Điểm', title: 'Chỉ nhìn đáp số: ba bài cùng ra 8' },
  steps: { score: 'Cả bài', title: 'Soi từng bước, rồi nhân điểm các bước' },
  cut: { score: 'Kết quả', title: 'Soi từng bước, thấy sai là dừng' },
};
const checking: Scene = {
  title: 'Nhìn đáp số hay soi từng bước?',
  duration: 11,
  beats: () => [
    { at: 0, text: 'Có 20 nghìn, mua 3 quyển vở, mỗi quyển 4 nghìn, còn mấy nghìn? Mỗi hàng là một lời giải, đọc từ trái sang phải. Ba hàng ra đúng số 8.' },
    { at: 3.8, text: state.grade === 'answer'
      ? 'Chỉ nhìn đáp số thì ba hàng ấy bằng điểm nhau. Nhưng hàng đầu viết “3 + 4 = 12”: sai mà ăn may. Bấm “Soi từng bước” để lật mặt nó.'
      : state.grade === 'steps'
        ? 'Mỗi bước có một điểm tin cậy, nhân lại thành điểm cả bài. Bài ăn may chỉ còn 0,05 × 0,95 = 0,05, bài tử tế được 0,95 × 0,95 = 0,90.'
        : `Bước nào dưới 0,5 thì bỏ luôn cả nhánh, khỏi viết tiếp. Từ ${written(false)} bước chỉ còn phải viết ${written(true)} bước.` },
    { at: 7.4, text: 'Đo thật trên 500 bài toán: mỗi bài cho 1.860 lời giải, bỏ phiếu số đông đúng 69,6%, chỉ chấm đáp số 72,4%, chấm từng bước 78,2%.' },
  ],
  formula: () => 'Điểm cả bài = điểm bước 1 × điểm bước 2\n0,95 × 0,95 = 0,90     0,05 × 0,95 = 0,05',
  render(f) {
    const { g, t, narrow } = f, mode = state.grade, seen = seg(t, 3.8, 5);
    const [left, right] = split(f.safe, narrow ? [1.5, 1] : [1.75, 1], narrow, narrow ? 8 : 30);
    g.panel(left.x, left.y, left.w, left.h, GRADES[mode].title, mode === 'answer' ? C.amber : C.lime);
    const col = [0.012, narrow ? 0.335 : 0.34, narrow ? 0.68 : 0.665].map(k => left.x + k * left.w), end = left.x + left.w - 4;
    const head = left.y + (narrow ? 38 : 46), y0 = head + (narrow ? 9 : 16), rowH = (left.y + left.h - y0) / SOLUTIONS.length, size = narrow ? 11.5 : 14;
    const tight = (text: string) => (narrow ? text.replaceAll(' ', '') : text);
    ['Bước 1', 'Bước 2', 'Đáp số'].forEach((text, i) => g.text(text, col[i], head, { size: 11.5, color: C.muted }));
    g.text(GRADES[mode].score, end, head, { size: 11.5, color: C.muted, align: 'right' });
    const best = mode === 'answer' ? 0 : 2;
    block(g, col[1] - 10, y0 + best * rowH + 2, end + 6 - col[1] + 10, rowH - 4, alpha(mode === 'answer' ? C.red : C.lime, 0.1 * seen));

    const equation = (text: string, score: number, x: number, y: number, ghost: boolean) => {
      const shown = tight(text), a = ghost ? 0.28 : 1, w = g.measure(shown, size, 600);
      g.text(shown, x, y, { size, weight: 600, alpha: a });
      if (mode === 'answer') return x + w + 6;
      if (ghost) { g.line([[x, y], [x + w, y]], C.muted, { width: 1.3, alpha: 0.6 }); return x + w + 6; }
      const low = score < CUT, value = vn(score, 2);
      g.text(value, x + w + (narrow ? 5 : 12), y, { size: narrow ? 11 : 13, weight: 700, color: low ? C.red : C.lime, alpha: seen });
      return x + w + (narrow ? 5 : 12) + g.measure(value, narrow ? 11 : 13, 700) + 6;
    };
    SOLUTIONS.forEach((s, i) => {
      const y = y0 + (i + 0.5) * rowH, first = i % 2 === 0, mid = y0 + (Math.floor(i / 2) * 2 + 1) * rowH;
      const stop1 = mode === 'cut' && seen > 0.5 && s.scores[0] < CUT, stop2 = mode === 'cut' && seen > 0.5 && !stop1 && s.scores[1] < CUT;
      if (first && i) g.line([[left.x + 4, y0 + i * rowH], [end, y0 + i * rowH]], C.edge, { width: 1 });
      const from = first ? equation(s.steps[0], s.scores[0], col[0], mid, false) : col[0] + g.measure(tight(s.steps[0]), size, 600) + (mode === 'answer' ? 6 : narrow ? 40 : 56);
      g.line([[from, mid], [col[1] - 7, y]], C.muted, { width: 1.4, alpha: stop1 ? 0.25 : 0.7, dash: stop1 ? [3, 3] : [] });
      const after = equation(s.steps[1], s.scores[1], col[1], y, stop1);
      const gone = stop1 || stop2, faded = gone ? 0.28 : 1;
      g.line([[after, y], [col[2] - 7, y]], C.muted, { width: 1.4, alpha: gone ? 0.25 : 0.7, dash: gone ? [3, 3] : [] });
      g.text(narrow ? s.answer : `còn ${s.answer} nghìn`, col[2], y, { size, weight: 650, color: s.right ? C.lime : C.ink, alpha: faded });
      const verdict = mode === 'answer' ? (s.right ? '1' : '0') : gone ? (narrow ? 'dừng' : stop1 ? 'dừng ở bước 1' : 'dừng ở bước 2') : vn(wholeScore(s), 2);
      g.text(verdict, end, y, { size: gone ? 12 : size + 0.5, weight: 700, align: 'right', color: gone ? C.red : (mode === 'answer' ? s.right : wholeScore(s) >= CUT) ? C.lime : C.muted, alpha: seen });
    });

    g.panel(right.x, right.y, right.w, right.h, 'Đo thật: chọn 1 trong 1.860 lời giải', C.cyan);
    const grow = seg(t, 7.4, 9.4), slot = Math.min(112, (right.h - (narrow ? 40 : 104)) / 3);
    MATH_PICK.forEach((row, i) => {
      const y = right.y + (narrow ? 45 : 58) + i * slot, color = i === 2 ? C.lime : i === 1 ? C.amber : C.muted, w = right.w - 74;
      g.text(row.label, right.x + 4, y, { size: narrow ? 11.5 : 13, weight: 600 });
      if (narrow) { block(g, right.x + 150, y - 6, right.w - 210, 12, alpha(C.muted, 0.16)); block(g, right.x + 150, y - 6, (right.w - 210) * row.value / 100 * Math.max(0.02, grow), 12, alpha(color, 0.9)); }
      else { block(g, right.x + 4, y + 14, w, 18, alpha(C.muted, 0.16)); block(g, right.x + 4, y + 14, w * row.value / 100 * Math.max(0.02, grow), 18, alpha(color, 0.9)); }
      g.text(`${vn(row.value, 1)}%`, right.x + right.w - 4, narrow ? y : y + 23, { size: narrow ? 12 : 14, weight: 700, align: 'right', color, alpha: Math.max(0.2, grow) });
    });
    if (!narrow) ['500 bài toán của bộ MATH,', 'theo Lightman và cộng sự, 2023'].forEach((text, i) => g.text(text, right.x + 4, right.y + 58 + 3 * slot + 4 + i * 19, { size: 12, color: C.muted }));
  },
  metrics: () => [
    { label: 'Số bước phải viết', value: `${written(state.grade === 'cut')} bước`, tone: 'cyan' },
    { label: 'Bài ăn may được', value: state.grade === 'answer' ? '1 điểm' : state.grade === 'steps' ? '0,05 điểm' : 'dừng ở bước 1', tone: state.grade === 'answer' ? 'red' : 'lime' },
    { label: 'Bài tử tế được', value: state.grade === 'answer' ? '1 điểm' : '0,90 điểm', tone: 'lime' },
  ],
  table: () => ({
    caption: 'Sáu lời giải. Điểm từng bước là số tự đặt.',
    headers: ['Lời giải', 'Điểm bước 1', 'Điểm bước 2', 'Nhân lại', 'Chỉ nhìn đáp số'],
    rows: SOLUTIONS.map(s => [`${s.steps[0]}; ${s.steps[1]}; còn ${s.answer}`, vn(s.scores[0], 2), vn(s.scores[1], 2), vn(wholeScore(s), 3), s.right ? 1 : 0]),
  }),
};

const PARTS = [['learner', 'mô hình đang học', 'cyan'], ['critic', 'mạng đoán điểm', 'red'], ['reference', 'bản cũ để so', 'violet'], ['judge', 'mạng chấm bài', 'amber']] as const;
const barAt = (rect: { x: number; w: number }, px: number) => Math.floor((px - rect.x - 50) / ((rect.w - 62) / state.size));
const together: Scene = {
  title: 'So điểm với chính nhóm mình',
  duration: 11,
  beats: () => {
    const s = group(state.size, state.right), flat = s.std === 0;
    return [
      { at: 0, text: `Một đề, ${s.size} lời giải, ${s.right} bài đúng. Bài đúng được 1 điểm, bài sai 0 điểm, trung bình cả nhóm là ${vn(s.mean, 2)}.` },
      { at: 3.8, text: flat
        ? `Cả nhóm ${s.right ? 'cùng đúng' : 'cùng sai'} nên ai cũng bằng trung bình. Không bài nào được khen hay bị chê, và máy không học được gì từ đề này.`
        : `Lấy điểm trừ trung bình rồi chia cho độ chênh trong nhóm (${vn(s.std, 2)}): bài đúng được ${signed(s.up)}, bài sai ${signed(s.down)}. Số dương thì lần sau viết như thế nhiều hơn, số âm thì ít đi. Bấm vào một cột để xem phép tính.` },
      { at: 7.4, text: `Cách cũ phải nuôi thêm một mạng chuyên đoán điểm, to bằng mô hình đang học. So với nhóm thì bỏ được mạng ấy: từ ${MEMORY[0].total} GB còn ${MEMORY[1].total} GB. Đề toán có sẵn đáp án thì bỏ nốt mạng chấm bài, còn ${MEMORY[2].total} GB.` },
    ];
  },
  formula: () => { const s = group(state.size, state.right); return `Trung bình = ${s.right} : ${s.size} = ${vn(s.mean, 2)}     Độ chênh = √(${vn(s.mean, 2)} × ${vn(1 - s.mean, 2)}) = ${vn(s.std, 3)}\nBài đúng: (1 − ${vn(s.mean, 2)}) : ${vn(s.std, 3)} = ${signed(s.up)}     Bài sai: (0 − ${vn(s.mean, 2)}) : ${vn(s.std, 3)} = ${signed(s.down)}`; },
  render(f) {
    const { g, t, narrow } = f, s = group(state.size, state.right), rise = seg(t, 3.8, 5.6);
    const [left, right] = split(f.safe, narrow ? [1.12, 1] : [1.1, 1], narrow, narrow ? 8 : 30);

    g.panel(left.x, left.y, left.w, left.h, narrow ? `Khen chê trong nhóm ${s.size} bài` : `Nhóm ${s.size} lời giải: khen chê theo mức hơn kém trung bình`, C.lime);
    const room = narrow ? 1.5 : 1.22, reach = Math.max(2, Math.abs(s.up) * room, Math.abs(s.down) * room), unit = reach > 3 ? 2 : 1;
    const plot = new Plot(g, left, [0, s.size], [-reach, reach], { l: 50, r: 12, t: narrow ? 52 : 74, b: 26 });
    plot.axes({ yTicks: [-2, -1, 0, 1, 2].map(k => k * unit).filter(v => Math.abs(v) <= reach), fy: v => (v > 0 ? `+${v}` : vn(v, 0)) });
    const slot = plot.box.w / s.size, w = Math.min(54, slot * 0.66), zero = plot.py(0), look = Math.min(state.look, s.size - 1);
    s.gains.forEach((gain, i) => {
      const ok = i < s.right, x = plot.px(i + 0.5), color = ok ? C.lime : C.red, tall = plot.py(gain * rise) - zero;
      if (i === look && rise > 0) block(g, x - slot / 2 + 1, plot.box.y, slot - 2, plot.box.h, alpha(C.ink, 0.06 * rise));
      block(g, x - w / 2, Math.min(zero, zero + tall), w, Math.max(1.5, Math.abs(tall)), alpha(color, 0.88));
      if ((i === look || i === 0 || i === s.right) && rise > 0 && (slot > 30 || i === look)) g.text(signed(gain), x, zero + tall + (gain >= 0 ? -11 : 12), { size: narrow ? 11 : 13, weight: 700, align: 'center', color, alpha: rise });
      sign(g, x, plot.box.y + plot.box.h + 14, ok, color, Math.min(6, slot * 0.3));
    });
    g.line([[plot.box.x, zero], [plot.box.x + plot.box.w, zero]], C.ink, { width: 1.6 });
    const ok = look < s.right, sum = `Bài ${look + 1} ${ok ? 'đúng' : 'sai'}: (${ok ? 1 : 0} − ${vn(s.mean, 2)}) : ${vn(s.std, 2)} = ${signed(s.gains[look])}`;
    g.text(s.std === 0 ? `Cả nhóm bằng nhau: mọi bài đều 0, không học được gì` : sum, left.x + 4, left.y + (narrow ? 41 : 48), { size: narrow ? 12 : 14, weight: 700, color: s.std === 0 ? C.red : C.ink, alpha: Math.max(0.15, rise) });

    g.panel(right.x, right.y, right.w, right.h, narrow ? 'Bộ nhớ để dạy, 7 tỷ tham số' : 'Bộ nhớ để dạy một mô hình 7 tỷ tham số', C.amber);
    const big = MEMORY[0].total, bar = narrow ? 12 : 30, full = right.w - 8, step = narrow ? 33 : Math.min(112, (right.h - 120) / 3);
    MEMORY.forEach((row, i) => {
      const y = right.y + (narrow ? 44 : 54) + i * step, a = Math.max(0.12, seg(t, 7.2 + i * 0.7, 8 + i * 0.7));
      g.text(row.name, right.x + 4, y, { size: narrow ? 11.5 : 13.5, weight: 650, alpha: Math.max(0.4, a) });
      g.text(`${row.total} GB`, right.x + right.w - 4, y, { size: narrow ? 11.5 : 13.5, weight: 700, align: 'right', alpha: a });
      let x = right.x + 4;
      for (const [key, , tone] of PARTS) {
        const wide = full * row[key] / big;
        if (!wide) continue;
        block(g, x, y + (narrow ? 9 : 14), wide - 2, bar, alpha(C[tone], 0.86 * a));
        if (!narrow && wide > 60) g.text(String(row[key]), x + wide / 2, y + 14 + bar / 2 + 1, { size: 12.5, weight: 700, align: 'center', color: C.bg0, alpha: a });
        x += wide;
      }
    });
    PARTS.forEach(([, text, tone], i) => {
      const x = right.x + 4 + (i % 2) * right.w * 0.5, y = right.y + right.h - (narrow ? 30 : 38) + Math.floor(i / 2) * (narrow ? 18 : 24);
      block(g, x, y - 6, 13, 13, alpha(C[tone], 0.86));
      g.text(text, x + 20, y, { size: narrow ? 11 : 12.5 });
    });
  },
  pointer(event, f) {
    if (event.type !== 'click') return;
    const [left] = split(f.safe, f.narrow ? [1.12, 1] : [1.1, 1], f.narrow, f.narrow ? 8 : 30), i = barAt(left, event.x);
    if (event.x > left.x + left.w || event.y > left.y + left.h || i < 0 || i >= state.size) return;
    state.look = i;
    return true;
  },
  metrics: () => {
    const s = group(state.size, state.right);
    return [
      { label: 'Trung bình cả nhóm', value: vn(s.mean, 2), tone: 'cyan' },
      { label: 'Mỗi bài đúng', value: signed(s.up), tone: 'lime' },
      { label: 'Mỗi bài sai', value: signed(s.down), tone: 'red' },
    ];
  },
  table: () => ({
    caption: `Nhóm ${state.size} lời giải, thử mọi số bài đúng. Bộ nhớ: 16 byte cho mỗi tham số đang học, 2 byte cho mỗi tham số chỉ đọc.`,
    headers: ['Số bài đúng', 'Trung bình', 'Độ chênh', 'Mỗi bài đúng', 'Mỗi bài sai'],
    rows: Array.from({ length: state.size + 1 }, (_, k) => { const s = group(state.size, k); return [k, vn(s.mean, 2), vn(s.std, 2), k ? signed(s.up) : 'không có', k < state.size ? signed(s.down) : 'không có']; }),
  }),
};

const FREE = 15; // 50,0% của 30 bài: s1-32B không bị dặn gì, tự dừng (Bảng 4)
const thinking: Scene = {
  title: 'Cho nghĩ bao lâu thì vừa?',
  duration: 11,
  beats: () => {
    const b = BUDGET[state.cap];
    return [
      { at: 0, text: `Mô hình s1 thi AIME, đề toán rất khó, 30 bài. Dặn trước chỉ được nghĩ ${vn(b.cap, 0)} token, hết là phải trả lời: nó làm đúng ${b.right} bài. Bắt dừng quá sớm thì gần như hỏng hết.` },
      { at: 3.8, text: 'Lần khác, nó định dừng thì người ta chèn chữ “Wait”, nghĩa là khoan đã, để nó nghĩ tiếp hai lượt nữa. Đề khó nhích lên một bài. Đề MATH vẫn y nguyên 93%.' },
      { at: 7.4, text: 'Bài dễ mà nghĩ nhiều thì phí. Hỏi “2 cộng 3 bằng mấy”, mô hình QwQ viết 901 token, giải lại 13 lần. DeepSeek-R1 đỡ hơn: bài dễ dưới 7.000 token, bài khó nhất trên 18.000.' },
    ];
  },
  formula: () => { const b = BUDGET[state.cap]; return `${b.right} : ${AIME_SIZE} = ${share(b.right / AIME_SIZE)}     được phép ${vn(b.cap, 0)} token, dùng thật ${vn(b.used, 0)} token\nMột bài đáng giá 100 : 30 = 3,3 điểm phần trăm`; },
  render(f) {
    const { g, t, narrow } = f, grow = Math.max(0.03, seg(t, 0, 2.4));
    const [left, right] = split(f.safe, narrow ? [1.2, 1] : [1.3, 1], narrow, narrow ? 8 : 30);
    g.panel(left.x, left.y, left.w, left.h, 'Đúng mấy bài trong 30 bài thi AIME', C.cyan);
    const plot = new Plot(g, left, [0, BUDGET.length], [0, 18], { l: 36, r: 12, t: 40, b: 42 });
    plot.axes({ yTicks: [0, 5, 10, 15], fy: v => String(v), xLabel: 'Số token được nghĩ' });
    const slot = plot.box.w / BUDGET.length, w = Math.min(70, slot * 0.6);
    BUDGET.forEach((b, i) => {
      const x = plot.px(i + 0.5), y = plot.py(b.right * grow), now = i === state.cap;
      block(g, x - w / 2, y, w, plot.py(0) - y, alpha(C.cyan, now ? 0.92 : 0.42));
      g.text(String(b.right), x, y - 11, { size: 13.5, weight: 700, align: 'center', color: now ? C.cyan : C.ink });
      g.text(vn(b.cap, 0), x, plot.box.y + plot.box.h + 13, { size: 11.5, align: 'center', weight: now ? 700 : 500, color: now ? C.cyan : C.muted });
    });
    g.line([[plot.box.x, plot.py(FREE)], [plot.box.x + plot.box.w, plot.py(FREE)]], C.lime, { width: 1.8, dash: [6, 4] });
    g.text('không dặn gì, tự dừng: 15 bài', plot.box.x + 6, plot.py(FREE) - 11, { size: 12, color: C.lime, weight: 650 });

    const more = seg(t, 3.8, 6);
    g.panel(right.x, right.y, right.w, right.h, narrow ? 'Bắt nghĩ tiếp hai lượt nữa' : 'Bắt nghĩ tiếp hai lượt nữa thì sao', C.lime);
    const x0 = right.x + 8, full = right.w - 16, step = Math.min(124, (right.h - (narrow ? 52 : 86)) / 3);
    WAIT_TWICE.forEach((row, i) => {
      const y = right.y + (narrow ? 42 : 58) + i * step, line = y + (narrow ? 18 : 26);
      g.text(narrow ? row.label : `${row.label} (${row.size} câu)`, right.x + 4, y, { size: narrow ? 11.5 : 13, weight: 600 });
      g.text(row.before === row.after ? `vẫn ${vn(row.after, 1)}%` : `${vn(row.before, 1)}% lên ${vn(row.after, 1)}%`, right.x + right.w - 4, y, { size: narrow ? 11.5 : 13, weight: 700, align: 'right', color: row.before === row.after ? C.muted : C.lime, alpha: Math.max(0.15, more) });
      g.line([[x0, line], [x0 + full, line]], C.edge, { width: 2 });
      g.circle(x0 + full * row.before / 100, line, narrow ? 5 : 7, C.bg0, { stroke: C.muted, width: 2.4 });
      if (more > 0) g.circle(x0 + full * (row.before + (row.after - row.before) * more) / 100, line, narrow ? 3.5 : 5, C.lime);
    });
    if (!narrow) {
      const y = right.y + right.h - 14;
      g.circle(right.x + 12, y, 6, C.bg0, { stroke: C.muted, width: 2.2 }); g.text('tự dừng', right.x + 26, y, { size: 12.5 });
      g.circle(right.x + 112, y, 5, C.lime); g.text('nghĩ thêm hai lượt', right.x + 124, y, { size: 12.5 });
    }
  },
  pointer(event, f) {
    if (event.type !== 'click') return;
    const [left] = split(f.safe, f.narrow ? [1.2, 1] : [1.3, 1], f.narrow, f.narrow ? 8 : 30), i = Math.floor((event.x - left.x - 36) / ((left.w - 48) / BUDGET.length));
    if (event.x > left.x + left.w || event.y > left.y + left.h || !BUDGET[i]) return;
    state.cap = clamp(i, 0, BUDGET.length - 1);
    capSlider?.set(state.cap);
    return true;
  },
  metrics: () => {
    const b = BUDGET[state.cap];
    return [
      { label: 'Được nghĩ', value: `${vn(b.cap, 0)} token`, tone: 'cyan' },
      { label: 'Dùng thật, trung bình', value: `${vn(b.used, 0)} token`, tone: 'violet' },
      { label: 'Làm đúng', value: `${b.right}/${AIME_SIZE}, tức ${vn(b.right / AIME_SIZE * 100, 1)}%`, tone: 'lime' },
    ];
  },
  table: () => ({
    caption: 's1-32B trên AIME 2024. Nguồn: Bảng 12, arXiv:2501.19393.',
    headers: ['Được nghĩ (token)', 'Dùng thật', 'Bài đúng trên 30', 'Tỉ lệ đúng'],
    rows: BUDGET.map(b => [vn(b.cap, 0), vn(b.used, 0), b.right, `${vn(b.right / AIME_SIZE * 100, 1)}%`]),
  }),
};

let capSlider: { set(value: number): void } | undefined;
export const initTestTimeScalingLab = () => glassLab('test-time-scaling', [many, checking, together, thinking], lab => {
  const press = (attribute: string, on: HTMLElement) => lab.root.querySelectorAll<HTMLElement>(`[data-${attribute}]`).forEach(b => b.setAttribute('aria-pressed', String(b === on)));
  lab.range('budget', v => `${v} lần`, v => { state.tries = v; });
  lab.range('wrong', v => `${v}%`, v => { state.wrong = v; });
  lab.on('[data-diff]', 'click', el => { state.level = el.dataset.diff as LevelId; press('diff', el); });
  lab.on('[data-grade]', 'click', el => { state.grade = el.dataset.grade as GradeId; press('grade', el); });
  const right = lab.range('right', v => `${Math.min(v, state.size)} bài`, v => { state.right = v; });
  lab.range('groupsize', v => `${v} bài`, v => {
    state.size = v;
    right.input.max = String(v);
    state.right = Math.min(state.right, v);
    right.set(state.right);
  });
  capSlider = lab.range('thinktokens', v => `${vn(BUDGET[v].cap, 0)} token`, v => { state.cap = v; });
});
