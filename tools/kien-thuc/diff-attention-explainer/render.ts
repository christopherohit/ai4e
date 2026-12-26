import { glassLab, type Frame, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, clamp, pct, seg, split, vn, type Gfx, type Rect } from '../../_shared/glass-lab/gfx';
import {
  ANSWER, HABIT, LAYERS, PAPER, RECEIVERS, SENTENCE, WITHOUT_SINK, WITH_SINK,
  firstRound, isLink, lambdaInit, sentenceMaps, shareOf, subtract, weigh,
} from './model';

export const explainerKind = 'analytical-simulation';

const state = { lambda: 0.8, someone: true, layer: 16, cell: [7, 4] as [number, number], depth: 2, bits: 4, sink: true };

/** Số viên bi: số nguyên thì viết gọn, số lẻ thì một chữ số sau dấu phẩy. */
const count = (x: number) => vn(x, Number.isInteger(Math.round(x * 100) / 100) ? 0 : 1);
const first = () => firstRound(state.someone);
const left = () => subtract(first(), HABIT, state.lambda);
const toneOf = (i: number) => (i === 0 ? C.red : i === ANSWER && state.someone ? C.lime : C.muted);

/** Cỡ bi to nhất mà một chồng `most` viên vẫn nằm gọn trong ô w × h. */
function pitchFor(w: number, h: number, most: number) {
  let best = { per: 4, pitch: 0 };
  for (let per = 4; per <= 12; per++) {
    const pitch = Math.min(w / per, h / Math.ceil(most / per));
    if (pitch > best.pitch) best = { per, pitch };
  }
  return best;
}

type Look = { fill: string | null; stroke?: string; minus?: boolean };
function pile(g: Gfx, cx: number, base: number, { per, pitch }: { per: number; pitch: number }, n: number, look: (i: number) => Look) {
  const r = pitch * 0.4;
  for (let i = 0; i < n; i++) {
    const x = cx + (i % per - (per - 1) / 2) * pitch, y = base - (Math.floor(i / per) + 0.5) * pitch, { fill, stroke, minus } = look(i);
    g.circle(x, y, r, fill, { stroke, width: 1.3 });
    if (minus) g.line([[x - r * 0.5, y], [x + r * 0.5, y]], stroke!, { width: 1.6 });
  }
}

const chapter1: Scene = {
  title: 'Chia bi hai lần, rồi trừ đi thói quen',
  duration: 10,
  beats: () => {
    const rest = left(), total = rest.reduce((a, b) => a + b, 0), over = rest.some(x => x < -0.005);
    return state.someone ? [
      { at: 0, text: 'An có 100 viên bi, phải chia hết. Lần 1, An hỏi ai giữ cục tẩy. Nam đang giữ nên được 26 viên. Bi thừa không biết để đâu, An đổ 50 viên vào cái thùng góc lớp.' },
      { at: 3.4, text: 'Lần 2, An không hỏi gì, chỉ quen tay mà chia. Thùng lại đầy nhất. Đây là phần bi do thói quen, chẳng liên quan tới câu hỏi.' },
      { at: 6.8, text: over
        ? `Trừ ${vn(state.lambda, 2)} phần của lần 2 thì lố tay: có người nợ bi, tức là số âm. Phần của Nam tụt còn ${pct(shareOf(rest, ANSWER))}. Kéo λ về 0,8 để so.`
        : `Lấy lần 1 bớt đi ${vn(state.lambda, 2)} lần 2. Còn ${count(total)} viên, trong đó Nam giữ ${count(rest[ANSWER]!)}. Phần của Nam từ 26% thành ${pct(shareOf(rest, ANSWER))}.` },
    ] : [
      { at: 0, text: 'Lần này không ai giữ cục tẩy. An vẫn phải chia hết 100 viên, nên lại chia theo thói quen. Nhìn bảng này, chẳng ai biết là không có câu trả lời.' },
      { at: 3.4, text: 'Lần 2 không hỏi gì. Hai lần chia giống hệt nhau.' },
      { at: 6.8, text: state.lambda > 0.995
        ? 'Trừ trọn vẹn thì không còn viên nào. Đó là câu “không ai cả”, câu mà luật chia hết 100 viên không cho phép nói.'
        : `Bớt ${vn(state.lambda, 2)} lần thì còn ${count(total)} viên rải rác. Kéo λ lên 1 xem còn bao nhiêu.` },
    ];
  },
  formula: () => `còn lại = lần 1 − λ · lần 2   |   λ = ${vn(state.lambda, 2)}   |   ${RECEIVERS.map((name, i) => `${name}: ${first()[i]} − ${vn(state.lambda, 2)} × ${HABIT[i]} = ${count(left()[i]!)}`).join('   ')}`,
  render(f) {
    const { g, t, narrow } = f, boxes = split(f.safe, [1, 1, 1], narrow, narrow ? 8 : 26), a = first(), rest = left();
    const titles = [state.someone ? 'Lần 1: “Ai giữ cục tẩy?”' : 'Lần 1: hỏi, mà không ai giữ', 'Lần 2: không hỏi gì cả', `Lần 1 bớt đi ${vn(state.lambda, 2)} lần 2`];
    const size = pitchFor(boxes[0]!.w / 4 - 12, boxes[0]!.h - (narrow ? 58 : 92), 60);
    boxes.forEach((box, k) => {
      const open = k === 0 ? 1 : seg(t, k * 3.4 - 0.2, k * 3.4 + 0.5);
      g.ctx.save(); g.ctx.globalAlpha = 0.28 + 0.72 * open;
      g.panel(box.x, box.y, box.w, box.h, titles[k], [C.cyan, C.violet, C.amber][k]);
      g.ctx.restore();
      if (k && !narrow) g.text(k === 1 ? 'bi đặc: phần đem đi trừ' : 'vòng rỗng: viên đã bị trừ', box.x + 4, box.y + 44, { size: 11.5, color: C.muted, alpha: open });
      const base = box.y + box.h - (narrow ? 24 : 50), run = seg(t, k * 3.4 + 0.1, k * 3.4 + 2.6);
      g.line([[box.x + 4, base + 1], [box.x + box.w - 4, base + 1]], C.edge, { width: 1 });
      RECEIVERS.forEach((name, i) => {
        const cx = box.x + box.w * (i + 0.5) / 4, tone = toneOf(i);
        if (k < 2) {
          const n = (k ? HABIT : a)[i]!, taken = k ? Math.round(state.lambda * n) : n;
          pile(g, cx, base, size, Math.round(n * run), j => (j < taken ? { fill: alpha(tone, k ? 0.6 : 0.92) } : { fill: null, stroke: alpha(tone, 0.55) }));
        } else if (open > 0) {
          const v = rest[i]!, keep = Math.round(Math.max(0, v)), debt = Math.round(Math.max(0, -v)), n = Math.max(a[i]!, debt), gone = Math.round((a[i]! - keep) * run);
          pile(g, cx, base, size, n, j => {
            if (debt && j < debt * run) return { fill: null, stroke: C.red, minus: true };
            return j < a[i]! - gone ? { fill: alpha(tone, 0.92) } : { fill: null, stroke: alpha(C.muted, 0.28) };
          });
        }
        const value = k === 0 ? count(a[i]!) : k === 1 ? count(HABIT[i]!) : count(rest[i]!), shown = k === 0 || open > 0.5;
        if (narrow) { g.text(shown ? `${name} ${value}` : name, cx, base + 14, { size: 11, align: 'center', weight: 650, color: tone }); return; }
        g.text(name, cx, base + 15, { size: 12, align: 'center', color: C.muted });
        if (!shown) return;
        g.text(value, cx, base + 36, { size: 17, align: 'center', weight: 700, color: rest[i]! < 0 && k === 2 ? C.red : tone });
        if (k === 2) g.text(`${count(a[i]!)} − ${count(state.lambda * HABIT[i]!)}`, cx, base - (Math.ceil(Math.max(a[i]!, -rest[i]!) / size.per) + 0.5) * size.pitch - 5, { size: 11, align: 'center', color: C.muted, alpha: run });
      });
    });
  },
  metrics: () => {
    const rest = left();
    return state.someone ? [
      { label: 'Phần của Nam ở lần 1', value: pct(first()[ANSWER]! / 100), tone: 'cyan' },
      { label: 'Phần của Nam sau khi trừ', value: pct(shareOf(rest, ANSWER)), tone: 'lime' },
      { label: 'Tổng số bi còn lại', value: count(rest.reduce((a, b) => a + b, 0)), tone: 'amber' },
    ] : [
      { label: 'Phần của Nam ở lần 1', value: pct(first()[ANSWER]! / 100), tone: 'cyan' },
      { label: 'Tổng số bi còn lại', value: count(rest.reduce((a, b) => a + b, 0)), tone: 'amber' },
    ];
  },
  table: () => ({
    caption: 'Ví dụ tự đặt. Lần 1 là softmax thứ nhất, lần 2 là softmax thứ hai.',
    headers: ['', ...RECEIVERS, 'Cộng'],
    rows: [['Lần 1', ...first(), 100], [`${vn(state.lambda, 2)} × lần 2`, ...HABIT.map(x => count(state.lambda * x)), count(state.lambda * 100)], ['Còn lại', ...left().map(count), count(left().reduce((a, b) => a + b, 0))]],
  }),
};

// ——— Phần 2: cả câu tám chữ ———
interface Placed { ox: number; oy: number; cell: number }
let placed: Placed[] = [];
const N = SENTENCE.length;
function heat(g: Gfx, box: Rect, map: number[][], title: string, tone: string, run: number, narrow: boolean): Placed {
  g.panel(box.x, box.y, box.w, box.h, title, tone);
  const label = narrow ? 58 : 62, cell = Math.min((box.w - label) / N, (box.h - 36 - (narrow ? 4 : 58)) / N), ox = box.x + label + (box.w - label - cell * N) / 2, oy = box.y + 38;
  const [ci, cj] = state.cell;
  for (let i = 0; i < N; i++) {
    g.text(SENTENCE[i]!, ox - 8, oy + (i + 0.5) * cell, { size: 11, align: 'right', color: i === ci ? C.ink : C.muted, weight: i === ci ? 700 : 500 });
    for (let j = 0; j <= i; j++) {
      const v = map[i]![j]!, x = ox + j * cell, y = oy + i * cell, color = v < 0 ? C.red : isLink(i, j) ? C.lime : j === 0 ? C.red : C.muted;
      g.ctx.fillStyle = alpha(color, clamp(Math.abs(v) * (isLink(i, j) ? 2.6 : 1.5), 0.03, 0.95) * run);
      g.ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      if (v < -0.005) g.line([[x + 4, y + cell - 4], [x + cell - 4, y + 4]], alpha(C.red, 0.55 * run), { width: 1.2 });
      if (cell >= 30 && Math.abs(v) >= 0.095) g.text(vn(v, 2), x + cell / 2, y + cell / 2, { size: 10.5, align: 'center', weight: 600, color: Math.abs(v) * (isLink(i, j) ? 2.6 : 1.5) > 0.55 ? C.bg0 : C.ink, alpha: run });
    }
  }
  g.ctx.strokeStyle = C.ink; g.ctx.lineWidth = 2; g.ctx.strokeRect(ox + cj * cell, oy + ci * cell, cell, cell);
  if (!narrow) SENTENCE.forEach((word, j) => g.text(j ? word : 'đầu', ox + (j + 0.5) * cell, oy + N * cell + 12, { size: 11, align: 'center', color: j === 0 ? C.red : j === cj ? C.ink : C.muted, weight: j === cj || j === 0 ? 700 : 500 }));
  return { ox, oy, cell };
}

const chapter2: Scene = {
  title: 'Cả câu tám chữ: mỗi hàng là một chữ đang hỏi',
  duration: 10,
  beats: () => {
    const lam = lambdaInit(state.layer);
    return [
      { at: 0, text: 'Bảng thường: chữ nào cũng đổ chừng một nửa vào chữ đầu câu, nên cả cột đầu đỏ rực. Ô xanh lá là chữ mà câu hỏi thật sự tìm. Nó có đó, nhưng chìm.' },
      { at: 3.4, text: `Bảng sau khi trừ: cột đầu câu gần như trống, ô xanh lá nổi lên. Ô có gạch chéo là số âm, vì trừ hơi lố. Cộng mỗi hàng lại chỉ còn ${vn(1 - lam, 2)} thay vì 1.` },
      { at: 6.8, text: `Lớp đầu tiên của mô hình bắt đầu bằng λ = 0,2, càng vào sâu càng trừ mạnh. Lớp ${state.layer} bắt đầu ở ${vn(lam, 2)}. Đó chỉ là điểm xuất phát, sau đó máy tự chỉnh.` },
    ];
  },
  formula: () => 'λ khởi tạo ở lớp l = 0,8 − 0,6 · e^(−0,3 · (l − 1))',
  render(f) {
    const { g, t, narrow } = f, lam = lambdaInit(state.layer), maps = sentenceMaps(lam), [i, j] = state.cell;
    const boxes = split(f.safe, narrow ? [1, 1] : [1.12, 1.12, 0.76], narrow, narrow ? 10 : 24);
    const run = seg(t, 3.2, 4.6);
    placed = [heat(g, boxes[0]!, maps.first, 'Máy thường: chia một lần', C.red, 1, narrow)];
    g.ctx.save(); g.ctx.globalAlpha = 0.25 + 0.75 * run;
    placed.push(heat(g, boxes[1]!, maps.diff, `Chia hai lần rồi trừ, λ = ${vn(lam, 2)}`, C.lime, run, narrow));
    g.ctx.restore();
    if (narrow) return;
    const foot = f.safe.y + f.safe.h - 10, a = maps.first[i]![j]!, b = maps.second[i]![j]!;
    g.text(`“${SENTENCE[i]}” nhìn “${SENTENCE[j]}”: ${vn(a, 2)} − ${vn(lam, 2)} × ${vn(b, 2)} = ${vn(a - lam * b, 2)}`, boxes[0]!.x + 4, foot, { size: 13, weight: 650, color: C.ink });
    const box = boxes[2]!; g.ctx.save(); g.ctx.globalAlpha = 0.25 + 0.75 * seg(t, 6.6, 7.4);
    g.panel(box.x, box.y, box.w, box.h, 'Mỗi lớp bắt đầu trừ mấy phần', C.violet);
    const plot = new Plot(g, box, [1, LAYERS], [0, 1], { l: 36, r: 12, t: 44, b: 74 });
    plot.axes({ xTicks: [1, 10, 19, 28], yTicks: [0, 0.2, 0.8, 1], fx: v => vn(v, 0), fy: v => vn(v, 1), xLabel: 'Lớp thứ mấy' });
    plot.curve(lambdaInit, C.violet, { width: 2.6 }, 120);
    g.circle(plot.px(state.layer), plot.py(lam), 6, C.violet);
    g.tag(`lớp ${state.layer}: ${vn(lam, 2)}`, clamp(plot.px(state.layer), plot.box.x + 48, plot.box.x + plot.box.w - 48), plot.py(lam) + 24, C.violet);
    g.ctx.restore();
  },
  pointer(event) {
    if (event.type !== 'move' && event.type !== 'click') return false;
    for (const { ox, oy, cell } of placed) {
      const j = Math.floor((event.x - ox) / cell), i = Math.floor((event.y - oy) / cell);
      if (i >= 0 && i < N && j >= 0 && j <= i && (i !== state.cell[0] || j !== state.cell[1])) { state.cell = [i, j]; return true; }
    }
    return false;
  },
  metrics: () => {
    const lam = lambdaInit(state.layer), maps = sentenceMaps(lam), [i, j] = state.cell;
    return [
      { label: `“${SENTENCE[i]}” nhìn “${SENTENCE[j]}”, chia một lần`, value: vn(maps.first[i]![j]!, 2), tone: 'cyan' },
      { label: 'Sau khi trừ', value: vn(maps.diff[i]![j]!, 2), tone: 'lime' },
      { label: 'Cộng cả hàng sau khi trừ', value: vn(1 - lam, 2), tone: 'amber' },
    ];
  },
  table: () => ({ caption: 'Bỏ hoặc đổi một bộ phận thì sao? Bảng 6 của bài báo: loss kiểm định của mô hình 1,4B, thấp là tốt.', headers: ['Cách làm', 'Loss'], rows: PAPER.ablation.map(([name, loss]) => [name, vn(loss, 3)]) }),
};

// ——— Phần 3: số đo trong bài báo ———
const percent = (x: number) => Math.round(x * 100);
const chapter3: Scene = {
  title: 'Máy thật để bi vào đâu, và tìm đúng bao nhiêu lần?',
  duration: 10,
  beats: () => {
    const s = PAPER.standard, d = PAPER.differential, k = state.depth;
    return [
      { at: 0, text: `Người ta giấu một câu vào văn bản dài rồi bảo máy đi tìm. Máy thường đặt ${percent(s.answer[k]!)} viên trong 100 vào đúng câu ấy, và ${percent(s.noise[k]!)} viên vào những chữ không liên quan.` },
      { at: 3.4, text: `Máy chia hai lần đặt ${percent(d.answer[k]!)} viên vào đúng câu cần tìm, chỉ ${percent(d.noise[k]!)} viên rơi nhầm. Kéo thanh bên dưới để giấu câu ấy ở chỗ khác.` },
      { at: 6.8, text: 'Giấu càng nhiều câu thì càng khó. Giấu 6 câu rồi hỏi 2 câu, máy thường đúng 55 lần trong 100, máy chia hai lần đúng 85. Giấu đúng 1 câu thì hai máy ngang nhau.' },
    ];
  },
  formula: () => 'Bảng 3 (chú ý đặt vào đâu) và Bảng 2 (tỉ lệ tìm đúng, văn bản 4K token, mô hình 3B), arXiv:2410.05258',
  render(f) {
    const { g, t, narrow } = f, [a, b] = split(f.safe, narrow ? [1.15, 1] : [1.2, 1], narrow, narrow ? 12 : 30);
    g.panel(a!.x, a!.y, a!.w, a!.h, narrow ? '100 viên bi của máy thật' : `100 viên bi của máy thật, câu cần tìm nằm ở ${['đầu', 'một phần tư', 'giữa', 'ba phần tư', 'cuối'][state.depth]} văn bản`, C.lime);
    const halves = split({ x: a!.x, y: a!.y + 36, w: a!.w, h: a!.h - 36 }, [1, 1], false, 20);
    ([['Máy thường', PAPER.standard, 0], ['Máy chia hai lần', PAPER.differential, 3.4]] as const).forEach(([name, data, at], k) => {
      const box = halves[k]!, good = percent(data.answer[state.depth]!), bad = percent(data.noise[state.depth]!), run = seg(t, at, at + 2.4), open = k ? seg(t, 3.2, 3.8) : 1;
      const pitch = Math.min(box.w / 10.4, (box.h - (narrow ? 44 : 66)) / 10), ox = box.x + (box.w - pitch * 10) / 2 + pitch / 2, oy = box.y + 26 + pitch / 2;
      g.text(name, box.x + box.w / 2, box.y + 10, { size: 13, weight: 700, align: 'center', alpha: 0.35 + 0.65 * open });
      for (let i = 0; i < 100; i++) {
        const x = ox + (i % 10) * pitch, y = oy + Math.floor(i / 10) * pitch, on = i < 100 * run;
        g.circle(x, y, pitch * 0.4, on && i < good + bad ? alpha(i < good ? C.lime : C.red, 0.9) : null, { stroke: i < good + bad && on ? undefined : alpha(C.muted, 0.32), width: 1.2 });
      }
      const foot = oy + pitch * 9.5 + (narrow ? 11 : 20);
      if (open < 0.5) return;
      g.text(narrow ? `đúng ${good}` : `đúng chỗ ${good}`, box.x + box.w / 2 - 10, foot, { size: narrow ? 11 : 12.5, align: 'right', weight: 700, color: C.lime });
      g.text(narrow ? `nhầm ${bad}` : `không liên quan ${bad}`, box.x + box.w / 2 + 6, foot, { size: narrow ? 11 : 12.5, weight: 700, color: C.red });
    });

    const open = seg(t, 6.6, 7.2); g.ctx.save(); g.ctx.globalAlpha = 0.25 + 0.75 * open;
    g.panel(b!.x, b!.y, b!.w, b!.h, 'Tìm đúng bao nhiêu lần trong 100', C.amber);
    const plot = new Plot(g, b!, [0, 4], [0, 112], { l: 34, r: 8, t: narrow ? 34 : 62, b: narrow ? 34 : 52 });
    plot.axes({ yTicks: [0, 50, 100], fy: v => vn(v, 0) });
    PAPER.needles.forEach((row, i) => {
      const w = plot.box.w / 4 * 0.33, cx = plot.px(i + 0.5);
      ([[row.standard, C.red, -1], [row.differential, C.lime, 1]] as const).forEach(([v, tone, side]) => {
        const x = cx + (side < 0 ? -w - 2 : 2), top = plot.py(v * 100 * seg(t, 6.8 + i * 0.4, 8.2 + i * 0.4));
        g.ctx.fillStyle = alpha(tone, 0.82); g.ctx.fillRect(x, top, w, plot.py(0) - top);
        g.text(vn(v * 100, 0), x + w / 2, top - 10, { size: 12, weight: 700, align: 'center', color: tone });
      });
      g.text(`giấu ${row.hidden}`, cx, plot.box.y + plot.box.h + 14, { size: 11.5, align: 'center', color: C.ink });
      if (!narrow) g.text(`hỏi ${row.asked}`, cx, plot.box.y + plot.box.h + 31, { size: 11.5, align: 'center', color: C.muted });
    });
    if (!narrow) {
      g.text('Máy thường', plot.box.x, b!.y + 44, { size: 12, weight: 700, color: C.red });
      g.text('Máy chia hai lần', plot.box.x + 104, b!.y + 44, { size: 12, weight: 700, color: C.lime });
    }
    g.ctx.restore();
  },
  metrics: () => {
    const k = state.depth;
    return [
      { label: 'Đặt đúng chỗ', value: `${percent(PAPER.standard.answer[k]!)} → ${percent(PAPER.differential.answer[k]!)}`, tone: 'lime' },
      { label: 'Rơi vào chữ không liên quan', value: `${percent(PAPER.standard.noise[k]!)} → ${percent(PAPER.differential.noise[k]!)}`, tone: 'red' },
      { label: 'Giấu 6, hỏi 2: tìm đúng', value: '55 → 85', tone: 'amber' },
    ];
  },
  table: () => ({
    caption: 'Bảng 3 của bài báo: phần chú ý theo vị trí câu trả lời. Phần còn lại (chữ đầu câu, câu hỏi…) bài báo không tách riêng.',
    headers: ['Câu trả lời nằm ở', 'Thường: đúng chỗ', 'Thường: không liên quan', 'Chia hai lần: đúng chỗ', 'Chia hai lần: không liên quan'],
    rows: PAPER.depths.map((d, i) => [`${d}%`, ...[PAPER.standard, PAPER.differential].flatMap(m => [vn(m.answer[i]!, 2), vn(m.noise[i]!, 2)])]),
  }),
};

// ——— Phần 4: cái cân ít vạch ———
const chapter4: Scene = {
  title: 'Cái thùng quá nặng làm hỏng cái cân ít vạch',
  duration: 10,
  beats: () => {
    const items = state.sink ? WITH_SINK : WITHOUT_SINK, { marks, step, read } = weigh(items, state.bits), lost = read.slice(1).filter(x => x === 0).length;
    return [
      { at: 0, text: `Cân ${state.bits} bit có ${marks} vạch, và vạch cuối phải vừa vật nặng nhất. ${state.sink ? 'Trên bàn có cái thùng nặng 70' : 'Không còn cái thùng, vật nặng nhất chỉ là 7'}, nên mỗi vạch bằng ${vn(step, step < 1 ? 2 : Number.isInteger(step) ? 0 : 1)}.` },
      { at: 3.4, text: lost
        ? `Vật nào cũng bị làm tròn về vạch gần nhất. ${lost === 1 ? 'Một' : lost === 2 ? 'Hai' : 'Ba'} vật nhẹ rơi về 0, như chưa từng có mặt trên bàn. Thử tắt cái thùng, hoặc thêm bit.`
        : 'Vật nào cũng rơi về vạch gần nhất, và lần này vạch đủ dày để phân biệt 2, 4 và 6.' },
      { at: 6.8, text: 'Trong mô hình thật, điểm chú ý lớn nhất của máy thường là 318, còn điểm nằm giữa hàng chỉ 5,4. Máy chia hai lần có đỉnh 38,8. Bài báo đo được: cân 4 bit của nó cho điểm ngang cân 6 bit của máy thường.' },
    ];
  },
  formula: () => { const { marks, step } = weigh(state.sink ? WITH_SINK : WITHOUT_SINK, state.bits); return `số vạch = 2^(${state.bits} − 1) − 1 = ${marks}   |   mỗi vạch = ${state.sink ? 70 : 7} : ${marks} = ${vn(step, 2)}`; },
  render(f) {
    const { g, t, narrow } = f, [a, b] = split(f.safe, narrow ? [1.2, 1] : [1.35, 1], narrow, narrow ? 12 : 34);
    const items = state.sink ? WITH_SINK : WITHOUT_SINK, { step, read } = weigh(items, state.bits), top = 12, names = [state.sink ? 'thùng' : 'nặng nhất', 'Hoa', 'Nam', 'Vy'];
    g.panel(a!.x, a!.y, a!.w, a!.h, `Cân ${state.bits} bit: mỗi vạch bằng ${vn(step, step < 1 ? 2 : Number.isInteger(step) ? 0 : 1)}`, C.violet);
    const plot = new Plot(g, a!, [0, 4], [0, top], { l: 38, r: 12, t: narrow ? 42 : 58, b: narrow ? 36 : 56 });
    const show = seg(t, 0.2, 1.6), snap = seg(t, 3.5, 5.6), every = Math.max(1, Math.ceil(5 / (step / top * plot.box.h)));
    for (let m = 0; m * step <= top + 1e-9; m += every) {
      const y = plot.py(m * step); g.line([[plot.box.x, y], [plot.box.x + plot.box.w, y]], alpha(C.violet, step / top * plot.box.h < 14 ? 0.2 : 0.42), { width: 1, alpha: show });
      if (step / top * plot.box.h * every > 15) g.text(vn(m * step, Number.isInteger(step) ? 0 : 1), plot.box.x - 7, y, { size: 11, align: 'right', color: C.violet, alpha: show });
    }
    items.forEach((x, i) => {
      const w = plot.box.w / 4 * 0.44, px = plot.px(i + 0.5) - w / 2, value = x + (read[i]! - x) * snap, y = plot.py(Math.min(top + 0.9, value)), tone = i === 0 ? C.red : i === ANSWER ? C.lime : C.cyan;
      g.ctx.fillStyle = alpha(tone, 0.8); g.ctx.fillRect(px, y, w, Math.max(2, plot.py(0) - y));
      if (x <= top) g.line([[px - 5, plot.py(x)], [px + w + 5, plot.py(x)]], C.ink, { width: 2, dash: [4, 3] });
      g.text(names[i]!, px + w / 2, plot.box.y + plot.box.h + 14, { size: 12, align: 'center', color: C.muted });
      const label = `${count(x)} → ${count(Math.round(read[i]! * 10) / 10)}`;
      if (!narrow) g.text(snap > 0.4 ? label : count(x), px + w / 2, plot.box.y + plot.box.h + 34, { size: 14, align: 'center', weight: 700, color: snap > 0.4 && Math.abs(read[i]! - x) > 0.5 ? C.red : C.ink });
      else g.text(snap > 0.4 ? label : count(x), px + w / 2, plot.box.y + plot.box.h + 28, { size: 11, align: 'center', weight: 700, color: C.ink });
    });
    if (state.sink) g.text('còn cao gấp sáu lần khung này', plot.px(0.5) + plot.box.w / 4 * 0.22 + 10, plot.box.y + 2, { size: 11.5, color: C.red });
    if (!narrow) g.text('nét đứt: số thật', plot.box.x + plot.box.w, a!.y + 42, { size: 11.5, color: C.muted, align: 'right' });

    g.ctx.save(); g.ctx.globalAlpha = 0.25 + 0.75 * seg(t, 6.6, 7.2);
    g.panel(b!.x, b!.y, b!.w, b!.h, 'Đo trong mô hình thật: điểm chú ý', C.amber);
    const rows = [['Máy thường', PAPER.logits.standard, C.red], ['Máy chia hai lần', PAPER.logits.differential, C.lime]] as const, x0 = b!.x + 4, full = b!.w - 74, rowH = (b!.h - 44) / 2;
    rows.forEach(([name, data, tone], i) => {
      const y = b!.y + 40 + i * rowH, run = seg(t, 6.9 + i * 0.5, 8.6 + i * 0.5), bh = Math.min(26, rowH * 0.2);
      g.text(name, x0, y + 10, { size: 13, weight: 700, color: tone });
      ([['lớn nhất', data.top, 0.9], ['ở giữa hàng', data.median, 0.45]] as const).forEach(([what, v, a2], k) => {
        const by = y + 24 + k * (bh + (narrow ? 6 : 26)), w = Math.max(3, full * v / 318 * run);
        if (!narrow) g.text(what, x0, by + 4, { size: 11.5, color: C.muted });
        const barY = narrow ? by : by + 14;
        g.ctx.fillStyle = alpha(tone, a2); g.ctx.fillRect(x0, barY, w, bh);
        g.text(vn(v, 1), x0 + w + 8, barY + bh / 2, { size: 13, weight: 700, color: C.ink });
      });
    });
    g.ctx.restore();
  },
  metrics: () => {
    const items = state.sink ? WITH_SINK : WITHOUT_SINK, { step, read } = weigh(items, state.bits), off = items.slice(1).reduce((sum, x, i) => sum + Math.abs(x - read[i + 1]!), 0);
    return [
      { label: 'Mỗi vạch bằng', value: vn(step, 2), tone: 'violet' },
      { label: 'Cân lệch, cộng ba bạn', value: vn(off, 1), tone: 'red' },
      { label: 'Điểm lớn nhất trong máy thật', value: '318 → 38,8', tone: 'amber' },
    ];
  },
  table: () => ({
    caption: 'Bảng 5 của bài báo: độ lớn của các con số bên trong mô hình.',
    headers: ['', 'Máy thường: lớn nhất', 'Máy thường: trung vị', 'Chia hai lần: lớn nhất', 'Chia hai lần: trung vị'],
    rows: ([['Điểm chú ý (trước softmax)', PAPER.logits], ['Trạng thái ẩn', PAPER.hidden]] as const).map(([name, d]) => [name, vn(d.standard.top, 1), vn(d.standard.median, 1), vn(d.differential.top, 1), vn(d.differential.median, 1)]),
  }),
};

export const initDiffAttentionLab = () => glassLab('diff-attention', [chapter1, chapter2, chapter3, chapter4], lab => {
  const press = (name: string, set: (value: string) => void) => lab.on(`[data-${name}]`, 'click', el => {
    set(el.dataset[name]!);
    lab.root.querySelectorAll(`[data-${name}]`).forEach(b => b.setAttribute('aria-pressed', String(b === el)));
  });
  lab.range('lambda', v => vn(v, 2), v => { state.lambda = v; });
  press('holder', v => { state.someone = v === 'nam'; });
  lab.range('layer', v => `lớp ${v} trong ${LAYERS}`, v => { state.layer = v; });
  lab.range('depth', v => ['đầu văn bản', 'một phần tư', 'giữa văn bản', 'ba phần tư', 'cuối văn bản'][v]!, v => { state.depth = v; });
  lab.range('bits', v => `${v} bit, ${2 ** (v - 1) - 1} vạch`, v => { state.bits = v; });
  press('sink', v => { state.sink = v === 'on'; });
});
