// Bộ dựng hình "ô ly": mọi hình là một chuỗi bảng số nối nhau, chạy phép tính thật ngay trong trình duyệt.
// Bấm (hoặc rê, hoặc dùng phím mũi tên) vào một ô là thấy ô đó được tính từ những ô nào, bằng phép tính gì.
export type Mode = 'beginner' | 'engineer' | 'expert';
export type Tone = 'q' | 'k' | 'v' | 'w' | 'out' | 'in' | 'div' | 'plain';
export type Text = string | Partial<Record<Mode, string>>;
export type Cell = readonly [row: number, col: number];

export const mode = (): Mode => (document.documentElement.dataset.mode as Mode) ?? 'beginner';
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const say = (text: Text | undefined): string =>
  typeof text === 'string' ? text : text ? text[mode()] ?? text.engineer ?? text.beginner ?? text.expert ?? '' : '';

/** Số kiểu Việt Nam: dấu phẩy thập phân, dấu chấm hàng nghìn, dấu trừ thật, không có số 0 thừa ở cuối. */
export function vn(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return value > 0 ? '∞' : value < 0 ? '−∞' : '?';
  const text = String(Number(value.toFixed(digits)));
  const [whole, rest] = (text === '-0' ? '0' : text).replace('-', '−').split('.');
  return whole.replace(/\B(?=(\d{3})+$)/g, '.') + (rest ? `,${rest}` : '');
}
export const pct = (value: number, digits = 0) => `${vn(value * 100, digits)}%`;

export const softmax = (xs: readonly number[], temperature = 1): number[] => {
  const finite = xs.filter(Number.isFinite), top = finite.length ? Math.max(...finite) : 0;
  const e = xs.map((x) => (Number.isFinite(x) ? Math.exp((x - top) / temperature) : 0));
  const sum = e.reduce((a, b) => a + b, 0) || 1;
  return e.map((x) => x / sum);
};
export const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, x, i) => sum + x * b[i], 0);
export const matmul = (A: readonly (readonly number[])[], B: readonly (readonly number[])[]) => A.map((row) => B[0].map((_, j) => row.reduce((sum, x, k) => sum + x * B[k][j], 0)));
export const transpose = (A: readonly (readonly number[])[]) => A[0].map((_, j) => A.map((row) => row[j]));
/** Ngẫu nhiên nhưng lặp lại được, để mọi người đọc thấy cùng một hình. */
export const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

type Child = Node | string | null | undefined | false;
type Attrs = Record<string, unknown>;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') el.className = String(value);
    else if (key === 'html') el.innerHTML = String(value);
    else if (key === 'style') el.style.cssText = String(value);
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value as EventListener);
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children) if (child) el.append(child);
  return el;
}
const NS = 'http://www.w3.org/2000/svg';
export function s(tag: string, attrs: Attrs = {}, ...children: Child[]): SVGElement {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value as EventListener); else el.setAttribute(key, String(value));
  }
  for (const child of children) if (child) el.append(child);
  return el;
}
/** Số có màu theo vai trò, dùng trong dòng phép tính. */
export const num = (tone: Tone, value: number, digits = 2) => `<b class="t-${tone}">${vn(value, digits)}</b>`;
export const word = (tone: Tone, text: string) => `<b class="t-${tone}">${text}</b>`;

export interface Trace {
  /** Những ô góp vào ô này: id bảng và danh sách ô. */
  uses?: [block: string, cells: Cell[]][];
  /** Phép tính, có thể khác nhau theo cách đọc. HTML do bộ dựng hình viết, không phải dữ liệu ngoài. */
  calc: Text;
}
export interface MatrixBlock {
  id: string;
  title: Text;
  note?: Text;
  tone: Tone;
  rows: () => string[] | number;
  cols: () => string[] | number;
  value: (row: number, col: number) => number;
  /** Chữ hiện trong ô; mặc định là số với 2 chữ số. */
  text?: (row: number, col: number, value: number) => string;
  digits?: number;
  /** Độ đậm 0…1 của ô; mặc định theo trị tuyệt đối lớn nhất trong bảng. */
  shade?: (value: number) => number;
  trace?: (row: number, col: number) => Trace;
  /** Cho sửa số trong ô bằng cách bấm hai lần hoặc gõ. */
  edit?: (row: number, col: number, value: number) => void;
  /** Ô chỉ có hai trạng thái: bấm hai lần hoặc Enter là lật, không mở ô gõ số. */
  flip?: (row: number, col: number) => void;
  /** Tên ô trong dòng phép tính, ví dụ "nó → Mèo". */
  where?: (row: number, col: number) => string;
  hidden?: () => boolean;
  small?: boolean;
  /** Bảng là một bức tranh chấm: ô nhỏ, không viết số, tô đặc theo độ đậm. */
  pixel?: boolean;
  /** Màu riêng cho từng ô, khi một bảng chứa nhiều vai trò. */
  toneOf?: (row: number, col: number) => Tone;
  /** Mũi tên chỉ đi từ các khối này; [] là đầu vào, không có mũi tên tới. Mặc định: mọi khối ở cột trước. */
  from?: string[];
}
export interface CustomBlock { id: string; title?: Text; note?: Text; el: HTMLElement; render?: () => void; hidden?: () => boolean; wide?: boolean; from?: string[] }
export type Block = MatrixBlock | CustomBlock;
export type Column = (string | { op: string; note?: Text; id?: string; from?: string[]; hidden?: () => boolean })[];
export interface Step { title: Text; text: Text; focus?: string[]; select?: [block: string, row: number, col: number]; /** Chạy lần lượt qua các ô của bảng này. */ sweep?: string; enter?: () => void }

const isMatrix = (block: Block): block is MatrixBlock => 'value' in block;
const list = (value: string[] | number) => (typeof value === 'number' ? Array.from({ length: value }, () => '') : value);

export class Explorer {
  readonly stage: HTMLElement;
  readonly controls: HTMLElement;
  private readonly guide: HTMLElement;
  private readonly calc: HTMLElement;
  private readonly links = s('svg', { class: 'ex-links', 'aria-hidden': 'true' });
  private readonly flow = h('div', { class: 'ex-flow' });
  private readonly blocks = new Map<string, { block: Block; el: HTMLElement; cells: HTMLElement[][]; signature: string }>();
  private readonly ops: { el: HTMLElement; op: Exclude<Column[number], string> }[] = [];
  private steps: Step[] = [];
  private step = 0;
  private selected: { block: string; row: number; col: number } | null = null;
  private timer = 0;
  private hooks: (() => void)[] = [];
  private emptyCalc: Text = { beginner: 'Chạm vào một ô bất kỳ để xem con số đó ở đâu ra.', engineer: 'Chọn một ô để xem phép tính và các ô nguồn.' };

  constructor(readonly root: HTMLElement) {
    const find = (name: string) => root.querySelector<HTMLElement>(`[data-${name}]`)!;
    this.stage = find('stage'); this.controls = find('controls'); this.guide = find('guide'); this.calc = find('calc');
    this.stage.append(this.links, this.flow);
    new ResizeObserver(() => this.drawLinks()).observe(this.flow);
    new ResizeObserver(() => this.fit()).observe(this.stage);
    this.flow.addEventListener('scroll', () => this.drawLinks(), { passive: true });
    document.addEventListener('modechange', () => { this.renderAll(); this.renderGuide(); this.renderCalc(); });
    document.addEventListener('themechange', () => this.renderAll());
    root.addEventListener('ex:show', (event) => {
      const { step, cell } = (event as CustomEvent<{ step: number | null; cell: string[] | null }>).detail;
      if (step !== null) this.go(step);
      if (cell) { this.stop(); this.select(cell[0], Number(cell[1]), Number(cell[2])); }
    });
    new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) this.stop(); }).observe(root);
  }

  /** Khai báo các bảng và cách xếp chúng thành cột, từ đầu vào bên trái tới kết quả bên phải. */
  graph(blocks: Block[], columns: Column[], align: 'center' | 'end' = 'center') {
    this.flow.classList.toggle('align-end', align === 'end');
    for (const block of blocks) {
      const el = h('figure', { class: `ex-block${isMatrix(block) ? ` tone-${block.tone}` : ' ex-custom'}${'small' in block && block.small ? ' is-small' : ''}${'pixel' in block && block.pixel ? ' is-pixel' : ''}${'wide' in block && block.wide ? ' is-wide' : ''}`, 'data-block': block.id, 'data-from': block.from ? block.from.join(' ') || 'none' : undefined });
      this.blocks.set(block.id, { block, el, cells: [], signature: '' });
    }
    this.flow.replaceChildren(...columns.map((column) => h('div', { class: 'ex-col' }, ...column.map((item) => {
      if (typeof item === 'string') return this.blocks.get(item)!.el;
      const el = h('div', { class: 'ex-op', 'data-block': item.id, 'data-from': item.from ? item.from.join(' ') || 'none' : undefined }, h('span', { html: item.op }), h('small'));
      this.ops.push({ el, op: item });
      return el;
    }))));
    this.renderAll();
    return this;
  }

  /** Vẽ lại mọi con số sau khi đầu vào đổi. */
  refresh() { this.renderAll(); this.renderCalc(); this.hooks.forEach((hook) => hook()); }
  onRefresh(hook: () => void) { this.hooks.push(hook); }
  idle(text: Text) { this.emptyCalc = text; this.renderCalc(); }

  private renderAll() {
    for (const { el, op } of this.ops) { el.querySelector('small')!.innerHTML = say(op.note); el.hidden = op.hidden?.() ?? false; }
    for (const entry of this.blocks.values()) this.renderBlock(entry);
    this.fit();
    this.drawLinks();
  }

  /** Khung hẹp hơn hình một chút thì thu cả hình cho vừa, thay vì bắt người đọc cuộn ngang. */
  private fit() {
    this.flow.style.zoom = '';
    const over = this.flow.scrollWidth / (this.flow.clientWidth || 1);
    if (over > 1.002 && getComputedStyle(this.flow).flexDirection === 'row') this.flow.style.zoom = String(Math.max(0.7, Math.floor(1000 / over) / 1000 - 0.004));
  }

  private renderBlock(entry: { block: Block; el: HTMLElement; cells: HTMLElement[][]; signature: string }) {
    const { block, el } = entry;
    el.hidden = block.hidden?.() ?? false;
    if (el.hidden) return;
    const caption = h('figcaption', {}, h('b', { html: say(block.title) }), h('span', { html: say(block.note) }));
    if (!isMatrix(block)) {
      if (!el.contains(block.el)) el.append(block.el);
      el.querySelector(':scope > figcaption')?.remove();
      if (block.title) el.prepend(caption);
      block.render?.();
      return;
    }
    const rows = list(block.rows()), cols = list(block.cols());
    const signature = JSON.stringify([rows, cols]);
    if (signature !== entry.signature) {
      entry.signature = signature;
      const labelled = rows.some(Boolean), headed = cols.some(Boolean);
      entry.cells = rows.map((row, i) => cols.map((col, j) => {
        const cell = h('div', { class: 'ex-cell', role: 'gridcell', tabindex: i + j ? '-1' : '0', 'data-r': i, 'data-c': j });
        cell.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') { this.stop(); this.select(block.id, i, j); } });
        cell.addEventListener('focus', () => { this.select(block.id, i, j); });
        cell.addEventListener('click', () => { this.stop(); this.select(block.id, i, j); });
        cell.addEventListener('keydown', (event) => this.key(event, block.id, i, j));
        if (block.edit || block.flip) cell.addEventListener('dblclick', () => this.editCell(block, i, j));
        return cell;
      }));
      const mat = h('div', { class: 'ex-mat', role: 'grid', style: `--rows:${rows.length};--cols:${cols.length}` });
      if (headed) mat.append(h('div', { class: 'ex-head', role: 'row' }, ...cols.map((col) => h('span', { role: 'columnheader', html: col }))));
      const body = h('div', { class: 'ex-body' });
      entry.cells.forEach((row, i) => body.append(h('div', { class: 'ex-row', role: 'row' }, labelled ? h('span', { class: 'ex-name', role: 'rowheader', html: rows[i] }) : null, ...row)));
      mat.append(body);
      mat.classList.toggle('has-names', labelled);
      el.style.setProperty('--cap', String(Math.max(3.2, cols.length + (labelled ? 1.4 : 0))));
      el.replaceChildren(caption, mat);
    } else el.querySelector(':scope > figcaption')!.replaceWith(caption);
    el.querySelector('.ex-mat')!.setAttribute('aria-label', caption.textContent ?? '');
    const values = entry.cells.map((row, i) => row.map((_, j) => block.value(i, j)));
    const top = Math.max(1e-9, ...values.flat().filter(Number.isFinite).map(Math.abs));
    entry.cells.forEach((row, i) => row.forEach((cell, j) => {
      const value = values[i][j];
      const text = block.text ? block.text(i, j, value) : vn(value, block.digits ?? 2);
      if (cell.innerHTML !== text) { cell.innerHTML = text; cell.classList.toggle('long', cell.textContent!.length > 4); }
      const shade = block.shade ? block.shade(value) : Number.isFinite(value) ? Math.abs(value) / top : 0;
      if (block.toneOf) { const tone = block.toneOf(i, j); cell.style.setProperty('--own', `var(--${tone === 'plain' || tone === 'in' || tone === 'div' ? 'color-text' : tone})`); }
      cell.style.setProperty('--a', String(Math.round(Math.min(1, Math.max(0, shade)) * 100) / 100));
      cell.classList.toggle('neg', value < 0);
      cell.classList.toggle('off', !Number.isFinite(value));
    }));
  }

  private key(event: KeyboardEvent, id: string, row: number, col: number) {
    const { cells, block } = this.blocks.get(id)!;
    const move: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (move[event.key]) {
      const next = cells[row + move[event.key][0]]?.[col + move[event.key][1]];
      if (next) { event.preventDefault(); cells[row][col].tabIndex = -1; next.tabIndex = 0; next.focus(); }
    } else if (event.key === 'Enter' && isMatrix(block) && (block.edit || block.flip)) { event.preventDefault(); this.editCell(block, row, col); }
  }

  private editCell(block: MatrixBlock, row: number, col: number) {
    if (block.flip) { block.flip(row, col); this.refresh(); return; }
    const cell = this.blocks.get(block.id)!.cells[row][col];
    const input = h('input', { class: 'ex-edit', type: 'number', step: 'any', value: String(Math.round(block.value(row, col) * 100) / 100), 'aria-label': 'Số mới cho ô này' });
    let closed = false;
    const close = (save: boolean) => {
      if (closed) return;
      closed = true;
      const value = Number(input.value);
      input.remove();
      cell.innerHTML = '';
      if (save && input.value !== '' && Number.isFinite(value)) block.edit!(row, col, value);
      this.refresh();
    };
    input.addEventListener('keydown', (event) => { event.stopPropagation(); if (event.key === 'Enter') { close(true); cell.focus(); } if (event.key === 'Escape') { close(false); cell.focus(); } });
    input.addEventListener('blur', () => close(true));
    cell.replaceChildren(input);
    input.focus(); input.select();
  }

  select(block: string, row: number, col: number) {
    if (this.selected && this.selected.block === block && this.selected.row === row && this.selected.col === col) return;
    this.selected = { block, row, col };
    this.renderCalc();
  }
  clear() { this.selected = null; this.renderCalc(); }

  private renderCalc() {
    this.root.querySelectorAll('.ex-cell.is-on, .ex-cell.is-src').forEach((cell) => cell.classList.remove('is-on', 'is-src'));
    const sel = this.selected, entry = sel && this.blocks.get(sel.block);
    const cell = sel && entry?.cells[sel.row]?.[sel.col];
    if (!sel || !entry || !cell || entry.el.hidden || !isMatrix(entry.block)) {
      this.calc.innerHTML = `<p class="ex-calc__empty">${say(this.emptyCalc)}</p>`;
      this.drawLinks();
      return;
    }
    cell.classList.add('is-on');
    const block = entry.block, trace = block.trace?.(sel.row, sel.col);
    for (const [id, cells] of trace?.uses ?? []) for (const [r, c] of cells) this.blocks.get(id)?.cells[r]?.[c]?.classList.add('is-src');
    const where = block.where?.(sel.row, sel.col) ?? [list(block.rows())[sel.row], list(block.cols())[sel.col]].filter(Boolean).join(' → ').replaceAll('<br>', ' ');
    this.calc.innerHTML = `<p class="ex-calc__where"><b class="t-${block.tone}">${say(block.title)}</b>${where ? `<span>${where}</span>` : ''}</p><div class="ex-calc__body">${trace ? say(trace.calc) : `${vn(block.value(sel.row, sel.col), 3)}`}</div>`;
    this.drawLinks();
  }

  setSteps(steps: Step[]) {
    this.steps = steps;
    this.go(0, false);
    return this;
  }
  go(index: number, run = true) {
    this.stop();
    this.step = Math.min(this.steps.length - 1, Math.max(0, index));
    const step = this.steps[this.step];
    step.enter?.();
    if (step.select) { this.selected = null; this.select(...step.select); }
    this.renderGuide();
    this.applyFocus();
    if (run && step.sweep && !reduced()) this.sweep(step.sweep);
  }
  private applyFocus() {
    const focus = this.steps[this.step]?.focus;
    this.flow.classList.toggle('has-focus', Boolean(focus));
    for (const [id, { el }] of this.blocks) el.classList.toggle('is-focus', !focus || focus.includes(id));
    this.drawLinks();
  }
  /** Lần lượt chọn từng ô của một bảng, như người ngồi tính tay. */
  sweep(id: string, delay = 850) {
    const entry = this.blocks.get(id);
    if (!entry) return;
    const cells = entry.cells.flatMap((row, i) => row.map((_, j) => [i, j] as const)).slice(0, 16);
    let index = 0;
    const tick = () => { if (index >= cells.length) return this.stop(); this.select(id, ...cells[index++]); };
    this.stop();
    tick();
    this.timer = window.setInterval(tick, delay);
    this.renderGuide();
  }
  stop() { if (this.timer) { clearInterval(this.timer); this.timer = 0; this.renderGuide(); } }

  private renderGuide() {
    if (!this.steps.length) { this.guide.hidden = true; return; }
    const step = this.steps[this.step], total = this.steps.length;
    const button = (label: string, target: number, text: string) => h('button', { type: 'button', class: 'ex-nav', disabled: target < 0 || target >= total, 'aria-label': label, onclick: () => this.go(target) }, text);
    this.guide.replaceChildren(
      h('div', { class: 'ex-guide__text' },
        h('p', { class: 'ex-guide__title' }, h('span', {}, `${this.step + 1}/${total}`), h('b', { html: say(step.title) })),
        h('p', { html: say(step.text) })),
      h('div', { class: 'ex-guide__nav' },
        step.sweep ? h('button', { type: 'button', class: 'ex-run', onclick: () => (this.timer ? this.stop() : this.sweep(step.sweep!)) }, this.timer ? 'Dừng' : 'Tính từng ô') : null,
        button('Bước trước', this.step - 1, 'Lùi'), button('Bước sau', this.step + 1, 'Tiếp')),
    );
  }

  /** Mũi tên giữa các cột, và dây nối từ ô nguồn tới ô đang xem. */
  private drawLinks() {
    const box = this.stage.getBoundingClientRect();
    if (!box.width) return;
    const at = (el: Element) => { const r = el.getBoundingClientRect(); return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height, cx: r.left - box.left + r.width / 2, cy: r.top - box.top + r.height / 2 }; };
    const out: Node[] = [s('defs', {}, s('marker', { id: 'ex-tip', viewBox: '0 0 8 8', refX: 6.5, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto' }, s('path', { d: 'M1 1L7 4L1 7', class: 'ex-tip' })))];
    const cols = [...this.flow.children].filter((col) => [...col.children].some((el) => !(el as HTMLElement).hidden)) as HTMLElement[];
    const stacked = getComputedStyle(this.flow).flexDirection === 'column';
    const nodes = (col: HTMLElement) => [...col.children].filter((el) => !(el as HTMLElement).hidden).map((el) => ({ ...at(el.querySelector('.ex-mat, .ex-plug') ?? (el.classList.contains('ex-op') ? el.querySelector('span')! : el)), brim: at(el).y, op: el.classList.contains('ex-op'), id: (el as HTMLElement).dataset.block ?? '', from: (el as HTMLElement).dataset.from?.split(' ') }));
    // Nối ở độ cao hai bên cùng có, để mũi tên nằm ngang khi có thể.
    const level = (a: ReturnType<typeof nodes>[number], b: ReturnType<typeof nodes>[number]): [number, number] => {
      const inside = (y: number, box: typeof a) => Math.min(box.y + box.h - 14, Math.max(box.y + 14, y));
      if (a.op) return [a.cy, inside(a.cy, b)];
      if (b.op) return [inside(b.cy, a), b.cy];
      const top = Math.max(a.y, b.y) + 14, foot = Math.min(a.y + a.h, b.y + b.h) - 14;
      return top <= foot ? [(top + foot) / 2, (top + foot) / 2] : [a.cy, b.cy];
    };
    // Xếp chung chân: chỉ hàng dưới cùng nối ngang, bảng phía trên rót thẳng xuống bảng ngay dưới nó.
    const aligned = this.flow.classList.contains('align-end');
    if (aligned) for (const col of cols) {
      const stack = nodes(col);
      for (let i = 0; i + 1 < stack.length; i++) { const x = stack[i + 1].x + stack[i + 1].w + 14; out.push(s('path', { class: 'ex-link', 'marker-end': 'url(#ex-tip)', d: `M${x} ${stack[i].y + stack[i].h - 6}V${stack[i + 1].y + 4}` })); }
    }
    const ends = (col: HTMLElement) => (aligned && !stacked ? nodes(col).slice(-1) : nodes(col));
    for (let i = 0; i + 1 < cols.length; i++) for (const a of ends(cols[i])) for (const b of ends(cols[i + 1])) {
      if (b.from && !b.from.includes(a.id)) continue;
      const [left, right] = level(a, b);
      const [x1, y1, x2, y2] = stacked ? [a.cx, a.y + a.h + 6, b.cx, b.brim - 6] : [a.x + a.w + 5, left, b.x - 5, right];
      if (stacked ? y2 - y1 < 4 : x2 - x1 < 4) continue;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      out.push(s('path', { class: 'ex-link', 'marker-end': 'url(#ex-tip)', d: stacked ? `M${x1} ${y1}C${x1} ${my} ${x2} ${my} ${x2} ${y2}` : `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}` }));
    }
    const on = this.stage.querySelector('.ex-cell.is-on');
    if (on && !stacked) {
      const target = at(on), line = on.closest('.ex-row')!, first = at(line.firstElementChild!), last = at(line.lastElementChild!);
      const rows = new Map<Element, { mat: ReturnType<typeof at>; y: number; tone: string; top: number }>();
      // Mỗi hàng nguồn chỉ một dây, đi từ mép bảng, để dây không gạch qua các số cùng hàng.
      for (const cell of this.stage.querySelectorAll<HTMLElement>('.ex-cell.is-src')) {
        const body = at(cell.closest('.ex-body')!), start = at(cell.closest('.ex-row')!.querySelector('.ex-cell')!);
        rows.set(cell.parentElement!, { mat: { ...body, x: start.x, w: body.x + body.w - start.x }, y: at(cell).cy, tone: cell.style.getPropertyValue('--own').match(/--(q|k|v|w|out)\b/)?.[1] ?? cell.closest('.ex-block')!.className.match(/tone-(\w+)/)?.[1] ?? 'plain', top: at(cell).cx });
      }
      for (const { mat, y, tone, top } of rows.values()) {
        const above = mat.y + mat.h < target.y - 4 && Math.abs(top - target.cx) < target.w;
        if (above) { if (y > mat.y + mat.h - target.h) out.push(s('path', { class: `ex-wire t-${tone}`, d: `M${top} ${mat.y + mat.h + 2}V${target.y - 2}` })); continue; }
        const forward = mat.x + mat.w <= first.x + 2, x1 = forward ? mat.x + mat.w + 3 : mat.x - 3, x2 = forward ? first.x - 2 : last.x + last.w + 2, mx = (x1 + x2) / 2;
        if (forward || mat.x >= last.x + last.w) out.push(s('path', { class: `ex-wire t-${tone}`, d: `M${x1} ${y}C${mx} ${y} ${mx} ${target.cy} ${x2} ${target.cy}` }));
      }
    }
    this.links.replaceChildren(...out);
  }

  // ---- Điều khiển -------------------------------------------------------------------------------------------------
  private place(label: Text | undefined, control: HTMLElement, only?: Mode[]) {
    const text = h('span', { class: 'ex-control__label', html: say(label) });
    document.addEventListener('modechange', () => { text.innerHTML = say(label); });
    const wrap = h('div', { class: 'ex-control', 'data-for': only?.join(' ') }, label ? text : null, control);
    this.controls.append(wrap);
    this.controls.hidden = false;
    return wrap;
  }
  slider(label: Text, options: { min: number; max: number; step: number; value: number; format?: (value: number) => string; only?: Mode[] }, change: (value: number) => void) {
    const format = options.format ?? ((value: number) => vn(value));
    const output = h('output', {}, format(options.value));
    const input = h('input', { type: 'range', min: options.min, max: options.max, step: options.step, value: options.value, 'aria-label': say(label).replace(/<[^>]+>/g, '') });
    input.addEventListener('input', () => { output.textContent = format(Number(input.value)); change(Number(input.value)); this.refresh(); });
    this.place(label, h('span', { class: 'ex-range' }, input, output), options.only);
    return { set: (value: number) => { input.value = String(value); output.textContent = format(value); }, input };
  }
  choice<T extends string>(label: Text, options: [value: T, text: string][], value: T, change: (value: T) => void, only?: Mode[]) {
    const buttons = options.map(([key, text]) => h('button', { type: 'button', 'aria-pressed': key === value ? 'true' : 'false', 'data-value': key }, text));
    const set = (next: T) => buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.value === next)));
    buttons.forEach((button) => button.addEventListener('click', () => { set(button.dataset.value as T); change(button.dataset.value as T); this.refresh(); }));
    this.place(label, h('span', { class: 'ex-choice', role: 'group' }, ...buttons), only);
    return { set };
  }
  toggle(label: Text, value: boolean, change: (value: boolean) => void, only?: Mode[]) {
    const input = h('input', { type: 'checkbox' });
    input.checked = value;
    input.addEventListener('change', () => { change(input.checked); this.refresh(); });
    const text = h('span', { html: say(label) });
    document.addEventListener('modechange', () => { text.innerHTML = say(label); });
    this.place(undefined, h('label', { class: 'ex-toggle' }, input, text), only);
    return { set: (next: boolean) => { input.checked = next; } };
  }
  button(text: string, click: () => void, only?: Mode[]) {
    const button = h('button', { type: 'button', class: 'ex-button', onclick: () => { click(); this.refresh(); } }, text);
    this.place(undefined, button, only);
    return button;
  }
}

/** Gắn hình vào mọi khung data-explorer={id} trên trang. */
export function explorer(id: string, setup: (ex: Explorer) => void) {
  document.querySelectorAll<HTMLElement>(`[data-explorer="${id}"]`).forEach((root) => {
    if (root.dataset.ready) return;
    root.dataset.ready = 'true';
    try { setup(new Explorer(root)); } finally { root.setAttribute('aria-busy', 'false'); }
  });
}
