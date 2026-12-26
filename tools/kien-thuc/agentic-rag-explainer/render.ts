import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, clamp, lerp, pct, seg, split, vn, type Gfx, type Rect } from '../../_shared/glass-lab/gfx';
import { DRAFTS, PAPERS, READERS, SHARED, TIE, carefulAnswer, decide, draftScore, lanes, readsAfter, type Action, type PaperId } from './model';

export const explainerKind = 'worked-example';
const state = { paper: 'old' as PaperId, trust: 0.5, drop: -0.5, weight: 1, rounds: 3, reader: 0, easy: 80, ratio: 5, accuracy: 1 };

/** Độ rõ của một phần: mờ khi chưa tới lượt, rõ dần khi được kể tới. */
const show = (t: number, from: number, to: number) => 0.16 + 0.84 * seg(t, from, to);

const leading = (size: number) => Math.max(12.5, size * 1.1) * 1.36;
function wrap(g: Gfx, text: string, width: number, size: number, weight: number) {
  const rows: string[] = [];
  let row = '';
  for (const word of text.split(' ')) {
    const next = row ? `${row} ${word}` : word;
    if (row && g.measure(next, size, weight) > width) { rows.push(row); row = word; } else row = next;
  }
  if (row) rows.push(row);
  return rows;
}
interface Ink { size?: number; weight?: number; color?: string; align?: CanvasTextAlign; alpha?: number }
/** Viết một câu tự xuống dòng, y là giữa dòng đầu. Trả về y của dòng kế tiếp. */
function write(g: Gfx, text: string, x: number, y: number, width: number, { size = 12, weight = 500, color = C.ink, align = 'left', alpha: a = 1 }: Ink = {}) {
  const rows = wrap(g, text, width, size, weight);
  rows.forEach((row, i) => g.text(row, x, y + i * leading(size), { size, weight, color, align, alpha: a }));
  return y + rows.length * leading(size);
}
/** Ô chữ: một dòng đậm và một dòng giải thích, nằm giữa ô. */
function card(g: Gfx, r: Rect, head: string, body: string, color: string, on = true, a = 1) {
  const big = g.w >= 720 ? 14 : 12.5, small = g.w >= 720 ? 12.8 : 11.5;
  const { ctx } = g, width = r.w - 14, heads = wrap(g, head, width, big, 700), bodies = body ? wrap(g, body, width, small, 500) : [];
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = alpha(color, on ? 0.13 : 0.03); ctx.strokeStyle = alpha(color, on ? 1 : 0.4); ctx.lineWidth = on ? 2 : 1.2;
  ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.fill(); ctx.stroke(); ctx.restore();
  const total = heads.length * leading(big) + bodies.length * leading(small);
  let y = r.y + (r.h - total) / 2 + leading(big) / 2;
  for (const row of heads) { g.text(row, r.x + r.w / 2, y, { size: big, weight: 700, color: on ? color : C.muted, align: 'center', alpha: a }); y += leading(big); }
  y -= (leading(big) - leading(small)) / 2;
  for (const row of bodies) { g.text(row, r.x + r.w / 2, y, { size: small, color: on ? C.ink : C.muted, align: 'center', alpha: a }); y += leading(small); }
}
function bar(g: Gfx, x: number, y: number, w: number, h: number, color: string, a = 1) {
  if (w <= 0) return;
  g.ctx.save(); g.ctx.globalAlpha = a; g.ctx.fillStyle = color; g.ctx.fillRect(x, y, w, h); g.ctx.restore();
}

const ACTIONS: Record<Exclude<Action, 'skip'>, { head: string; body: string; tone: () => string }> = {
  drop: { head: 'Bỏ hẳn', body: 'viết lại câu hỏi cho rõ, đi hỏi chỗ khác', tone: () => C.red },
  mix: { head: 'Giữ một phần', body: 'lấy dòng dùng được, rồi hỏi thêm chỗ khác', tone: () => C.amber },
  trust: { head: 'Tin', body: 'cắt dòng thừa, chỉ đọc dòng về giá vé', tone: () => C.lime },
};
const question = (narrow: boolean) => (state.paper === 'known' ? (narrow ? '“Cần đồ bơi không?”' : '“Đi bơi có cần mang đồ bơi không?”') : narrow ? '“Vé bao nhiêu?”' : '“Vé công viên nước bao nhiêu?”');

const checkScene: Scene = {
  title: 'Bi thấy là đọc luôn, Na soát rồi mới đọc',
  duration: 10,
  beats: () => {
    const paper = PAPERS[state.paper], action = decide(state.paper, state.trust, state.drop), out = carefulAnswer(state.paper, action);
    if (action === 'skip') return [
      { at: 0, text: 'Ba hỏi: “Đi bơi có cần mang đồ bơi không?”. Bi vẫn chạy đi lục ngăn kéo, vì hễ có câu hỏi là Bi lục.' },
      { at: 3.4, text: 'Na tự hỏi trước: câu này mình biết chắc chưa? Chắc rồi, thì trả lời luôn.' },
      { at: 6.8, text: 'Không tìm cũng là một lựa chọn. Vừa nhanh, vừa khỏi vớ phải tờ giấy làm mình rối.' },
    ];
    const why = {
      drop: `Dưới ${vn(state.drop, 2)} nên Na bỏ hẳn tờ này, viết câu hỏi cho rõ hơn rồi gọi quầy vé. Na đáp ${out.text}.`,
      mix: `Nằm giữa hai mức nên Na chỉ giữ dòng dùng được rồi hỏi thêm quầy vé. Na đáp: ${out.text}${out.ok ? '.' : ' Hai giá đá nhau, vì tờ cũ chưa bị bỏ.'}`,
      trust: `Từ ${vn(state.trust, 2)} trở lên nên Na tin, nhưng cắt bỏ dòng thừa trước khi đọc. Na đáp: ${out.text}${out.ok ? '.' : ', chưa đủ rõ, vì mức tin đặt thấp quá.'}`,
    }[action];
    return [
      { at: 0, text: `Ba hỏi: “Vé công viên nước bao nhiêu?”. Bi mở ngăn kéo, gặp tờ nào đọc tờ ấy. Lần này là “${paper.name}”, Bi đáp: ${paper.naive}.` },
      { at: 3.4, text: `Na chấm tờ giấy trước, từ −1 (chẳng liên quan) tới 1 (đúng thứ cần tìm). Tờ này được ${vn(paper.score, 1)} điểm.` },
      { at: 6.8, text: why },
    ];
  },
  formula: () => `điểm ≥ ${vn(state.trust, 2)}: tin   |   điểm < ${vn(state.drop, 2)}: bỏ   |   còn lại: giữ một phần và tìm thêm\nCRAG chọn hai mức riêng cho từng bộ câu hỏi: PopQA 0,59 và −0,99; PubHealth 0,5 và −0,91; Biography 0,95 và −0,91.`,
  render({ g, t, narrow, safe }) {
    const paper = PAPERS[state.paper], action = decide(state.paper, state.trust, state.drop), out = carefulAnswer(state.paper, action);
    const [top, main] = split(safe, narrow ? [0.54, 1.46] : [0.55, 1.45], true, narrow ? 8 : 14);
    g.panel(top.x, top.y, top.w, top.h, 'Bi: tìm thấy là đọc luôn', C.red);
    const lane = split({ x: top.x + 4, y: top.y + 38, w: top.w - 8, h: top.h - 42 }, [1.2, 1, 1], false, narrow ? 18 : 60);
    const steps: [string, string, string][] = [
      ['Ba hỏi', question(narrow), C.cyan],
      [state.paper === 'known' ? 'Vẫn đi lục' : 'Gặp tờ này', state.paper === 'known' ? 'dù chẳng cần' : paper.name, C.cyan],
      ['Bi đáp', paper.naive, paper.naiveOk ? C.lime : C.red],
    ];
    steps.forEach(([head, body, color], i) => {
      const a = show(t, i * 0.7, i * 0.7 + 0.8);
      card(g, lane[i]!, head, body, color, i === 2 || i === 1, a);
      if (i) g.arrow(lane[i - 1]!.x + lane[i - 1]!.w + 3, lane[i]!.y + lane[i]!.h / 2, lane[i]!.x - 3, lane[i]!.y + lane[i]!.h / 2, C.muted, { width: 2, head: 9, alpha: a });
    });

    g.panel(main.x, main.y, main.w, main.h, 'Na: soát trước, rồi mới đọc', C.lime);
    const box = { x: main.x + 4, y: main.y + 38, w: main.w - 8, h: main.h - 40 };
    if (action === 'skip') {
      const a1 = show(t, 3.4, 4.4), a2 = show(t, 6.8, 7.8), row = split({ x: box.x, y: box.y + box.h * 0.2, w: box.w, h: Math.min(120, box.h * 0.5) }, [1, 1], false, narrow ? 26 : 90);
      card(g, row[0]!, 'Mình biết chắc chưa?', 'Chắc rồi. Khỏi mở ngăn kéo.', C.cyan, true, a1);
      g.arrow(row[0]!.x + row[0]!.w + 4, row[0]!.y + row[0]!.h / 2, row[1]!.x - 4, row[1]!.y + row[1]!.h / 2, C.lime, { width: 2.4, head: 10, alpha: a2 });
      card(g, row[1]!, 'Na đáp', `${out.text}. Không tốn lượt tìm nào.`, C.lime, true, a2);
      return;
    }
    // Thước chấm điểm từ −1 tới 1, chia ba vùng theo hai mức
    const x0 = box.x + (narrow ? 6 : 24), x1 = box.x + box.w - (narrow ? 6 : 24), at = (v: number) => lerp(x0, x1, (v + 1) / 2);
    const axis = box.y + (narrow ? 34 : 44), a = show(t, 3.4, 4.2);
    bar(g, x0, axis, at(state.drop) - x0, 14, alpha(C.red, 0.34), a);
    bar(g, at(state.drop), axis, at(state.trust) - at(state.drop), 14, alpha(C.amber, 0.3), a);
    bar(g, at(state.trust), axis, x1 - at(state.trust), 14, alpha(C.lime, 0.34), a);
    for (const v of [-1, state.drop, state.trust, 1]) {
      g.line([[at(v), axis - 3], [at(v), axis + 18]], C.ink, { width: 1.4, alpha: a, cap: 'butt' });
      const edge = v === -1 ? 'left' : v === 1 ? 'right' : 'center';
      const hidden = (v === state.drop && at(v) - x0 < 46) || (v === state.trust && x1 - at(v) < 40);
      if (!hidden) g.text(vn(v, Number.isInteger(v) ? 0 : 2), v === -1 ? x0 : v === 1 ? x1 : at(v), axis + 28, { size: 11.5, color: C.muted, align: edge, alpha: a });
    }
    // Ba cách xử lý, nối với vùng của mình
    const cols = split({ x: box.x, y: axis + (narrow ? 56 : 76), w: box.w, h: narrow ? 102 : Math.min(104, box.h * 0.33) }, [1, 1, 1], false, narrow ? 8 : 26);
    const middles = [(-1 + state.drop) / 2, (state.drop + state.trust) / 2, (state.trust + 1) / 2];
    const b = show(t, 6.8, 7.6);
    (['drop', 'mix', 'trust'] as const).forEach((key, i) => {
      const item = ACTIONS[key], col = cols[i]!, on = key === action, a2 = on ? b : Math.min(b, 0.75);
      g.line([[at(middles[i]!), axis + 38], [at(middles[i]!), axis + 44], [col.x + col.w / 2, col.y - 8], [col.x + col.w / 2, col.y]], on ? item.tone() : C.edge, { width: on ? 2.4 : 1.2, alpha: a2 });
      card(g, col, item.head, item.body, item.tone(), on, a2);
    });
    // Điểm của tờ giấy trượt tới chỗ của nó
    const px = lerp(at(-1), at(paper.score), seg(t, 3.8, 5.4)), half = g.measure(`${paper.name}: ${vn(paper.score, 1)}`, 11.5, 600) / 2 + 10;
    g.polygon([[px, axis - 1], [px - 7, axis - 12], [px + 7, axis - 12]], alpha(C.ink, a));
    if (t >= 3.4) g.tag(`${paper.name}: ${vn(paper.score, 1)}`, clamp(px, box.x + half, box.x + box.w - half), axis - 25, C.ink);
    // Câu trả lời của Na
    const from = cols[['drop', 'mix', 'trust'].indexOf(action)]!, w = Math.min(narrow ? 190 : 300, box.w), cx = from.x + from.w / 2;
    const answer = { x: clamp(cx - w / 2, box.x, box.x + box.w - w), y: from.y + from.h + (narrow ? 18 : 30), w, h: narrow ? 38 : 64 }, c = show(t, 8, 8.8);
    g.arrow(cx, from.y + from.h + 3, cx, answer.y - 3, out.ok ? C.lime : C.red, { width: 2.4, head: 9, alpha: c });
    card(g, answer, `Na đáp: ${out.text}`, narrow ? '' : out.searches === 1 ? 'tốn một lượt tìm' : 'tốn hai lượt tìm', out.ok ? C.lime : C.red, true, c);
  },
  metrics: () => {
    const paper = PAPERS[state.paper], out = carefulAnswer(state.paper, decide(state.paper, state.trust, state.drop));
    return [
      { label: 'Bi đáp', value: paper.naive, tone: paper.naiveOk ? 'lime' : 'red' },
      { label: 'Na đáp', value: out.text, tone: out.ok ? 'lime' : 'red' },
      { label: 'Số lượt tìm của Na', value: String(out.searches), tone: 'amber' },
    ];
  },
};

const PARTS = [
  { name: 'nghe trôi chảy', tone: () => C.cyan }, { name: 'có bằng chứng', tone: () => C.lime }, { name: 'hai mục còn lại', tone: () => C.muted },
] as const;
const draftTone = (id: 'A' | 'B') => (id === 'A' ? C.red : C.violet);
const winner = () => (Math.abs(state.weight - TIE) < 1e-9 ? null : state.weight > TIE ? DRAFTS[1]! : DRAFTS[0]!);

const scoreScene: Scene = {
  title: 'Hai câu trả lời, câu nào được giữ?',
  duration: 10,
  beats: () => {
    const [a, b] = DRAFTS.map(draft => draftScore(draft, state.weight)) as [number, number], best = winner();
    return [
      { at: 0, text: 'Na viết sẵn hai câu. Câu A nghe hay hơn, nhưng chuyện tặng kem không có trong tờ giấy nào. Câu B khô khan, bù lại chỗ nào cũng dò lại được.' },
      { at: 3.4, text: `Mỗi câu được cộng bốn mục. Hai mục cuối (đúng chuyện đang hỏi, có ích) hai câu bằng nhau. Bằng chứng đang nặng ${vn(state.weight, 2)} phần, nên câu A được ${vn(a, 2)} và câu B được ${vn(b, 2)}. ${best ? `Giữ câu ${best.id}.` : 'Hai câu hoà.'}` },
      { at: 6.8, text: `Kéo bằng chứng xuống dưới ${vn(TIE, 2)} thì câu bịa thắng. Đặt cao hơn thì câu có nguồn thắng. Chỉ đổi một con số lúc trả lời, không phải dạy lại máy.` },
    ];
  },
  formula: () => `điểm = trôi chảy + 1 × liên quan + w × bằng chứng + 0,5 × có ích,   w = ${vn(state.weight, 2)}\n1 ; 1 ; 0,5 là trọng số mặc định trong bài Self-RAG.`,
  render({ g, t, narrow, safe }) {
    const [left, right] = split(safe, narrow ? [1.12, 1] : [1.28, 1], narrow, narrow ? 10 : 26);
    g.panel(left.x, left.y, left.w, left.h, 'Cộng điểm cho từng câu', C.cyan);
    const x = left.x + 4, w = left.w - 8, best = winner();
    let lx = x;
    PARTS.forEach(part => { bar(g, lx, left.y + 40, 11, 11, part.tone()); g.text(part.name, lx + 16, left.y + 46, { size: 11.5, color: C.muted }); lx += g.measure(part.name, 11.5) + (narrow ? 26 : 34); });
    const slot = (left.h - 62) / 2, scale = w / 3.9, thick = narrow ? 18 : Math.min(54, slot * 0.36), lift = narrow ? 0 : slot * 0.08;
    DRAFTS.forEach((draft, i) => {
      const y = left.y + 66 + i * slot + lift, a = show(t, i * 1.2, i * 1.2 + 0.9), grow = seg(t, 3.4 + i * 0.4, 5 + i * 0.4), on = best?.id === draft.id;
      const next = write(g, `Câu ${draft.id}: ${draft.text}`, x, y + 8, w, { size: narrow ? 13 : 14.5, weight: 700, color: draftTone(draft.id), alpha: a });
      let bx = x;
      for (const [value, color] of [[draft.fluency, C.cyan], [state.weight * draft.support, C.lime], [SHARED, alpha(C.muted, 0.55)]] as const) { bar(g, bx, next, value * scale * grow, thick, color, a); bx += value * scale * grow; }
      const total = draftScore(draft, state.weight);
      if (grow > 0.95) g.text(vn(total, 2), bx + 8, next + thick / 2, { size: narrow ? 14 : 17, weight: 700, color: on ? C.lime : C.muted });
      const sum = `${vn(draft.fluency, 1)} + ${vn(state.weight, 2)} × ${vn(draft.support, 1)} + ${vn(SHARED, 1)} = ${vn(total, 2)}${on ? '   được giữ' : ''}`;
      g.text(sum, x, next + thick + (narrow ? 14 : 20), { size: narrow ? 12 : 13.5, color: on ? C.lime : C.muted, weight: on ? 700 : 500, alpha: show(t, 4.6, 5.4) });
    });

    g.panel(right.x, right.y, right.w, right.h, 'Điểm đổi theo độ nặng của bằng chứng', C.violet);
    const plot = new Plot(g, right, [0, 2], [1.6, 3.8], { l: 38, r: 12, t: 40, b: 38 }), b = show(t, 6.8, 7.6);
    plot.axes({ xTicks: [0, 0.5, 1, 1.5, 2], yTicks: [2, 2.5, 3, 3.5], fx: v => vn(v, 1), fy: v => vn(v, 1), xLabel: 'bằng chứng nặng mấy phần' });
    for (const draft of DRAFTS) {
      plot.curve(v => draftScore(draft, v), draftTone(draft.id), { width: 3, alpha: b }, 2);
      g.text(`câu ${draft.id}`, plot.px(1.72), plot.py(draftScore(draft, 1.72)) + (draft.id === 'A' ? 16 : -16), { size: 12, weight: 700, color: draftTone(draft.id), align: 'center', alpha: b });
      g.circle(plot.px(state.weight), plot.py(draftScore(draft, state.weight)), 5.5, draftTone(draft.id), { stroke: C.bg0, width: 1.5, alpha: b });
    }
    plot.line([[state.weight, 1.6], [state.weight, 3.8]], C.muted, { width: 1.4, dash: [4, 4], alpha: b });
    g.circle(plot.px(TIE), plot.py(draftScore(DRAFTS[0]!, TIE)), 8, null, { stroke: C.ink, width: 1.8, alpha: b });
    g.text(`hoà ở ${vn(TIE, 2)}`, plot.px(TIE) + 2, plot.py(draftScore(DRAFTS[0]!, TIE)) + 20, { size: 11.5, color: C.ink, align: 'left', alpha: b });
  },
  metrics: () => {
    const best = winner();
    return [
      { label: 'Câu A (bịa chuyện tặng kem)', value: vn(draftScore(DRAFTS[0]!, state.weight), 2), tone: best?.id === 'A' ? 'lime' : 'red' },
      { label: 'Câu B (có nguồn)', value: vn(draftScore(DRAFTS[1]!, state.weight), 2), tone: best?.id === 'B' ? 'lime' : 'red' },
      { label: 'Được giữ', value: best ? `Câu ${best.id}` : 'Hoà', tone: best?.id === 'B' ? 'lime' : 'red' },
    ];
  },
};

const row = (key: string) => READERS[state.reader]!.rows.find(item => item.key === key)!;
const roundsScene: Scene = {
  title: 'Tìm thêm vòng nữa: được bao nhiêu, mất bao nhiêu?',
  duration: 10,
  beats: () => {
    const sum = Array.from({ length: state.rounds }, (_, i) => i + 1).join(' + '), one = row('one'), multi = row('multi'), oracle = row('oracle');
    return [
      { at: 0, text: `Vòng một Na đọc 1 tờ. Vòng hai nhặt thêm 1 tờ, nhưng phải đọc lại cả tờ cũ, vậy là 2. ${state.rounds > 1 ? `Hết vòng ${state.rounds}, Na đã đọc ${sum} = ${readsAfter(state.rounds)} lượt.` : 'Mới một vòng thì chưa tốn mấy.'}` },
      { at: 3.4, text: `Đo thật trong bài Adaptive-RAG, mô hình ${READERS[state.reader]!.name}: tra một lần được ${vn(one.f1)} điểm. Câu nào cũng tra nhiều bước thì được ${vn(multi.f1)} điểm, mà chờ lâu gấp ${vn(multi.time)} lần.` },
      { at: 6.8, text: `Nếu có người phân loại hoàn hảo, câu nào cần mới tra kỹ, thì được tới ${vn(oracle.f1)} điểm mà chỉ chờ ${vn(oracle.time)} lần. Biết lúc nào nên tìm lợi hơn cứ tìm thật nhiều.` },
    ];
  },
  formula: () => `1 + 2 + … + h = h(h + 1)/2;   h = ${state.rounds} thì ${readsAfter(state.rounds)} lượt đọc\nMỗi tờ d token, câu hỏi q token: tổng số token phải đọc là h·q + d·h(h + 1)/2`,
  render({ g, t, narrow, safe }) {
    const [left, right] = split(safe, narrow ? [1, 1.12] : [1, 1.22], narrow, narrow ? 10 : 30);
    g.panel(left.x, left.y, left.w, left.h, 'Vòng nào cũng đọc lại các tờ cũ', C.cyan);
    const base = left.y + left.h - 24, colW = Math.min(76, (left.w - 12) / 6), size = Math.min(colW - 8, (base - left.y - 66) / 6), x0 = left.x + 4 + (left.w - 8 - colW * 6) / 2;
    for (let i = 1; i <= 6; i++) {
      const on = i <= state.rounds, a = on ? show(t, (i - 1) * 0.45, (i - 1) * 0.45 + 0.6) : 1, cx = x0 + (i - 0.5) * colW;
      for (let k = 0; k < i; k++) {
        const y = base - 12 - (k + 1) * size, fresh = k === i - 1;
        g.ctx.save(); g.ctx.globalAlpha = a; g.ctx.fillStyle = on ? alpha(C.cyan, fresh ? 0.88 : 0.26) : 'transparent'; g.ctx.strokeStyle = on ? alpha(C.cyan, 0.9) : C.edge; g.ctx.lineWidth = 1.2;
        g.ctx.beginPath(); g.ctx.rect(cx - size * 0.42, y + 2, size * 0.84, size - 4); g.ctx.fill(); g.ctx.stroke(); g.ctx.restore();
      }
      g.text(narrow ? String(i) : `vòng ${i}`, cx, base + 2, { size: 11.5, color: on ? C.ink : C.muted, align: 'center', weight: on ? 700 : 500 });
      if (on) g.text(String(i), cx, base - 22 - i * size, { size: 13, weight: 700, color: C.cyan, align: 'center', alpha: a });
    }
    g.text(`Cộng lại: ${readsAfter(state.rounds)} lượt đọc`, left.x + 4, left.y + 44, { size: 13, weight: 700, color: C.cyan });
    g.text('đậm: tờ mới, nhạt: đọc lại', left.x + 4, left.y + 63, { size: 11.5, color: C.muted });

    g.panel(right.x, right.y, right.w, right.h, `Đo thật: ${READERS[state.reader]!.name} trên sáu bộ câu hỏi`, C.amber);
    const x = right.x + 4, w = right.w - 8, nameW = narrow ? 0 : 158, half = (w - nameW - (narrow ? 0 : 6)) / 2, rows = READERS[state.reader]!.rows;
    const pace = (right.h - 58) / rows.length, thick = Math.min(18, pace * (narrow ? 0.3 : 0.44));
    g.text('điểm F1', x + nameW, right.y + 42, { size: 11.5, color: C.muted }); g.text(narrow ? 'chờ, so với tra một lần' : 'phải chờ, so với tra một lần', x + nameW + half + 8, right.y + 42, { size: 11.5, color: C.muted });
    rows.forEach((item, i) => {
      const y = right.y + 58 + i * pace, ideal = item.key === 'oracle', a = ideal ? show(t, 6.8, 7.6) : show(t, 3.4 + i * 0.4, 4 + i * 0.4), grow = ideal ? seg(t, 6.8, 7.8) : seg(t, 3.4 + i * 0.4, 4.4 + i * 0.4);
      const by = narrow ? y + 18 : y + (pace - thick) / 2, room = half - 58;
      g.text(item.name, x, narrow ? y + 8 : y + pace / 2, { size: 12.5, weight: ideal ? 700 : 600, color: ideal ? C.lime : C.ink, alpha: a });
      bar(g, x + nameW, by, item.f1 / 65 * room * grow, thick, ideal ? C.lime : C.cyan, a);
      g.text(vn(item.f1), x + nameW + item.f1 / 65 * room * grow + 6, by + thick / 2, { size: 12, weight: 600, alpha: a });
      bar(g, x + nameW + half + 8, by, Math.max(2, item.time / 9 * room * grow), thick, C.amber, a);
      g.text(`${vn(item.time)}×`, x + nameW + half + 8 + Math.max(2, item.time / 9 * room * grow) + 6, by + thick / 2, { size: 12, weight: 600, alpha: a });
      if (i) g.line([[x, y], [x + w, y]], C.faint, { width: 1 });
    });
  },
  metrics: () => [
    { label: `Đọc hết ${state.rounds} vòng`, value: `${readsAfter(state.rounds)} lượt`, tone: 'cyan' },
    { label: 'Luôn tra nhiều bước', value: `${vn(row('multi').f1)} điểm, ${vn(row('multi').time)}×`, tone: 'amber' },
    { label: 'Phân loại hoàn hảo', value: `${vn(row('oracle').f1)} điểm, ${vn(row('oracle').time)}×`, tone: 'lime' },
  ],
  table: () => ({
    caption: 'F1 trung bình trên SQuAD, NQ, TriviaQA, MuSiQue, HotpotQA, 2WikiMultiHopQA; thời gian so với cách tra một lần. Nguồn: Bảng 1, arXiv:2403.14403.',
    headers: ['Cách làm', ...READERS.flatMap(reader => [`${reader.name}: F1`, 'thời gian'])],
    rows: READERS[0]!.rows.map((item, i) => [item.name, ...READERS.flatMap(reader => [vn(reader.rows[i]!.f1), `${vn(reader.rows[i]!.time)}×`])]),
  }),
};

const lanesScene: Scene = {
  title: 'Cả xóm nhờ tra 100 câu: đừng bắt ai cũng chờ như nhau',
  duration: 10,
  beats: () => {
    const l = lanes(state.easy, state.ratio, state.accuracy), hard = 100 - state.easy;
    return [
      { at: 0, text: `Trong 100 câu có ${state.easy} câu dễ như “mấy giờ mở cửa”, và ${hard} câu khó phải hỏi nhiều nơi. Câu dễ đi làn nhanh, tốn 1 đồng. Câu khó đi làn kỹ, tốn ${state.ratio} đồng.` },
      { at: 3.4, text: `Chia hai làn thì tốn ${l.fast} × 1 + ${l.deep} × ${state.ratio} = ${vn(l.cost, 0)} đồng. Cho tất cả vào làn kỹ thì tốn ${vn(l.allDeep, 0)} đồng.` },
      { at: 6.8, text: state.accuracy === 1 ? 'Ở đây quầy phân loại đang xếp đúng hết. Kéo nó xuống 90%: vài câu dễ bị xếp vào làn kỹ (tốn tiền), vài câu khó lọt vào làn nhanh (trả lời ẩu).' : `Quầy phân loại xếp nhầm: ${l.easyDeep} câu dễ vào làn kỹ, chỉ tốn tiền; ${l.hardFast} câu khó lọt vào làn nhanh, bị trả lời ẩu. Trong bài Adaptive-RAG, quầy phân loại thật chỉ xếp đúng 54,52% số câu.` },
    ];
  },
  formula: () => { const l = lanes(state.easy, state.ratio, state.accuracy); return `chi phí = (câu ở làn nhanh) × 1 + (câu ở làn kỹ) × ${state.ratio} = ${l.fast} + ${l.deep * state.ratio} = ${vn(l.cost, 0)}`; },
  render({ g, t, narrow, safe }) {
    const l = lanes(state.easy, state.ratio, state.accuracy), hard = 100 - state.easy;
    const [left, right] = split(safe, narrow ? [0.9, 1] : [1.2, 1], narrow, narrow ? 10 : 30);
    g.panel(left.x, left.y, left.w, left.h, 'Quầy phân loại chia 100 câu vào hai làn', C.cyan);
    const boxes = split({ x: left.x + 4, y: left.y + 38, w: left.w - 8, h: left.h - 62 }, [1, 1], false, narrow ? 14 : 30);
    const fill = (r: Rect, title: string, good: number, bad: number, goodTone: string, badTone: string, from: number) => {
      const total = good + bad, cols = 10, step = Math.min(r.w / cols, (r.h - 30) / 10), a = show(t, from, from + 0.8);
      g.text(title, r.x, r.y + 8, { size: 12.5, weight: 700, alpha: a });
      for (let i = 0; i < 100; i++) {
        const cx = r.x + (i % cols + 0.5) * step, cy = r.y + 30 + (Math.floor(i / cols) + 0.5) * step;
        if (i >= total) { g.circle(cx, cy, step * 0.12, C.edge); continue; }
        const wrong = i >= good;
        g.circle(cx, cy, step * 0.36, wrong ? badTone : goodTone, { stroke: wrong ? C.red : undefined, width: 2.4, alpha: a });
      }
    };
    fill(boxes[0]!, `Làn nhanh: ${l.fast} câu`, l.fast - l.hardFast, l.hardFast, C.cyan, C.violet, 0);
    fill(boxes[1]!, `Làn kỹ: ${l.deep} câu`, l.deep - l.easyDeep, l.easyDeep, C.violet, C.cyan, 1.2);
    const ly = left.y + left.h - 8;
    let lx = left.x + 4;
    for (const [label, color, ring] of [['câu dễ', C.cyan, false], ['câu khó', C.violet, false], ['viền đỏ: xếp nhầm', C.bg0, true]] as const) { g.circle(lx + 6, ly, 5, color, { stroke: ring ? C.red : undefined, width: 2.2 }); g.text(label, lx + 16, ly + 1, { size: 11.5, color: C.muted }); lx += g.measure(label, 11.5) + 32; }

    g.panel(right.x, right.y, right.w, right.h, 'Ba cách làm, tốn bao nhiêu đồng', C.amber);
    const x = right.x + 4, w = right.w - 8, max = Math.max(l.allDeep, 1), pace = (right.h - 40) / 3, thick = Math.min(28, pace * (narrow ? 0.24 : 0.32));
    const options: [string, number, string, string][] = [
      ['Tất cả vào làn nhanh', 100, `${hard} câu khó bị trả lời ẩu`, C.red],
      ['Chia hai làn', l.cost, l.hardFast ? `${l.hardFast} câu khó lọt vào làn nhanh, trả lời ẩu` : 'câu khó nào cũng được làm kỹ', C.lime],
      ['Tất cả vào làn kỹ', l.allDeep, `${state.easy} câu dễ phải chờ vô ích`, C.amber],
    ];
    options.forEach(([name, cost, note, color], i) => {
      const y = right.y + 40 + i * pace, a = show(t, 3.4 + i * 0.5, 4.2 + i * 0.5), grow = seg(t, 3.4 + i * 0.5, 4.6 + i * 0.5), room = w - 64;
      g.text(name, x, y + 8, { size: 12.5, weight: 700, alpha: a });
      bar(g, x, y + 20, cost / max * room * grow, thick, color, a);
      g.text(vn(cost, 0), x + cost / max * room * grow + 8, y + 20 + thick / 2, { size: 13.5, weight: 700, color, alpha: a });
      g.text(note, x, y + 20 + thick + 13, { size: 11.5, color: C.muted, alpha: a });
    });
  },
  metrics: () => {
    const l = lanes(state.easy, state.ratio, state.accuracy);
    return [
      { label: 'Chia hai làn tốn', value: `${vn(l.cost, 0)} đồng`, tone: 'cyan' },
      { label: 'Rẻ hơn làm kỹ hết', value: pct(1 - l.cost / l.allDeep), tone: 'lime' },
      { label: 'Câu khó bị làm ẩu', value: `${l.hardFast} câu`, tone: l.hardFast ? 'red' : 'lime' },
    ];
  },
};

export const initAgenticRagLab = () => glassLab('agentic-rag', [checkScene, scoreScene, roundsScene, lanesScene], lab => {
  const pick = (name: string, apply: (value: string) => void) => lab.on(`[data-${name}]`, 'click', element => {
    apply(element.dataset[name]!);
    lab.root.querySelectorAll<HTMLElement>(`[data-${name}]`).forEach(button => button.setAttribute('aria-pressed', String(button === element)));
  });
  pick('paper', value => { state.paper = value as PaperId; });
  pick('reader', value => { state.reader = Number(value); });
  lab.range('trust', v => `${vn(v, 2)} điểm`, v => { state.trust = v; });
  lab.range('drop', v => `${vn(v, 2)} điểm`, v => { state.drop = v; });
  lab.range('weight', v => vn(v, 2), v => { state.weight = v; });
  lab.range('rounds', v => `${v} vòng`, v => { state.rounds = v; });
  lab.range('easy', v => `${v} câu`, v => { state.easy = v; });
  lab.range('ratio', v => `${v} đồng`, v => { state.ratio = v; });
  lab.range('accuracy', v => `${v}%`, v => { state.accuracy = v / 100; });
});
