// Các mảnh hình dùng lại: thanh xác suất và biểu đồ SVG, vẽ bằng màu mực chung.
import { h, s, vn, type CustomBlock, type Text, type Tone } from './kit';

export interface Bar { label: string; p: number; text?: string; tone?: Tone; hit?: boolean; cut?: boolean; onClick?: () => void }
/** Khối thanh ngang; p trong 0…1 là độ dài so với thang đầy. */
export function bars(id: string, title: Text | undefined, items: () => Bar[], note?: Text): CustomBlock {
  const el = h('div', { class: 'ex-bars ex-plug' });
  return {
    id, title, note, el,
    render: () => el.replaceChildren(...items().map((item) => h(item.onClick ? 'button' : 'div', {
      class: `ex-bar${item.hit ? ' is-hit' : ''}${item.cut ? ' is-cut' : ''}${item.tone ? ` tone-${item.tone}` : ''}`, type: item.onClick ? 'button' : undefined, onclick: item.onClick,
    }, h('b', { html: item.label }), h('i', { style: `--p:${Math.max(0, Math.min(1, item.p)) * 100}%` }), h('span', { html: item.text ?? `${vn(item.p * 100, 0)}%` })))),
  };
}

export type Pt = readonly [number, number];
/** Mặt phẳng toạ độ nhỏ: vẽ trục, đường, chấm, chữ; đổi toạ độ dữ liệu sang toạ độ hình. */
export class Plane {
  readonly el: SVGSVGElement;
  constructor(readonly w: number, readonly hgt: number, readonly xr: Pt, readonly yr: Pt, readonly pad = { l: 46, r: 14, t: 14, b: 34 }, label = 'Biểu đồ') {
    this.el = s('svg', { class: 'ex-plot ex-plug', viewBox: `0 0 ${w} ${hgt}`, style: `max-width:${Math.round(w * 1.12)}px`, role: 'img', 'aria-label': label }) as SVGSVGElement;
    // Màn hẹp thu cả hình lại: phóng chữ lên cho không nhỏ hơn 10,8px thật.
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(([entry]) => {
      const shrink = entry.contentRect.width / w;
      if (shrink > 0) this.el.style.setProperty('--chu', Math.min(1.6, Math.max(1, 10.8 / (14 * shrink))).toFixed(3));
    }).observe(this.el);
  }
  /** Khung cắt: những gì đặt vào đây không tràn ra ngoài hai trục. */
  frame(...nodes: Node[]) {
    const { l, r, t, b } = this.pad, width = this.w - l - r, height = this.hgt - t - b;
    return this.add(s('svg', { x: l, y: t, width, height, viewBox: `${l} ${t} ${width} ${height}`, overflow: 'hidden' }, ...nodes));
  }
  x = (v: number) => this.pad.l + (v - this.xr[0]) / (this.xr[1] - this.xr[0]) * (this.w - this.pad.l - this.pad.r);
  y = (v: number) => this.hgt - this.pad.b - (v - this.yr[0]) / (this.yr[1] - this.yr[0]) * (this.hgt - this.pad.t - this.pad.b);
  /** Toạ độ dữ liệu của con trỏ. */
  at(event: PointerEvent): Pt {
    const box = this.el.getBoundingClientRect();
    const px = (event.clientX - box.left) / box.width * this.w, py = (event.clientY - box.top) / box.height * this.hgt;
    return [this.xr[0] + (px - this.pad.l) / (this.w - this.pad.l - this.pad.r) * (this.xr[1] - this.xr[0]), this.yr[0] + (this.hgt - this.pad.b - py) / (this.hgt - this.pad.t - this.pad.b) * (this.yr[1] - this.yr[0])];
  }
  clear() { this.el.replaceChildren(); return this; }
  add(...nodes: Node[]) { this.el.append(...nodes); return this; }
  axes(xs: number[], ys: number[], xl = '', yl = '', fx = (v: number) => vn(v), fy = (v: number) => vn(v)) {
    const { w, hgt, pad } = this;
    for (const v of xs) this.add(s('line', { class: 'rule', x1: this.x(v), x2: this.x(v), y1: pad.t, y2: hgt - pad.b }), s('text', { x: this.x(v), y: hgt - pad.b + 18, 'text-anchor': 'middle' }, fx(v)));
    for (const v of ys) this.add(s('line', { class: 'rule', x1: pad.l, x2: w - pad.r, y1: this.y(v), y2: this.y(v) }), s('text', { x: pad.l - 8, y: this.y(v) + 5, 'text-anchor': 'end' }, fy(v)));
    if (xl) this.add(s('text', { class: 'strong', x: w - pad.r, y: hgt - 2, 'text-anchor': 'end' }, xl));
    if (yl) this.add(s('text', { class: 'strong', x: pad.l + 6, y: pad.t + 12 }, yl));
    return this;
  }
  line(points: Pt[], color: string, width = 3, extra: Record<string, unknown> = {}) {
    return this.add(s('path', { class: 'line', d: points.map(([x, y], i) => `${i ? 'L' : 'M'}${this.x(x).toFixed(1)} ${this.y(y).toFixed(1)}`).join(''), stroke: color, 'stroke-width': width, ...extra }));
  }
  curve(fn: (x: number) => number, color: string, width = 3, n = 120) {
    const [a, b] = this.xr;
    return this.line(Array.from({ length: n + 1 }, (_, i) => { const x = a + (b - a) * i / n; return [x, fn(x)] as const; }).filter(([, y]) => y >= this.yr[0] - 1e-9 && y <= this.yr[1] * 1.0001 + 1e-9), color, width);
  }
  dot(x: number, y: number, r: number, color: string, extra: Record<string, unknown> = {}) {
    return this.add(s('circle', { cx: this.x(x), cy: this.y(y), r, fill: color, ...extra }));
  }
  text(value: string, x: number, y: number, extra: Record<string, unknown> = {}) {
    return this.add(s('text', { x: this.x(x), y: this.y(y), ...extra }, value));
  }
}
