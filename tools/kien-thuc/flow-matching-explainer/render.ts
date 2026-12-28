import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, clamp, seg, split, vn, type Gfx, type Point, type Rect } from '../../_shared/glass-lab/gfx';
import {
  BI, BO, GOAL, INPUT, KIDS, LATENT, PATCHES, RECTIFIED, SD3_DROP, SD3_RANK, SD3_STEPS,
  between, floor, follow, gap, logitNormal, missed, pairs, roadAt, shade, share, walk,
  type Road, type Way,
} from './model';

export const explainerKind = 'analytical-simulation';

const state = { calls: 4, way: 'thang' as Way, patch: 2 as 2 | 4 | 8, knob: 'dau' as 'dau' | 'sau', view: 'doan' as 'doan' | 'to' };

/** Số gọn: bỏ số 0 thừa ở cuối. */
const n = (v: number, digits = 2) => { const text = vn(v, digits); return text.includes(',') ? text.replace(/0+$/, '').replace(/,$/, '') : text; };
const two = (p: Point, digits = 1) => `${n(p[0], digits)} ; ${n(p[1], digits)}`;
const signed = (v: number) => (v < 0 ? n(v) : `+${n(v)}`);

// ---- 1. Một bạn, hai con đường ------------------------------------------------------------------------------------------
function drawRoad(g: Gfx, rect: Rect, road: Road, k: number, narrow: boolean) {
  const color = road === 'cong' ? C.amber : C.lime, calls = state.calls, miss = missed(road, calls);
  g.panel(rect.x, rect.y, rect.w, rect.h, road === 'cong' ? 'Đường cong: hướng đổi từng lúc' : 'Đường thẳng: chỉ một hướng', color);
  const plot = new Plot(g, rect, [0, 4.5], [0, 9], { l: 34, r: 12, t: 40, b: narrow ? 20 : 38 });
  plot.axes({ xTicks: [0, 1, 2, 3, 4], yTicks: narrow ? [0, 4, 8] : [0, 2, 4, 6, 8], fx: v => vn(v, 0), fy: v => vn(v, 0), xLabel: narrow ? undefined : 'sang phải mấy ô' });
  if (!narrow) g.text('lên mấy ô', plot.box.x + 8, plot.box.y + 10, { size: 11, color: C.muted });
  plot.line(Array.from({ length: 41 }, (_, i) => roadAt(road, i / 40)), C.muted, { width: 1.6, dash: [5, 5] });

  const [gx, gy] = plot.p(GOAL);
  g.circle(gx, gy, 10, null, { stroke: C.ink, width: 2 });
  g.text('chỗ của Na', gx - 16, gy, { size: 11.5, color: C.ink, align: 'right', weight: 600 });

  const stops = walk(road, calls), at = k * calls, done = Math.floor(at + 1e-6);
  const trail: Point[] = stops.slice(0, done + 1);
  if (done < calls) { const a = stops[done], b = stops[done + 1], f = at - done; trail.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
  plot.line(trail, color, { width: 3 });
  stops.slice(0, done + 1).forEach(([x, y], i) => { if (calls <= 16 || i === calls) g.circle(plot.px(x), plot.py(y), 4.5, color); });
  if (calls <= 4 && !(narrow && calls > 2)) for (let i = 0; i < done; i++) {
    const [a, b] = [stops[i], stops[i + 1]], up = b[1] - a[1];
    g.text(signed(up), plot.px((a[0] + b[0]) / 2) + 8, plot.py((a[1] + b[1]) / 2) + (up ? 12 : -21), { size: 12, color, weight: 700 });
  }
  if (k >= 1) {
    const [ex, ey] = plot.p(stops[calls]);
    if (miss > 0.02) {
      g.line([[ex, ey - 6], [ex, gy + 12]], C.red, { width: 2.4, dash: [3, 4] });
      g.tag(`thiếu ${n(miss)} ô`, Math.min(ex + 6, plot.box.x + plot.box.w), ey + 22 > plot.box.y + plot.box.h ? ey - 22 : ey + 22, C.red, 'right');
    } else g.tag('trúng chỗ', gx + 6, gy + 26, C.lime, 'right');
  }
}

const alone: Scene = {
  title: 'Cô hô hướng, Na nhắm mắt đi thẳng tới khi nghe tiếng hô sau',
  duration: 9,
  beats: () => [
    { at: 0, text: 'Na đứng ở góc sân, cần tới chỗ cách đó 4 ô sang phải và 8 ô lên trên. Nét đứt là đường cô muốn Na đi.' },
    { at: 3, text: `Đi đường cong thì hướng đúng đổi từng lúc. Hô ${state.calls} tiếng, Na tới độ cao ${n(8 - missed('cong', state.calls))}, còn thiếu ${n(missed('cong', state.calls))} ô.` },
    { at: 6, text: `Đường thẳng chỉ có một hướng, nên hô ${state.calls} tiếng hay 1 tiếng đều trúng. Kéo thanh “Hô mấy tiếng” để thử: hô gấp đôi thì đường cong chỉ bớt lệch một nửa.` },
  ],
  formula: () => `chỗ mới = chỗ cũ + hướng × thời gian giữa hai tiếng hô (bước Euler)\nĐường cong y = 8t²: hô N tiếng thì thiếu 8/N ô. N = ${state.calls}: thiếu ${n(missed('cong', state.calls))} ô.`,
  render({ g, t, safe, narrow }) {
    const [left, right] = split(safe, [1, 1], narrow, narrow ? 10 : 26);
    drawRoad(g, left, 'cong', seg(t, 3, 5.8), narrow);
    drawRoad(g, right, 'thang', seg(t, 6, 8.8), narrow);
  },
  metrics: () => [
    { label: 'Hô', value: `${state.calls} tiếng`, tone: 'cyan' },
    { label: 'Đường cong', value: `thiếu ${n(missed('cong', state.calls))} ô`, tone: 'amber' },
    { label: 'Đường thẳng', value: 'trúng chỗ', tone: 'lime' },
  ],
  table: () => ({ caption: 'Hô càng nhiều thì đường cong càng ít lệch. Đường thẳng không cần.', headers: ['Hô mấy tiếng', 'Đường cong thiếu', 'Đường thẳng thiếu'], rows: [1, 2, 4, 8, 16, 50].map(c => [c, `${n(missed('cong', c))} ô`, '0 ô']) }),
};

// ---- 2. Cả lớp ------------------------------------------------------------------------------------------------------------
const WAYS: Record<Way, { name: string; tone: 'lime' | 'cyan' | 'amber'; taught: string; walked: string; once: string }> = {
  thang: { name: 'Kẻ thẳng', tone: 'lime', taught: 'Lúc dạy: bốc bừa từng đôi, kẻ thẳng', walked: 'cả lớp vẫn đi cong', once: 'cả lớp dồn vào giữa' },
  lai: { name: 'Nối lại', tone: 'cyan', taught: 'Lúc dạy: nối theo chỗ đã về, kẻ thẳng', walked: 'cả lớp đi thẳng', once: 'cả lớp về đúng chỗ' },
  cong: { name: 'Cong kiểu cũ', tone: 'amber', taught: 'Lúc dạy: bốc bừa từng đôi, kẻ cong', walked: 'đường cong của diffusion', once: 'ai cũng đứng nguyên' },
};
const yard = (g: Gfx, rect: Rect, narrow: boolean) => {
  const plot = new Plot(g, rect, [0, 1], [-3.05, 3.05], { l: 14, r: narrow ? 70 : 82, t: 40, b: narrow ? 22 : 34 });
  g.line([[plot.box.x, plot.box.y], [plot.box.x, plot.box.y + plot.box.h]], C.edge, { width: 1 });
  g.line([[plot.box.x + plot.box.w, plot.box.y], [plot.box.x + plot.box.w, plot.box.y + plot.box.h]], C.edge, { width: 1 });
  g.text('đầu giờ', plot.box.x, plot.box.y + plot.box.h + 13, { size: 11, color: C.muted });
  g.text('cuối giờ', plot.box.x + plot.box.w, plot.box.y + plot.box.h + 13, { size: 11, color: C.muted, align: 'right' });
  g.text('hàng trên', plot.box.x + plot.box.w + 13, plot.py(2), { size: 11, color: C.ink, weight: 600 });
  g.text('hàng dưới', plot.box.x + plot.box.w + 13, plot.py(-2), { size: 11, color: C.ink, weight: 600 });
  return plot;
};
const together: Scene = {
  title: 'Đường kẻ lúc dạy và đường cả lớp đi thật không giống nhau',
  duration: 11,
  beats: () => [
    {
      at: 0,
      text: state.way === 'lai'
        ? 'Cho cả lớp đi một lượt thật kỹ, nhớ ai đã về chỗ nào, rồi kẻ lại đường thẳng theo đúng từng đôi ấy. Các đường không còn cắt nhau.'
        : 'Lúc dạy, ta bốc bừa một chỗ đứng đầu giờ và một chỗ cuối giờ rồi kẻ đường nối. Đường của Bi và Bo cắt nhau: Bi phải lên, Bo phải xuống.',
    },
    {
      at: 3.6,
      text: state.way === 'lai'
        ? 'Chỗ nào cũng chỉ có một đường đi qua, nên hướng trung bình chính là hướng đúng, và không đổi suốt giờ.'
        : 'Lúc đi, mỗi chỗ chỉ nghe được một hướng, là trung bình của mọi đường qua đó. Chỗ Bi gặp Bo, trung bình là đi ngang. Vì thế cả lớp đi cong và không ai cắt đường ai.',
    },
    {
      at: 7.2,
      text: state.way === 'lai'
        ? `Hô ${state.calls} tiếng, ai cũng về đúng chỗ. ${state.calls > 1 ? 'Kéo về 1 tiếng vẫn vậy.' : 'Một tiếng là đủ.'} Với tranh thật, nối lại chỉ làm đường thẳng hơn chứ không thẳng hẳn.`
        : state.calls > 1
          ? `Hô ${state.calls} tiếng thì mỗi bạn lệch trung bình ${n(gap(state.way, state.calls))} ô. Kéo thanh về 1 tiếng xem chuyện gì xảy ra.`
          : state.way === 'thang'
            ? 'Hô 1 tiếng: chỗ nào cũng nghe hướng trung bình, nên cả lớp dồn hết vào giữa sân, không vào hàng nào. Bấm “Nối lại rồi kẻ thẳng” để chữa.'
            : 'Hô 1 tiếng: lúc xuất phát đường cong này chưa rẽ về đâu, nên ai cũng đứng nguyên một chỗ.',
    },
  ],
  formula: () => 'Hướng ở chỗ x lúc t = trung bình của (chỗ cuối − chỗ đầu) trên mọi đường đi qua x lúc t = E[x₁ − x₀ | x_t = x]\n'
    + `Lệch trung bình khi hô ${state.calls} tiếng: kẻ thẳng ${n(gap('thang', state.calls))}, cong kiểu cũ ${n(gap('cong', state.calls))}, nối lại ${n(gap('lai', state.calls))}.`,
  render({ g, t, safe, narrow }) {
    const way = WAYS[state.way], color = C[way.tone];
    const [left, right] = split(safe, [1, 1], narrow, narrow ? 10 : 26);

    g.panel(left.x, left.y, left.w, left.h, way.taught, C.violet);
    const a = yard(g, left, narrow), drawn = seg(t, 0, 2.8);
    pairs(state.way).forEach((pair, i) => {
      const star = i === BI || i === BO, ink = i === BI ? C.cyan : i === BO ? C.red : C.muted;
      const line = Array.from({ length: 25 }, (_, k) => [k / 24 * drawn, between(state.way, pair, k / 24 * drawn)] as const);
      a.line(line, star ? ink : alpha(ink, 0.45), { width: star ? 3 : 1.6 });
      g.circle(a.px(0), a.py(pair.start), star ? 5 : 3.2, ink);
      if (drawn >= 1) g.circle(a.px(1), a.py(pair.end), star ? 5 : 3.2, ink);
      if (star) g.text(i === BI ? 'Bi' : 'Bo', a.px(0) + 9, a.py(pair.start) + (i === BI ? 15 : -14), { size: 12.5, color: ink, weight: 700 });
    });
    if (state.way === 'thang' && t > 3.6) {
      const list = pairs('thang'), slope = list[BI].end - list[BI].start, meet = -list[BI].start / slope;
      const cx = a.px(meet), cy = a.py(0);
      g.circle(cx, cy, 13, alpha(C.lime, 0.14), { stroke: C.lime, width: 2 });
      g.arrow(cx, cy, cx + (narrow ? 58 : 84), cy, C.lime, { width: 3.4, head: 11 });
      g.text('trung bình', cx + (narrow ? 63 : 90), cy, { size: 12, color: C.lime, weight: 700, shadow: true });
    }

    g.panel(right.x, right.y, right.w, right.h, `Lúc đi, hô ${state.calls} tiếng: ${state.calls === 1 ? way.once : way.walked}`, color);
    const b = yard(g, right, narrow), moved = seg(t, 3.8, 7);
    for (const line of shade(state.way)) b.line(line, alpha(C.muted, 0.22), { width: 1.1 });
    KIDS.forEach((kid, i) => {
      const star = i === BI || i === BO, ink = i === BI ? C.cyan : i === BO ? C.red : color;
      const path = follow(state.way, kid.start, state.calls), at = moved * state.calls, done = Math.floor(at + 1e-6), part: Point[] = path.slice(0, done + 1);
      if (done < state.calls) { const [p, q] = [path[done], path[done + 1]], f = at - done; part.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); }
      b.line(part, star ? ink : alpha(ink, 0.75), { width: star ? 3 : 1.8 });
      if (state.calls <= 12) part.forEach(([x, y]) => g.circle(b.px(x), b.py(y), star ? 4 : 2.8, ink));
      if (moved >= 1) g.circle(b.px(1), b.py(kid.end), 6, null, { stroke: C.muted, width: 1.4 });
      if (star) g.text(i === BI ? 'Bi' : 'Bo', b.px(0) + 9, b.py(kid.start) + (i === BI ? 15 : -14), { size: 12.5, color: ink, weight: 700 });
    });
  },
  metrics: () => [
    { label: 'Hô', value: `${state.calls} tiếng`, tone: 'violet' },
    ...(['thang', 'lai', 'cong'] as const).map(w => ({ label: `${WAYS[w].name}, lệch trung bình`, value: `${n(gap(w, state.calls))} ô`, tone: WAYS[w].tone })),
  ],
  table: () => ({ caption: 'Lệch trung bình của 12 bạn so với đi thật kỹ. Tính thật trong trình duyệt, trên bài toán một chiều này.', headers: ['Hô mấy tiếng', 'Kẻ thẳng', 'Cong kiểu cũ', 'Nối lại'], rows: [1, 2, 4, 8, 16, 50].map(c => [c, ...(['thang', 'cong', 'lai'] as const).map(w => vn(gap(w, c), 3))]) }),
};

// ---- 3. Cắt tranh thành ô, và cái núm ở số 0 -----------------------------------------------------------------------------
/** Tranh con thuyền 32 × 32, độ đậm 0…1. Chỉ để thấy cách cắt ô. */
function boat(r: number, c: number): number {
  if (r >= 25) return (r + Math.round(Math.sin(c / 2.2))) % 3 ? 0.42 : 0.6;
  if (r >= 21) return c >= 5 + (r - 21) && c <= 26 - (r - 21) ? 0.95 : 0.06;
  if (c === 16 && r >= 3) return 0.95;
  if (c < 16 && r >= 4 && c >= 15 - (r - 4) * 0.62) return 0.7;
  if (c > 16 && r >= 8 && c <= 17 + (r - 8) * 0.55) return 0.45;
  if ((r - 6) ** 2 + (c - 27) ** 2 <= 9) return 0.55;
  return 0.06;
}
const sheet: Scene = {
  title: 'Cắt tranh thành mảnh, rồi cho qua 28 tầng giống hệt nhau',
  duration: 11,
  beats: () => {
    const now = PATCHES.find(x => x.p === state.patch)!, f = floor(state.knob);
    return [
      { at: 0, text: `Ảnh 256 × 256 được nén thành bản thu nhỏ ${LATENT} × ${LATENT} ô, rồi cắt thành mảnh ${now.p} × ${now.p}: ${now.side} × ${now.side} = ${now.tokens} mảnh. Máy đọc từng mảnh, gọi là token.` },
      { at: 3.6, text: 'Mảnh nhỏ đi một nửa thì số mảnh gấp bốn và việc cũng gấp bốn. Đổi lại, tranh giống thật hơn hẳn: độ lệch FID từ 106 xuống 43 rồi 19.' },
      {
        at: 7.2,
        text: state.knob === 'dau'
          ? 'Mỗi tầng có một cái núm. Ngày đầu tầng chưa học gì, nói bừa −50 và 80. Núm để ở 0 nên lời bừa không lọt ra: vào 10 và 20, ra vẫn 10 và 20.'
          : `Học rồi thì núm mở dần. Tầng nói 4 và −2, núm mở một nửa, nên ra ${two(f.out)}. Đồng hồ và câu dặn quyết định núm mở bao nhiêu.`,
      },
    ];
  },
  formula: () => { const f = floor(state.knob); return `ra = vào + α ⊙ Attention((1 + γ) ⊙ LN(vào) + β)\n${two(INPUT)}  +  (${two(f.knob)}) ⊙ (${two(f.spoken)})  =  ${two(f.out)}`; },
  render({ g, t, safe, narrow }) {
    const now = PATCHES.find(x => x.p === state.patch)!;
    const [left, right] = split(safe, narrow ? [1, 1.12] : [1.32, 1], narrow, narrow ? 10 : 26);
    g.panel(left.x, left.y, left.w, left.h, `Mảnh ${now.p} × ${now.p}: có ${now.tokens} mảnh`, C.cyan);
    const size = Math.floor(Math.min(left.w * (narrow ? 0.4 : 0.52), left.h - (narrow ? 44 : 84)) / LATENT) * LATENT;
    const px = left.x + 6, py = left.y + 42, dot = size / LATENT, cut = seg(t, 0.2, 2.6);
    for (let r = 0; r < LATENT; r++) for (let c = 0; c < LATENT; c++) { g.ctx.fillStyle = alpha(C.cyan, boat(r, c)); g.ctx.fillRect(px + c * dot, py + r * dot, dot + 0.5, dot + 0.5); }
    for (let i = 1; i < now.side; i++) {
      const at = i * now.p * dot, long = size * cut;
      g.line([[px + at, py], [px + at, py + long]], C.bg0, { width: now.p === 2 ? 1.6 : 3, cap: 'butt' });
      g.line([[px, py + at], [px + long, py + at]], C.bg0, { width: now.p === 2 ? 1.6 : 3, cap: 'butt' });
    }
    if (!narrow) g.text(`mỗi mảnh: ${now.p} × ${now.p} ô × 4 lớp = ${now.p * now.p * 4} số`, px, py + size + 18, { size: 11.5, color: C.muted });

    // Bảng ba cỡ ô
    const tx = px + size + (narrow ? 12 : 26), tw = left.x + left.w - tx - 4, cols = [0, 0.5, 1].map(k => tx + tw * k), rh = Math.min(narrow ? 40 : 62, (size - 26) / 3);
    const heads = narrow ? ['mảnh', 'tỉ phép', 'FID'] : ['số mảnh', 'tỉ phép tính', 'độ lệch FID'];
    heads.forEach((head, i) => g.text(head, cols[i], py + 8, { size: 11, color: C.muted, align: (['left', 'center', 'right'] as const)[i] }));
    PATCHES.forEach((row, i) => {
      const y = py + 26 + rh * (i + 0.5), on = row.p === now.p, a = clamp(0.35 + 0.65 * seg(t, 3.6 + i * 0.7, 4.6 + i * 0.7));
      if (on) { g.ctx.fillStyle = alpha(C.cyan, 0.14); g.ctx.fillRect(tx - 8, y - rh / 2 + 3, tw + 14, rh - 6); }
      const values = [vn(row.tokens, 0), n(row.gflops, 1), vn(row.fid, 0)], style = { size: narrow ? 12 : 15, weight: on ? 700 : 500, alpha: on ? 1 : a };
      values.forEach((value, c) => g.text(value, cols[c], y, { ...style, color: c === 2 ? C.amber : on ? C.ink : C.muted, align: (['left', 'center', 'right'] as const)[c] }));
    });
    if (!narrow) { g.text('FID đo khoảng cách tới ảnh thật, thấp là tốt.', tx - 8, py + 26 + rh * 3 + 16, { size: 11, color: C.muted }); g.text('Cả ba cùng học 400 nghìn bước.', tx - 8, py + 26 + rh * 3 + 34, { size: 11, color: C.muted }); }

    // Một tầng với cái núm
    const f = floor(state.knob), closed = state.knob === 'dau';
    g.panel(right.x, right.y, right.w, right.h, closed ? 'Một tầng, ngày đầu: núm ở 0' : 'Một tầng, sau khi học: núm ở 0,5', C.amber);
    const rows = [
      { name: 'Vào', value: two(INPUT), color: C.cyan },
      { name: 'Chuẩn hoá', value: two(f.normal), color: C.muted },
      { name: 'Co giãn, dời', value: two(f.styled), color: C.violet, note: closed ? 'chưa đổi gì' : 'nhân 1,2 và 0,8, cộng 1' },
      { name: 'Các mảnh hỏi nhau', value: two(f.spoken), color: C.magenta, note: closed ? 'chưa học, nói bừa' : 'đã học, nói có ý' },
      { name: 'Qua cái núm', value: two(f.passed), color: C.amber, note: `nhân ${n(f.knob[0])}` },
      { name: 'Ra: cộng lối tắt', value: two(f.out), color: C.lime },
    ];
    const top = right.y + 38, step = (right.h - 46) / rows.length, nameX = right.x + 6, valueX = right.x + right.w * (narrow ? 0.62 : 0.53), rail = right.x + right.w - (narrow ? 14 : 30);
    const yOf = (i: number) => top + step * (i + 0.5);
    rows.forEach((row, i) => {
      const a = clamp(0.4 + 0.6 * seg(t, 7.2 + i * 0.4, 8 + i * 0.4)), y = yOf(i);
      g.text(row.name, nameX, y, { size: narrow ? 12 : 13.5, color: C.ink, weight: 600, alpha: a });
      g.text(row.value, valueX, y, { size: narrow ? 13 : 16, color: row.color === C.muted ? C.ink : row.color, weight: 700, align: 'center', alpha: a });
      if (row.note && !narrow) g.text(row.note, valueX, y + 18, { size: 11, color: C.muted, align: 'center', alpha: a });
      if (i) g.arrow(valueX, yOf(i - 1) + (rows[i - 1].note && !narrow ? 28 : 12), valueX, y - 12, i === 5 && closed ? C.faint : C.muted, { width: 1.6, head: 7, alpha: a });
    });
    const y0 = yOf(0), y5 = yOf(5), reach = valueX + (narrow ? 34 : 52);
    g.line([[reach, y0], [rail, y0], [rail, y5]], C.cyan, { width: closed ? 4 : 2.6 });
    g.arrow(rail, y5, reach, y5, C.cyan, { width: closed ? 4 : 2.6, head: 10 });
    if (!narrow) g.text('lối tắt', rail - 10, (y0 + y5) / 2, { size: 12, color: C.cyan, align: 'right', weight: 650 });
  },
  metrics: () => {
    const now = PATCHES.find(x => x.p === state.patch)!;
    return [
      { label: 'Số mảnh phải đọc', value: vn(now.tokens, 0), tone: 'cyan' },
      { label: 'Tỉ phép tính mỗi lượt', value: n(now.gflops, 1), tone: 'violet' },
      { label: 'Độ lệch FID, 400 nghìn bước học', value: vn(now.fid, 2), tone: 'amber' },
    ];
  },
  table: () => ({
    caption: 'DiT-XL trên ImageNet 256 × 256. Ba dòng đầu: 400 nghìn bước học, không guidance. Nguồn: Bảng 2 và Bảng 4, arXiv:2212.09748.',
    headers: ['Mô hình', 'Số mảnh', 'Tỉ phép tính mỗi lượt', 'FID'],
    rows: [...PATCHES.map(x => [x.name, x.tokens, vn(x.gflops, 2), vn(x.fid, 2)]), ['DiT-XL/2, học 7 triệu bước', 256, '118,64', '9,62'], ['Như trên, guidance 1,5', 256, '118,64', '2,27']],
  }),
};

// ---- 4. Số đo thật --------------------------------------------------------------------------------------------------------
const measured: Scene = {
  title: 'Hô một tiếng thì tranh ra sao? Số đo trong bài báo',
  duration: 11,
  beats: () => [
    { at: 0, text: 'Bộ ảnh nhỏ CIFAR-10, chấm bằng FID: càng về bên trái càng giống ảnh thật. Chấm đặc là hô một tiếng, chấm rỗng là đi trên một trăm bước.' },
    { at: 3.6, text: 'Kẻ thẳng lần đầu mà hô một tiếng thì hỏng: 378, gần như cách cũ. Nối lại một lần còn 12,21, hai lần còn 8,15. Đổi lại, khi đi nhiều bước thì điểm kém dần: 2,58 rồi 3,36 rồi 3,96.' },
    {
      at: 7.2,
      text: state.view === 'doan'
        ? `Stable Diffusion 3 sửa thêm một chỗ: lúc dạy, bốc đoạn giữa đường nhiều hơn. Kẻ thẳng mà bốc đều chỉ được hạng trung bình ${n(SD3_RANK.rf)}, thua cách cũ ${n(SD3_RANK.eps)} (hạng 1 là tốt nhất). Bốc đoạn giữa nhiều hơn thì lên ${n(SD3_RANK.rfLognorm)}.`
        : 'Máy càng to càng chịu được đi ít bước. Đi 10 bước thay vì 50, máy 15 tầng mất 0,86% điểm khớp câu dặn, máy 38 tầng chỉ mất 0,14%.',
    },
  ],
  formula: () => 'Mật độ logit-normal: π(t) = 1 / (√(2π) · t(1 − t)) · exp(−logit(t)² / 2)\n'
    + `Nửa giữa của đường đi nhận ${vn(share(0.25, 0.75) * 100, 0)}% số bài tập, thay vì 50% khi bốc đều.`,
  render({ g, t, safe, narrow }) {
    const [left, right] = split(safe, narrow ? [1.12, 1] : [1.3, 1], narrow, narrow ? 10 : 26);
    g.panel(left.x, left.y, left.w, left.h, 'Độ lệch FID trên CIFAR-10 (thấp là tốt)', C.lime);
    const plot = new Plot(g, left, [Math.log10(1.7), Math.log10(700)], [0, 4], { l: 8, r: 14, t: 38, b: narrow ? 20 : 34 });
    plot.axes({ xTicks: (narrow ? [2, 10, 100] : [2, 5, 10, 50, 100, 500]).map(Math.log10), fx: v => vn(10 ** v, 0) });
    RECTIFIED.forEach((row, i) => {
      const a = clamp(0.3 + 0.7 * seg(t, 0.4 + i * 0.6, 1.4 + i * 0.6)), y = plot.py(4 - i - (narrow ? 0.68 : 0.64)), x1 = plot.px(Math.log10(row.many)), x2 = plot.px(Math.log10(row.one));
      const far = x1 + (x2 - x1) * seg(t, 1 + i * 0.6, 2.4 + i * 0.6), color = i > 1 ? C.lime : i ? C.ink : C.amber;
      g.text(row.name, plot.box.x, plot.py(4 - i) + (narrow ? 8 : 16), { size: narrow ? 11 : 13, weight: 650, color, alpha: a });
      g.line([[x1, y], [far, y]], alpha(color, 0.5), { width: 5, cap: 'butt' });
      g.circle(x1, y, 6, C.bg0, { stroke: color, width: 2.6 });
      g.circle(far, y, 7, color);
      if (!narrow) g.text(`${n(row.many)} (${row.nfe} bước)`, x1 + 12, y - 15, { size: 11, color: C.muted });
      const text = `${n(row.one)}`;
      if (t > 1.4 + i * 0.6) g.text(text, far + (i < 2 ? -12 : 13), y - (i < 2 ? 15 : 0), { size: 13, weight: 700, color, align: i < 2 ? 'right' : 'left' });
    });

    if (state.view === 'doan') {
      g.panel(right.x, right.y, right.w, right.h, 'Lúc dạy, bốc đoạn nào nhiều?', C.violet);
      const p = new Plot(g, right, [0, 1], [0, 1.9], { l: 12, r: 12, t: 40, b: narrow ? 20 : 34 });
      const half = Array.from({ length: 41 }, (_, i) => 0.25 + i / 80), curve = Array.from({ length: 101 }, (_, i) => i / 100);
      g.polygon([p.p([0.25, 0]), ...half.map(x => p.p([x, logitNormal(x)])), p.p([0.75, 0])], alpha(C.violet, 0.2));
      p.line([[0, 1], [1, 1]], C.amber, { width: 2, dash: [6, 5] });
      p.line(curve.map(x => [x, logitNormal(x)] as const), C.violet, { width: 3 });
      g.line([[p.box.x, p.py(0)], [p.box.x + p.box.w, p.py(0)]], C.edge, { width: 1.4 });
      g.text('toàn nhiễu', p.box.x, p.box.y + p.box.h + 13, { size: 11, color: C.muted });
      g.text('thành tranh', p.box.x + p.box.w, p.box.y + p.box.h + 13, { size: 11, color: C.muted, align: 'right' });
      g.text(`${vn(share(0.25, 0.75) * 100, 0)}% bài tập`, p.px(0.5), p.py(0.62), { size: 15, weight: 700, color: C.violet, align: 'center' });
      if (!narrow) g.text('nằm ở nửa giữa đường', p.px(0.5), p.py(0.62) + 20, { size: 11.5, color: C.ink, align: 'center' });
      g.text('bốc đều', p.box.x + 2, p.py(1) - 11, { size: 11.5, color: C.amber, weight: 600 });
    } else {
      g.panel(right.x, right.y, right.w, right.h, 'Đi ít bước, điểm khớp câu dặn tụt mấy %', C.violet);
      const p = new Plot(g, right, [-0.45, 2.45], [0, 4.9], { l: 30, r: 10, t: 40, b: narrow ? 20 : 34 });
      p.axes({ yTicks: [0, 2, 4], fy: v => `${v}%` });
      const tones = [C.muted, C.amber, C.violet];
      SD3_STEPS.forEach((steps, s) => {
        g.text(`${steps} bước`, p.px(s), p.box.y + p.box.h + 13, { size: 11, color: C.muted, align: 'center' });
        SD3_DROP.forEach((row, k) => {
          const w = Math.min(34, p.box.w / 13), x = p.px(s) + (k - 1) * (w + 4), y = p.py(row.drop[s]);
          g.ctx.fillStyle = tones[k]; g.ctx.fillRect(x - w / 2, y, w, p.py(0) - y);
          if (!narrow) g.text(n(row.drop[s]), x, y - 9, { size: 11, color: tones[k], align: 'center', weight: 650 });
        });
      });
      SD3_DROP.forEach((row, k) => g.text(`${row.layers} tầng`, p.box.x + p.box.w, p.box.y + 10 + k * 18, { size: 12, color: tones[k], align: 'right', weight: 650 }));
    }
  },
  metrics: () => [
    { label: 'Hô một tiếng, kẻ thẳng lần đầu', value: 'FID 378', tone: 'red' },
    { label: 'Hô một tiếng, nối lại một lần', value: 'FID 12,21', tone: 'lime' },
    { label: 'Đi 127 bước, kẻ thẳng lần đầu', value: 'FID 2,58', tone: 'cyan' },
  ],
  table: () => ({
    caption: 'CIFAR-10. Nguồn: Bảng 1(a), arXiv:2209.03003. “Chưng cất” là dạy thêm một máy nhảy thẳng tới đích.',
    headers: ['Cách nối', 'Một bước', 'Một bước, có chưng cất', 'Nhiều bước', 'Số bước'],
    rows: RECTIFIED.map(r => [`${r.name} (${r.paper})`, n(r.one), n(r.distilled), n(r.many), r.nfe]),
  }),
};

export const initFlowMatchingLab = () =>
  glassLab('flow-matching', [alone, together, sheet, measured], lab => {
    lab.range('calls', v => `${v} tiếng`, v => { state.calls = v; });
    const chips = (name: string, set: (value: string) => void) => lab.on(`[data-${name}]`, 'click', el => {
      set(el.dataset[name]!);
      lab.root.querySelectorAll<HTMLElement>(`[data-${name}]`).forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    });
    chips('way', v => { state.way = v as Way; });
    chips('patch', v => { state.patch = Number(v) as 2 | 4 | 8; });
    chips('knob', v => { state.knob = v as 'dau' | 'sau'; });
    chips('view', v => { state.view = v as 'doan' | 'to'; });
  });
