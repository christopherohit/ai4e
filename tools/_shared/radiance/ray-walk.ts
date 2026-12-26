import { h, pct, reduced, s, say, vn, type Text } from '../o-ly/kit';
import type { Triple } from './scene-types';

export interface WalkSample { depth: number; density: number; alpha: number; transmittance: number; weight: number; color: Triple }
/** 1: chỉ sợi chỉ. 2: thêm các chỗ dừng. 3: thêm mỗi hạt chắn bao nhiêu. 4: thêm ánh sáng còn lại và màu gom được. */
export type WalkLevel = 1 | 2 | 3 | 4;

const css = (color: Triple) => `rgb(${color.map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255)).join(' ')})`;
/** Đoạn ngắn nhất chứa một phần cho trước của tổng khối lượng. */
export function tightest(depths: readonly number[], mass: readonly number[], share: number): [number, number] {
  const total = mass.reduce((sum, x) => sum + x, 0);
  let best: [number, number] = [depths[0] ?? 0, depths.at(-1) ?? 0], low = 0, held = 0;
  for (let high = 0; high < depths.length; high++) {
    held += mass[high];
    while (held - mass[low] >= share * total - 1e-9 && low < high) held -= mass[low++];
    if (held >= share * total - 1e-9 && depths[high] - depths[low] < best[1] - best[0]) best = [depths[low], depths[high]];
  }
  return best;
}
/** Màu gom được sau hạt thứ i; phần ánh sáng chưa gặp gì còn là màu giấy trắng. */
export function gathered(samples: readonly WalkSample[], upto: number): Triple {
  const color: Triple = [0, 0, 0]; let used = 0;
  for (let i = 0; i <= upto && i < samples.length; i++) { used += samples[i].weight; for (let c = 0; c < 3; c++) color[c] += samples[i].weight * samples[i].color[c]; }
  return color.map((x) => x + Math.max(0, 1 - used)) as Triple;
}

/** Đi dọc một tia nhìn: các chỗ dừng ở khoảng cách thật, từng hạt chắn bao nhiêu, còn bao nhiêu ánh sáng, và màu gom dần thành một điểm ảnh. */
export class RayWalk {
  private samples: WalkSample[] = [];
  private level: WalkLevel = 4;
  private at = 0;
  private timer = 0;
  private touched = false;
  private readonly svg = s('svg', { class: 'rw-plot', role: 'img' }) as SVGSVGElement;
  private readonly swatch = h('i');
  private readonly swatchText = h('span');
  private readonly run = h('button', { type: 'button', class: 'ex-run' });

  constructor(private readonly host: HTMLElement, private readonly calc: HTMLElement, private readonly unit: Text, signal: AbortSignal) {
    this.host.replaceChildren(this.svg, h('div', { class: 'rw-pixel' }, this.swatch, this.swatchText, this.run));
    this.run.addEventListener('click', () => (this.timer ? this.stop() : this.play()), { signal });
    const pick = (event: PointerEvent) => {
      if (this.level < 2 || !this.samples.length) return;
      const box = this.svg.getBoundingClientRect(), { left, width } = this.lanes();
      this.stop();
      this.move(Math.floor(((event.clientX - box.left) / box.width * this.width() - left) / width * this.samples.length));
    };
    this.svg.addEventListener('pointermove', pick, { signal });
    this.svg.addEventListener('pointerdown', pick, { signal });
    this.svg.setAttribute('tabindex', '0');
    this.svg.addEventListener('keydown', (event) => { const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0; if (by) { event.preventDefault(); this.stop(); this.move(this.at + by); } }, { signal });
    document.addEventListener('modechange', () => this.draw(), { signal });
    signal.addEventListener('abort', () => this.stop());
    const watch = new ResizeObserver(() => this.draw()); watch.observe(this.host);
    signal.addEventListener('abort', () => watch.disconnect());
  }

  show(samples: WalkSample[], level: WalkLevel) {
    const same = samples === this.samples && level === this.level;
    if (!same) { this.stop(); this.touched = false; this.at = Math.max(0, samples.reduce((best, x, i) => (x.weight > samples[best].weight ? i : best), 0)); }
    this.samples = samples; this.level = level;
    this.draw();
  }

  private move(to: number) { const next = Math.max(0, Math.min(this.samples.length - 1, to)); this.touched = true; if (next !== this.at) { this.at = next; this.draw(); } }
  private play() {
    if (reduced()) { this.move(this.samples.length - 1); return; }
    this.at = -1; this.move(0);
    this.timer = window.setInterval(() => { if (this.at >= this.samples.length - 1) this.stop(); else this.move(this.at + 1); }, 110);
    this.draw();
  }
  stop() { if (!this.timer) return; clearInterval(this.timer); this.timer = 0; this.draw(); }

  private width() { return Math.max(300, Math.round(this.svg.clientWidth || this.host.clientWidth || 900)); }
  private lanes() { const w = this.width(), left = w < 620 ? 4 : 176; return { left, width: w - left - 8, compact: w < 620 }; }

  private draw() {
    const { samples, level } = this, n = samples.length, W = this.width(), { left, width, compact } = this.lanes();
    this.run.hidden = level < 4 || !n; this.run.textContent = this.timer ? 'Dừng' : 'Đi dọc tia';
    if (!n) { this.svg.replaceChildren(); this.calc.innerHTML = ''; this.swatch.style.background = 'transparent'; this.swatchText.textContent = ''; return; }
    const unit = say(this.unit), head = compact ? 22 : 0, wide = width / n, col = (i: number) => left + i * wide;
    // Trục khoảng cách thật: dừng ở chỗ ánh sáng gần như đã hết, phần xa hơn dồn về mép phải.
    const last = samples.find((x) => x.transmittance < 0.02)?.depth ?? samples[n - 1].depth, far = Math.max(last, samples[0].depth) * 1.04;
    const eye = compact ? 26 : 150, along = (t: number) => eye + 22 + Math.min(1, t / far) * (W - eye - 36);
    const y = { ray: 26, fan: 78, block: 0, light: 0, sum: 0 }; const H = { block: 88, light: 46, sum: 26 };
    y.block = y.fan + head + H.block; y.light = y.block + 20 + head + H.light; y.sum = y.light + 20 + head;
    const height = level === 1 ? 52 : level === 2 ? y.fan + 26 : level === 3 ? y.block + 6 : y.sum + H.sum + 4;
    this.svg.setAttribute('viewBox', `0 0 ${W} ${height}`); this.svg.style.height = `${height}px`;
    this.svg.setAttribute('aria-label', `Tia nhìn đi qua ${n} ${unit}, từ gần tới xa.`);
    const out: SVGElement[] = [];
    const label = (text: Text, top: number, tall: number) => {
      const [first, second] = say(text).split('|');
      if (compact) out.push(s('text', { class: 'rw-label', x: left, y: top - 7 }, `${first} ${second ?? ''}`));
      else { out.push(s('text', { class: 'rw-label', x: left - 18, y: top + tall / 2 + (second ? -4 : 5), 'text-anchor': 'end' }, first)); if (second) out.push(s('text', { class: 'rw-label', x: left - 18, y: top + tall / 2 + 15, 'text-anchor': 'end' }, second)); }
    };
    // Máy ảnh và sợi chỉ
    out.push(s('line', { class: 'rw-ray', x1: eye + 14, x2: W - 6, y1: y.ray, y2: y.ray }), s('path', { class: 'rw-camera', d: `M${eye - 17} ${y.ray - 9}h22v18h-22zM${eye + 5} ${y.ray - 4}l9 -6v20l-9 -6z` }));
    if (!compact) out.push(s('text', { class: 'rw-label', x: eye - 26, y: y.ray + 5, 'text-anchor': 'end' }, 'máy ảnh'));
    if (level >= 2) {
      samples.forEach((x, i) => out.push(s('path', { class: `rw-drop${i === this.at ? ' is-on' : ''}`, d: `M${along(x.depth)} ${y.ray + 5}C${along(x.depth)} ${y.ray + 30} ${col(i) + wide / 2} ${y.fan - 26} ${col(i) + wide / 2} ${y.fan - 2}` })));
      samples.forEach((x, i) => out.push(s('circle', { class: `rw-stop${i === this.at ? ' is-on' : ''}`, cx: along(x.depth), cy: y.ray, r: i === this.at ? 5 : 2.6 })));
    }
    if (level === 2) samples.forEach((_, i) => out.push(s('rect', { class: 'rw-empty', x: col(i) + 0.5, y: y.fan, width: Math.max(1.5, wide - 1.5), height: 22 })));
    if (level >= 3) {
      const top = y.block - H.block;
      label({ beginner: 'mỗi hạt chắn|bao nhiêu', engineer: 'α: mỗi mẫu|chắn bao nhiêu', expert: 'α, tô màu c' }, top, H.block);
      out.push(s('line', { class: 'rule', x1: left, x2: left + width, y1: y.block, y2: y.block }), s('line', { class: 'rule faint', x1: left, x2: left + width, y1: top, y2: top }));
      samples.forEach((x, i) => { const tall = Math.max(1.5, x.alpha * H.block); out.push(s('rect', { class: 'rw-bead', x: col(i) + 0.5, y: y.block - tall, width: Math.max(1.5, wide - 1.5), height: tall, fill: css(x.color) })); });
    }
    if (level === 4) {
      const top = y.light - H.light;
      label({ beginner: 'ánh sáng|còn lại', engineer: 'T: ánh sáng|còn lại', expert: 'T' }, top, H.light);
      samples.forEach((x, i) => out.push(s('rect', { class: 'rw-light', x: col(i), y: y.light - x.transmittance * H.light, width: wide + 0.4, height: x.transmittance * H.light })));
      out.push(s('line', { class: 'rule', x1: left, x2: left + width, y1: y.light, y2: y.light }));
      label({ beginner: 'màu gom được|tới đây', engineer: 'Σ w·c: màu gom|được tới đây', expert: 'Σ w·c' }, y.sum, H.sum);
      samples.forEach((_, i) => out.push(s('rect', { x: col(i), y: y.sum, width: wide + 0.4, height: H.sum, fill: css(gathered(samples, i)) })));
      out.push(s('rect', { class: 'rw-frame', x: left, y: y.sum, width, height: H.sum }));
    }
    if (level >= 3) out.push(s('rect', { class: 'rw-cursor', x: col(this.at) - 1, y: y.block - H.block - 4, width: wide + 2, height: (level === 4 ? y.sum + H.sum : y.block) - y.block + H.block + 8 }));
    this.svg.replaceChildren(...out);
    const now = samples[this.at], final = level < 4 || !this.touched || this.at === n - 1;
    this.swatch.style.background = css(gathered(samples, final ? n - 1 : this.at));
    this.swatchText.innerHTML = say(final ? { beginner: 'màu của điểm ảnh', engineer: 'màu điểm ảnh C' } : { beginner: `màu sau ${this.at + 1} hạt`, engineer: `C sau ${this.at + 1} mẫu` });
    this.calc.innerHTML = this.explain(now, unit);
  }

  private explain(x: WalkSample, unit: string) {
    const { samples, level, at } = this, n = samples.length, depths = samples.map((k) => k.depth);
    if (level === 1) return say({ beginner: 'Sợi chỉ bắt đầu ở máy ảnh, đi qua đúng điểm ảnh bạn chọn, rồi xuyên thẳng vào cảnh. Mọi thứ nó gặp trên đường quyết định màu của điểm ảnh.', engineer: 'Một điểm ảnh ứng với một tia. Màu của nó chỉ phụ thuộc những gì nằm trên tia này.' });
    const [a, b] = tightest(depths, depths.map(() => 1), 0.8);
    if (level === 2) return say({ beginner: `Có <b>${n}</b> chỗ dừng, nhưng không chia đều: phần lớn dồn vào đoạn từ ${vn(a)} tới <mark>${vn(b)}</mark>, nơi có vật thật. Chỗ trống thì gần như không dừng.`, engineer: `${n} mẫu còn đáng kể trên tia. 80% số mẫu nằm trong khoảng t từ ${vn(a, 3)} tới <mark>${vn(b, 3)}</mark>.`, expert: `80% số mẫu nằm trong Δt = <mark>${vn(b - a, 3)}</mark>. Mạng đề xuất đã tìm đúng bề mặt; nếu nó đoán sai, mạng chính không bao giờ được hỏi ở chỗ đúng.` });
    const where = { beginner: `${unit[0].toUpperCase()}${unit.slice(1)} số ${at + 1}, cách máy ảnh ${vn(x.depth)}.`, engineer: `${unit[0].toUpperCase()}${unit.slice(1)} ${at + 1}/${n}, t = ${vn(x.depth, 3)}.` };
    if (level === 3) return `${say(where)} ${say({ beginner: `Nó chắn <mark>${pct(x.alpha)}</mark> ánh sáng đi qua nó.${x.alpha < 0.05 ? ' Gần như không khí.' : x.alpha > 0.6 ? ' Đặc như tường.' : ''}`, engineer: `σ = ${vn(x.density, 1)}, α = 1 − e<sup>−σδ</sup> = <mark>${vn(x.alpha)}</mark>.` })}`;
    const [p, q] = tightest(depths, samples.map((k) => k.weight), 0.9), half = [...samples].sort((m, k) => m.depth - k.depth).reduce((acc, k) => (acc.sum < 0.5 ? { sum: acc.sum + k.weight, at: k.depth } : acc), { sum: 0, at: 0 }).at;
    const haze = samples.filter((k) => k.depth < half * 0.7).reduce((sum, k) => sum + k.weight, 0);
    const eq = `<span class="eq"><b class="t-v">${vn(x.transmittance)}</b> × <b class="t-k">${vn(x.alpha)}</b> = <mark>${vn(x.weight, 3)}</mark></span>`;
    return say({
      beginner: `<p>${where.beginner} Ánh sáng tới được đây còn <b class="t-v">${pct(x.transmittance)}</b>, và nó chắn <b class="t-k">${pct(x.alpha)}</b> phần còn lại ấy.</p><p>Phần nó góp vào màu: ${eq}, tức ${pct(x.weight, x.weight < 0.01 ? 1 : 0)}.</p>`,
      engineer: `<p>${where.engineer} w = T·α = ${eq}</p><p>90% trọng số nằm trong Δt = ${vn(q - p, 3)}, quanh t = ${vn(half, 3)}.</p>`,
      expert: `<p>${where.engineer} w = T·α = ${eq}</p><p>90% trọng số trải trên Δt = <b>${vn(q - p, 3)}</b>: bề mặt càng sắc thì số này càng nhỏ.${haze > 0.05 ? ` <b>${pct(haze)}</b> màu đến từ trước bề mặt: có sương lơ lửng (floater).` : ''}</p>`,
    });
  }
}
