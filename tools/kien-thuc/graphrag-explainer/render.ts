import { glassLab, type Frame, type Scene } from '../../_shared/glass-lab/engine';
import { C, alpha, pct, seg, split, tint, vn, type Gfx, type Rect } from '../../_shared/glass-lab/gfx';
import { CORPORA, EDGES, GRANDMA, GROUP_NAMES, PARTITIONS, PEOPLE, QUESTIONS, SUMMARIES, distances, modularity, readWithin, type PartitionId, type QuestionId } from './model';

export const explainerKind = 'worked-example';
const SEED = 9, GOAL = 3; // từ cô Út lần tới chú Ba
const state = { cut: 'four' as PartitionId | 'mine', groups: [...PARTITIONS.four], question: 'wide' as QuestionId, hops: 3, grandma: false, corpus: 0 };

const show = (t: number, from: number, to: number) => 0.14 + 0.86 * seg(t, from, to);
const tones = () => [C.cyan, C.lime, C.violet, C.amber];
const wide = (g: Gfx) => g.w >= 720;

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
function bar(g: Gfx, x: number, y: number, w: number, h: number, color: string, a = 1) {
  if (w <= 0) return;
  g.ctx.save(); g.ctx.globalAlpha = a; g.ctx.fillStyle = color; g.ctx.fillRect(x, y, w, h); g.ctx.restore();
}
/** Dải kết luận: vạch màu bên trái và một câu đậm. */
function answer(g: Gfx, r: Rect, head: string, text: string, color: string, a: number) {
  bar(g, r.x, r.y, r.w, r.h, alpha(color, 0.12), a); bar(g, r.x, r.y, 4, r.h, color, a);
  g.text(head, r.x + 14, r.y + 14, { size: 11.5, color: C.muted, alpha: a });
  write(g, text, r.x + 14, r.y + 34, r.w - 22, { size: wide(g) ? 14 : 12.5, weight: 700, color, alpha: a });
}

const at = (r: Rect, i: number): [number, number] => (i === GRANDMA ? [r.x + r.w * 0.5, r.y + r.h * 0.36] : [r.x + PEOPLE[i]!.x * r.w, r.y + PEOPLE[i]!.y * r.h]);
const graphBox = (pane: Rect, narrow: boolean): Rect => ({ x: pane.x + (narrow ? 24 : 40), y: pane.y + (narrow ? 50 : 74), w: pane.w - (narrow ? 56 : 110), h: pane.h - (narrow ? 80 : 126) });
/** Vùng nhóm: tô mọi tam giác giữa các người cùng nhóm và một nét dày quanh chúng. Màu đục nên chồng lên nhau không đậm thêm. */
function blob(g: Gfx, r: Rect, members: number[], color: string, thick: number, a: number) {
  const { ctx } = g, points = members.map(i => at(r, i)), ink = `rgb(${tint(color, 0.16).slice(0, 3).join(',')})`;
  ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = thick; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
  if (points.length === 1) { ctx.moveTo(...points[0]!); ctx.lineTo(points[0]![0] + 0.1, points[0]![1]); }
  points.forEach((p, i) => points.slice(i + 1).forEach((q, j) => { ctx.moveTo(...p); ctx.lineTo(...q); for (const k of points.slice(i + j + 2)) { ctx.lineTo(...k); ctx.lineTo(...p); ctx.moveTo(...q); } }));
  ctx.fill(); ctx.stroke(); ctx.restore();
}
/** Chỗ đặt tên: phía không có sợi chỉ đi ngang. */
const SIDE: Record<number, 'up' | 'right'> = { 1: 'up', 6: 'up', 10: 'up', 11: 'up', 2: 'right', 9: 'right' };
function person(g: Gfx, r: Rect, i: number, color: string, a: number, on = true, ring?: string) {
  const [x, y] = at(r, i), radius = wide(g) ? 13 : 9, name = i === GRANDMA ? 'Bà nội' : PEOPLE[i]!.name;
  g.circle(x, y, radius, on ? color : C.bg0, { stroke: ring ?? (on ? C.bg0 : C.edge), width: ring ? 3 : 2, alpha: a });
  const side = i === GRANDMA ? 'up' : SIDE[i], job = wide(g) && i !== GRANDMA ? PEOPLE[i]!.job : '', align = side === 'right' ? 'left' : 'center';
  const tx = side === 'right' ? x + radius + 7 : x, ty = side === 'right' ? y - (job ? 8 : 0) : side === 'up' ? y - radius - (job ? 28 : 11) : y + radius + 11;
  g.text(name, tx, ty, { size: 12, weight: 700, align, color: on ? C.ink : C.muted, alpha: a });
  if (job) g.text(job, tx, ty + 16, { size: 11.5, align, color: C.muted, alpha: a });
}

const cutScene: Scene = {
  title: 'Mỗi người một chấm, hay làm chung việc thì nối một sợi chỉ',
  duration: 10,
  beats: () => {
    const cut = modularity(state.groups), count = new Set(state.groups).size;
    return [
      { at: 0, text: 'Thảo hỏi chuyện mười hai người trong bữa giỗ. Mỗi người là một chấm. Hai người hay làm chung việc, hay nhắc tới nhau, thì nối một sợi chỉ. Cả thảy 17 sợi.' },
      { at: 3.4, text: `Nhìn vào thấy ngay có những đám dính chặt với nhau. Đang chia ${count} nhóm: ${cut.insideEdges} trong 17 sợi nằm gọn trong nhóm.` },
      { at: 6.8, text: count === 1 ? 'Gom hết vào một nhóm thì sợi nào cũng nằm trong, nhưng nối bừa cũng vậy. Điểm bằng 0, vì chẳng chia được gì.' : `Nối bừa thì cũng được chừng ${vn(cut.expected, 2)} phần sợi nằm trong nhóm. Lấy ${vn(cut.inside, 2)} trừ ${vn(cut.expected, 2)} ra ${vn(cut.q, 2)} điểm. Điểm càng cao, chia càng khéo.` },
    ];
  },
  formula: () => { const cut = modularity(state.groups); return `Q = (sợi trong nhóm) / m − Σ (tổng số đầu sợi của nhóm / 2m)²,   m = 17\nQ = ${cut.insideEdges}/17 − ${vn(cut.expected, 4)} = ${vn(cut.q, 4)}`; },
  render({ g, t, narrow, safe }) {
    const [left, right] = split(safe, narrow ? [1.36, 1] : [1.55, 1], narrow, narrow ? 6 : 30), r = graphBox(left, narrow), color = tones();
    g.panel(left.x, left.y, left.w, left.h, 'Sơ đồ của cả họ', C.cyan);
    const b = show(t, 3.4, 4.4), ids = [...new Set(state.groups)];
    for (const id of ids) blob(g, r, state.groups.flatMap((group, i) => (group === id ? [i] : [])), color[id % 4]!, narrow ? 40 : 62, Math.min(1, b));
    EDGES.forEach(([p, q], k) => { const same = state.groups[p] === state.groups[q]; g.line([at(r, p), at(r, q)], same ? C.ink : C.red, { width: same ? 2 : 2.4, dash: same ? [] : [5, 5], alpha: show(t, 0.6 + k * 0.12, 1 + k * 0.12) * (same ? 0.62 : 1) }); });
    PEOPLE.forEach((_, i) => person(g, r, i, t < 3.4 ? C.muted : color[state.groups[i]! % 4]!, show(t, i * 0.08, 0.3 + i * 0.08)));

    g.panel(right.x, right.y, right.w, right.h, 'Chia khéo tới đâu', C.violet);
    const cut = modularity(state.groups), x = right.x + 4, w = right.w - 8, c = show(t, 6.8, 7.6), pace = narrow ? 41 : 62, y0 = right.y + (narrow ? 42 : 56);
    const rows: [string, number, string][] = [['Sợi nằm gọn trong nhóm', cut.inside, C.lime], ['Nối bừa cũng được chừng này', cut.expected, C.amber], ['Chênh nhau: điểm chia nhóm', cut.q, C.violet]];
    rows.forEach(([label, value, tone], i) => {
      const y = y0 + i * pace, a = i === 0 ? show(t, 3.4, 4.4) : c, room = w - 58;
      g.text(label, x, y, { size: 12.5, weight: i === 2 ? 700 : 500, color: i === 2 ? tone : C.ink, alpha: a });
      bar(g, x, y + 14, Math.max(1, Math.max(0, value) * room), narrow ? 8 : 22, tone, a);
      g.text(vn(value, 2), x + Math.max(0, value) * room + 8, y + (narrow ? 18 : 25), { size: 14, weight: 700, color: tone, alpha: a });
    });
    if (narrow) return;
    const y = y0 + 3 * pace + 20;
    g.line([[x, y - 14], [x + w, y - 14]], C.edge, { width: 1 });
    ([['Một nhóm', PARTITIONS.one], ['Hai nhóm lớn', PARTITIONS.two], ['Bốn nhóm nhỏ', PARTITIONS.four]] as const).forEach(([name, groups], i) => {
      const score = modularity(groups).q, same = state.groups.every((group, k) => group === groups[k]);
      g.text(name, x, y + 8 + i * 25, { size: 12.5, color: same ? C.violet : C.muted, weight: same ? 700 : 500, alpha: c });
      g.text(`${vn(score, 2)} điểm`, x + 128, y + 8 + i * 25, { size: 12.5, color: same ? C.violet : C.muted, weight: 700, alpha: c });
    });
    if (state.cut === 'mine') { g.text('Bạn đang chia', x, y + 83, { size: 12.5, color: C.violet, weight: 700 }); g.text(`${vn(cut.q, 2)} điểm`, x + 128, y + 83, { size: 12.5, color: C.violet, weight: 700 }); }
    g.text('nét đứt đỏ: sợi nối hai nhóm khác nhau', x, right.y + right.h - 14, { size: 11.5, color: C.muted });
  },
  pointer(event, f: Frame) {
    if (event.type !== 'click') return false;
    const [left] = split(f.safe, f.narrow ? [1.36, 1] : [1.55, 1], f.narrow, f.narrow ? 6 : 30), r = graphBox(left, f.narrow);
    const hit = PEOPLE.findIndex((_, i) => { const [x, y] = at(r, i); return Math.hypot(event.x - x, event.y - y) < 26; });
    if (hit < 0) return false;
    state.groups = state.groups.map((group, i) => (i === hit ? (group + 1) % 4 : group));
    state.cut = 'mine';
    changed();
    return true;
  },
  metrics: () => {
    const cut = modularity(state.groups);
    return [
      { label: 'Sợi nằm trong nhóm', value: `${cut.insideEdges} / 17`, tone: 'lime' },
      { label: 'Nối bừa', value: vn(cut.expected, 2), tone: 'amber' },
      { label: 'Điểm chia nhóm', value: vn(cut.q, 2), tone: 'violet' },
    ];
  },
};
let changed = () => {};

const askScene: Scene = {
  title: 'Có câu hỏi mà không ai trong họ trả lời trọn được',
  duration: 10,
  beats: () => (state.question === 'wide' ? [
    { at: 0, text: 'Thảo hỏi: “Năm nay cả họ khổ nhất vì chuyện gì?”. Tìm kiểu thường là lấy ba chuyện nghe giống câu hỏi nhất. Cả ba đều than ế hàng, nên Thảo tưởng cả họ khổ vì chợ ế.' },
    { at: 3.4, text: 'Tìm theo sơ đồ thì khác. Mỗi nhóm đã cử người viết sẵn một tờ tóm tắt. Máy đọc cả bốn tờ, chấm xem mỗi tờ giúp trả lời được bao nhiêu trên 100 điểm.' },
    { at: 6.8, text: 'Xếp tờ điểm cao lên trước rồi gộp lại: vườn ngập, đường lở, chợ vắng, trường nghỉ. Bốn chuyện khác chữ nhau, cùng một gốc là mưa.' },
  ] : [
    { at: 0, text: 'Câu này hẹp: “Trường nghỉ bao lâu?”. Ba chuyện nghe giống nhất đều ở nhóm trường, và cô Út nói rõ là hai tuần. Xong trong một lượt đọc.' },
    { at: 3.4, text: 'Tìm theo sơ đồ vẫn phải đọc đủ bốn tờ tóm tắt. Ba tờ được 0 điểm, bị bỏ đi.' },
    { at: 6.8, text: 'Đáp án giống nhau, công thì gấp năm. Câu hỏi hẹp cứ tìm kiểu thường, câu hỏi về cả họ mới cần sơ đồ.' },
  ]),
  formula: () => { const q = QUESTIONS[state.question], kept = q.scores.filter(score => score > 0).length; return `Tìm kiểu thường: 1 lượt đọc, ba chuyện\nTheo sơ đồ: 4 lượt đọc tờ tóm tắt + 1 lượt gộp ${kept} tờ còn lại = 5 lượt`; },
  render({ g, t, narrow, safe }) {
    const q = QUESTIONS[state.question], [left, right] = split(safe, narrow ? [0.86, 1] : [1.12, 1], narrow, narrow ? 8 : 34), color = tones();
    g.panel(left.x, left.y, left.w, left.h, narrow ? 'Lấy ba chuyện giống câu hỏi nhất' : 'Tìm kiểu thường: lấy ba chuyện nghe giống câu hỏi nhất', q.plainOk ? C.lime : C.red);
    const foot = narrow ? 50 : 62, grid = { x: left.x + 4, y: left.y + 36, w: left.w - 8, h: left.h - 44 - foot }, cw = grid.w / 3, ch = grid.h / 4;
    PEOPLE.forEach((p, i) => {
      const col = i % 3, row = Math.floor(i / 3), x = grid.x + col * cw, y = grid.y + row * ch, near = q.nearest.includes(i), a = near ? show(t, 1, 1.8) : 1;
      if (near) bar(g, x, y + 2, cw - 6, ch - 5, alpha(C.cyan, 0.16), a);
      bar(g, x, y + 2, 3, ch - 5, color[p.small]!, near ? 1 : 0.45);
      g.text(p.name, x + 10, y + (narrow ? ch / 2 : 15), { size: 12, weight: 700, color: near ? C.ink : C.muted });
      if (!narrow) write(g, p.story, x + 10, y + 33, cw - 22, { size: 11.5, color: near ? C.ink : C.muted });
    });
    answer(g, { x: left.x + 4, y: left.y + left.h - foot, w: left.w - 8, h: foot - 2 }, 'Thảo trả lời', q.plainOk ? `${q.plain}. Đúng, một lượt đọc.` : `${q.plain}. Thiếu ba phần tư cả họ.`, q.plainOk ? C.lime : C.red, show(t, 2, 2.8));

    g.panel(right.x, right.y, right.w, right.h, narrow ? 'Đọc bốn tờ tóm tắt rồi gộp' : 'Tìm theo sơ đồ: đọc bốn tờ tóm tắt, chấm điểm, rồi gộp', C.lime);
    const bottom = narrow ? 66 : 84, box = { x: right.x + 4, y: right.y + 36, w: right.w - 8, h: right.h - 44 - bottom }, pace = box.h / 4;
    SUMMARIES.forEach((summary, i) => {
      const y = box.y + i * pace, score = q.scores[i]!, a = show(t, 3.4 + i * 0.5, 4 + i * 0.5), grow = seg(t, 3.6 + i * 0.5, 4.6 + i * 0.5), kept = score > 0, room = box.w - (narrow ? 44 : 60);
      bar(g, box.x, y + 2, 3, pace - 6, color[i]!, a);
      g.text(narrow ? summary : `${GROUP_NAMES[i]}: ${summary}`, box.x + 10, y + (narrow ? 10 : 16), { size: narrow ? 12 : 12.8, weight: 600, color: kept ? C.ink : C.muted, alpha: a });
      const by = y + (narrow ? 20 : 30), bh = narrow ? 7 : 14;
      bar(g, box.x + 10, by, (room - 10) * score / 100 * grow, bh, color[i]!, a);
      g.text(kept ? vn(score, 0) : '0, bỏ', box.x + 16 + (room - 10) * score / 100 * grow, by + bh / 2, { size: 12.5, weight: 700, color: kept ? color[i]! : C.red, alpha: a });
    });
    answer(g, { x: right.x + 4, y: right.y + right.h - bottom, w: right.w - 8, h: bottom - 2 }, narrow ? 'Gộp lại' : 'Gộp các tờ còn lại, điểm cao trước', `${q.merged}.${state.question === 'narrow' ? ' Đúng, nhưng tốn năm lượt.' : ''}`, C.lime, show(t, 6.8, 7.6));
  },
  metrics: () => {
    const q = QUESTIONS[state.question];
    return [
      { label: 'Tìm kiểu thường', value: q.plain, tone: q.plainOk ? 'lime' : 'red' },
      { label: 'Tìm theo sơ đồ', value: state.question === 'wide' ? 'Vì mưa' : 'Hai tuần', tone: 'lime' },
      { label: 'Số lượt đọc', value: '1 và 5', tone: 'amber' },
    ];
  },
};

const walkScene: Scene = {
  title: '“Xoài của chú Ba có tới được trường cô Út không?”',
  duration: 10,
  beats: () => {
    const count = readWithin(SEED, state.hops, state.grandma), dist = distances(SEED, state.grandma)[GOAL]!, reached = dist <= state.hops;
    return [
      { at: 0, text: 'Không câu chuyện nào có cả “xoài” lẫn “trường”. Phải bắt đầu ở cô Út rồi lần theo sợi chỉ, mỗi bước sang một người có nối.' },
      { at: 3.4, text: `Đi xa ${state.hops} bước thì gom được chuyện của ${count} người. ${reached ? 'Đã tới chú Ba, nên nối được câu trả lời.' : 'Chưa tới chú Ba, nên chưa trả lời được.'}` },
      { at: 6.8, text: state.grandma ? 'Bà nội quen hết mọi người. Qua bà thì ai cũng chỉ cách nhau hai bước, và hai bước là phải đọc chuyện của cả mười ba người. Người ta thường chặn những chấm nối quá nhiều sợi như vậy.' : 'Đường đi là cô Út, chị Hoa soát vé, bác Hai lái xe tải, rồi chú Ba. Vậy xoài đi được, chỉ là đường lở nên phải đi vòng. Đi xa hơn nữa chỉ thêm chuyện thừa.' },
    ];
  },
  formula: () => `Số người trong vòng 1, 2, 3, 4, 5 bước từ cô Út: ${[1, 2, 3, 4, 5].map(h => readWithin(SEED, h, false)).join(', ')}\nCó bà nội: ${[1, 2, 3, 4, 5].map(h => readWithin(SEED, h, true)).join(', ')}`,
  render({ g, t, narrow, safe }) {
    const [left, right] = split(safe, narrow ? [1.7, 1] : [1.55, 1], narrow, narrow ? 6 : 30), r = graphBox(left, narrow), dist = distances(SEED, state.grandma);
    g.panel(left.x, left.y, left.w, left.h, `Từ cô Út, đi xa nhất ${state.hops} bước`, C.violet);
    const when = (d: number) => 3.4 + (d - 1) * 0.7;
    if (state.grandma) PEOPLE.forEach((_, i) => { const on = Math.max(dist[i]!, dist[GRANDMA]!) <= state.hops && t >= when(1); g.line([at(r, GRANDMA), at(r, i)], on ? C.amber : C.edge, { width: on ? 1.8 : 1, alpha: on ? 0.8 : 0.6 }); });
    for (const [p, q] of EDGES) {
      const far = Math.max(dist[p]!, dist[q]!), on = far <= state.hops && dist[p] !== dist[q], shown = on && t >= when(far);
      g.line([at(r, p), at(r, q)], shown ? C.violet : C.edge, { width: shown ? 3 : 1.6, alpha: shown ? seg(t, when(far), when(far) + 0.5) : 1 });
    }
    if (!state.grandma && state.hops >= 3 && t >= 6.8) [[9, 8], [8, 6], [6, 3]].forEach(([p, q], i) => g.line([at(r, p!), at(r, q!)], C.lime, { width: 6, alpha: seg(t, 6.8 + i * 0.4, 7.3 + i * 0.4) }));
    [...PEOPLE.keys(), ...(state.grandma ? [GRANDMA] : [])].forEach(i => {
      const d = dist[i]!, on = d <= state.hops && (d === 0 || t >= when(d));
      person(g, r, i, i === SEED ? C.cyan : i === GOAL ? C.lime : C.violet, 1, on, i === GOAL && !on ? C.lime : undefined);
      if (on && d > 0) g.text(String(d), ...at(r, i), { size: 12, weight: 700, color: C.bg0, align: 'center' });
    });

    g.panel(right.x, right.y, right.w, right.h, 'Phải đọc chuyện của mấy người', C.amber);
    const x = right.x + 4, w = right.w - 8, top = right.y + 38, pace = (right.h - (narrow ? 42 : 100)) / 5, room = w - 130, b = show(t, 3.4, 4.2);
    for (let h = 1; h <= 5; h++) {
      const count = readWithin(SEED, h, state.grandma), y = top + (h - 1) * pace, now = h === state.hops, thick = Math.min(24, pace * 0.62);
      g.text(`${h} bước`, x, y + thick / 2, { size: 12.5, weight: now ? 700 : 500, color: now ? C.ink : C.muted, alpha: b });
      bar(g, x + 58, y, count / 13 * room, thick, now ? C.violet : alpha(C.violet, 0.32), b);
      g.text(`${count} người`, x + 64 + count / 13 * room, y + thick / 2, { size: 12.5, weight: now ? 700 : 500, color: now ? C.violet : C.muted, alpha: b });
    }
    if (!narrow) {
      const reached = dist[GOAL]! <= state.hops;
      write(g, reached ? (state.grandma ? `Tới chú Ba sau ${dist[GOAL]} bước, nhưng kéo theo ${readWithin(SEED, state.hops, true)} người.` : 'Tới chú Ba rồi: trả lời được.') : 'Chưa tới chú Ba: chưa trả lời được.', x, right.y + right.h - 40, w, { size: 13.5, weight: 700, color: reached ? (state.grandma ? C.amber : C.lime) : C.red, alpha: show(t, 5, 5.8) });
    }
  },
  metrics: () => {
    const reached = distances(SEED, state.grandma)[GOAL]! <= state.hops;
    return [
      { label: 'Phải đọc', value: `${readWithin(SEED, state.hops, state.grandma)} người`, tone: 'violet' },
      { label: 'Tới chú Ba chưa', value: reached ? 'Tới rồi' : 'Chưa', tone: reached ? 'lime' : 'red' },
    ];
  },
};

const readScene: Scene = {
  title: 'Đọc bao nhiêu thì đủ? Số đo trong bài báo GraphRAG',
  duration: 10,
  beats: () => {
    const corpus = CORPORA[state.corpus]!, [first, , , last, source] = corpus.levels as [typeof corpus.levels[0], unknown, unknown, typeof corpus.levels[0], typeof corpus.levels[0]];
    return [
      { at: 0, text: `Kho ${corpus.name.toLowerCase()} dài ${corpus.size}. Trả lời một câu về cả kho mà đọc hết chữ gốc thì tốn ${vn(source.tokens, 0)} token. Chỉ đọc ${first.units} tờ tóm tắt của các nhóm lớn nhất thì tốn ${vn(first.tokens, 0)}, bằng ${pct(first.tokens / source.tokens, 1)}.` },
      { at: 3.4, text: `Đem so với tìm kiếm thường, câu trả lời từ ${first.units} tờ ấy được chấm là đầy đủ hơn trong ${first.wins} trên 100 lần. Đọc tờ của nhóm nhỏ nhất thì ${last.wins} lần, mà tốn gấp ${vn(last.tokens / first.tokens, 0)} lần token.` },
      { at: 6.8, text: 'Cái giá nằm ở chỗ khác: phải nhờ máy viết sẵn mọi tờ tóm tắt. LazyGraphRAG không viết trước tờ nào, ai hỏi tới đâu mới đọc tới đó. Tiền dựng kho còn một phần nghìn.' },
    ];
  },
  formula: () => 'Người chấm là một mô hình ngôn ngữ, so từng cặp câu trả lời, mỗi cặp chấm năm lần.\nDựng sơ đồ cho kho podcast mất 281 phút.',
  render({ g, t, narrow, safe }) {
    const [left, right] = split(safe, narrow ? [1.5, 1] : [1.7, 1], narrow, narrow ? 8 : 34), corpus = CORPORA[state.corpus]!, max = corpus.levels[4]!.tokens;
    g.panel(left.x, left.y, left.w, left.h, `Kho ${corpus.name.toLowerCase()}: năm cách đọc${narrow ? '' : ' cho một câu hỏi về cả kho'}`, C.cyan);
    const x = left.x + 4, w = left.w - 8, nameW = narrow ? 0 : 172, half = (w - nameW) / 2, pace = (left.h - 58) / 5, thick = Math.min(22, pace * (narrow ? 0.3 : 0.42));
    g.text(narrow ? 'token phải đọc' : 'số token phải đọc', x + nameW, left.y + 42, { size: 11.5, color: C.muted }); g.text(narrow ? 'thắng tìm thường' : 'đầy đủ hơn tìm kiểu thường', x + nameW + half + 6, left.y + 42, { size: 11.5, color: C.muted });
    corpus.levels.forEach((level, i) => {
      const y = left.y + 56 + i * pace, a = show(t, i * 0.45, 0.6 + i * 0.45), b = show(t, 3.4 + i * 0.35, 4 + i * 0.35), grow = seg(t, i * 0.45, 1 + i * 0.45), grow2 = seg(t, 3.4 + i * 0.35, 4.4 + i * 0.35), by = narrow ? y + 18 : y + (pace - thick) / 2, room = half - (narrow ? 70 : 92);
      g.text(narrow ? level.name : level.name, x, narrow ? y + 8 : y + pace / 2 - 8, { size: 12.5, weight: 700, alpha: a });
      if (!narrow) g.text(`${vn(level.units, 0)} ${i === 4 ? 'đoạn' : 'tờ'}`, x, y + pace / 2 + 9, { size: 11.5, color: C.muted, alpha: a });
      bar(g, x + nameW, by, Math.max(2, level.tokens / max * room * grow), thick, i === 4 ? C.muted : C.cyan, a);
      g.text(vn(level.tokens, 0), x + nameW + Math.max(2, level.tokens / max * room * grow) + 6, by + thick / 2, { size: 12, weight: 600, alpha: a });
      bar(g, x + nameW + half + 6, by, level.wins / 100 * room * grow2, thick, i === 4 ? C.muted : C.lime, b);
      g.text(`${level.wins}${narrow ? '' : ' / 100'}`, x + nameW + half + 12 + level.wins / 100 * room * grow2, by + thick / 2, { size: 12, weight: 600, alpha: b });
      if (i) g.line([[x, y], [x + w, y]], C.faint, { width: 1 });
    });

    g.panel(right.x, right.y, right.w, right.h, 'Tiền dựng kho, trước câu hỏi đầu', C.amber);
    const cols = 40, rows = 25, box = { x: right.x + 4, y: right.y + 40, w: right.w - 8, h: right.h - (narrow ? 62 : 110) }, step = Math.min(box.w / cols, box.h / rows), c = show(t, 6.8, 7.8);
    g.ctx.save(); g.ctx.globalAlpha = c; g.ctx.fillStyle = alpha(C.amber, 0.5);
    for (let i = 0; i < cols * rows; i++) if (i) g.ctx.fillRect(box.x + (i % cols) * step, box.y + Math.floor(i / cols) * step, step - 1, step - 1);
    g.ctx.fillStyle = C.red; g.ctx.fillRect(box.x - 1, box.y - 1, step + 1, step + 1); g.ctx.restore();
    const ny = box.y + rows * step + 14;
    if (narrow) { g.text('cả ô: GraphRAG. Một chấm đỏ: LazyGraphRAG', box.x, ny, { size: 11.5, color: C.ink, alpha: c }); return; }
    write(g, '1.000 ô vàng: GraphRAG viết sẵn mọi tờ tóm tắt.', box.x, ny + 4, box.w, { size: 12.5, weight: 600, color: C.amber, alpha: c });
    write(g, 'Một ô đỏ ở góc: LazyGraphRAG, ngang với tìm kiếm thường.', box.x, ny + 4 + leading(12.5) * wrap(g, '1.000 ô vàng: GraphRAG viết sẵn mọi tờ tóm tắt.', box.w, 12.5, 600).length, box.w, { size: 12.5, weight: 600, color: C.red, alpha: c });
  },
  metrics: () => {
    const [first, , , , source] = CORPORA[state.corpus]!.levels;
    return [
      { label: 'Đọc nhóm lớn nhất', value: `${vn(first!.tokens, 0)} token`, tone: 'cyan' },
      { label: 'So với đọc hết', value: pct(first!.tokens / source!.tokens, 1), tone: 'lime' },
      { label: 'Dựng kho kiểu Lazy', value: 'một phần nghìn', tone: 'red' },
    ];
  },
  table: () => ({
    caption: 'Bảng 2 và Hình 2, arXiv:2404.16130. “Đầy đủ hơn” là tỉ lệ thắng về comprehensiveness so với tìm kiếm vector (SS).',
    headers: ['Mức', ...CORPORA.flatMap(corpus => [`${corpus.name}: số tờ`, 'token', 'thắng'])],
    rows: CORPORA[0]!.levels.map((level, i) => [level.name, ...CORPORA.flatMap(corpus => [vn(corpus.levels[i]!.units, 0), vn(corpus.levels[i]!.tokens, 0), `${corpus.levels[i]!.wins}%`])]),
  }),
};

export const initGraphRagLab = () => glassLab('graphrag', [cutScene, askScene, walkScene, readScene], lab => {
  const press = (name: string, active: string) => lab.root.querySelectorAll<HTMLElement>(`[data-${name}]`).forEach(button => button.setAttribute('aria-pressed', String(button.dataset[name] === active)));
  const pick = (name: string, apply: (value: string) => void) => lab.on(`[data-${name}]`, 'click', element => { apply(element.dataset[name]!); press(name, element.dataset[name]!); });
  changed = () => { press('cut', ''); lab.finish(); lab.invalidate(); };
  pick('cut', value => { state.cut = value as PartitionId; state.groups = [...PARTITIONS[value as PartitionId]]; });
  pick('question', value => { state.question = value as QuestionId; });
  pick('grandma', value => { state.grandma = value === 'yes'; });
  pick('corpus', value => { state.corpus = Number(value); });
  lab.range('hops', v => `${v} bước`, v => { state.hops = v; });
});
