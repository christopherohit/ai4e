// Views shared by the regression-based labs (gradient descent, mini-batch SGD): parameter-space loss maps, animated
// trails and loss-vs-step charts.
import type { Frame } from './engine';
import { C, Plot, alpha, clamp, fitEqual, vn, type Point, type Rect, rampRgb } from './gfx';
import type { LinearProblem, Theta } from './regression';

export interface View { w: readonly [number, number]; b: readonly [number, number] }

/** Position along a path at a fractional step, so animations glide between iterations. */
export function at(path: readonly Theta[], k: number): Theta {
  const i = Math.min(path.length - 1, Math.max(0, Math.floor(k))), j = Math.min(path.length - 1, i + 1), f = k - Math.floor(k);
  return [path[i][0] + (path[j][0] - path[i][0]) * f, path[i][1] + (path[j][1] - path[i][1]) * f];
}

/** Loss → [0, 1] height with a log curve, so the valley floor and the steep walls are both visible. */
export const heightOf = (p: LinearProblem, scale: number, cap: number) => (theta: Theta) => clamp(Math.log1p((p.loss(theta) - p.minLoss) / scale) / Math.log1p(cap / scale));

export function ticks([a, b]: readonly [number, number], count = 5) {
  const raw = (b - a) / count, power = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * power).find(s => s >= raw)!;
  const out: number[] = [];
  for (let v = Math.ceil(a / step) * step; v <= b + 1e-9; v += step) out.push(Math.round(v / step) * step);
  return out;
}
const tickText = (step: number) => (v: number) => vn(v, step >= 1 ? 0 : step >= 0.1 ? 1 : 2);

/** Parameter-space map: matte heat field, crisp iso-lines and the optimum marker. */
export function lossMap(f: Frame, rect: Rect, p: LinearProblem, view: View, height: (theta: Theta) => number, title: string, labels: [string, string], equal = false) {
  const { g } = f;
  g.panel(rect.x, rect.y, rect.w, rect.h, title, C.violet);
  const pad = { l: 46, r: 16, t: 40, b: 36 };
  let xr: Point = [view.w[0], view.w[1]], yr: Point = [view.b[0], view.b[1]];
  // Same data units per pixel on both axes, so a round bowl looks round.
  if (equal) [xr, yr] = fitEqual(rect, pad, xr, yr);
  const plot = new Plot(g, rect, xr, yr, pad);
  plot.heat((w, b) => height([w, b]), v => rampRgb(v * 0.72), 80);
  plot.contours((w, b) => height([w, b]), [0.06, 0.14, 0.24, 0.35, 0.47, 0.6, 0.73, 0.86], () => alpha(C.ink, 0.28), { width: 1.05 });
  const xt = ticks(xr), yt = ticks(yr);
  plot.axes({ xTicks: xt, yTicks: yt, xLabel: labels[0], yLabel: labels[1], fx: tickText(xt[1] - xt[0]), fy: tickText(yt[1] - yt[0]) });
  const [ox, oy] = plot.p(p.optimum);
  g.circle(ox, oy, 6, null, { stroke: C.white, width: 1.75 });
  g.circle(ox, oy, 2, C.white);
  return plot;
}

/** Animated path up to fractional step k with a crisp active marker. A run that leaves the map is cut at the exit. */
export function trail(plot: Plot, path: readonly Theta[], k: number, color: string, options: { dots?: boolean; width?: number; head?: number } = {}) {
  let shown = [...path.slice(0, Math.floor(k) + 1), at(path, k)];
  const out = shown.findIndex(p => !plot.inside(plot.px(p[0]), plot.py(p[1])));
  if (out > 0) {
    shown = shown.slice(0, out + 1);
    const [x, y] = plot.p(shown[out - 1]);
    plot.clip(() => plot.line(shown, color, { width: 2 }));
    plot.g.tag('văng ra ngoài', clamp(x, plot.box.x + 50, plot.box.x + plot.box.w - 50), clamp(y, plot.box.y + 30, plot.box.y + plot.box.h - 14), color);
    return;
  }
  plot.clip(() => {
    plot.line(shown, color, { width: options.width ?? 2.2 });
    if (options.dots ?? true) shown.slice(0, -1).forEach(p => plot.g.circle(plot.px(p[0]), plot.py(p[1]), 2.3, color, { alpha: 0.85 }));
    const [x, y] = plot.p(at(path, k));
    plot.g.circle(x, y, options.head ?? 6, color, { stroke: C.bg0, width: 1.5 });
    plot.g.circle(x, y, 2.5, C.white);
  });
}

export interface Series { values: readonly number[]; color: string; x?: readonly number[] }
/** Loss chart with a cursor; values above yMax are clipped (divergence). x defaults to the step index. */
export function lossChart(f: Frame, rect: Rect, series: Series[], cursor: number, yMax: number, minLoss: number | null, title = 'MSE theo từng bước', xLabel = 'bước', xMax?: number, xFormat?: (v: number) => string) {
  const { g } = f;
  g.panel(rect.x, rect.y, rect.w, rect.h, title, C.amber);
  const steps = xMax ?? Math.max(...series.map(s => (s.x ? s.x.at(-1)! : s.values.length - 1)));
  const plot = new Plot(g, rect, [0, steps], [0, yMax], { l: 42, r: 14, t: 40, b: 30 });
  const xt = ticks([0, steps]), yt = ticks([0, yMax], 4);
  plot.axes({ xTicks: xt, yTicks: yt, xLabel, fx: xFormat ?? tickText(xt[1] - xt[0]), fy: tickText(yt[1] - yt[0]) });
  if (minLoss !== null) {
    plot.line([[0, minLoss], [steps, minLoss]], alpha(C.white, 0.32), { width: 1, dash: [4, 4] });
    g.text(`tối thiểu ${vn(minLoss, minLoss < 10 ? 3 : 1)}`, plot.box.x + plot.box.w - 4, plot.py(minLoss) - 9, { size: 10.5, color: C.muted, align: 'right' });
  }
  plot.clip(() => {
    for (const s of series) {
      const xs = s.x ?? s.values.map((_, i) => i);
      const shown: Point[] = [];
      for (let i = 0; i < s.values.length && xs[i] <= cursor + 1e-9; i++) shown.push([xs[i], Math.min(s.values[i], yMax * 1.5)]);
      plot.line(shown, s.color, { width: 2 });
      const last = shown.at(-1);
      if (last) g.circle(plot.px(last[0]), plot.py(Math.min(last[1], yMax)), 3.5, s.color, { stroke: C.bg0, width: 1.2 });
    }
  });
  return plot;
}

export interface CategorySeries { label: string; values: readonly number[]; color: string; format?: (v: number) => string }
/** Lines over categorical x values (a parameter grid), with a highlighted current category and direct labels. */
export function categoryChart(f: Frame, rect: Rect, title: string, categories: readonly string[], series: CategorySeries[], y: [number, number], current: number | null, reveal = 1, yFormat: (v: number) => string = v => vn(v, 0), xLabel = '') {
  const { g } = f;
  g.panel(rect.x, rect.y, rect.w, rect.h, title, C.amber);
  const n = categories.length, widest = Math.max(...categories.map((label) => g.measure(label, 10.5)));
  const tilt = categories.every(Boolean) && widest > 34 && widest > (rect.w - 60) / n - 4; // nhãn dài hơn ô thì đặt nghiêng
  const plot = new Plot(g, rect, [-0.4, n - 0.6], y, { l: 44, r: 16, t: 40, b: tilt ? Math.min(84, 20 + widest * 0.62) : 30 });
  plot.axes({ yTicks: ticks(y, plot.box.h < 90 ? 2 : 4), fy: yFormat, xLabel: tilt ? '' : xLabel });
  if (tilt) categories.forEach((label, i) => {
    g.ctx.save(); g.ctx.translate(plot.px(i) + 5, plot.box.y + plot.box.h + 10); g.ctx.rotate(-Math.PI / 4.6);
    g.text(label, 0, 0, { size: 10.5, color: i === current ? C.ink : C.muted, align: 'right', weight: i === current ? 650 : 500 }); g.ctx.restore();
  });
  else categories.forEach((label, i) => g.text(label, plot.px(i), plot.box.y + plot.box.h + 13, { size: 10.5, color: i === current ? C.ink : C.muted, align: 'center', weight: i === current ? 650 : 500 }));
  if (current !== null) g.line([[plot.px(current), plot.box.y], [plot.px(current), plot.box.y + plot.box.h]], alpha(C.white, 0.32), { width: 1, dash: [3, 3] });
  const shownCount = Math.max(1, Math.round(n * clamp(reveal)));
  series.forEach((s, k) => {
    const pts = s.values.slice(0, shownCount).map((v, i) => [i, v] as Point);
    plot.clip(() => plot.line(pts, s.color, { width: 2 }));
    pts.forEach(([i, v]) => g.circle(plot.px(i), plot.py(v), i === current ? 4.8 : 2.8, s.color, i === current ? { stroke: C.bg0, width: 1.4 } : {}));
    const last = pts.at(-1)!;
    g.text(s.label, plot.box.x + 8, plot.box.y + 12 + k * 16, { size: 11, color: s.color, weight: 650 });
    if (current !== null && current < shownCount) { const x = plot.px(current), y = plot.py(s.values[current]); g.float((s.format ?? yFormat)(s.values[current]), [[x + 8, y - 9], [x + 8, y + 11], [x - 8, y - 9, 'right'], [x - 8, y + 11, 'right'], [x + 8, y - 24], [x + 8, y + 26], [x + 8, y + 41]], { size: 11, color: s.color, weight: 650 }); }
    void last;
  });
  return plot;
}

export interface Quadrant { value: string; label: string; color: string; /** Độ đậm của nền, 0 tới 1. */ fill: number }
/** Bảng 2 × 2: thật theo hàng, đoán theo cột. Màn hẹp thì ô bè ngang và chữ tự xuống dòng trong ô. */
export function confusion(f: Frame, rect: Rect, cells: readonly Quadrant[], rows: readonly [string, string], cols: readonly [string, string]) {
  const { g, narrow } = f, lead = narrow ? 70 : 96, gap = 6;
  const wide = (rect.w - lead - gap) / 2, tall = (rect.h - 36 - gap) / 2, w = narrow ? wide : Math.min(wide, tall * 1.25), h = Math.min(tall, w);
  const x0 = rect.x + lead, y0 = rect.y + 36;
  cells.forEach((cell, i) => {
    const x = x0 + (i % 2) * (w + gap), y = y0 + Math.floor(i / 2) * (h + gap);
    g.ctx.fillStyle = alpha(cell.color, cell.fill); g.ctx.fillRect(x, y, w, h);
    g.text(cell.value, x + w / 2, y + h * 0.38, { size: Math.min(30, h * 0.34), weight: 700, align: 'center', color: C.ink });
    g.text(cell.label, x + w / 2, y + h * 0.74, { size: 11, align: 'center', color: C.ink, max: w - 8 });
  });
  rows.forEach((label, i) => g.text(label, x0 - 8, y0 + h / 2 + i * (h + gap), { size: 11, color: C.muted, align: 'right', max: lead - 10 }));
  cols.forEach((label, i) => g.text(label, x0 + w / 2 + i * (w + gap), y0 - 16, { size: 11, color: C.muted, align: 'center', max: w }));
}

/** Vertical bars for a few categories, with value labels, an optional highlighted bar and a reveal factor. */
export function barChart(f: Frame, rect: Rect, title: string, labels: readonly string[], values: readonly number[], options: { max?: number; color?: string; highlight?: number; reveal?: number; format?: (v: number) => string; colors?: readonly string[]; accent?: string } = {}) {
  const { g } = f;
  g.panel(rect.x, rect.y, rect.w, rect.h, title, options.accent ?? C.amber);
  const max = options.max ?? Math.max(...values) * 1.15, reveal = options.reveal ?? 1, format = options.format ?? (v => vn(v, 0));
  const box = { x: rect.x + 16, y: rect.y + 52, w: rect.w - 32, h: rect.h - 96 };
  const slot = box.w / labels.length, bw = Math.min(64, slot * 0.62), widest = Math.max(...labels.map((label) => g.measure(label, 10.5)));
  if (f.narrow && labels.length > 2 && labels.length <= 12 && labels.every(Boolean) && widest > slot - 3) { lying(); return; }
  /** Màn hẹp mà nhãn dài: cột nằm ngang, mỗi hạng mục một dòng, tên đọc được trọn vẹn. */
  function lying() {
    const lead = Math.min(widest + 8, rect.w * 0.42), row = Math.min(30, (rect.h - 46) / labels.length), x0 = rect.x + 4 + lead, room = rect.w - lead - 62;
    labels.forEach((label, i) => {
      const y = rect.y + 40 + row * (i + 0.5), color = options.colors?.[i] ?? (i === options.highlight ? C.amber : options.color ?? C.cyan), w = room * Math.max(0, values[i]) / max * reveal;
      g.text(label, x0 - 7, y, { size: 10.5, color: i === options.highlight ? C.ink : C.muted, align: 'right', weight: i === options.highlight ? 650 : 500, max: lead - 4 });
      g.ctx.fillStyle = alpha(color, 0.85); g.ctx.fillRect(x0, y - row * 0.31, Math.max(1, w), row * 0.62);
      if (reveal > 0.05) g.text(format(values[i]), x0 + w + 6, y, { size: 11.5, weight: 600, color: C.ink, alpha: Math.min(1, reveal * 1.5) });
    });
  }
  g.line([[box.x, box.y + box.h], [box.x + box.w, box.y + box.h]], C.faint, { width: 1 });
  labels.forEach((label, i) => {
    const v = values[i], h = box.h * Math.max(0, v) / max * reveal, x = box.x + slot * i + (slot - bw) / 2, y = box.y + box.h - h;
    const color = options.colors?.[i] ?? (i === options.highlight ? C.amber : options.color ?? C.cyan);
    if (h > 0.5) {
      g.ctx.save();
      g.ctx.fillStyle = alpha(color, i === options.highlight || options.colors ? 0.92 : 0.68);
      g.ctx.beginPath();
      g.ctx.roundRect(x, y, bw, h, [2, 2, 0, 0]);
      g.ctx.fill();
      g.ctx.restore();
    }
    if (reveal > 0.05) g.text(format(v), x + bw / 2, y - 10, { size: 11.5, color: C.ink, align: 'center', weight: 600, mono: true, alpha: Math.min(1, reveal * 1.5) });
    g.text(label, x + bw / 2, box.y + box.h + (widest > slot - 3 ? 22 : 16), { size: 10.5, color: i === options.highlight ? C.ink : C.muted, align: 'center', weight: i === options.highlight ? 650 : 500, max: Math.max(slot - 3, 24) });
  });
}
