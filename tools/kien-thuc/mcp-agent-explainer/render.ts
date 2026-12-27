import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, clamp, pct, seg, split, vn, type Gfx, type Rect } from '../../_shared/glass-lab/gfx';
import { ACTORS, APPS, CHANGED, FEATURES, MAX_HELPERS, PICK_RATE, SERVERS, TOOLS, WINDOW, WORK, BRIEFING, adapters, bestCrew, budget, finishTime, type Actor, type FeatureId } from './model';

export const explainerKind = 'worked-example';
const state = { apps: 5, tools: 10, changed: false, feature: 'tools' as FeatureId, on: SERVERS.map(() => true), rows: 2000, helpers: 3, share: 0.75 };

const show = (t: number, from: number, to: number) => 0.14 + 0.86 * seg(t, from, to);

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

/** Hai cột tên, trả về tâm của từng mục để nối dây. */
function column(g: Gfx, names: readonly string[], x: number, r: Rect, align: 'left' | 'right', color: string, a: number, hot = -1) {
  const gap = r.h / names.length;
  return names.map((name, i) => {
    const y = r.y + (i + 0.5) * gap;
    g.circle(x, y, 5, i === hot ? C.red : color, { alpha: a });
    g.text(name, align === 'right' ? x - 12 : x + 12, y, { size: 12, weight: i === hot ? 700 : 500, align, color: i === hot ? C.red : C.ink, alpha: a });
    return [x, y] as const;
  });
}

const plugScene: Scene = {
  title: 'Mỗi cặp một bộ nối, hay cả nhà chung một kiểu ổ cắm?',
  duration: 10,
  beats: () => {
    const { pairs, shared } = adapters(state.apps, state.tools);
    return [
      { at: 0, text: `${state.apps} ứng dụng AI, ${state.tools} công cụ, mỗi công cụ một kiểu phích cắm. Ứng dụng nào muốn dùng công cụ nào cũng phải có bộ nối riêng: ${state.apps} × ${state.tools} = ${pairs} bộ.` },
      { at: 3.4, text: `Thống nhất một kiểu ổ cắm thì mỗi ứng dụng làm một ổ, mỗi công cụ làm một phích: ${state.apps} + ${state.tools} = ${shared}. Kiểu ổ chung ấy tên là MCP.` },
      { at: 6.8, text: state.changed ? `Kho mã đổi cách đăng nhập. Bên trái phải sửa ${state.apps} chỗ, mỗi ứng dụng một chỗ. Bên phải sửa đúng một phích.` : 'Thêm một công cụ nữa: bên trái mỗi ứng dụng lại phải làm thêm một bộ nối, bên phải chỉ làm thêm một phích. Thử cho kho mã đổi cách đăng nhập.' },
    ];
  },
  formula: () => { const { pairs, shared } = adapters(state.apps, state.tools); return `N × M = ${state.apps} × ${state.tools} = ${pairs}   |   N + M = ${state.apps} + ${state.tools} = ${shared}`; },
  render({ g, t, narrow, safe }) {
    const [left, right] = split(safe, [1, 1], narrow, narrow ? 8 : 44), { pairs, shared } = adapters(state.apps, state.tools), hot = state.changed && state.tools > CHANGED ? CHANGED : -1;
    const apps = APPS.slice(0, state.apps), tools = TOOLS.slice(0, state.tools), a = show(t, 0, 0.6), b = show(t, 3.4, 4.2);
    g.panel(left.x, left.y, left.w, left.h, `Mỗi cặp một bộ nối: ${pairs} bộ`, C.red);
    g.panel(right.x, right.y, right.w, right.h, `Chung một kiểu ổ cắm: ${shared} đầu nối`, C.lime);
    const body = (r: Rect): Rect => ({ x: r.x, y: r.y + 34, w: r.w, h: r.h - 38 }), inner = narrow ? 92 : 118, outer = narrow ? 84 : 98;
    const l = body(left), pa = column(g, apps, l.x + outer, l, 'right', C.cyan, a), pt = column(g, tools, l.x + l.w - inner + 6, l, 'left', C.violet, a, hot);
    pa.forEach((p, i) => pt.forEach((q, j) => { const from = 0.5 + (i * tools.length + j) / pairs * 2.2; g.line([[p[0] + 6, p[1]], [q[0] - 6, q[1]]], j === hot ? C.red : C.muted, { width: j === hot ? 2.6 : 1.1, alpha: (j === hot ? 1 : 0.6) * seg(t, from, from + 0.3) }); }));
    const r = body(right), qa = column(g, apps, r.x + outer, r, 'right', C.cyan, b), qt = column(g, tools, r.x + r.w - inner + 6, r, 'left', C.violet, b, hot), bus = r.x + r.w / 2;
    bar(g, bus - 13, r.y + 4, 26, r.h - 8, alpha(C.lime, 0.24), b);
    g.ctx.save(); g.ctx.translate(bus, r.y + r.h / 2); g.ctx.rotate(-Math.PI / 2); g.text('ổ cắm chung: MCP', 0, 0, { size: 12.5, weight: 700, color: C.lime, align: 'center', alpha: b }); g.ctx.restore();
    qa.forEach((p, i) => g.line([[p[0] + 6, p[1]], [bus - 13, p[1]]], C.lime, { width: 2.2, alpha: seg(t, 3.8 + i * 0.15, 4.2 + i * 0.15) }));
    qt.forEach((q, j) => g.line([[bus + 13, q[1]], [q[0] - 6, q[1]]], j === hot ? C.red : C.lime, { width: j === hot ? 3 : 2.2, alpha: seg(t, 4.4 + j * 0.12, 4.8 + j * 0.12) }));
  },
  metrics: () => {
    const { pairs, shared } = adapters(state.apps, state.tools);
    return [
      { label: 'Mỗi cặp một bộ', value: `${pairs} bộ`, tone: 'red' },
      { label: 'Chung một kiểu', value: `${shared} đầu nối`, tone: 'lime' },
      { label: 'Một công cụ đổi', value: `sửa ${state.apps} chỗ, hay 1`, tone: 'amber' },
    ];
  },
};

const actorTone = (actor: Actor) => ({ user: C.amber, model: C.violet, app: C.cyan, server: C.lime })[actor];
const buttonScene: Scene = {
  title: 'Ba thứ một máy chủ đưa ra, ba người có quyền bấm nút',
  duration: 10,
  beats: () => {
    const feature = FEATURES[state.feature];
    return [
      { at: 0, text: 'Ứng dụng đứng giữa: nói chuyện với người dùng, với mô hình, và với máy chủ giữ công cụ. Mô hình không bao giờ tự chạm vào máy chủ. Đọc từ trên xuống.' },
      { at: 3.4, text: `${feature.name}: người quyết định là ${ACTORS[feature.decider].toLowerCase()}. Chữ nhỏ dưới mũi tên là tên tin nhắn thật trong chuẩn MCP.` },
      { at: 6.8, text: feature.why },
    ];
  },
  formula: () => 'Mỗi tin nhắn là một gói JSON-RPC 2.0. Từ bản 2026-07-28, không còn bước bắt tay lúc mở đầu: gói nào cũng tự mang theo phiên bản và khả năng của mình.',
  render({ g, t, narrow, safe }) {
    const feature = FEATURES[state.feature], order: Actor[] = ['user', 'model', 'app', 'server'];
    g.panel(safe.x, safe.y, safe.w, safe.h, `${feature.name}: ${ACTORS[feature.decider].toLowerCase()} là người bấm nút`, actorTone(feature.decider));
    const x = (actor: Actor) => safe.x + safe.w * [0.11, 0.35, 0.62, 0.89][order.indexOf(actor)]!, top = safe.y + 48, y0 = top + (narrow ? 44 : 48), pace = (safe.y + safe.h - y0) / feature.steps.length;
    for (const actor of order) {
      const on = actor === feature.decider;
      g.line([[x(actor), top + 14], [x(actor), safe.y + safe.h]], on ? actorTone(actor) : C.edge, { width: on ? 2.4 : 1.4, dash: on ? [] : [3, 5] });
      if (narrow) write(g, ACTORS[actor], x(actor), top - 4, 74, { size: 12, weight: 700, align: 'center', color: actorTone(actor) });
      else g.text(ACTORS[actor], x(actor), top, { size: 14, weight: 700, align: 'center', color: actorTone(actor) });
    }
    feature.steps.forEach((step, i) => {
      const y = y0 + (i + 0.5) * pace, a = seg(t, i * 0.45, 0.4 + i * 0.45), from = x(step.from), to = x(step.to), color = actorTone(step.key ? feature.decider : step.from), same = step.from === step.to;
      const size = narrow ? 12 : 13, width = g.measure(step.say, size, step.key ? 700 : 600) + 12, mid = clamp((from + to) / 2, safe.x + width / 2, safe.x + safe.w - width / 2);
      if (!same) g.arrow(from, y + 6, to, y + 6, color, { width: step.key ? 4 : 2.2, head: 10, alpha: a });
      else g.circle(from, y + 6, 7, color, { alpha: a });
      const ly = y - (same ? 10 : 7);
      bar(g, mid - width / 2, ly - 9, width, 17, C.bg0, a);
      g.text(step.say, mid, ly, { size, weight: step.key ? 700 : 600, align: 'center', color: step.key ? color : C.ink, alpha: a });
      if (step.wire && !narrow) { const w = g.measure(step.wire, 11.5) + 10; bar(g, mid - w / 2, y + 12, w, 16, C.bg0, a); g.text(step.wire, mid, y + 20, { size: 11.5, align: 'center', color: C.muted, alpha: a }); }
      if (!narrow) g.text(String(i + 1), safe.x + 4, y + 6, { size: 12, color: C.muted, weight: 700, alpha: a });
    });
  },
  metrics: () => {
    const feature = FEATURES[state.feature];
    return [
      { label: 'Đang xem', value: feature.name, tone: 'cyan' },
      { label: 'Ai bấm nút', value: ACTORS[feature.decider], tone: feature.decider === 'model' ? 'violet' : feature.decider === 'user' ? 'amber' : 'cyan' },
    ];
  },
};

const deskScene: Scene = {
  title: 'Chưa ai hỏi gì, bàn đã đầy tờ hướng dẫn',
  duration: 10,
  beats: () => {
    const b = budget(state.on, state.rows);
    return [
      { at: 0, text: `Công cụ nào cũng kèm một tờ hướng dẫn, và mô hình phải đọc hết trước khi làm gì. Đang cắm ${b.tools} công cụ: ${vn(b.guides, 0)} token bay mất trước cả câu hỏi đầu tiên.` },
      { at: 3.4, text: `Rồi công cụ trả về ${vn(state.rows, 0)} dòng nhật ký, thêm ${vn(b.rows, 0)} token. ${b.all > WINDOW ? 'Tràn bàn rồi.' : `Tổng cộng ${vn(b.all, 0)} trên bàn 200.000.`}` },
      { at: 6.8, text: `Hai mẹo. Chỉ để trên bàn một quyển mục lục, cần công cụ nào mới lấy tờ ấy. Và lọc sổ ở phòng bên, chỉ mang vào những dòng cần. Còn ${vn(b.lean, 0)} token.` },
    ];
  },
  formula: () => { const b = budget(state.on, state.rows); return `Bày hết: ${vn(b.guides, 0)} + ${vn(state.rows, 0)} × 25 = ${vn(b.all, 0)}
Mục lục và lọc: (500 + 3.000) + 2% × ${vn(b.rows, 0)} = ${vn(b.lean, 0)}${b.lean ? `   (nhẹ hơn ${vn(b.all / b.lean, 1)} lần)` : ''}`; },
  render({ g, t, narrow, safe }) {
    const b = budget(state.on, state.rows), [top, low] = split(safe, narrow ? [1, 1.1] : [1, 1], true, narrow ? 8 : 16), x = top.x + 4, w = top.w - 8, scale = w / WINDOW;
    g.panel(top.x, top.y, top.w, top.h, narrow ? 'Mặt bàn: 200.000 token' : 'Mặt bàn của mô hình: 200.000 token', C.cyan);
    const thick = narrow ? 24 : 42, desk = (y: number, title: string, parts: [number, string][], total: number, a: number, grow: number) => {
      g.text(title, x, y, { size: 12.8, weight: 700, alpha: a });
      const by = y + 13, over = total > WINDOW;
      g.ctx.save(); g.ctx.strokeStyle = C.edge; g.ctx.lineWidth = 1.5; g.ctx.strokeRect(x, by, w, thick); g.ctx.restore();
      let bx = x;
      for (const [value, color] of parts) { const pw = Math.max(0, Math.min(value * scale * grow, x + w - bx)); bar(g, bx, by, pw, thick, color, a); if (pw > 3) g.line([[bx + pw, by], [bx + pw, by + thick]], C.bg0, { width: 1.5, cap: 'butt' }); bx += pw; }
      const label = `${vn(total, 0)}${over ? ', tràn bàn' : ''}`, lw = g.measure(label, 14, 700);
      g.text(label, bx + 10 + lw > x + w ? x + w - 8 : bx + 10, by + thick / 2, { size: 14, weight: 700, color: over || bx + 10 + lw > x + w ? C.bg0 : C.ink, align: bx + 10 + lw > x + w ? 'right' : 'left', alpha: a });
    };
    const gap = (top.h - 40) / 2;
    desk(top.y + 46, 'Bày hết ra bàn', [...SERVERS.map((server, i) => [state.on[i] ? server.tokens : 0, C.cyan] as [number, string]), [b.rows * seg(t, 3.4, 4.6), C.amber]], b.all, show(t, 0, 0.6), seg(t, 0, 1.6));
    desk(top.y + 46 + gap, 'Có mục lục, lọc sổ ở phòng bên', [[b.leanGuides, C.cyan], [b.leanRows, C.amber]], b.lean, show(t, 6.8, 7.6), seg(t, 6.8, 7.8));

    const [list, right] = split(low, [1, 1], false, narrow ? 14 : 44);
    g.panel(list.x, list.y, list.w, list.h, narrow ? 'Từng máy chủ' : 'Tờ hướng dẫn của từng máy chủ', C.cyan);
    const pace = (list.h - 38) / 5, room = list.w - (narrow ? 116 : 236);
    SERVERS.forEach((server, i) => {
      const y = list.y + 38 + i * pace, on = state.on[i], a = on ? show(t, 0.3 + i * 0.2, 0.8 + i * 0.2) : 0.4, h = Math.min(20, pace * 0.6);
      g.text(server.name, list.x + 4, y + h / 2, { size: 12.5, weight: 600, alpha: a });
      if (!narrow) g.text(`${server.tools} công cụ`, list.x + 74, y + h / 2, { size: 11.5, color: C.muted, alpha: a });
      const bx = list.x + (narrow ? 66 : 152);
      bar(g, bx, y, server.tokens / 26000 * room, h, on ? C.cyan : C.muted, a);
      g.text(narrow ? `${server.tokens / 1000}K` : vn(server.tokens, 0), bx + 7 + server.tokens / 26000 * room, y + h / 2, { size: 12, weight: 600, alpha: a });
    });
    g.panel(right.x, right.y, right.w, right.h, narrow ? 'Chọn đúng công cụ' : 'Có mục lục thì chọn đúng công cụ hơn (số đo thật)', C.lime);
    const step = (right.h - 38) / 2, c = show(t, 6.8, 7.6), grow = seg(t, 6.8, 8), span = right.w - (narrow ? 50 : 170);
    PICK_RATE.forEach((item, i) => {
      const y = right.y + 40 + i * step, h = narrow ? 13 : Math.min(18, step * 0.2);
      g.text(item.name, right.x + 4, y + 6, { size: 12.5, weight: 700, alpha: c });
      ([['bày hết', item.before, C.muted], ['có mục lục', item.after, C.lime]] as const).forEach(([label, value, color], k) => {
        const by = y + 18 + k * (h + 6);
        bar(g, right.x + 4, by, value / 100 * span * grow, h, color, c);
        g.text(`${vn(value, value % 1 ? 1 : 0)}%${narrow ? '' : `  ${label}`}`, right.x + 11 + value / 100 * span * grow, by + h / 2, { size: 12, weight: 600, alpha: c });
      });
    });
  },
  metrics: () => {
    const b = budget(state.on, state.rows);
    return [
      { label: 'Bày hết ra bàn', value: `${vn(b.all, 0)} token`, tone: b.all > WINDOW ? 'red' : 'amber' },
      { label: 'Mục lục và lọc', value: `${vn(b.lean, 0)} token`, tone: 'lime' },
      { label: 'Nhẹ hơn', value: b.lean ? `${vn(b.all / b.lean, 1)} lần` : '0', tone: 'cyan' },
    ];
  },
  table: () => ({ caption: 'Nguồn: Anthropic, Advanced tool use, 24/11/2025.', headers: ['Máy chủ', 'Số công cụ', 'Token hướng dẫn'], rows: [...SERVERS.map(server => [server.name, server.tools, vn(server.tokens, 0)]), ['Cộng', 58, '55.000']] }),
};

const crewScene: Scene = {
  title: 'Tiệc 12 giờ công: gọi mấy người phụ thì xong sớm nhất?',
  duration: 10,
  beats: () => {
    const k = state.helpers, share = state.share, solo = (1 - share) * WORK, best = bestCrew(share);
    return [
      { at: 0, text: `Bếp trưởng phải tự nấu nồi nước dùng ${vn(solo, 1)} giờ, không chia cho ai được. Rồi dặn việc từng người phụ, mỗi người nửa giờ. Sau đó cả nhóm mới cùng làm phần còn lại.` },
      { at: 3.4, text: `${k} người phụ: ${vn(solo, 1)} + ${k} × 0,5 + ${vn(share * WORK, 1)} ÷ ${k} = ${vn(finishTime(k, share))} giờ. Nhanh nhất là ${best} người: ${vn(finishTime(best, share))} giờ. Đông hơn nữa thì dặn dò lâu hơn cả làm.` },
      { at: 6.8, text: 'Đo thật cũng vậy. Phân tích tài chính chia ra được thì nhiều agent hơn một agent 80,8%. Lập kế hoạch bước nọ nối bước kia thì nhiều agent kém đi tới 70,0%.' },
    ];
  },
  formula: () => `T(k) = (1 − p)·12 + 0,5·k + p·12/k,   p = ${pct(state.share)}, k = ${state.helpers}: T = ${vn(finishTime(state.helpers, state.share))} giờ`,
  render({ g, t, narrow, safe }) {
    const [left, right] = split(safe, narrow ? [1.2, 1] : [1.35, 1], narrow, narrow ? 8 : 36), k = state.helpers, share = state.share, solo = (1 - share) * WORK, end = finishTime(k, share);
    g.panel(left.x, left.y, left.w, left.h, 'Ai làm gì, từ lúc bắt đầu', C.cyan);
    const nameW = narrow ? 80 : 88, plot = new Plot(g, left, [0, 13], [0, 1], { l: nameW, r: 10, t: narrow ? 36 : 42, b: 26 }), rows = k + 1, pace = Math.min(narrow ? 26 : 44, plot.box.h / rows), h = pace * 0.68;
    plot.axes({ xTicks: [0, 2, 4, 6, 8, 10, 12], fx: v => (v === 12 ? '12 giờ' : String(v)) });
    const block = (row: number, from: number, to: number, color: string) => { const now = seg(t, from / 13 * 6, Math.max(from + 0.2, to) / 13 * 6); bar(g, plot.px(from), plot.box.y + row * pace + pace * 0.16, (plot.px(to) - plot.px(from)) * now - 1, h, color); };
    g.text('Bếp trưởng', left.x + 4, plot.box.y + pace / 2, { size: 12, weight: 700 });
    block(0, 0, solo, C.violet);
    for (let i = 0; i < k; i++) {
      block(0, solo + i * BRIEFING, solo + (i + 1) * BRIEFING, C.amber);
      block(i + 1, solo + (i + 1) * BRIEFING, solo + (i + 1) * BRIEFING + share * WORK / k, C.cyan);
      g.text(`Phụ ${i + 1}`, left.x + 4, plot.box.y + (i + 1.5) * pace, { size: 12, color: C.muted });
    }
    const done = show(t, 3.4, 4.4);
    g.line([[plot.px(end), plot.box.y], [plot.px(end), plot.box.y + plot.box.h]], C.lime, { width: 2.4, dash: [6, 5], alpha: done });
    if (k > 4) g.tag(`xong: ${vn(end)} giờ`, plot.px(end) + 8, plot.box.y + pace * 1.5, C.lime, 'left');
    else g.tag(`xong: ${vn(end)} giờ`, clamp(plot.px(end), plot.box.x + 60, plot.box.x + plot.box.w - 50), plot.box.y + plot.box.h - 14, C.lime);

    const [chart, real] = narrow ? [null, right] : split(right, [1.1, 1], true, 14);
    if (chart) {
      g.panel(chart.x, chart.y, chart.w, chart.h, 'Thử từ một tới chín người phụ (giờ)', C.lime);
      const best = bestCrew(share), slot = (chart.w - 8) / MAX_HELPERS, floor = chart.y + chart.h - 20, tall = chart.h - 74;
      for (let n = 1; n <= MAX_HELPERS; n++) {
        const value = finishTime(n, share), hh = value / 17 * tall * seg(t, 3.4 + n * 0.12, 4.2 + n * 0.12), cx = chart.x + 4 + (n - 0.5) * slot;
        bar(g, cx - slot * 0.34, floor - hh, slot * 0.68, hh, n === best ? C.lime : n === k ? C.cyan : alpha(C.muted, 0.45), done);
        g.text(vn(value), cx, floor - hh - 11, { size: 11.5, weight: n === best || n === k ? 700 : 500, align: 'center', color: n === best ? C.lime : n === k ? C.cyan : C.muted, alpha: done });
        g.text(String(n), cx, floor + 12, { size: 12, weight: n === k ? 700 : 500, align: 'center', color: n === k ? C.ink : C.muted });
      }
    }
    g.panel(real!.x, real!.y, real!.w, real!.h, 'Đo thật: nhiều agent so với một agent', C.amber);
    const mid = real!.x + real!.w * 0.5, unit = real!.w * (narrow ? 0.31 : 0.36) / 81, c = show(t, 6.8, 7.6), grow = seg(t, 6.8, 8), y1 = real!.y + (narrow ? 58 : 62), stride = (real!.h - (narrow ? 66 : 66)) / 2;
    g.line([[mid, real!.y + 36], [mid, real!.y + real!.h - 4]], C.edge, { width: 1.5 });
    ([['Phân tích tài chính (chia được)', 80.8, C.lime], ['Lập kế hoạch nối đuôi (không chia được)', -70, C.red]] as const).forEach(([label, value, color], i) => {
      const y = y1 + i * stride, len = Math.abs(value) * unit * grow, th = narrow ? 14 : 20;
      g.text(label, real!.x + 4, y - 12, { size: 12, weight: 600, alpha: c });
      bar(g, value > 0 ? mid : mid - len, y, len, th, color, c);
      g.text(`${value > 0 ? '+' : ''}${vn(value, 1)}%`, value > 0 ? mid + len + 7 : mid - len - 7, y + th / 2, { size: 13.5, weight: 700, color, align: value > 0 ? 'left' : 'right', alpha: c });
    });
  },
  metrics: () => {
    const best = bestCrew(state.share);
    return [
      { label: `${state.helpers} người phụ`, value: `${vn(finishTime(state.helpers, state.share))} giờ`, tone: 'cyan' },
      { label: 'Nhanh nhất', value: `${best} người, ${vn(finishTime(best, state.share))} giờ`, tone: 'lime' },
      { label: 'Dặn việc mất', value: `${vn(state.helpers * BRIEFING, 1)} giờ`, tone: 'amber' },
    ];
  },
};

export const initMcpAgentLab = () => glassLab('mcp-agent', [plugScene, buttonScene, deskScene, crewScene], lab => {
  const pick = (name: string, apply: (value: string) => void) => lab.on(`[data-${name}]`, 'click', element => {
    apply(element.dataset[name]!);
    lab.root.querySelectorAll<HTMLElement>(`[data-${name}]`).forEach(button => button.setAttribute('aria-pressed', String(button === element)));
  });
  pick('change', value => { state.changed = value === 'yes'; });
  pick('feature', value => { state.feature = value as FeatureId; });
  lab.on('[data-server]', 'click', element => { const i = Number(element.dataset.server); state.on[i] = !state.on[i]; element.setAttribute('aria-pressed', String(state.on[i])); });
  lab.range('apps', v => String(v), v => { state.apps = v; });
  lab.range('tools', v => String(v), v => { state.tools = v; });
  lab.range('rows', v => `${vn(v, 0)} dòng`, v => { state.rows = v; });
  lab.range('helpers', v => `${v} người`, v => { state.helpers = v; });
  lab.range('share', v => `${v}%`, v => { state.share = v / 100; });
});
