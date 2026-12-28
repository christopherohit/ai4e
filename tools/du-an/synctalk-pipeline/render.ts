// Hình "SyncTalk từng bước": năm việc phải đúng nhịp. Phần 1 và 2 vẽ tín hiệu đo thật; phần 3, 4, 5 là mô phỏng nhỏ.
import { glassLab, type Frame, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, clamp, seg, split, vn, type Gfx, type Point, type Rect } from '../../_shared/glass-lab/gfx';
import { barChart } from '../../_shared/glass-lab/views';
import { BEST_LAG, BLINKS, FUSED, LAGS, LAG_CORR, N, PAIRS, RAW, RAY, SIDES, SIG, XS, YAW, cells, composite, jitter, mask, movingAverage, rmse, seam } from './model';

export const explainerKind = 'educational-simulation';

const state = { lag: null as number | null, fence: true, window: 9, side: 10, blur: 0.08 };
let currentT = 0, syncLag = (_: number) => {};
const big = (value: number) => value.toLocaleString('vi-VN');
const lagNow = () => state.lag ?? (currentT < 5 ? 0 : Math.round(Math.min(1, (currentT - 5) / 2.6) * BEST_LAG));
const lagText = (k: number) => (k === 0 ? 'không dời' : `${k} khung hình (${vn(k / 25, 2)} giây)`);
const norm = (a: readonly number[]) => { const m = Math.max(...a); return a.map((v) => v / m); };
const MOUTH = norm(SIG.mouth), RMS = norm(SIG.rms), EYE = SIG.eye.map((v) => Math.min(1, v / 2));

function series(plot: Plot, values: readonly number[], color: string, shift = 0, reveal = 1, width = 2) {
  const pts: Point[] = [], end = Math.floor(values.length * reveal);
  for (let i = 0; i < end; i++) { const x = i - shift; if (x >= 0 && x < N) pts.push([x / 25, values[i]]); }
  plot.clip(() => plot.line(pts, color, { width }));
}
/** Chú giải: vạch màu rồi tới chữ. */
function legend(g: Gfx, x: number, y: number, items: [string, string][], gap = 16) {
  for (const [label, color] of items) { g.line([[x, y], [x + 20, y]], color, { width: 3.5, cap: 'butt' }); g.text(label, x + 26, y, { size: 12.5, weight: 600 }); x += 26 + g.measure(label, 12.5, 600) + gap; }
}

// ---------- 1. môi đi trước tiếng ----------
const chapter1: Scene = {
  title: 'Môi mở trước, tiếng to lên sau',
  duration: 11,
  beats: () => [
    { at: 0, text: 'Hai đường này đo từ 10 giây video thật. Đường đỏ cam: miệng mở rộng bao nhiêu. Đường xanh: tiếng to bao nhiêu.' },
    { at: 2.5, text: `Chấm điểm hợp nhịp: 1 là khít, 0 là chẳng liên quan. So hai đường ở cùng một lúc, điểm chỉ được ${vn(PAIRS[1].value, 2)}. Lạ chưa!` },
    { at: 5, text: `Dời đường tiếng sớm lên ${BEST_LAG} khung hình, tức ${vn(BEST_LAG / 25, 2)} giây, thì điểm vọt lên ${vn(PAIRS[0].value, 2)}. Môi mở ra trước, rồi tiếng mới to lên.` },
    { at: 8.5, text: 'Vậy muốn biết môi lúc này, máy phải nghe cả đoạn tiếng trước và sau, không thể chỉ nghe đúng khoảnh khắc ấy.' },
  ],
  formula: () => `ρ(k) = corr(AU25[t], RMS[t + k]),   25 khung hình mỗi giây\nk = ${lagNow()}: ${lagNow() * 40} mili giây, ρ = ${vn(LAG_CORR[LAGS.indexOf(lagNow())], 3)}`,
  render(f) {
    const { g, t, safe, narrow } = f; currentT = t;
    const k = lagNow(); if (state.lag === null) syncLag(k);
    const [left, right] = split(safe, narrow ? [1.2, 1] : [1.6, 1], narrow, narrow ? 10 : 26);
    g.panel(left.x, left.y, left.w, left.h, 'Đo thật: miệng mở và tiếng to', C.red);
    const plot = new Plot(g, left, [0, 10], [0, 1.16], { l: 14, r: 14, t: 38, b: 34 });
    plot.axes({ xTicks: [0, 2, 4, 6, 8, 10], yTicks: [], xLabel: 'giây', fx: (v) => vn(v, 0) });
    series(plot, RMS, C.cyan, k, seg(t, 0.5, 2.3)); series(plot, MOUTH, C.red, 0, seg(t, 0, 1.8));
    legend(g, plot.box.x + 6, plot.box.y + 9, [['miệng mở', C.red], [k ? (narrow ? 'tiếng, đã dời' : `tiếng, đã dời ${k} khung hình`) : 'tiếng to', C.cyan]]);
    barChart(f, right, 'Điểm hợp nhịp khi dời tiếng', LAGS.map((v) => (v % 5 === 0 ? String(v) : '')), LAG_CORR.map((v) => Math.max(0, v)), { max: 1, highlight: LAGS.indexOf(k), reveal: seg(t, 2.5, 4.5), format: () => '', color: C.cyan, accent: C.amber });
    const slot = (right.w - 32) / LAGS.length, x = right.x + 16 + slot * (LAGS.indexOf(k) + 0.5), score = Math.max(0, LAG_CORR[LAGS.indexOf(k)]);
    if (t > 4.4) g.text(vn(LAG_CORR[LAGS.indexOf(k)], 2), clamp(x, right.x + 22, right.x + right.w - 22), right.y + 52 + (right.h - 96) * (1 - score) - 12, { size: 14, weight: 750, align: 'center' });
    g.text('số khung hình', right.x + right.w - 4, right.y + right.h - 8, { size: 12, color: C.muted, align: 'right' });
  },
  metrics: () => [{ label: 'Dời tiếng sớm lên', value: `${lagNow()} khung hình`, tone: 'cyan' }, { label: 'Điểm hợp nhịp', value: vn(LAG_CORR[LAGS.indexOf(lagNow())], 2), tone: 'amber' }],
  table: () => ({ headers: ['Dời (khung hình)', 'Mili giây', 'Điểm hợp nhịp (tương quan)'], rows: LAGS.map((k, i) => [k, k * 40, vn(LAG_CORR[i], 3)]), caption: 'Tương quan giữa AU25 và RMS trên 250 khung hình.' }),
};

// ---------- 2. rào mắt và môi ----------
const moment = (t: number) => Math.min(N - 1, Math.floor(t / 12 * N));
function face(g: Gfx, rect: Rect, frame: number, show: number) {
  const ry = Math.min((rect.h - 44) / 2, rect.w * 0.36), rx = ry * 0.78, beside = rect.w / 2 - rx > 100, cx = rect.x + rect.w * (beside ? 0.33 : 0.5), cy = rect.y + 30 + (rect.h - 30) / 2, { ctx } = g;
  const oval = (x: number, y: number, a: number, b: number, fill: string | null, stroke?: string, width = 2) => { ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, a, b, 0, 0, Math.PI * 2); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); } ctx.restore(); };
  oval(cx, cy, rx, ry, null, alpha(C.ink, 0.5), 1.6);
  if (state.fence) {
    ctx.save(); ctx.globalAlpha = 0.16 * show; ctx.fillStyle = C.violet; ctx.fillRect(cx - rx * 0.86, cy - ry * 0.56, rx * 1.72, ry * 0.52); ctx.fillStyle = C.cyan; ctx.fillRect(cx - rx * 0.6, cy + ry * 0.24, rx * 1.2, ry * 0.42); ctx.restore();
    // Khung rộng mà mặt nhỏ (điện thoại) thì chữ đứng cạnh mặt, không đè lên mặt.
    const note = (text: string, inside: number, level: number) => (beside ? g.text(text, cx + rx + 12, cy + ry * level, { size: 12.5, weight: 600, alpha: show }) : g.text(text, cx, cy + ry * inside, { size: 12.5, weight: 600, align: 'center', alpha: show }));
    note('nghe theo biểu cảm', -0.68, -0.3); note('nghe theo tiếng', 0.77, 0.45);
  }
  const loud = RMS[frame], open = state.fence ? Math.max(0.08, 1 - SIG.eye[frame] / 2) : Math.max(0.08, 1 - 1.3 * loud), brow = state.fence ? SIG.brow[frame] / 5 : loud, mouth = MOUTH[frame];
  for (const s of [-1, 1]) {
    const ex = cx + s * rx * 0.4, ey = cy - ry * 0.2;
    oval(ex, ey, rx * 0.17, rx * 0.11 * open, C.ink);
    g.line([[ex - rx * 0.2, ey - rx * (0.24 + brow * 0.26)], [ex + rx * 0.2, ey - rx * (0.26 + brow * 0.26)]], state.fence ? C.ink : C.red, { width: 3.4 });
  }
  oval(cx, cy + ry * 0.45, rx * 0.34, Math.max(2, rx * 0.26 * mouth), alpha(C.red, 0.25), C.red, 3);
}
const chapter2: Scene = {
  title: 'Môi nghe tiếng, mắt nghe chỗ khác',
  duration: 12,
  beats: () => [
    { at: 0, text: 'Khuôn mặt bên trái cử động theo số đo thật trong 10 giây: miệng mở, mắt chớp, lông mày nâng. Đường tím là chớp mắt, đường xanh là tiếng.' },
    { at: 3, text: `Có ${BLINKS} lần chớp mắt. Chớp mắt gần như không ăn nhập với tiếng (${vn(Math.abs(PAIRS[2].value), 2)}) và chẳng dính gì tới môi (${vn(Math.abs(PAIRS[4].value), 2)}). Nghe tiếng thì không đoán được lúc nào mắt chớp.` },
    { at: 6.5, text: state.fence ? 'Vì vậy phải dựng rào: tiếng chỉ được đụng vào môi, còn mắt và mày nhận lệnh từ một nguồn khác. Bấm “Bỏ rào” rồi chạy lại để thấy cảnh ngược lại.' : 'Đã bỏ rào (giả sử): cứ có tiếng to là mắt nhíu, mày giật. Trông rất giả. Bấm “Có rào” để trả lại.' },
  ],
  formula: 'f_l = f_lip ⊙ (V ⊙ M_lip),   f_e = f_exp ⊙ (V ⊙ M_exp)\nV: bản đồ chú ý theo vị trí, M: mặt nạ vùng, ⊙: nhân từng phần tử',
  render(f) {
    const { g, t, safe, narrow } = f; currentT = t;
    const frame = moment(t), [left, right] = split(safe, narrow ? [0.95, 1.4] : [1, 1.35], narrow, narrow ? 10 : 30);
    g.panel(left.x, left.y, left.w, left.h, `Giây thứ ${vn(frame / 25, 1)}`, C.violet);
    face(g, left, frame, seg(t, 6.2, 7.4));
    const [top, bottom] = split(right, narrow ? [0.62, 1.4] : [1, 1.15], true, 8);
    g.panel(top.x, top.y, top.w, top.h, 'Chớp mắt và tiếng, đo thật', C.violet);
    const plot = new Plot(g, top, [0, 10], [0, 1.3], { l: 10, r: 10, t: 34, b: 8 });
    series(plot, RMS, alpha(C.cyan, 0.75), 0, 1, 1.5); series(plot, EYE, C.violet, 0, 1, 2.4);
    plot.line([[frame / 25, 0], [frame / 25, 1.1]], C.ink, { width: 1.6 });
    legend(g, plot.box.x + 4, plot.box.y + 8, [['chớp mắt', C.violet], ['tiếng', C.cyan]]);
    g.panel(bottom.x, bottom.y, bottom.w, bottom.h, 'Điểm hợp nhịp: 1 là khít, 0 là chẳng liên quan', C.violet);
    const row = (bottom.h - 34) / PAIRS.length, x0 = bottom.x + Math.min(228, bottom.w * 0.62), width = bottom.x + bottom.w - x0 - 44;
    PAIRS.forEach((p, i) => {
      const y = bottom.y + 34 + (i + 0.5) * row, h = Math.min(15, row * 0.55), value = Math.abs(p.value), grow = seg(t, 3 + i * 0.3, 4.4 + i * 0.3);
      g.text(p.label, x0 - 10, y, { size: 12.5, align: 'right', weight: 550 });
      g.ctx.fillStyle = alpha(i < 2 ? C.cyan : C.violet, 0.9); g.ctx.fillRect(x0, y - h / 2, Math.max(2, value * width * grow), h);
      if (grow > 0.8) g.text(vn(value, 2), x0 + value * width + 8, y, { size: 12.5, weight: 700 });
    });
  },
  metrics: () => [{ label: 'Số lần chớp mắt trong 10 giây', value: String(BLINKS), tone: 'violet' }],
  table: () => ({ headers: ['Cặp tín hiệu', 'Tương quan'], rows: PAIRS.map((p) => [p.label, vn(p.value, 3)]) }),
};

// ---------- 3. giữ đầu khỏi rung ----------
const chapter3: Scene = {
  title: 'Hai người đo thì chắc hơn một',
  duration: 12,
  beats: () => {
    const smooth = movingAverage(RAW, state.window), lost = state.window > 13;
    return [
      { at: 0, text: 'Mô phỏng: đường đậm là góc quay thật của cái đầu. Đầu lắc lư chậm, rồi có một cú quay nhanh gần giây thứ 6.' },
      { at: 2, text: `Người thứ nhất nhìn từng tấm ảnh rồi đoán góc. Đoán riêng từng tấm nên mỗi tấm sai một kiểu, thường lệch ${vn(rmse(RAW), 2)} độ. Đầu vẽ ra sẽ rung bần bật.` },
      { at: 4.5, text: `Lấy trung bình ${state.window} tấm liền nhau thì đỡ rung, còn lệch ${vn(rmse(smooth), 2)} độ. ${lost ? 'Nhưng lấy nhiều tấm quá, cú quay nhanh bị san phẳng mất.' : 'Kéo thanh lên thật cao thử: cú quay nhanh sẽ bị san phẳng.'}` },
      { at: 7.5, text: `Thêm người thứ hai chỉ đếm xem giữa hai tấm liền nhau đầu nhích bao nhiêu, rất chuẩn. Ghép hai người lại: lệch ${vn(rmse(FUSED), 2)} độ mà vẫn giữ được cú quay.` },
    ];
  },
  formula: 'p* = argmin Σₜ (pₜ − mốcₜ)² + λ Σₜ (pₜ₊₁ − pₜ − bướcₜ)²,   λ = (σ_mốc / σ_bước)²\nmốc: suy từ các chấm mốc trên mặt, σ = 1,6 độ;   bước: từ optical flow giữa hai khung hình, σ = 0,15 độ',
  render(f) {
    const { g, t, safe, narrow } = f; currentT = t;
    const smooth = movingAverage(RAW, state.window), [left, right] = split(safe, narrow ? [1.3, 1] : [1.75, 1], narrow, narrow ? 10 : 26);
    g.panel(left.x, left.y, left.w, left.h, 'Góc quay của đầu (mô phỏng)', C.lime);
    const plot = new Plot(g, left, [0, 10], [-8, 19], { l: 38, r: 14, t: 38, b: 34 });
    plot.axes({ xTicks: [0, 2, 4, 6, 8, 10], yTicks: [-5, 0, 5, 10, 15], xLabel: 'giây', fx: (v) => vn(v, 0), fy: (v) => `${vn(v, 0)}°` });
    const pts = (a: readonly number[], n = 1) => a.slice(0, Math.ceil(N * n)).map((v, i) => [i / 25, v] as Point);
    plot.clip(() => {
      const shown = Math.floor(N * seg(t, 2, 4));
      for (let i = 0; i < shown; i++) g.circle(plot.px(i / 25), plot.py(RAW[i]), 2, alpha(C.red, 0.6));
      plot.line(pts(YAW), C.ink, { width: 2.4 });
      if (t > 4.5) plot.line(pts(smooth, seg(t, 4.5, 6.5)), C.amber, { width: 2.4 });
      if (t > 7.5) plot.line(pts(FUSED, seg(t, 7.5, 9.5)), C.lime, { width: 2.8 });
    });
    legend(g, plot.box.x + 6, plot.box.y + 9, narrow ? [['thật', C.ink], ['ghép hai người', C.lime]] : [['thật', C.ink], ['đoán từng tấm', C.red], ['lấy trung bình', C.amber], ['ghép hai người', C.lime]]);
    barChart(f, right, 'Thường lệch bao nhiêu độ', narrow ? ['từng tấm', 'trung bình', 'hai người'] : ['đoán từng tấm', 'trung bình', 'ghép hai người'], [rmse(RAW), rmse(smooth), rmse(FUSED)], { max: 2, reveal: seg(t, 4.5, 9.5), format: (v) => vn(v, 2), colors: [C.red, C.amber, C.lime], accent: C.lime });
  },
  metrics: () => [{ label: 'Còn rung, lấy trung bình', value: `${vn(jitter(movingAverage(RAW, state.window)), 2)}° mỗi khung hình`, tone: 'amber' }, { label: 'Còn rung, ghép hai người', value: `${vn(jitter(FUSED), 2)}° mỗi khung hình`, tone: 'lime' }],
  table: () => ({ headers: ['Làm mượt qua', 'Lệch (độ)', 'Còn rung (độ mỗi khung hình)'], rows: [...[1, 5, 9, 15, 25, 31].map((w) => { const m = movingAverage(RAW, w); return [`${w} khung hình`, vn(rmse(m), 2), vn(jitter(m), 2)]; }), ['ghép hai người', vn(rmse(FUSED), 2), vn(jitter(FUSED), 2)]] }),
};

// ---------- 4. ba tờ bản đồ ----------
function maps(f: Frame, rect: Rect) {
  const { g, t, narrow } = f, s = Math.min(rect.w * (narrow ? 0.4 : 0.44), (rect.h - 40) * 0.56), ox = rect.x + rect.w * (narrow ? 0.2 : 0.17), oy = rect.y + 40 + s * 1.52;
  const P = (x: number, y: number, z: number): Point => [ox + x * s + z * s * 0.55, oy - y * s - z * s * 0.4];
  const sheet = (pts: Point[], color: string, label: string, at: Point, align: CanvasTextAlign) => {
    g.polygon(pts, alpha(color, 0.12), alpha(color, 0.8), 1.4);
    for (let i = 1; i < 10; i++) {
      const a = i / 10, mix = (p: Point, q: Point): Point => [p[0] + (q[0] - p[0]) * a, p[1] + (q[1] - p[1]) * a];
      g.line([mix(pts[0], pts[1]), mix(pts[3], pts[2])], alpha(color, 0.28), { width: 0.8 }); g.line([mix(pts[0], pts[3]), mix(pts[1], pts[2])], alpha(color, 0.28), { width: 0.8 });
    }
    g.text(label, at[0], at[1], { size: 12.5, weight: 650, align });
  };
  sheet([P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)], C.cyan, 'nhìn từ trước', [P(0.5, 1, 1)[0], P(0.5, 1, 1)[1] - 12], 'center');
  sheet([P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0)], C.amber, 'từ bên', [P(0, 0.5, 0)[0] - 8, P(0, 0.5, 0)[1]], 'right');
  sheet([P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)], C.lime, 'từ trên', [P(0.5, 0, 0)[0], P(0.5, 0, 0)[1] + 16], 'center');
  const [x, y, z] = [0.2, 0.5, 0.8].map((v) => v + 0.05), p = P(x, y, z), show = seg(t, 2, 3.6);
  for (const [q, c] of [[P(x, y, 1), C.cyan], [P(0, y, z), C.amber], [P(x, 0, z), C.lime]] as [Point, string][]) { g.line([p, q], c, { width: 1.8, dash: [5, 4], alpha: show }); g.circle(q[0], q[1], 5.5, c, { alpha: show, stroke: C.bg0 }); }
  g.circle(p[0], p[1], 6.5, C.ink, { stroke: C.bg0 }); g.text('chỗ (2, 5, 8)', p[0] + 11, p[1] + 2, { size: 12.5, weight: 650 });
}
const chapter4: Scene = {
  title: 'Cất một khối bằng ba tờ bản đồ',
  duration: 11,
  beats: () => {
    const n = state.side, c = cells(n), times = c.solid / c.maps;
    return [
      { at: 0, text: `Chia khối quanh cái đầu thành ${n} × ${n} × ${n} ô nhỏ, mỗi ô nhớ một chút. Phải nhớ ${big(c.solid)} ô.` },
      { at: 2, text: 'Thay vì vậy, vẽ ba tờ bản đồ phẳng: nhìn từ trước, từ bên, từ trên. Muốn hỏi chỗ (2, 5, 8) thì tra (2, 5) ở tờ trước, (5, 8) ở tờ bên, (2, 8) ở tờ trên, rồi ghép ba câu trả lời.' },
      { at: 5, text: `Ba tờ chỉ cần 3 × ${n} × ${n} = ${big(c.maps)} ô, ít hơn ${vn(times, times < 10 ? 1 : 0)} lần. Kéo thanh cho khối mịn dần, khoảng cách ấy càng lớn.` },
      { at: 8, text: c.hashed < c.maps ? `SyncTalk còn giới hạn mỗi tờ ở 16.384 ngăn. Nhiều ô phải ở chung ngăn, nên chỉ cần ${big(c.hashed)} ngăn. Đó là phép băm.` : 'SyncTalk còn giới hạn mỗi tờ ở 16.384 ngăn. Ở cỡ này chưa ô nào phải ở chung. Kéo thanh lên 256 hoặc 512 để thấy.' },
    ];
  },
  formula: 'f(x) = H_XY(x, y) ⊕ H_YZ(y, z) ⊕ H_XZ(x, z),   (σ, c) = MLP(f(x), d, f_l, f_e)\nmã nguồn: 12 mức từ 64 tới 512, mỗi mức tối đa 2¹⁴ ngăn, mỗi ngăn một số',
  render(f) {
    const { g, t, safe, narrow } = f; currentT = t;
    const [left, right] = split(safe, narrow ? [1.35, 1] : [1.25, 1], narrow, narrow ? 8 : 30), c = cells(state.side);
    g.panel(left.x, left.y, left.w, left.h, 'Một chỗ, tra trên ba tờ', C.cyan); maps(f, left);
    g.panel(right.x, right.y, right.w, right.h, `Số ô phải nhớ, khối ${state.side} × ${state.side} × ${state.side}`, C.lime);
    const rows = [['khối đặc', c.solid, C.red, 0], ['ba tờ bản đồ', c.maps, C.cyan, 4.6], ['ba tờ, có băm', c.hashed, C.lime, 7.8]] as const, row = (right.h - 44) / rows.length;
    rows.forEach(([label, value, tone, from], i) => {
      const y = right.y + 42 + i * row, h = Math.min(30, row * 0.32), grow = seg(t, from, from + 1.4), width = right.w - 8;
      g.text(label, right.x + 4, y + row * 0.2, { size: 13, weight: 650, alpha: 0.3 + 0.7 * grow });
      g.text(big(value), right.x + right.w - 4, y + row * 0.2, { size: 14, weight: 750, align: 'right', alpha: grow });
      g.ctx.fillStyle = C.faint; g.ctx.fillRect(right.x + 4, y + row * 0.36, width, h);
      g.ctx.fillStyle = alpha(tone, 0.92); g.ctx.fillRect(right.x + 4, y + row * 0.36, Math.max(1.5, value / c.solid * width * grow), h);
    });
  },
  metrics: () => { const c = cells(state.side); return [{ label: 'Khối đặc', value: `${big(c.solid)} ô`, tone: 'red' }, { label: 'Ba tờ bản đồ', value: `${big(c.maps)} ô`, tone: 'cyan' }]; },
  table: () => ({ headers: ['Cạnh', 'Khối đặc (n³)', 'Ba tờ (3n²)', 'Ba tờ có băm', 'Khối đặc gấp ba tờ'], rows: SIDES.map((n) => { const c = cells(n); return [n, big(c.solid), big(c.maps), big(c.hashed), `${vn(c.solid / c.maps, 1)} lần`]; }), caption: 'Số ô của một mức lưới. Bảng băm: tối đa 2¹⁴ = 16.384 ngăn mỗi tờ, theo mã nguồn SyncTalk.' }),
};

// ---------- 5. may đầu vào cổ ----------
const chapter5: Scene = {
  title: 'Nối đầu vừa vẽ vào cổ thật',
  duration: 12,
  beats: () => {
    const peak = RAY.reduce((a, b) => (b.w > a.w ? b : a));
    return [
      { at: 0, text: 'Trước hết là vẽ đầu. Một tia nhìn đi qua khuôn mặt: ngoài không khí thì trống, tới da thì đặc lại (đường tím).' },
      { at: 2.5, text: `Qua lớp da là gần như hết ánh sáng (đường xanh). Vì thế màu của chấm gần như chỉ do vài chỗ dừng quanh da góp lại. Chỗ góp nhiều nhất góp ${vn(peak.w * 100, 0)}%.` },
      { at: 5.5, text: `Tóc, cổ và phông nền thì lấy từ video thật. Nối thẳng cái đầu vẽ ra (sáng 60) với cổ thật (sáng 70) thì chỗ nối nhảy ${vn(seam(composite(mask(0))), 0)} bậc, mắt thấy ngay một đường.` },
      { at: 8.5, text: state.blur > 0 ? `Trộn dần từ bên này sang bên kia thì mỗi bước chỉ nhích ${vn(seam(composite(mask(state.blur))), 1)} bậc. Đường nối biến mất. Kéo thanh về 0 để thấy nó hiện lại.` : 'Đang nối thẳng, không trộn. Kéo thanh lên một chút là đường nối tan dần.' },
    ];
  },
  formula: () => `C(r) = Σᵢ Tᵢ αᵢ cᵢ,   αᵢ = 1 − e^(−σᵢ δᵢ),   Tᵢ = Πⱼ<ᵢ (1 − αⱼ)\nI = G(M) · F_vẽ + (1 − G(M)) · F_gốc,   G: làm mờ Gaussian,   bước nhảy lớn nhất = ${vn(seam(composite(mask(state.blur))), 2)}`,
  render(f) {
    const { g, t, safe, narrow } = f; currentT = t;
    const [left, right] = split(safe, [1, 1], narrow, narrow ? 10 : 30);
    g.panel(left.x, left.y, left.w, left.h, 'Một tia đi qua khuôn mặt (mô phỏng)', C.violet);
    const plot = new Plot(g, left, [0.2, 1.2], [0, 1.18], { l: 14, r: 14, t: 38, b: 34 });
    plot.axes({ xTicks: [], yTicks: [] });
    g.text('gần máy ảnh', plot.box.x, plot.box.y + plot.box.h + 15, { size: 12, color: C.muted }); g.text('xa', plot.box.x + plot.box.w, plot.box.y + plot.box.h + 15, { size: 12, color: C.muted, align: 'right' });
    g.line([[plot.box.x, plot.py(0)], [plot.box.x + plot.box.w, plot.py(0)]], C.edge, { width: 1.2 });
    const top = Math.max(...RAY.map((s) => s.sigma)), n = Math.floor(RAY.length * seg(t, 0, 2.2));
    if (t > 2.5) {
      const m = Math.floor(RAY.length * seg(t, 2.5, 4.8));
      RAY.slice(0, m).forEach((s) => { if (s.w > 0.005) g.line([[plot.px(s.t), plot.py(0)], [plot.px(s.t), plot.py(s.w)]], C.amber, { width: 5, cap: 'butt' }); });
      plot.line(RAY.slice(0, m).map((s) => [s.t, s.T] as Point), C.cyan, { width: 2.6 });
    }
    plot.line(RAY.slice(0, n).map((s) => [s.t, s.sigma / top] as Point), C.violet, { width: 2.4 });
    legend(g, plot.box.x + 4, plot.box.y + 8, [['đặc tới đâu', C.violet], ['ánh sáng còn', C.cyan], ['phần góp', C.amber]], narrow ? 8 : 16);

    const show = 0.15 + 0.85 * seg(t, 5.4, 6.6), blur = t < 8.5 ? 0 : state.blur, image = composite(mask(blur));
    g.panel(right.x, right.y, right.w, right.h, blur ? 'Chỗ nối cằm với cổ: đã trộn dần' : 'Chỗ nối cằm với cổ: nối thẳng', C.amber);
    const strip = { x: right.x + 40, y: right.y + 38, w: right.w - 54, h: Math.max(34, right.h * 0.26) };
    g.ctx.save(); g.ctx.globalAlpha = show;
    image.forEach((v, i) => { const shade = Math.round((v - 40) / 50 * 255); g.ctx.fillStyle = `rgb(${shade},${shade},${shade})`; g.ctx.fillRect(strip.x + i / 121 * strip.w, strip.y, strip.w / 121 + 1, strip.h); });
    g.ctx.restore();
    const below = { x: right.x, y: strip.y + strip.h - 18, w: right.w, h: right.y + right.h - strip.y - strip.h + 18 }, line = new Plot(g, below, [0, 1], [55, 75], { l: 40, r: 14, t: 34, b: 32 });
    line.axes({ xTicks: [], yTicks: [60, 70], fy: (v) => vn(v, 0) });
    line.line(XS.map((x, i) => [x, image[i]] as Point), C.amber, { width: 3, alpha: show });
    g.text('cằm, do máy vẽ', line.box.x, line.box.y + line.box.h + 16, { size: 12.5, color: C.muted }); g.text('cổ thật', line.box.x + line.box.w, line.box.y + line.box.h + 16, { size: 12.5, color: C.muted, align: 'right' });
  },
  metrics: () => [{ label: 'Nối thẳng, nhảy', value: `${vn(seam(composite(mask(0))), 0)} bậc`, tone: 'red' }, { label: 'Trộn dần, mỗi bước', value: `${vn(seam(composite(mask(state.blur))), 1)} bậc`, tone: 'lime' }],
};

export const initSyncTalkPipelineLab = () => glassLab('synctalk-pipeline', [chapter1, chapter2, chapter3, chapter4, chapter5], (lab) => {
  const lag = lab.range('lag', lagText, (v) => { state.lag = v; }); syncLag = (v) => lag.set(v);
  lab.on('[data-fence]', 'click', (el) => { state.fence = el.dataset.fence === 'on'; lab.root.querySelectorAll<HTMLElement>('[data-fence]').forEach((b) => b.setAttribute('aria-pressed', String(b === el))); });
  lab.range('window', (v) => `${v} khung hình`, (v) => { state.window = v; });
  lab.range('side', (v) => `${SIDES[v]} ô`, (v) => { state.side = SIDES[v]; });
  lab.range('blur', (v) => (v ? vn(v, 2) : 'nối thẳng'), (v) => { state.blur = v; });
});
