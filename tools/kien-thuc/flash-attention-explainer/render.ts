// FlashAttention trong một căn bếp: kho xa bàn nhỏ, sổ nhỏ hai ô, lịch làm bếp, và trộn đều trước khi cân.
import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, seg, split, vn, type Gfx, type Rect } from '../../_shared/glass-lab/gfx';
import { BASKETS, COOK, FETCH, KEY, LENGTHS, PAPER, QUERY, SCORES, SEASON, VALUES, dot, kitchen, mix, online, tableMB, weigh, wholeTable, type Crew } from './model';

export const explainerKind = 'analytical-simulation';

const state = { length: 4, third: 3, crew: 'pair' as Crew, mixed: true, marks: 8 };
const short = (x: number) => vn(x, Number.isInteger(Math.round(x * 100) / 100) ? 0 : Math.abs(x) >= 100 ? 0 : 1);
const tidy = (x: number) => vn(x, Number.isInteger(x) ? 0 : Number.isInteger(x * 10) ? 1 : 2);

/** Một thanh ngang có nhãn ở trên và số ở cuối. */
function bar(g: Gfx, box: Rect, y: number, name: string, value: number, max: number, text: string, color: string, run: number, narrow: boolean, bold = false) {
  const h = narrow ? 11 : 22, w = Math.max(2, (box.w - 96) * value / max * run), top = y + (narrow ? 13 : 18);
  g.text(name, box.x + 4, y + 5, { size: narrow ? 11 : 13, weight: bold ? 700 : 550 });
  g.ctx.fillStyle = alpha(color, 0.82); g.ctx.fillRect(box.x + 4, top, w, h);
  if (run > 0.02) g.text(text, box.x + 12 + w, top + h / 2, { size: narrow ? 12 : 14, weight: 700, color });
}

// ---------- 1. Kho xa, bàn nhỏ ----------
const chapter1: Scene = {
  title: 'Cùng một món ăn, bớt đường ra kho',
  duration: 10,
  beats: () => {
    const n = LENGTHS[state.length]!;
    return [
      { at: 0, text: `Muốn chú ý, phải chấm điểm mọi cặp chữ. ${vn(n, 0)} chữ thì bảng điểm có ${vn(n * n, 0)} ô, nặng ${vn(tableMB(n), 0)} MB cho một head. Mặt bàn bếp chỉ chứa 0,2 MB. Cách cũ đành chở cả bảng ra kho rồi chở về, mấy lượt liền.` },
      { at: 3.4, text: 'FlashAttention đi từng viên gạch vừa khít mặt bàn. Chấm điểm, chia phần, trộn lại, xong hết cho viên này rồi mới lấy viên khác. Bảng điểm dùng xong thì lau đi, không bao giờ ra tới kho.' },
      { at: 6.8, text: 'Đo thật trên GPT-2: lượng hàng chở ra vào kho từ 40,3 GB còn 4,4 GB, thời gian từ 41,7 còn 7,3 phần nghìn giây. Số phép tính thì không giảm, còn tăng một chút.' },
    ];
  },
  formula: () => `cả bảng điểm: N² × 2 byte = ${vn(tableMB(LENGTHS[state.length]!), 0)} MB   |   số lần chở hàng: cách cũ Θ(Nd + N²), đi từng viên gạch Θ(N²d²/M), M là cỡ mặt bàn`,
  render(f) {
    const { g, t, narrow } = f, n = LENGTHS[state.length]!, [a, b] = split(f.safe, narrow ? [1.2, 1] : [1, 1], narrow, narrow ? 10 : 40);
    const flash = seg(t, 3.2, 3.9), k = [6, 8, 10, 12, 14][state.length]!;
    g.panel(a!.x, a!.y, a!.w, a!.h, flash < 0.5 ? 'Cách cũ: bày cả bảng điểm ra' : 'FlashAttention: từng viên gạch một', flash < 0.5 ? C.red : C.lime);
    const side = Math.min(a!.w - (narrow ? 130 : 200), a!.h - (narrow ? 40 : 76)), ox = a!.x + 4, oy = a!.y + (narrow ? 38 : 44), cell = side / k, total = k * k, at = Math.min(total - 1, Math.floor(total * seg(t, 3.8, 9.8)));
    for (let i = 0; i < total; i++) {
      const r = Math.floor(i / k), c = i % k, full = i < total * seg(t, 0.1, 2.6), x = ox + c * cell, y = oy + r * cell;
      g.ctx.fillStyle = flash < 0.5 ? alpha(C.red, full ? 0.5 : 0.06) : i === at ? C.violet : alpha(C.lime, i < at ? 0.2 : 0.05); g.ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
    }
    g.ctx.strokeStyle = C.edge; g.ctx.lineWidth = 1; g.ctx.strokeRect(ox, oy, side, side);
    if (!narrow) g.text(`${vn(n, 0)} × ${vn(n, 0)} điểm`, ox, oy + side + 18, { size: 12.5, color: C.muted });
    const tx = ox + side + (narrow ? 14 : 24), lines: [string, string, number, number][] = flash < 0.5
      ? [['cả bảng', C.muted, 12, 500], [`${vn(tableMB(n), 0)} MB`, C.red, narrow ? 17 : 24, 700], ['mặt bàn', C.muted, 12, 500], ['0,2 MB', C.violet, narrow ? 17 : 24, 700]]
      : [['trên bàn lúc nào', C.muted, 12, 500], ['cũng chỉ có', C.muted, 12, 500], ['1 viên', C.violet, narrow ? 17 : 24, 700], ['làm xong thì lau', C.muted, 12, 500]];
    lines.forEach(([text, color, size, weight], i) => g.text(text, tx, oy + 14 + i * (narrow ? 24 : 34), { size, color, weight }));

    g.ctx.save(); g.ctx.globalAlpha = 0.25 + 0.75 * seg(t, 6.6, 7.2);
    g.panel(b!.x, b!.y, b!.w, b!.h, 'Đo trên GPT-2 cỡ vừa, card A100', C.amber);
    const rows = [['Hàng chở ra vào kho', PAPER.first.hbm, 'GB'], ['Thời gian một lượt', PAPER.first.ms, 'ms'], ['Số phép tính', PAPER.first.flops, 'tỷ']] as const, room = (b!.h - (narrow ? 34 : 46)) / 3;
    rows.forEach(([name, [old, now], unit], i) => {
      const y = b!.y + (narrow ? 36 : 48) + i * room, h = narrow ? 9 : 20, max = Math.max(old, now), run = seg(t, 7 + i * 0.5, 8.4 + i * 0.5);
      g.text(name, b!.x + 4, y + 4, { size: narrow ? 11 : 13.5, weight: 650 });
      ([[old, C.red], [now, C.lime]] as const).forEach(([v, color], j) => {
        const top = y + (narrow ? 12 : 20) + j * (h + (narrow ? 2 : 6)), w = (b!.w - 110) * v / max * run;
        g.ctx.fillStyle = alpha(color, 0.82); g.ctx.fillRect(b!.x + 4, top, w, h);
        if (run > 0.02) g.text(`${vn(v, 1)} ${unit}`, b!.x + 12 + w, top + h / 2, { size: narrow ? 11 : 13.5, weight: 700, color });
      });
    });
    if (!narrow) { g.text('cách cũ', b!.x + b!.w - 4, b!.y + 14, { size: 12.5, weight: 700, color: C.red, align: 'right' }); g.text('FlashAttention', b!.x + b!.w - 66, b!.y + 14, { size: 12.5, weight: 700, color: C.lime, align: 'right' }); }
    g.ctx.restore();
  },
  metrics: () => [{ label: 'Cả bảng điểm, một head', value: `${vn(tableMB(LENGTHS[state.length]!), 0)} MB`, tone: 'red' }, { label: 'Hàng chở ra vào kho', value: '40,3 → 4,4 GB', tone: 'lime' }, { label: 'Số phép tính', value: '66,6 → 75,2 tỷ', tone: 'amber' }],
  table: () => ({ caption: 'Bảng điểm N × N của một head, mỗi số 2 byte.', headers: ['Số chữ', 'Số ô', 'Dung lượng'], rows: LENGTHS.map(n => [vn(n, 0), vn(n * n, 0), `${vn(tableMB(n), 0)} MB`]) }),
};

// ---------- 2. Sổ nhỏ ----------
const scores = () => [SCORES[0]!, SCORES[1]!, state.third, SCORES[3]!];
const chapter2: Scene = {
  title: 'Chia phần trăm khi chưa thấy hết bảng',
  duration: 10,
  beats: () => {
    const [one, two] = online(scores()) as [ReturnType<typeof online>[0], ReturnType<typeof online>[0]];
    return [
      { at: 0, text: `Muốn chia phần phải biết tổng, mà mới thấy có rổ đầu. Không sao: ghi vào sổ hai con số, tổng phần ${tidy(one.share)} và tổng điểm ${tidy(one.total)}. Chưa chia vội.` },
      { at: 3.4, text: `Rổ sau tới, cộng tiếp vào sổ: ${tidy(two.share)} và ${tidy(two.total)}. Hết rổ rồi mới chia đúng một lần: ${short(two.total)} : ${tidy(two.share)} = ${vn(two.guess, 1)}.` },
      { at: 6.8, text: `Bày cả bốn chữ ra một lượt cũng được đúng ${vn(wholeTable(scores()), 1)}. Máy thật còn ghi sổ theo tỉ lệ so với số lớn nhất từng gặp, để con số không phình quá to. Kéo điểm của chữ thứ ba để thử.` },
    ];
  },
  formula: () => { const two = online(scores())[1]!; return `m ← max(m, m của rổ)     sổ cũ × 2^(m cũ − m mới) = × ${tidy(two.shrink)}     kết quả = tổng điểm : tổng phần = ${vn(two.scaledTotal, 2)} : ${vn(two.scaledShare, 3)} = ${vn(two.guess, 2)}`; },
  render(f) {
    const { g, t, narrow } = f, books = online(scores()), boxes = split(f.safe, [1, 1, 0.9], narrow, narrow ? 8 : 30);
    const row = (box: Rect, y: number, cells: string[], color = C.ink, weight = 550, size = 14) => cells.forEach((text, i) => g.text(text, box.x + box.w * [0.1, 0.34, 0.62, 0.9][i]!, y, { size, weight, color, align: 'center' }));
    books.forEach((book, b) => {
      const box = boxes[b]!, open = b ? seg(t, 3.2, 3.8) : 1; g.ctx.save(); g.ctx.globalAlpha = 0.25 + 0.75 * open;
      g.panel(box.x, box.y, box.w, box.h, `Rổ ${b + 1}: chữ ${b * 2 + 1} và chữ ${b * 2 + 2}`, [C.cyan, C.red][b]);
      if (narrow) {
        g.text(book.scores.map((s, i) => `điểm ${tidy(s)}: ${tidy(book.parts[i]!)} phần × ${book.values[i]}`).join('   '), box.x + 4, box.y + 42, { size: 11.5 });
        g.text(`Sổ: tổng phần ${tidy(book.share)}, tổng điểm ${tidy(book.total)}`, box.x + 4, box.y + 66, { size: 13, weight: 700, color: C.violet });
        g.text(`chia thử: ${vn(book.guess, 1)}   (theo tỉ lệ: ${vn(book.scaledShare, 2)} và ${vn(book.scaledTotal, 1)})`, box.x + 4, box.y + 88, { size: 11.5, color: C.muted });
        g.ctx.restore(); return;
      }
      row(box, box.y + 48, ['điểm', 'phần', 'mang theo', 'nhân lại'], C.muted, 500, 12);
      book.scores.forEach((s, i) => { const y = box.y + 80 + i * 34; g.ctx.fillStyle = alpha([C.cyan, C.red][b]!, 0.08); g.ctx.fillRect(box.x + 4, y - 14, box.w - 8, 28); row(box, y, [tidy(s), tidy(book.parts[i]!), String(book.values[i]), tidy(book.parts[i]! * book.values[i]!)]); });
      const y0 = box.y + 168, before = books[b - 1], add = [book.parts.reduce((x, y) => x + y, 0), book.parts.reduce((x, y, i) => x + y * book.values[i]!, 0)];
      g.ctx.fillStyle = alpha(C.violet, 0.07); g.ctx.fillRect(box.x + 4, y0, box.w - 8, 150); g.ctx.strokeStyle = alpha(C.violet, 0.5); g.ctx.lineWidth = 1.4; g.ctx.strokeRect(box.x + 4, y0, box.w - 8, 150);
      g.text('Sổ nhỏ', box.x + 18, y0 + 20, { size: 13.5, weight: 700, color: C.violet });
      ([['tổng phần', before ? `${tidy(before.share)} + ${tidy(add[0]!)} = ` : '', tidy(book.share)], ['tổng điểm', before ? `${tidy(before.total)} + ${tidy(add[1]!)} = ` : '', tidy(book.total)], ['chia thử', `${tidy(book.total)} : ${tidy(book.share)} = `, vn(book.guess, 1)]] as const).forEach(([name, how, value], i) => {
        const y = y0 + 52 + i * 34; g.text(name, box.x + 18, y, { size: 13, color: C.muted });
        g.text(value, box.x + box.w - 18, y, { size: 17, weight: 700, align: 'right', color: i === 2 ? C.amber : C.ink });
        g.text(how, box.x + box.w - 22 - g.measure(value, 17, 700), y, { size: 13, align: 'right', color: C.muted });
      });
      g.text(`Ghi theo tỉ lệ, số lớn nhất từng gặp là ${tidy(book.top)}:`, box.x + 6, y0 + 178, { size: 12.5, color: C.muted });
      g.text(`${b ? `sổ cũ × ${tidy(book.shrink)}, rồi thành ` : ''}${tidy(book.scaledShare)} và ${tidy(book.scaledTotal)}`, box.x + 6, y0 + 202, { size: 13.5, weight: 650 });
      g.ctx.restore();
    });
    const box = boxes[2]!, s = scores(), parts = s.map(x => 2 ** x), sum = parts.reduce((x, y) => x + y, 0), total = parts.reduce((x, y, i) => x + y * VALUES[i]!, 0);
    g.ctx.save(); g.ctx.globalAlpha = 0.25 + 0.75 * seg(t, 6.6, 7.2);
    g.panel(box.x, box.y, box.w, box.h, 'Bày cả bốn chữ ra một lượt', C.lime);
    if (narrow) { g.text(`${tidy(total)} : ${tidy(sum)} = ${vn(total / sum, 1)}, giống hệt`, box.x + 4, box.y + 48, { size: 14, weight: 700, color: C.lime }); g.ctx.restore(); return; }
    row(box, box.y + 48, ['điểm', 'phần', 'mang theo', 'nhân lại'], C.muted, 500, 12);
    s.forEach((x, i) => row(box, box.y + 80 + i * 32, [tidy(x), tidy(parts[i]!), String(VALUES[i]), tidy(parts[i]! * VALUES[i]!)]));
    g.line([[box.x + 4, box.y + 200], [box.x + box.w - 4, box.y + 200]], C.edge, { width: 1.5 });
    row(box, box.y + 222, ['cộng', tidy(sum), '', tidy(total)], C.ink, 700);
    g.text(`${tidy(total)} : ${tidy(sum)} = ${vn(total / sum, 1)}`, box.x + box.w / 2, box.y + 286, { size: 20, weight: 700, align: 'center', color: C.lime });
    g.text('giống hệt cách đi từng rổ', box.x + box.w / 2, box.y + 318, { size: 13, align: 'center', color: C.muted });
    g.ctx.restore();
  },
  metrics: () => { const [one, two] = online(scores()); return [{ label: 'Sau rổ 1', value: vn(one!.guess, 1), tone: 'cyan' }, { label: 'Sau rổ 2', value: vn(two!.guess, 1), tone: 'amber' }, { label: 'Cả bảng một lượt', value: vn(wholeTable(scores()), 1), tone: 'lime' }]; },
};

// ---------- 3. Lịch làm bếp ----------
const CREW = { alone: 'một đầu bếp làm hết', runner: 'thêm người chạy kho', pair: 'chạy kho và hai đầu bếp' } as const;
const KIND = { fetch: ['lấy đồ', () => C.amber], cook: ['xào (nhân ma trận)', () => C.cyan], season: ['nêm (softmax)', () => C.violet] } as const;
const PLANS = { alone: kitchen('alone'), runner: kitchen('runner'), pair: kitchen('pair') } as const;
const chapter3: Scene = {
  title: 'Đừng để cái chảo đắt tiền nằm chơi',
  duration: 10,
  beats: () => {
    const plan = PLANS[state.crew];
    return [
      { at: 0, text: `Mỗi rổ mất ${FETCH} phút lấy đồ, ${COOK} phút xào, ${SEASON} phút nêm. Card H100 có cái chảo nhanh gấp ba đời trước, nhưng nêm thì không nhanh theo. Một đầu bếp làm hết thì chảo nằm chơi hơn nửa buổi.` },
      { at: 3.4, text: `Đang chọn: ${CREW[state.crew]}. Xong ${BASKETS} rổ sau ${plan.total} phút, cái chảo bận ${vn(plan.busy * 100, 0)}% thời gian.` },
      { at: 6.8, text: 'Đo thật trên H100: FlashAttention-2 dùng được chừng 35% sức máy, FlashAttention-3 lên tới 75%. Bỏ bớt một mẹo thì tốc độ tụt từ 661 về 570 hoặc 582.' },
    ];
  },
  formula: () => `${BASKETS} rổ: làm một mình ${PLANS.alone.total} phút   |   thêm người chạy kho ${PLANS.runner.total} phút   |   thêm đầu bếp thứ hai ${PLANS.pair.total} phút`,
  render(f) {
    const { g, t, narrow } = f, plan = PLANS[state.crew], [top, bottom] = split(f.safe, narrow ? [1.15, 1] : [1.25, 1], true, narrow ? 8 : 18), now = PLANS.alone.total * seg(t, 0.2, 6.2) * plan.total / PLANS.alone.total;
    g.panel(top!.x, top!.y, top!.w, top!.h, `Mười rổ, ${CREW[state.crew]}`, C.cyan);
    const lanes = state.crew === 'alone' ? ['Đầu bếp'] : state.crew === 'runner' ? ['Chạy kho', 'Đầu bếp'] : ['Chạy kho', 'Đầu bếp 1', 'Đầu bếp 2'], index = (lane: number) => (state.crew === 'alone' ? 0 : lane), left = narrow ? 62 : 86, x = (m: number) => top!.x + left + (top!.w - left - 8) * m / PLANS.alone.total;
    const laneH = Math.min(narrow ? 24 : 40, (top!.h - (narrow ? 60 : 100)) / 4), y = (i: number) => top!.y + 40 + i * (laneH + (narrow ? 4 : 8));
    lanes.forEach((name, i) => g.text(name, top!.x + 4, y(i) + laneH / 2, { size: narrow ? 10 : 13, weight: 600 }));
    for (const job of plan.jobs) {
      if (job.from > now) continue;
      const end = Math.min(job.to, now), yy = y(index(job.lane)), w = x(end) - x(job.from), color = KIND[job.kind][1]();
      g.ctx.fillStyle = alpha(color, job.kind === 'cook' ? 0.85 : 0.42); g.ctx.fillRect(x(job.from) + 0.5, yy, Math.max(1, w - 1), laneH);
      if (!narrow && w > 24) g.text(String(job.basket), x(job.from) + w / 2, yy + laneH / 2, { size: 11.5, weight: 700, align: 'center', color: job.kind === 'cook' ? C.bg0 : C.ink });
    }
    const pan = y(lanes.length) + (narrow ? 2 : 6);
    g.text('Cái chảo', top!.x + 4, pan + laneH / 2, { size: narrow ? 10 : 13, weight: 700, color: C.cyan });
    g.ctx.fillStyle = alpha(C.red, 0.16); g.ctx.fillRect(x(0), pan, x(Math.min(now, plan.total)) - x(0), laneH);
    for (const job of plan.jobs) if (job.kind === 'cook' && job.from < now) { g.ctx.fillStyle = C.cyan; g.ctx.fillRect(x(job.from), pan, x(Math.min(job.to, now)) - x(job.from), laneH); }
    if (now >= plan.total - 0.01) g.text(`${plan.total} phút`, Math.min(x(plan.total) + 8, top!.x + top!.w - 60), pan + laneH / 2, { size: narrow ? 12 : 15, weight: 700 });
    if (!narrow) {
      let lx = x(0); const ly = pan + laneH + 20;
      for (const [text, color] of [...Object.values(KIND).map(([a, b]) => [a, b()] as const), ['chảo nằm chơi', alpha(C.red, 0.35)] as const]) { g.ctx.fillStyle = color; g.ctx.fillRect(lx, ly - 6, 12, 12); g.text(text, lx + 18, ly, { size: 12, color: C.muted }); lx += 34 + g.measure(text, 12); }
    }
    const [a, b] = split(bottom!, [1, 1], false, narrow ? 14 : 40), room = (bottom!.h - (narrow ? 32 : 42)) / 3;
    g.panel(a!.x, a!.y, a!.w, a!.h, narrow ? 'Mười rổ (phút)' : 'Mười rổ mất mấy phút (ví dụ)', C.amber);
    (Object.keys(PLANS) as Crew[]).forEach((c, i) => bar(g, a!, a!.y + (narrow ? 34 : 42) + i * room, narrow ? ['Một mình', 'Thêm chạy kho', 'Thêm bếp thứ hai'][i]! : `${CREW[c].charAt(0).toUpperCase()}${CREW[c].slice(1)}`, PLANS[c].total, 100, String(PLANS[c].total), c === state.crew ? C.cyan : C.muted, seg(t, 3.4, 4.6), narrow, c === state.crew));
    g.ctx.save(); g.ctx.globalAlpha = 0.25 + 0.75 * seg(t, 6.6, 7.2);
    g.panel(b!.x, b!.y, b!.w, b!.h, narrow ? 'Đo trên H100' : 'Đo trên H100: nghìn tỷ phép tính mỗi giây', C.lime);
    PAPER.ablation.forEach(([name, v], i) => bar(g, b!, b!.y + (narrow ? 34 : 42) + i * room, narrow ? ['Thiếu chạy kho', 'Không gối việc', 'Đủ cả hai'][i]! : name, v, PAPER.peak, String(v), i === 2 ? C.lime : C.muted, seg(t, 6.9 + i * 0.3, 8 + i * 0.3), narrow, i === 2));
    g.ctx.restore();
  },
  metrics: () => { const plan = PLANS[state.crew]; return [{ label: 'Xong mười rổ sau', value: `${plan.total} phút`, tone: 'amber' }, { label: 'Cái chảo bận', value: `${vn(plan.busy * 100, 0)}%`, tone: 'cyan' }, { label: 'Đo thật, bản 2 và bản 3', value: '35% → 75%', tone: 'lime' }]; },
  table: () => ({ caption: 'Bảng 2 của bài FlashAttention-3: H100, số 16 bit, dài 8.448 token, 16 head, 128 chiều. Đỉnh lý thuyết 989.', headers: ['Cách làm', 'Nghìn tỷ phép tính mỗi giây'], rows: PAPER.ablation.map(([a, b]) => [a, b]) }),
};

// ---------- 4. Trộn rồi mới cân ----------
const chapter4: Scene = {
  title: 'Trộn đều rồi mới đặt lên cái cân ít vạch',
  duration: 10,
  beats: () => {
    const q = state.mixed ? mix(QUERY) : QUERY, k = state.mixed ? mix(KEY) : KEY, { step, read } = weigh(q, state.marks), got = dot(read, k);
    return [
      { at: 0, text: 'Số 8 bit cho cái chảo chạy nhanh gấp đôi, nhưng cân thì thô. Bốn số 14, 1, 1, 0 có một số rất to. Cái cân phải giãn vạch ra để vừa nó.' },
      { at: 3.4, text: state.mixed ? `Trộn đều bốn số trước: thành ${q.map(tidy).join(', ')}. Không còn số nào quá to, mỗi vạch chỉ còn ${tidy(step)}. Trộn cả hai bên cùng một kiểu thì điểm hợp nhau không đổi: vẫn 32.` : `Cân ngay thì mỗi vạch bằng ${tidy(step)}. Số 1 bị đọc thành ${tidy(read[1]!)}.` },
      { at: 6.8, text: `Điểm đúng là 32, cân xong được ${tidy(got)}. Bài báo thử trên số ngẫu nhiên có pha vài số rất to: sai số từ 24 phần nghìn còn 9,1. Gần như toàn bộ công là của phép trộn.` },
    ];
  },
  formula: () => { const q = state.mixed ? mix(QUERY) : QUERY, k = state.mixed ? mix(KEY) : KEY, { read } = weigh(q, state.marks); return `(${read.map(tidy).join('; ')}) · (${k.map(tidy).join('; ')}) = ${tidy(dot(read, k))}   |   điểm đúng: (14; 1; 1; 0) · (2; 2; 2; 0) = 32`; },
  render(f) {
    const { g, t, narrow } = f, [a, b] = split(f.safe, narrow ? [1.25, 1] : [1.25, 1], narrow, narrow ? 10 : 36), blend = state.mixed ? seg(t, 3.4, 5) : 0;
    const target = state.mixed ? mix(QUERY) : [...QUERY], raw = QUERY.map((x, i) => x + (target[i]! - x) * blend), { step, read } = weigh(state.mixed && blend < 0.5 ? QUERY : target, state.marks), snap = seg(t, 6.8, 8), k = state.mixed ? mix(KEY) : KEY;
    g.panel(a!.x, a!.y, a!.w, a!.h, state.mixed && blend >= 0.5 ? `Đã trộn: mỗi vạch bằng ${tidy(step)}` : `Chưa trộn: mỗi vạch bằng ${tidy(step)}`, C.violet);
    const plot = new Plot(g, a!, [0, 4], [0, 15.5], { l: 40, r: 10, t: narrow ? 38 : 44, b: narrow ? 42 : 92 });
    for (let m = 0; m <= state.marks; m++) { const v = m * step, y = plot.py(v); if (v > 15) break; g.line([[plot.box.x, y], [plot.box.x + plot.box.w, y]], alpha(C.violet, 0.36), { width: 1 }); if (step / 15.5 * plot.box.h > 13) g.text(tidy(v), plot.box.x - 7, y, { size: 11, align: 'right', color: C.violet }); }
    raw.forEach((x, i) => {
      const w = plot.box.w / 4 * 0.46, px = plot.px(i + 0.5) - w / 2, shown = x + (read[i]! - x) * snap, y = plot.py(shown), wrong = snap > 0.5 && Math.abs(read[i]! - target[i]!) > 0.05;
      g.ctx.fillStyle = alpha(wrong ? C.red : C.cyan, 0.82); g.ctx.fillRect(px, y, w, Math.max(2, plot.py(0) - y));
      g.line([[px - 5, plot.py(x)], [px + w + 5, plot.py(x)]], C.ink, { width: 2, dash: [4, 3] });
      g.text(snap > 0.5 ? `${tidy(target[i]!)} → ${tidy(read[i]!)}` : tidy(Math.round(x * 10) / 10), px + w / 2, plot.box.y + plot.box.h + 16, { size: narrow ? 11 : 14, weight: 700, align: 'center', color: wrong ? C.red : C.ink });
    });
    const got = dot(read, k), y0 = plot.box.y + plot.box.h + (narrow ? 34 : 48);
    if (narrow) g.text(`điểm đúng 32, cân được ${snap > 0.5 ? tidy(got) : '…'}`, a!.x + 4, y0, { size: 12, weight: 700, color: snap > 0.5 && Math.abs(got - 32) > 0.05 ? C.red : C.ink });
    else {
      g.text(`Nhân với (${k.map(tidy).join('; ')}) rồi cộng:`, a!.x + 4, y0, { size: 13, color: C.muted });
      g.text(snap > 0.5 ? `cân được ${tidy(got)}, điểm đúng là 32` : 'điểm đúng là 32', a!.x + 4, y0 + 26, { size: 17, weight: 700, color: snap > 0.5 && Math.abs(got - 32) > 0.05 ? C.red : C.lime });
    }
    g.ctx.save(); g.ctx.globalAlpha = 0.25 + 0.75 * seg(t, 6.6, 7.2);
    g.panel(b!.x, b!.y, b!.w, b!.h, narrow ? 'Sai số đo được (phần nghìn)' : 'Sai số trong bài báo (phần nghìn, thấp là tốt)', C.amber);
    const room = (b!.h - (narrow ? 34 : 46)) / PAPER.error.length;
    PAPER.error.forEach(([name, v], i) => bar(g, b!, b!.y + (narrow ? 34 : 46) + i * room, name, v, 24, vn(v, v < 1 ? 2 : Number.isInteger(v) ? 0 : 1), i === 0 ? C.muted : v > 20 ? C.red : C.lime, seg(t, 6.9 + i * 0.25, 8 + i * 0.25), narrow));
    g.ctx.restore();
  },
  metrics: () => { const q = state.mixed ? mix(QUERY) : QUERY, k = state.mixed ? mix(KEY) : KEY, { step, read } = weigh(q, state.marks); return [{ label: 'Mỗi vạch bằng', value: tidy(step), tone: 'violet' }, { label: 'Cân được, điểm đúng 32', value: tidy(dot(read, k)), tone: 'cyan' }, { label: 'Tốc độ 16 bit và 8 bit', value: '740 và 1.200', tone: 'lime' }]; },
  table: () => ({ caption: 'Bảng 3 của bài FlashAttention-3: sai số căn trung bình bình phương so với cách tính 64 bit, nhân 1.000.', headers: ['Cách làm', 'Sai số'], rows: PAPER.error.map(([a, b]) => [a, vn(b, b < 1 ? 2 : 1)]) }),
};

export const initFlashAttentionLab = () => glassLab('flash-attention', [chapter1, chapter2, chapter3, chapter4], lab => {
  const press = (name: string, set: (value: string) => void) => lab.on(`[data-${name}]`, 'click', el => { set(el.dataset[name]!); lab.root.querySelectorAll(`[data-${name}]`).forEach(b => b.setAttribute('aria-pressed', String(b === el))); });
  lab.range('length', v => `${vn(LENGTHS[v]!, 0)} chữ`, v => { state.length = v; });
  lab.range('third', v => `${vn(v, 0)}, được ${2 ** v} phần`, v => { state.third = v; });
  press('crew', v => { state.crew = v as Crew; });
  press('mixed', v => { state.mixed = v === 'on'; });
  lab.range('marks', v => `${v} vạch`, v => { state.marks = v; });
});
