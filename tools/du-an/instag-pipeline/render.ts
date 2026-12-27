// Hình "InsTaG từng bước": năm bàn thợ. Phần 1 và 2 tính ngay trong trình duyệt, phần 3 và 4 vẽ số đo của mô hình thật.
import { glassLab, type PointerEvent2, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, clamp, isDark, seg, split, vn, type Gfx, type Point, type Rect } from '../../_shared/glass-lab/gfx';
import { barChart, categoryChart } from '../../_shared/glass-lab/views';
import { BOOK, COUNTS, CURVE, HEARD, LONGER, MAP, PARTICLES, PARTS, PEOPLE, PUFFS, REAL_SYNC, SITE, SOUNDS, TARGET, fitBook, fitScratch, paint, samples } from './model';

export const explainerKind = 'educational-simulation';

const state = { px: 0.5, py: 0.5, n: 10, seed: 506, region: 5 as number | null, drop: 3, tied: true, score: 'site' as 'site' | 'parts' | 'longer' };
const big = (value: number) => value.toLocaleString('vi-VN');
const inside = (box: Rect, x: number, y: number) => x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
const pressed = (event: PointerEvent2) => event.type === 'down' || event.type === 'click' || (event.type === 'move' && event.dragging);
const tones = () => [C.cyan, C.red, C.lime];

// ---------- 1. tô một chấm ----------
let pixelBox: Rect = { x: 0, y: 0, w: 1, h: 1 };
function puffs(g: Gfx, rect: Rect) {
  const size = Math.min(rect.w, rect.h - 36);
  pixelBox = { x: rect.x + (rect.w - size) / 2, y: rect.y + 34, w: size, h: size };
  const colours = tones(), { ctx } = g;
  for (let i = PUFFS.length - 1; i >= 0; i--) {
    const p = PUFFS[i], fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (let k = 0; k <= 6; k++) fade.addColorStop(k / 6, alpha(colours[i], p.opacity * 0.8 * Math.exp(-0.5 * (k / 6 * 2.6) ** 2)));
    ctx.save(); ctx.translate(pixelBox.x + p.x * size, pixelBox.y + p.y * size); ctx.scale(p.sx * size * 2.6, p.sy * size * 2.6);
    ctx.fillStyle = fade; ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  const spots: Point[] = [[0.5, 0.79], [0.83, 0.36], [0.2, 0.22]];
  PUFFS.forEach((p, i) => g.text(`${i + 1}. ${p.name}`, pixelBox.x + spots[i][0] * size, pixelBox.y + spots[i][1] * size, { size: 12.5, weight: 650, align: 'center' }));
  const x = pixelBox.x + state.px * size, y = pixelBox.y + state.py * size;
  g.square(x, y, 9, C.bg0, { stroke: C.ink }); g.circle(x, y, 2.5, C.ink);
  g.line([[x - 24, y], [x - 12, y]], C.ink, { width: 1.5 }); g.line([[x + 12, y], [x + 24, y]], C.ink, { width: 1.5 });
}
const chapter1: Scene = {
  title: 'Một chấm ảnh được tô từ ba cục bông màu',
  duration: 12,
  beats: () => {
    const { rows, colour } = paint(state.px, state.py), [a, b, c] = rows;
    return [
      { at: 0, text: `Con rối có ${big(PARTICLES.face)} cục bông màu cho khuôn mặt và ${PARTICLES.mouth} cục cho trong miệng. Ở đây chỉ lấy ba cục đang đè lên nhau. Cần tô chấm vuông.` },
      { at: 3, text: `Xếp từ gần tới xa. Môi ở gần nhất, che ${vn(a.alpha)} phần ánh sáng, nên góp ${vn(a.weight)} × 220 = ${vn(a.part, 0)}.` },
      { at: 6, text: `Chỉ còn ${vn(b.before)} lọt tới cục thứ hai. Nó che ${vn(b.alpha)} chỗ còn lại, được ${vn(b.weight)}. Cục thứ ba sáng nhất, nhưng đứng sau cùng nên chỉ được ${vn(c.weight)}.` },
      { at: 9, text: `Cộng ba phần được ${vn(colour, 0)}: đó là độ sáng của chấm. Kéo chấm vuông đi chỗ khác để xem ba phần đổi ra sao.` },
    ];
  },
  formula: 'αᵢ = oᵢ · exp(−½ dᵀ Σᵢ′⁻¹ d),   wᵢ = Tᵢ αᵢ,   Tᵢ = Πⱼ<ᵢ (1 − αⱼ),   C = Σᵢ wᵢ cᵢ\nΣᵢ′ = J W Σᵢ Wᵀ Jᵀ: hình bầu 3D chiếu xuống ảnh thành một vết bầu dục',
  render({ g, t, safe, narrow }) {
    const [left, right] = split(safe, narrow ? [1.05, 1] : [1, 1.25], narrow, narrow ? 10 : 30);
    g.panel(left.x, left.y, left.w, left.h, 'Ba cục bông, nhìn từ máy ảnh', C.cyan);
    puffs(g, left);
    g.panel(right.x, right.y, right.w, right.h, 'Ánh sáng chia cho từng cục', C.amber);
    const { rows, left: rest, colour } = paint(state.px, state.py), colours = tones();
    const row = (right.h - 40) / 5, bar = Math.min(16, row * 0.3), sum = narrow ? 96 : 128, width = right.w - sum - 8, x0 = right.x + 4;
    const line = (i: number, label: string, from: number, size: number, colour: string, calc: string, show: number) => {
      const y = right.y + 38 + i * row + row * 0.32;
      g.text(label, x0, y, { size: 12.5, weight: 600, alpha: show });
      g.ctx.save(); g.ctx.globalAlpha = show; g.ctx.fillStyle = C.faint; g.ctx.fillRect(x0, y + 11, width, bar);
      g.ctx.fillStyle = alpha(colour, 0.9); g.ctx.fillRect(x0 + from * width, y + 11, Math.max(1.5, size * width), bar); g.ctx.restore();
      g.text(calc, right.x + right.w, y + 11 + bar / 2, { size: 13, weight: 650, align: 'right', alpha: show });
    };
    rows.forEach((r, i) => line(i, `${i + 1}. ${r.name}: lấy ${vn(r.weight)}${narrow ? '' : ` (còn ${vn(r.before)}, che ${vn(r.alpha)})`}`, 1 - r.before, r.weight, colours[i], `× ${r.shade} = ${vn(r.part, 0)}`, 0.25 + 0.75 * seg(t, [2.6, 5.6, 7][i], [3.6, 6.6, 8][i])));
    line(3, `Lọt ra phía sau: ${vn(rest)}`, 1 - rest, rest, C.muted, '', 0.25 + 0.75 * seg(t, 8, 9));
    const y = right.y + 38 + 4 * row + row * 0.5, show = 0.2 + 0.8 * seg(t, 8.8, 9.8), grey = Math.round(clamp(colour, 0, 255));
    g.ctx.save(); g.ctx.globalAlpha = show; g.ctx.fillStyle = `rgb(${grey},${grey},${grey})`; g.ctx.strokeStyle = C.ink; g.ctx.lineWidth = 1.5; g.ctx.beginPath(); g.ctx.rect(x0, y - 13, 26, 26); g.ctx.fill(); g.ctx.stroke(); g.ctx.restore();
    g.text(`${rows.map((r) => vn(r.part, 0)).join(' + ')} = ${vn(colour, 0)}`, x0 + 38, y, { size: 16, weight: 750, alpha: show });
  },
  pointer(event) {
    if (!pressed(event) || !inside(pixelBox, event.x, event.y)) return false;
    state.px = clamp((event.x - pixelBox.x) / pixelBox.w); state.py = clamp((event.y - pixelBox.y) / pixelBox.h);
    refresh(); return true;
  },
  metrics: () => { const { colour, left } = paint(state.px, state.py); return [{ label: 'Độ sáng của chấm', value: vn(colour, 0), tone: 'amber' }, { label: 'Ánh sáng còn lọt qua', value: vn(left), tone: 'cyan' }]; },
  table: () => ({ headers: ['Cục bông', 'Còn lại trước nó', 'Che', 'Lấy được', 'Độ sáng riêng', 'Phần góp'], rows: paint(state.px, state.py).rows.map((r) => [r.name, vn(r.before), vn(r.alpha), vn(r.weight), r.shade, vn(r.part, 1)]) }),
};

// ---------- 2. mượn sổ chung ----------
const chapter2: Scene = {
  title: 'Mười giây không kịp nói hết các âm',
  duration: 13,
  beats: () => {
    const pts = samples(state.n, state.seed), book = fitBook(pts), scratch = fitScratch(pts), row = CURVE.find((c) => c.n >= state.n) ?? CURVE.at(-1)!;
    return [
      { at: 0, text: 'Mỗi đường mảnh là một người khác: nói “ê” thì hé, nói “a” thì há. Đường đậm là cuốn sổ chung, tính trung bình của năm người: “ê” mở 5 mm, “a” mở 10 mm.' },
      { at: 3, text: `Bạn mới tới, để lại ${state.n} khung hình, là các chấm. Chấm nào cũng nằm trong vùng tô. Bạn ấy chưa hề nói “a”.` },
      { at: 6, text: `Không có sổ, máy vẽ một đường vừa khít các chấm rồi đoán bừa phần còn lại. Hỏi “a” thì nó đáp ${vn(scratch(1), 0)} mm.` },
      { at: 9, text: `Có sổ, máy chỉ cần tìm một con số: bạn mới mở gấp ${vn(book.scale, 1)} lần sổ. Vậy “a” là 10 × ${vn(book.scale, 1)} = ${vn(book(1), 0)} mm, đúng với sự thật là 12 mm.` },
      { at: 11.5, text: `Thử lại với 101 đoạn ngắn, mỗi đoạn ${row.n} khung hình: không sổ thường lệch ${vn(row.scratch, 1)} mm, có sổ lệch ${vn(row.book, 1)} mm. Quay thêm cùng những âm ấy cũng không cứu được bạn không sổ.` },
    ];
  },
  formula: () => `không sổ: đa thức bậc 5 trên ${state.n} chấm\ncó sổ: y ≈ τ · U(a), chỉ học τ = ${vn(fitBook(samples(state.n, state.seed)).scale)}\nInsTaG: Δμ = τ_A ⊙ U(μ + Δμ_A, C), học cả chỗ tra Δμ_A lẫn độ to τ_A cho từng hạt`,
  render({ g, t, safe, narrow }) {
    const [left, right] = split(safe, narrow ? [1.35, 1] : [1.65, 1], narrow, narrow ? 10 : 24);
    g.panel(left.x, left.y, left.w, left.h, 'Miệng mở mấy milimét (số tự đặt)', C.cyan);
    const plot = new Plot(g, left, [-0.04, 1.04], [-3.5, 16], { l: 40, r: 14, t: 38, b: 34 });
    plot.axes({ xTicks: SOUNDS.map((s) => s.at), yTicks: [0, 5, 10, 15], xLabel: 'âm đang nói', fx: (v) => `“${SOUNDS.find((s) => s.at === v)!.name}”`, fy: (v) => vn(v, 0) });
    const pts = samples(state.n, state.seed), book = fitBook(pts), scratch = fitScratch(pts), show = seg(t, 3, 4);
    g.ctx.save(); g.ctx.globalAlpha = show; g.ctx.fillStyle = C.faint; g.ctx.fillRect(plot.px(HEARD[0]), plot.box.y, plot.px(HEARD[1]) - plot.px(HEARD[0]), plot.box.h); g.ctx.restore();
    g.text('âm bạn mới đã nói', plot.px((HEARD[0] + HEARD[1]) / 2), plot.box.y + 12, { size: 12, color: C.muted, align: 'center', alpha: show });
    plot.clip(() => {
      PEOPLE.forEach((person) => plot.curve(person, C.muted, { width: 1.2, alpha: 0.45 * seg(t, 0, 1.5), }, 160, 0, 1));
      plot.curve(BOOK, C.cyan, { width: 3.2, alpha: seg(t, 0.8, 2.4) }, 160, 0, 1);
      if (t > 6) plot.curve(scratch, C.red, { width: 2.6, alpha: seg(t, 6, 7), dash: [7, 5] }, 160, 0, 1);
      if (t > 9) plot.curve(book, C.lime, { width: 3.2, alpha: seg(t, 9, 10) }, 160, 0, 1);
    });
    pts.forEach(([a, y]) => g.circle(plot.px(a), plot.py(y), 4, C.ink, { alpha: show, stroke: C.bg0 }));
    const end = (fn: (a: number) => number, text: string, tone: string, from: number) => {
      if (t <= from) return;
      const y = clamp(plot.py(fn(1)), plot.box.y + 14, plot.box.y + plot.box.h - 16);
      g.circle(plot.px(1), y, 5, tone, { stroke: C.bg0, alpha: seg(t, from, from + 1) });
      g.tag(text, plot.px(1) - 10, y, tone, 'right');
    };
    if (!narrow) end(BOOK, 'sổ chung: 10', C.cyan, 1.6);
    end(scratch, `không sổ: ${vn(scratch(1), 0)}`, C.red, 6.6);
    end(book, `có sổ: ${vn(book(1), 0)}`, C.lime, 9.6);
    void TARGET;
    categoryChart({ g } as never, right, 'Thường lệch mấy mm (101 đoạn thử)', COUNTS.map(String), [
      { label: 'không sổ', values: CURVE.map((c) => c.scratch), color: C.red, format: (v) => vn(v, 1) },
      { label: 'có sổ', values: CURVE.map((c) => c.book), color: C.lime, format: (v) => vn(v, 1) },
    ], [0, narrow ? 8.5 : 6.5], COUNTS.findIndex((n) => n >= state.n), t > 11 ? seg(t, 11, 12.5) : 0.01, (v) => vn(v, 0), 'số khung hình của bạn mới');
  },
  metrics: () => { const pts = samples(state.n, state.seed); return [{ label: 'Đoán “a”, không sổ', value: `${vn(fitScratch(pts)(1), 1)} mm`, tone: 'red' }, { label: 'Đoán “a”, có sổ', value: `${vn(fitBook(pts)(1), 1)} mm`, tone: 'lime' }]; },
  table: () => ({ headers: ['Số khung hình', 'Không sổ lệch (mm)', 'Có sổ lệch (mm)'], rows: CURVE.map((c) => [c.n, vn(c.scratch), vn(c.book)]), caption: 'Trung vị của sai số RMS trên mọi âm từ “m” tới “a”, 101 đoạn ngẫu nhiên mỗi dòng. Mô phỏng của trang.' }),
};

// ---------- 3. hạt nào nhích ----------
let faceView = { box: { x: 0, y: 0, w: 1, h: 1 } as Rect, scale: 1, x0: 0, y0: 0 }, barBoxes: Rect[] = [];
const chapter3: Scene = {
  title: 'Lúc mở miệng, cục bông nào nhích nhiều nhất?',
  duration: 10,
  beats: () => {
    const by = (name: string) => MAP.regions.find((r) => r.name === name)!;
    return [
      { at: 0, text: 'Mỗi chấm là chỗ đứng của một cục bông trong mô hình đã học xong. Chưa hề tô màu da, mà đã thấy mắt, mũi, môi. Bông dồn dày ở những chỗ nhiều chi tiết.' },
      { at: 3, text: `Máy hỏi từng cục: “nghe tiếng này thì nhích đi đâu?”. Đây là độ tụt xuống trung bình lúc mở miệng (${MAP.open} khung hình) so với lúc ngậm (${MAP.shut} khung hình). Đậm là nhích nhiều.` },
      { at: 6, text: `Môi dưới tụt ${vn(by('Môi dưới').mean, 1)} điểm ảnh, cằm tụt ${vn(by('Cằm').mean, 1)}. Trán, mắt, mũi, môi trên chỉ từ 0,7 tới 1: cả cái đầu trôi nhẹ, không phải đang nói. Vạch ngang là khoảng sai số.` },
    ];
  },
  formula: 'δ = MLP(H(μ) ⊕ a ⊕ e) = {Δμ, Δs, Δq},   μ′ = μ + Δμ\nđộ tụt = trung bình Δy lúc AU25 ≥ 0,9 trừ trung bình Δy lúc AU25 ≤ 0,05, trên ảnh 450 × 450',
  render({ g, t, safe, narrow }) {
    const [left, right] = split(safe, narrow ? [1.25, 1] : [1, 1.15], narrow, narrow ? 10 : 30), { points, regions } = MAP;
    g.panel(left.x, left.y, left.w, left.h, `${big(PARTICLES.face)} cục bông của khuôn mặt (vẽ một nửa)`, C.amber);
    const box = { x: left.x, y: left.y + 34, w: left.w, h: left.h - 36 }, scale = Math.min(box.w / 270, box.h / 325);
    faceView = { box, scale, x0: box.x + box.w / 2 - 190 * scale, y0: box.y - 60 * scale };
    const show = seg(t, 2.6, 4.2), size = Math.max(1.1, scale * 0.95);
    for (let i = 0; i < points.length; i += 4) {
      const move = points[i + 2] / 10, dim = state.region !== null && t > 5.8 && points[i + 3] !== state.region;
      g.ctx.fillStyle = dim ? alpha(C.muted, 0.22) : show > 0 && Math.abs(move) > 0.8 ? alpha(move > 0 ? C.amber : C.cyan, 0.35 + 0.65 * show * clamp(Math.abs(move) / 3.4)) : alpha(C.muted, 0.5);
      const r = dim || show === 0 ? size : size * (1 + 0.7 * show * clamp(Math.abs(move) / 3.4));
      g.ctx.fillRect(faceView.x0 + points[i] / 2 * scale - r / 2, faceView.y0 + points[i + 1] / 2 * scale - r / 2, r, r);
    }
    g.panel(right.x, right.y, right.w, right.h, 'Tụt xuống bao nhiêu điểm ảnh khi mở miệng', C.amber);
    const row = (right.h - 58) / regions.length, x0 = right.x + 78, width = right.w - 78 - 14, px = (v: number) => x0 + clamp(v / 5, 0, 1) * width, grow = seg(t, 5.6, 7.4);
    [0, 1, 2, 3, 4, 5].forEach((v) => { g.line([[px(v), right.y + 36], [px(v), right.y + 36 + row * regions.length]], C.faint, { width: 1 }); g.text(String(v), px(v), right.y + right.h - 10, { size: 12, color: C.muted, align: 'center' }); });
    barBoxes = regions.map((region, i) => {
      const y = right.y + 36 + i * row, h = Math.min(20, row * 0.5), on = state.region === null || state.region === i;
      g.text(region.name, x0 - 10, y + row / 2, { size: 12.5, weight: on && state.region !== null ? 750 : 600, align: 'right', color: on ? C.ink : C.muted });
      g.ctx.fillStyle = alpha(C.amber, on ? 0.92 : 0.4); g.ctx.fillRect(x0, y + row / 2 - h / 2, Math.max(1, (px(region.mean) - x0) * grow), h);
      if (grow > 0.98) {
        g.line([[px(region.mean - region.error), y + row / 2], [px(region.mean + region.error), y + row / 2]], C.ink, { width: 1.6 });
        g.text(vn(region.mean, 1), px(region.mean + region.error) + 8, y + row / 2, { size: 13, weight: 700 });
      }
      return { x: right.x, y, w: right.w, h: row };
    });
  },
  pointer(event) {
    if (event.type !== 'click') return false;
    const bar = barBoxes.findIndex((box) => inside(box, event.x, event.y));
    if (bar >= 0) state.region = state.region === bar ? null : bar;
    else if (inside(faceView.box, event.x, event.y)) {
      const x = (event.x - faceView.x0) / faceView.scale * 2, y = (event.y - faceView.y0) / faceView.scale * 2;
      let best = Infinity, found: number | null = null;
      for (let i = 0; i < MAP.points.length; i += 4) { const d = (MAP.points[i] - x) ** 2 + (MAP.points[i + 1] - y) ** 2; if (d < best) { best = d; found = MAP.points[i + 3]; } }
      state.region = best < 900 ? found : null;
    } else return false;
    refresh(); return true;
  },
  metrics: () => {
    const region = state.region === null ? null : MAP.regions[state.region];
    return region
      ? [{ label: `${region.name}: số cục bông`, value: big(region.count), tone: 'cyan' }, { label: 'Tụt xuống', value: `${vn(region.mean, 1)} ± ${vn(region.error, 1)} điểm ảnh`, tone: 'amber' }, { label: 'Đi cùng độ mở môi (tương quan)', value: vn(region.r), tone: 'violet' }]
      : [{ label: 'Cục bông của mặt', value: big(PARTICLES.face), tone: 'cyan' }, { label: 'Cục bông trong miệng', value: big(PARTICLES.mouth), tone: 'cyan' }];
  },
  table: () => ({ headers: ['Vùng', 'Số hạt', 'Tụt xuống (điểm ảnh)', 'Sai số chuẩn', 'Tương quan với độ mở môi'], rows: MAP.regions.map((r) => [r.name, big(r.count), vn(r.mean), vn(r.error), vn(r.r)]), caption: `Mô hình InsTaG của trang, ${MAP.frames.length} khung hình chưa dùng để học, ảnh 450 × 450.` }),
};

// ---------- 4. buộc răng vào môi ----------
const gap = () => 1 + state.drop;
const teeth = () => (state.tied ? gap() : 3);
const centred = (values: number[]) => { const mean = values.reduce((s, v) => s + v, 0) / values.length; return values.map((v) => v - mean); };
const LIPS = centred(MAP.lipGap), TEETH = centred(MAP.teethGap);
const chapter4: Scene = {
  title: 'Môi mở bao nhiêu, răng dời bấy nhiêu',
  duration: 10,
  beats: () => [
    { at: 0, text: `Mặt và trong miệng là hai nhóm bông riêng. Môi trên nhích lên 1, môi dưới tụt ${state.drop}, vậy miệng hở 1 + ${state.drop} = ${gap()}.` },
    { at: 3, text: state.tied ? `Con số ${gap()} được chuyền sang nhóm răng, nên răng luôn mở theo môi. Kéo thanh “Môi dưới tụt xuống” để thử, rồi cắt sợi dây xem sao.` : gap() < 3 ? 'Dây đã cắt. Môi gần khép mà răng vẫn mở 3 như thói quen, nên răng lòi ra ngoài môi.' : gap() > 3 ? 'Dây đã cắt. Môi há rộng mà răng vẫn mở 3 như thói quen, nên hở ra khoảng tối.' : 'Dây đã cắt. Lần này môi tình cờ mở đúng 3 nên vẫn khớp. Kéo thanh sang số khác là lệch ngay.' },
    { at: 6, text: `Bên phải là mô hình thật, 25 khung hình. Răng lên xuống theo môi, nhưng không khít: tương quan ${vn(MAP.gapCorrelation)}, trong khi khít hoàn toàn là 1.` },
  ],
  formula: 'μ_dist = Δμ_max − Δμ_min (từ nhóm mặt),   φ = {Δμ_max, Δμ_min, μ_dist}\nΔμᴹ = Uᴹ(μ, {a, φ}) ⊙ τ_M,   τ_M = MLP(Hᴹ(μ) ⊕ μ_dist)\nBảng 6 của bài báo, có dây so với không dây: LMD 3,167 so với 3,274; Sync-C 5,318 so với 5,233',
  render({ g, t, safe, narrow }) {
    const [left, right] = split(safe, narrow ? [1, 1] : [1, 1.35], narrow, narrow ? 10 : 30), { ctx } = g;
    g.panel(left.x, left.y, left.w, left.h, state.tied ? 'Dây đang buộc (số tự đặt)' : 'Dây đã cắt (số tự đặt)', state.tied ? C.lime : C.red);
    const unit = Math.min((left.h - 74) / 10.4, left.w / 17), cx = left.x + left.w / 2 - unit, w = unit * 6.2;
    const rest = left.y + 36 + (left.h - 74 - unit * 10) / 2 + unit * 2.6, upper = rest - unit, lower = rest + state.drop * unit, inner = teeth() * unit, middle = (upper + lower) / 2;
    const cave = isDark() ? C.bg0 : C.ink, enamel = isDark() ? C.ink : C.bg0;
    const shape = (from: number, to: number, colour: string) => { ctx.save(); ctx.fillStyle = colour; ctx.beginPath(); ctx.moveTo(cx - w, rest); ctx.quadraticCurveTo(cx, 2 * from - rest, cx + w, rest); ctx.quadraticCurveTo(cx, 2 * to - rest, cx - w, rest); ctx.fill(); ctx.restore(); };
    shape(upper - 1.35 * unit, lower + 1.5 * unit, alpha(C.red, 0.85)); shape(upper, lower, cave);
    const row = (y: number) => { ctx.save(); ctx.fillStyle = enamel; ctx.strokeStyle = C.lime; ctx.lineWidth = 2; for (let k = -3; k <= 2; k++) { ctx.beginPath(); ctx.rect(cx + k * unit * 0.95, y, unit * 0.9, unit * 0.7); ctx.fill(); ctx.stroke(); } ctx.restore(); };
    row(middle - inner / 2); row(middle + inner / 2 - unit * 0.7);
    const side = cx + w + unit * 0.6;
    g.line([[side, upper], [side, rest]], C.red, { width: 3, cap: 'butt' }); g.text('lên 1', side + 8, upper - 2, { size: 12.5, weight: 650 });
    if (state.drop) g.line([[side, rest], [side, lower]], C.red, { width: 3, cap: 'butt', alpha: 0.6 });
    g.text(`xuống ${state.drop}`, side + 8, Math.max(lower, upper + 18), { size: 12.5, weight: 650 });
    const wrong = teeth() - gap();
    g.text(wrong === 0 ? 'khớp' : wrong > 0 ? 'răng lòi ra ngoài môi' : 'há miệng mà bên trong tối', cx, left.y + left.h - 14, { size: 13.5, weight: 700, align: 'center', color: wrong === 0 ? C.lime : C.red });

    g.panel(right.x, right.y, right.w, right.h, 'Mô hình thật: độ hở so với mức quen (điểm ảnh)', C.amber);
    const plot = new Plot(g, right, [0, 9.6], [-7, 9], { l: 36, r: 12, t: 38, b: 34 });
    plot.axes({ xTicks: [0, 2, 4, 6, 8], yTicks: [-5, 0, 5], xLabel: 'giây', fx: (v) => vn(v, 0), fy: (v) => (v > 0 ? `+${v}` : vn(v, 0)) });
    const path = (values: number[]) => values.map((v, i) => [MAP.frames[i] / 25, v] as Point), n = Math.ceil(25 * seg(t, 0.4, 2.4)) || 1;
    ([[TEETH, C.lime, 'răng'], [LIPS, C.red, 'môi']] as const).forEach(([values, tone, name], k) => {
      plot.line(path(values as number[]).slice(0, n), tone, { width: 2.4, dash: k ? [] : [6, 4] });
      path(values as number[]).slice(0, n).forEach((p) => g.circle(plot.px(p[0]), plot.py(p[1]), 3, tone));
      const x = plot.box.x + 8 + k * 74, y = plot.box.y + 10;
      g.line([[x, y], [x + 22, y]], tone, { width: 3, dash: k ? [] : [6, 4] }); g.text(name, x + 28, y, { size: 12.5, weight: 650 });
    });
  },
  metrics: () => [{ label: 'Môi hở', value: String(gap()), tone: 'red' }, { label: 'Răng mở', value: String(teeth()), tone: 'lime' }],
  table: () => ({ headers: ['Giây', 'Môi hở (điểm ảnh)', 'Răng mở (điểm ảnh)', 'AU25'], rows: MAP.frames.map((frame, i) => [vn(frame / 25, 1), vn(MAP.lipGap[i], 1), vn(MAP.teethGap[i], 1), vn(MAP.au25[i])]), caption: 'Môi: hạt môi dưới tụt trừ hạt môi trên. Răng: nửa dưới tụt trừ nửa trên. AU25 đo bằng OpenFace trên video thật.' }),
};

// ---------- 5. chấm điểm ----------
const chapter5: Scene = {
  title: 'Mười giây so với năm phút',
  duration: 9,
  beats: () => state.score === 'site' ? [
    { at: 0, text: `Hai mô hình của trang dựng cùng một người. SyncTalk học ${big(SITE[0].frames)} khung hình, gần năm phút. InsTaG chỉ học ${SITE[1].frames} khung hình, tức mười giây, ít hơn 29 lần.` },
    { at: 3, text: 'PSNR chấm ảnh giống thật tới đâu, cao là tốt: 33,63 so với 35,49. LMD đo môi lệch bao nhiêu điểm ảnh, thấp là tốt: 2,93 so với 2,73. Kém hơn một chút.' },
    { at: 6, text: 'Đây là hai hệ thống khác hẳn nhau, một bên là bông màu, một bên là sương mù ba chiều, nên điểm số không nói riêng về chuyện ít hay nhiều video.' },
  ] : state.score === 'parts' ? [
    { at: 0, text: 'Bài báo bỏ từng món rồi đo lại, với năm giây video. Sync-C chấm môi có khớp tiếng không, cao là tốt. Không học trước thì chỉ được 2,02.' },
    { at: 3, text: 'Riêng việc học trước từ năm người đã kéo điểm lên 4,82. Ba món còn lại cộng thêm từng chút: 5,12, rồi 5,23, rồi 5,32.' },
    { at: 6, text: 'Người thật đang nói đạt 8,90. Quãng đường còn lại vẫn dài.' },
  ] : [
    { at: 0, text: 'Bài báo quay người mới lâu hơn: 5, 10 rồi 20 giây. Ảnh đẹp dần lên, từ 28,86 tới 30,35 dB.' },
    { at: 3, text: 'Độ khớp môi của InsTaG chỉ nhích từ 5,32 lên 5,76. TalkingGaussian không học trước, được lợi nhiều hơn khi có thêm video: từ 3,56 lên 4,78, nhưng vẫn ở dưới.' },
  ],
  formula: 'PSNR = 10 log₁₀(1 / MSE), đơn vị dB, cao là tốt\nLMD: khoảng cách trung bình giữa điểm mốc môi của ảnh dựng và ảnh thật, thấp là tốt\nSync-C: độ tin của SyncNet rằng môi và tiếng đi cùng nhau, cao là tốt',
  render(f) {
    const { g, t, safe, narrow } = f;
    if (state.score === 'site') {
      const parts = split(safe, [1, 1, 1], narrow, 20), names = SITE.map((r) => r.name), colours = [C.violet, C.lime];
      barChart(f, parts[0], 'Số khung hình để học', names, SITE.map((r) => r.frames), { reveal: seg(t, 0.4, 2), format: big, colors: colours, accent: C.violet });
      barChart(f, parts[1], 'PSNR (dB), cao là tốt', names, SITE.map((r) => r.psnr), { max: 42, reveal: seg(t, 3, 4.4), format: (v) => vn(v), colors: colours, accent: C.cyan });
      barChart(f, parts[2], 'Môi lệch (LMD), thấp là tốt', names, SITE.map((r) => r.lmd), { max: 3.5, reveal: seg(t, 3.4, 4.8), format: (v) => vn(v), colors: colours, accent: C.amber });
    } else if (state.score === 'parts') {
      g.panel(safe.x, safe.y, safe.w, safe.h, 'Môi khớp tiếng (Sync-C), cao là tốt', C.lime);
      const rows = [...PARTS.map((p) => ({ name: p.name, value: p.sync, tone: p.name === 'không học trước' ? C.red : C.lime })), { name: 'người thật', value: REAL_SYNC, tone: C.muted }];
      const row = (safe.h - 44) / rows.length, x0 = safe.x + (narrow ? 142 : 170), width = safe.w - (x0 - safe.x) - 60;
      rows.forEach((r, i) => {
        const y = safe.y + 40 + (i + 0.5) * row, h = Math.min(26, row * 0.55), grow = seg(t, [0.3, 2.8, 3.6, 4.2, 4.8, 6][i], [1.4, 3.8, 4.4, 5, 5.6, 7][i]);
        g.text(r.name, x0 - 12, y, { size: 13, weight: 600, align: 'right' });
        g.ctx.fillStyle = alpha(r.tone, 0.9); g.ctx.fillRect(x0, y - h / 2, r.value / 9 * width * grow, h);
        if (grow > 0.9) g.text(vn(r.value), x0 + r.value / 9 * width + 9, y, { size: 13.5, weight: 700 });
      });
    } else {
      const parts = split(safe, [1, 1], narrow, 24), names = LONGER.seconds.map((s) => `${s} giây`);
      const series = (key: 'psnr' | 'sync', digits: number) => [{ label: 'InsTaG', values: LONGER.instag[key], color: C.lime, format: (v: number) => vn(v, digits) }, { label: 'TalkingGaussian', values: LONGER.talking[key], color: C.red, format: (v: number) => vn(v, digits) }];
      categoryChart(f, parts[0], 'Ảnh giống thật (PSNR, dB)', names, series('psnr', 1), [27.5, 30.8], null, Math.max(0.34, seg(t, 0.4, 2.4)), (v) => vn(v, 0));
      categoryChart(f, parts[1], 'Môi khớp tiếng (Sync-C)', names, series('sync', 1), [2, 7], null, Math.max(0.34, seg(t, 3, 5)), (v) => vn(v, 0));
    }
  },
  metrics: () => state.score === 'site' ? [{ label: 'Dữ liệu', value: 'ít hơn 29 lần', tone: 'lime' }, { label: 'Kém về PSNR', value: '1,86 dB', tone: 'violet' }] : state.score === 'parts' ? [{ label: 'Học trước', value: '+2,80', tone: 'lime' }, { label: 'Ba món còn lại cộng lại', value: '+0,50', tone: 'cyan' }] : [{ label: 'InsTaG, 5 lên 20 giây', value: '+0,45 Sync-C', tone: 'lime' }, { label: 'TalkingGaussian', value: '+1,22 Sync-C', tone: 'red' }],
  table: () => state.score === 'site'
    ? { headers: ['Mô hình', 'Khung hình để học', 'Khung hình để chấm', 'PSNR', 'LPIPS', 'LMD'], rows: SITE.map((r) => [r.name, big(r.frames), r.test, vn(r.psnr), vn(r.lpips, 3), vn(r.lmd)]), caption: 'Đo của trang, cùng một người.' }
    : state.score === 'parts'
      ? { headers: ['Có những món nào', 'PSNR', 'LMD', 'Sync-C'], rows: PARTS.map((r) => [r.name, vn(r.psnr), vn(r.lmd, 3), vn(r.sync, 3)]), caption: 'Bảng 5, arXiv:2502.20387. Mỗi dòng thêm một món vào dòng trên.' }
      : { headers: ['Giây', 'InsTaG PSNR', 'InsTaG Sync-C', 'TalkingGaussian PSNR', 'TalkingGaussian Sync-C'], rows: LONGER.seconds.map((s, i) => [s, vn(LONGER.instag.psnr[i]), vn(LONGER.instag.sync[i]), vn(LONGER.talking.psnr[i]), vn(LONGER.talking.sync[i])]), caption: 'Bảng 2, arXiv:2502.20387.' },
};

let refresh = () => {};
export const initInstagPipelineLab = () => glassLab('instag-pipeline', [chapter1, chapter2, chapter3, chapter4, chapter5], (lab) => {
  refresh = () => lab.invalidate();
  const pick = (selector: string, chosen: HTMLElement) => lab.root.querySelectorAll<HTMLElement>(selector).forEach((b) => b.setAttribute('aria-pressed', String(b === chosen)));
  lab.range('frames', (v) => `${v} khung hình`, (v) => { state.n = v; });
  lab.on('[data-again]', 'click', () => { state.seed += 1; });
  lab.range('drop', (v) => String(v), (v) => { state.drop = v; });
  lab.on('[data-tie]', 'click', (el) => { state.tied = el.dataset.tie === 'on'; pick('[data-tie]', el); });
  lab.on('[data-score]', 'click', (el) => { state.score = el.dataset.score as typeof state.score; pick('[data-score]', el); });
});
