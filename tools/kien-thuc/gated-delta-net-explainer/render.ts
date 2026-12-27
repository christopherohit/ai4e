// Gated DeltaNet: tấm bảng cỡ cố định biết sửa giá. Năm phần: bộ nhớ theo độ dài, quy tắc sửa phần lệch, sức chứa,
// lúc nào nên xoá, và vì sao mô hình thật vẫn giữ vài lớp attention.
import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha as fade, seg, split, vn, type Gfx, type Rect } from '../../_shared/glass-lab/gfx';
import { DISHES, LOADS, NEW, NEWS, OLD, PAPER, average, changeStory, gdnStateBytes, kvBytesPerToken, priceBoard, qwenMemory, recall } from './model';

export const explainerKind = 'educational-simulation';

const LENGTHS = [4096, 32768, 131072, 262144, 1048576];
const state = { length: 4, keep: 1, fix: 1, load: 3, gate: 'switch' as 1 | 0.9 | 'switch' };
const GB = (bytes: number) => bytes / 2 ** 30;
const size = (gb: number) => (gb < 0.1 ? `${vn(gb * 1024, 0)} MB` : `${vn(gb, gb < 10 ? 2 : 0)} GB`);
const price = (x: number) => vn(x, Math.abs(x - Math.round(x)) < 0.05 ? 0 : 1);
const signed = (x: number) => (x > 0.04 ? `+${price(x)}` : price(x));

// ---------- 1. Chồng giấy và tấm bảng ----------
function sheets(g: Gfx, x: number, base: number, w: number, h: number, color: string) {
  g.ctx.fillStyle = fade(color, 0.2); g.ctx.fillRect(x, base - h, w, h);
  for (let y = base - 5; y > base - h; y -= 6) g.line([[x, y], [x + w, y]], fade(color, 0.42), { width: 1 });
  g.ctx.strokeStyle = color; g.ctx.lineWidth = 1.6; g.ctx.strokeRect(x, base - h, w, h);
}
const chapter1: Scene = {
  title: 'Chồng giấy cao dần, tấm bảng thì không',
  duration: 10,
  beats: () => {
    const n = LENGTHS[state.length]!, m = qwenMemory(n);
    return [
      { at: 0, text: `Attention giữ lại một tờ giấy cho mỗi chữ đã đọc, để lúc cần thì lật lại. Nếu cả 48 lớp đều làm vậy, đọc ${vn(n, 0)} chữ phải cất ${size(GB(m.allAttention))}.` },
      { at: 3.4, text: `Gated DeltaNet chỉ có một tấm bảng, viết hết chỗ thì sửa lên chỗ cũ. Ba mươi sáu tấm bảng nặng ${size(GB(m.gdnPart))}, đọc 4 nghìn hay 1 triệu chữ cũng vậy.` },
      { at: 6.8, text: `Qwen3.8-Flash-Next trộn cả hai: 36 lớp dùng bảng, 12 lớp giữ giấy. Tổng cộng ${size(GB(m.hybrid))}, ${n >= 131072 ? 'gần bằng một phần tư' : 'nhẹ hơn hẳn'} so với giữ giấy ở mọi lớp.` },
    ];
  },
  formula: 'giấy = số lớp × 2 × 2 head × 256 số × 2 byte × số chữ     bảng = số lớp × 48 head × 128 × 128 số × 2 byte',
  render(f) {
    const { g, t, narrow } = f, [a, b] = split(f.safe, narrow ? [1.5, 1] : [1.75, 1], narrow, narrow ? 10 : 34);
    const n = LENGTHS[state.length]!, m = qwenMemory(n), full = GB(qwenMemory(LENGTHS[4]!).allAttention);
    g.panel(a!.x, a!.y, a!.w, a!.h, `Phải cất bao nhiêu khi đọc ${vn(n, 0)} chữ`, C.red);
    const base = a!.y + a!.h - (narrow ? 34 : 48), room = base - a!.y - (narrow ? 56 : 70), items = [
      ['48 chồng giấy', narrow ? '' : 'mọi lớp đều là attention', GB(m.allAttention), C.red, 0.1, 3],
      ['12 chồng + 36 bảng', narrow ? '' : 'như Qwen3.8-Flash-Next', GB(m.hybrid), C.amber, 6.9, 9],
      ['36 tấm bảng', narrow ? '' : 'riêng phần Gated DeltaNet', GB(m.gdnPart), C.lime, 3.5, 5],
    ] as const;
    items.forEach(([name, note, gb, tone, from, to], i) => {
      const w = a!.w / 3 * 0.56, cx = a!.x + a!.w * (i + 0.5) / 3, run = seg(t, from, to), h = Math.max(4, room * gb / full * run);
      sheets(g, cx - w / 2, base, w, h, tone);
      g.text(run > 0.05 ? size(gb) : '', cx, base - h - 14, { size: 16, weight: 700, align: 'center', color: tone });
      g.text(name, cx, base + 15, { size: narrow ? 10.5 : 13, weight: 650, align: 'center' });
      if (note) g.text(note, cx, base + 34, { size: 11.5, align: 'center', color: C.muted });
    });
    g.line([[a!.x + 4, base], [a!.x + a!.w - 4, base]], C.edge, { width: 1 });

    g.panel(b!.x, b!.y, b!.w, b!.h, 'Con số ấy từ đâu ra?', C.violet);
    const lines: [string, string, number][] = narrow ? [
      [`Một chữ, một lớp: ${vn(kvBytesPerToken / 1024, 0)} KB giấy`, C.red, 650], [`× ${vn(n, 0)} chữ × 48 lớp = ${size(GB(m.allAttention))}`, C.ink, 500],
      [`Một lớp: một tấm bảng ${vn(gdnStateBytes / 2 ** 20, 1)} MB`, C.lime, 650], [`× 36 lớp = ${size(GB(m.gdnPart))}`, C.ink, 500],
    ] : [
      ['Một chồng giấy (một lớp attention)', C.red, 700], ['2 × 2 head × 256 số × 2 byte', C.ink, 500], [`= ${vn(kvBytesPerToken / 1024, 0)} KB cho mỗi chữ`, C.ink, 500], [`× ${vn(n, 0)} chữ = ${size(GB(kvBytesPerToken * n))}`, C.ink, 700], ['', C.ink, 500],
      ['Một tấm bảng (một lớp Gated DeltaNet)', C.lime, 700], ['48 head × 128 dòng × 128 cột × 2 byte', C.ink, 500], [`= ${vn(gdnStateBytes / 2 ** 20, 1)} MB, không có số chữ trong phép nhân`, C.ink, 700],
    ];
    const step = narrow ? 24 : Math.min(38, (b!.h - 50) / lines.length);
    lines.forEach(([text, color, weight], i) => g.text(text, b!.x + 4, b!.y + 46 + i * step, { size: narrow ? 11 : 13, color, weight }));
  },
  metrics: () => { const m = qwenMemory(LENGTHS[state.length]!); return [{ label: 'Giữ giấy ở cả 48 lớp', value: size(GB(m.allAttention)), tone: 'red' }, { label: 'Trộn 36 bảng, 12 giấy', value: size(GB(m.hybrid)), tone: 'amber' }, { label: 'Riêng 36 tấm bảng', value: size(GB(m.gdnPart)), tone: 'lime' }]; },
  table: () => ({ caption: 'Tính từ cấu hình công bố của Qwen3.8-Flash-Next, mỗi số 2 byte.', headers: ['Số chữ đã đọc', '48 lớp attention', '36 GDN + 12 attention', 'Riêng 36 GDN'], rows: LENGTHS.map(n => { const m = qwenMemory(n); return [vn(n, 0), size(GB(m.allAttention)), size(GB(m.hybrid)), size(GB(m.gdnPart))]; }) }),
};

// ---------- 2. Tấm bảng giá ----------
const STEP = 2;
function board(g: Gfx, r: Rect, values: number[], previous: number[] | null, active: number, tone: string, narrow: boolean, right: readonly number[]) {
  const h = r.h / DISHES.length;
  g.ctx.fillStyle = fade(tone, 0.05); g.ctx.fillRect(r.x, r.y, r.w, r.h);
  DISHES.forEach((dish, i) => {
    const y = r.y + (i + 0.5) * h, on = i === active, value = values[i]!, changed = previous && on && Math.abs(previous[i]! - value) > 0.04;
    if (on) { g.ctx.fillStyle = fade(tone, 0.16); g.ctx.fillRect(r.x, r.y + i * h, r.w, h); }
    if (i) g.line([[r.x, r.y + i * h], [r.x + r.w, r.y + i * h]], C.edge, { width: 1 });
    g.text(dish, r.x + 14, y, { size: narrow ? 12 : 17, weight: 600 });
    const shown = Math.abs(value) < 0.04 ? '' : price(value), wrong = right[i]! > 0 && Math.abs(value - right[i]!) > 0.5;
    g.text(shown, r.x + r.w - 16, y, { size: narrow ? 14 : 26, weight: 700, align: 'right', color: wrong ? C.red : tone });
    if (changed && previous![i]! > 0.04) {
      const old = price(previous![i]!), x = r.x + r.w - 16 - g.measure(shown, narrow ? 14 : 26, 700) - (narrow ? 8 : 18), w = g.measure(old, narrow ? 11 : 16);
      g.text(old, x, y, { size: narrow ? 11 : 16, align: 'right', color: C.muted }); g.line([[x - w - 3, y], [x + 3, y]], C.red, { width: 2 });
    }
  });
  g.ctx.strokeStyle = tone; g.ctx.lineWidth = 2; g.ctx.strokeRect(r.x, r.y, r.w, r.h);
}
const chapter2: Scene = {
  title: 'Sửa giá: chỉ ghi phần đang sai',
  duration: 12,
  beats: () => {
    const s = priceBoard(state.keep, state.fix), plain = state.keep === 1 && state.fix === 1;
    return [
      { at: 0, text: 'Quán bà Tư có một tấm bảng ba dòng. Nghe giá món nào thì tìm đúng dòng của món ấy mà ghi. Ba câu đầu, hai tấm bảng giống hệt nhau.' },
      { at: 6, text: `“Phở lên 35.” Trước khi ghi, bà nhìn lại: bảng đang ghi ${price(s[3]!.before)}, lệch ${signed(s[3]!.error)}. Bà chỉ ghi thêm phần lệch${plain ? '' : `, nhân với ${vn(state.fix, 2)}`}, thành ${price(s[3]!.board[0]!)}. Tấm bảng chỉ biết cộng thì ra ${price(s[3]!.sum[0]!)}.` },
      { at: 8, text: plain ? '“Trà vẫn 5.” Bảng đang ghi 5, lệch 0, nên không phải ghi gì. Tấm bảng chỉ biết cộng thì thành 10.' : `“Trà vẫn 5.” Bảng đang ghi ${price(s[4]!.before)}, lệch ${signed(s[4]!.error)}. Hệ số giữ và hệ số sửa quyết định bảng về đúng nhanh hay chậm.` },
      { at: 10, text: `“Bánh mì còn 15.” Lệch ${signed(s[5]!.error)}: số âm nghĩa là tẩy bớt. Tấm bảng chỉ biết cộng không bao giờ tẩy được.` },
    ];
  },
  formula: () => `bảng mới = α · bảng cũ + β · (giá thật − α · bảng cũ)   |   α = ${vn(state.keep, 2)}, β = ${vn(state.fix, 2)}\nchỉ cộng: bảng mới = bảng cũ + giá thật`,
  render(f) {
    const { g, t, narrow } = f, steps = priceBoard(state.keep, state.fix), k = Math.min(NEWS.length - 1, Math.floor(t / STEP + 1e-6)), s = steps[k]!;
    const truth = DISHES.map((_, i) => NEWS.slice(0, k + 1).filter(([d]) => d === i).at(-1)?.[1] ?? 0);
    const cols = narrow ? null : split(f.safe, [0.8, 1.15, 1], false, 34);
    if (cols) {
      const list = cols[0]!; g.panel(list.x, list.y, list.w, list.h, 'Nghe được', C.violet);
      const row = Math.min(52, (list.h - 50) / NEWS.length);
      NEWS.forEach(([d, p], i) => {
        const y = list.y + 58 + i * row, on = i === k;
        if (on) { g.ctx.fillStyle = fade(C.violet, 0.13); g.ctx.fillRect(list.x, y - row / 2 + 4, list.w, row - 8); }
        g.text(`${i + 1}. ${DISHES[d]}: ${p}`, list.x + 12, y, { size: 15, weight: on ? 700 : 500, color: i > k ? C.muted : C.ink, alpha: i > k ? 0.55 : 1 });
      });
    } else g.text(`Câu ${k + 1}: “${DISHES[s.dish]} ${s.price}”. Đang ghi ${price(s.before)}, lệch ${signed(s.error)}.`, f.safe.x + 4, f.safe.y + 10, { size: 12, weight: 700, color: C.violet });
    const [a, b] = cols ? [cols[1]!, cols[2]!] : split({ x: f.safe.x, y: f.safe.y + 28, w: f.safe.w, h: f.safe.h - 28 }, [1, 1], false, 12);
    g.panel(a!.x, a!.y, a!.w, a!.h, narrow ? 'Biết sửa' : 'Tấm bảng biết sửa', C.lime);
    g.panel(b!.x, b!.y, b!.w, b!.h, narrow ? 'Chỉ biết cộng' : 'Tấm bảng chỉ biết cộng', C.red);
    const bh = narrow ? a!.h - 50 : Math.min(330, a!.h - 140);
    board(g, { x: a!.x + 2, y: a!.y + 42, w: a!.w - 4, h: bh }, s.board, s.previous, s.dish, C.lime, narrow, truth);
    board(g, { x: b!.x + 2, y: b!.y + 42, w: b!.w - 4, h: bh }, s.sum, k ? steps[k - 1]!.sum : null, s.dish, C.red, narrow, truth);
    if (narrow) return;
    const y = a!.y + 42 + bh + 34, parts = [['bảng đang ghi', price(s.before), C.ink], ['giá thật', price(s.price), C.violet], ['lệch', signed(s.error), Math.abs(s.error) < 0.04 ? C.muted : C.amber], ['ghi thêm', signed(s.write), Math.abs(s.write) < 0.04 ? C.muted : C.lime]] as const;
    parts.forEach(([label, value, color], i) => {
      const x = a!.x + a!.w * (i + 0.5) / 4;
      g.text(value, x, y + 6, { size: 22, weight: 700, align: 'center', color }); g.text(label, x, y + 36, { size: 12, align: 'center', color: C.muted });
    });
    g.text(k < 3 ? 'món nào cũng mới nghe một lần' : `${DISHES[s.dish]}: ${price(steps[k - 1]!.sum[s.dish]!)} + ${s.price} = ${price(s.sum[s.dish]!)}`, b!.x + b!.w / 2, y + 6, { size: 14, align: 'center', weight: 650, color: k < 3 ? C.muted : C.red });
  },
  metrics: () => { const s = priceBoard(state.keep, state.fix).at(-1)!; return [{ label: 'Phở, giá thật 35', value: `${price(s.board[0]!)} và ${price(s.sum[0]!)}`, tone: 'lime' }, { label: 'Trà, giá thật 5', value: `${price(s.board[1]!)} và ${price(s.sum[1]!)}`, tone: 'lime' }, { label: 'Bánh mì, giá thật 15', value: `${price(s.board[2]!)} và ${price(s.sum[2]!)}`, tone: 'lime' }]; },
  table: () => ({ caption: 'Sáu câu báo giá, đơn vị nghìn đồng. Mỗi món là một key đứng riêng một dòng.', headers: ['Nghe', 'Bảng đang ghi', 'Lệch', 'Ghi thêm', 'Bảng biết sửa', 'Bảng chỉ cộng'], rows: priceBoard(state.keep, state.fix).map(s => [`${DISHES[s.dish]} ${s.price}`, price(s.before), signed(s.error), signed(s.write), s.board.map(price).join(' · '), s.sum.map(price).join(' · ')]) }),
};

// ---------- 3. Sức chứa ----------
const RECALL = LOADS.map(n => ({ n, sum: recall('sum', n), delta: recall('delta', n) }));
const chapter3: Scene = {
  title: 'Bảng 32 dòng mà quán có nhiều món hơn thì sao?',
  duration: 10,
  beats: () => {
    const { n, sum, delta } = RECALL[state.load]!;
    return [
      { at: 0, text: `Ghi lần lượt ${n} món vào tấm bảng 32 dòng, rồi hỏi lại từng món. Cột càng cao là nhớ càng sai. Mức 1 nghĩa là sai như người chưa nghe gì.` },
      { at: 3.4, text: `Tấm bảng chỉ biết cộng: món nào cũng sai như nhau, trung bình ${vn(average(sum), 1)}. ${n > 32 ? 'Các giá chồng lên nhau, trả lời còn tệ hơn là nói “không biết”.' : 'Mới ghi ít món nên các giá còn ít chồng lên nhau.'}` },
      { at: 6.8, text: `Tấm bảng biết sửa: tám món mới nhất chỉ sai ${vn(average(delta.slice(-8)), 1)}, món càng cũ càng sai. Bảng nhỏ thì phải quên. Khác nhau ở chỗ quên cái cũ, hay làm hỏng tất cả.` },
    ];
  },
  formula: 'chỉ cộng: S ← S + k·vᵀ, sai số ≈ √((N − 1)/32)        biết sửa: S ← S + k·(v − Sᵀk)ᵀ',
  render(f) {
    const { g, t, narrow } = f, { n, sum, delta } = RECALL[state.load]!, boxes = split(f.safe, [1, 1], narrow, narrow ? 10 : 34);
    ([['Tấm bảng chỉ biết cộng', sum, C.red, 3.4], ['Tấm bảng biết sửa', delta, C.lime, 6.8]] as const).forEach(([name, errors, tone, at], i) => {
      const box = boxes[i]!, open = seg(t, at - 0.3, at + 0.3); g.ctx.save(); g.ctx.globalAlpha = 0.3 + 0.7 * open;
      g.panel(box.x, box.y, box.w, box.h, `${name}: ${n} món`, tone);
      const plot = new Plot(g, box, [0, n], [0, 2.3], { l: 34, r: 10, t: 44, b: narrow ? 24 : 44 });
      plot.axes({ yTicks: [0, 1, 2], fy: v => vn(v, 0) });
      const w = plot.box.w / n;
      errors.forEach((e, j) => {
        const run = seg(t, at + 1.8 * j / n, at + 0.7 + 1.8 * j / n), h = plot.box.y + plot.box.h - plot.py(e * run);
        g.ctx.fillStyle = fade(e < 0.75 ? C.lime : C.red, e < 0.75 ? 0.8 : 0.55); g.ctx.fillRect(plot.box.x + j * w + w * 0.08, plot.box.y + plot.box.h - h, w * 0.84, h);
      });
      g.line([[plot.box.x, plot.py(1)], [plot.box.x + plot.box.w, plot.py(1)]], C.ink, { width: 1.4, dash: [5, 4] });
      if (!narrow || !i) g.text('nét đứt: sai như chưa nghe gì', plot.box.x + plot.box.w, plot.box.y + 8, { size: 11.5, align: 'right', color: C.muted });
      g.text('ghi trước', plot.box.x, plot.box.y + plot.box.h + 14, { size: 11.5, color: C.muted }); g.text('ghi sau cùng', plot.box.x + plot.box.w, plot.box.y + plot.box.h + 14, { size: 11.5, align: 'right', color: C.muted });
      g.ctx.restore();
    });
  },
  metrics: () => { const { sum, delta } = RECALL[state.load]!; return [{ label: 'Chỉ cộng, mọi món', value: vn(average(sum), 2), tone: 'red' }, { label: 'Biết sửa, mọi món', value: vn(average(delta), 2), tone: 'amber' }, { label: 'Biết sửa, 8 món mới nhất', value: vn(average(delta.slice(-8)), 2), tone: 'lime' }]; },
  table: () => ({ caption: 'Key và value ngẫu nhiên 32 chiều, độ dài 1, trung bình 12 lần chạy trong trình duyệt.', headers: ['Số món', 'Chỉ cộng', 'Biết sửa', 'Biết sửa, 8 món mới nhất'], rows: RECALL.map(r => [r.n, vn(average(r.sum), 2), vn(average(r.delta), 2), vn(average(r.delta.slice(-8)), 2)]) }),
};

// ---------- 4. Lúc nào nên xoá ----------
const GATES = { 1: 'không bao giờ xoá', 0.9: 'mỗi câu mờ đi một phần mười', switch: 'xoá đúng lúc đổi chuyện' } as const;
const STORY = { 1: changeStory(1), 0.9: changeStory(0.9), switch: changeStory('switch') } as const;
const chapter4: Scene = {
  title: 'Cổng quên: khi nào nên lau bảng?',
  duration: 10,
  beats: () => {
    const last = (k: 1 | 0.9 | 'switch') => vn(STORY[k].newMiss.at(-1)!, 2);
    return [
      { at: 0, text: `Nghe ${OLD} món của quán cũ, rồi chuyển sang quán mới với ${NEW} món. Bảng chỉ có 32 dòng nên đã chật từ trước. Đường xám là nhớ quán cũ, đường xanh là nhớ quán mới, càng thấp càng đúng.` },
      { at: 3.4, text: `Đang chọn: ${GATES[state.gate]}. Nghe xong quán mới thì còn sai ${last(state.gate)}.` },
      { at: 6.8, text: `So ba cách: không xoá ${last(1)}, mờ đều ${last(0.9)}, xoá đúng lúc ${last('switch')}. Mờ đều là tệ nhất, vì nó lau luôn cả điều vừa ghi. Vì vậy máy thật để từng chữ tự quyết định lau bao nhiêu.` },
    ];
  },
  formula: () => `bảng ← α · bảng, rồi mới sửa phần lệch   |   đang chọn: ${state.gate === 'switch' ? 'α = 0 đúng lúc đổi chuyện, còn lại α = 1' : `α = ${vn(state.gate, 1)} ở mọi câu`}`,
  render(f) {
    const { g, t, narrow } = f, [a, b] = split(f.safe, narrow ? [1.5, 1] : [1.9, 1], narrow, narrow ? 10 : 34), run = STORY[state.gate], shown = Math.max(2, Math.round((OLD + NEW) * seg(t, 0.2, 4.6)));
    g.panel(a!.x, a!.y, a!.w, a!.h, `Nhớ sai bao nhiêu, ${GATES[state.gate]}`, C.cyan);
    const plot = new Plot(g, a!, [1, OLD + NEW], [0, 1.35], { l: 38, r: 12, t: 44, b: 44 });
    g.ctx.fillStyle = fade(C.cyan, 0.07); g.ctx.fillRect(plot.px(OLD + 0.5), plot.box.y, plot.box.x + plot.box.w - plot.px(OLD + 0.5), plot.box.h);
    plot.axes({ xTicks: [1, 20, 40, 52], yTicks: [0, 0.5, 1], fx: v => vn(v, 0), fy: v => vn(v, 1), xLabel: 'Đã nghe mấy món' });
    plot.line(run.oldMiss.slice(0, shown).map((v, i) => [i + 1, v] as const), C.muted, { width: 2.4 });
    plot.line(run.newMiss.slice(0, shown).map((v, i) => [i + 1, v] as const), C.cyan, { width: 3.2 });
    g.text('quán cũ', plot.px(14), plot.py(run.oldMiss[13]!) - 14, { size: 13, weight: 650, color: C.muted, align: 'right' });
    g.text(narrow ? 'mới' : 'quán mới', plot.px(OLD + 1), plot.box.y + 12, { size: 13, weight: 650, color: C.cyan });
    if (shown > OLD + NEW - 1) { g.circle(plot.px(OLD + NEW), plot.py(run.newMiss.at(-1)!), 5, C.cyan); g.tag(vn(run.newMiss.at(-1)!, 2), plot.px(OLD + NEW) - 4, plot.py(run.newMiss.at(-1)!) - 22, C.cyan, 'right'); }
    g.ctx.save(); g.ctx.globalAlpha = 0.25 + 0.75 * seg(t, 6.6, 7.2);
    g.panel(b!.x, b!.y, b!.w, b!.h, 'Nghe xong quán mới còn sai', C.amber);
    ([1, 0.9, 'switch'] as const).forEach((k, i) => {
      const y = b!.y + 40 + i * (b!.h - 44) / 3, v = STORY[k].newMiss.at(-1)!, h = narrow ? 13 : 26, w = (b!.w - 60) * v / 0.7 * seg(t, 6.9 + i * 0.4, 8.2 + i * 0.4), on = k === state.gate;
      g.text(({ 1: 'Không xoá', 0.9: 'Mờ đều', switch: 'Xoá đúng lúc' } as const)[k], b!.x + 4, y + 6, { size: 13, weight: on ? 700 : 500, color: on ? C.ink : C.muted });
      g.ctx.fillStyle = fade(on ? C.cyan : C.muted, on ? 0.85 : 0.35); g.ctx.fillRect(b!.x + 4, y + (narrow ? 15 : 20), w, h);
      g.text(vn(v, 2), b!.x + 12 + w, y + (narrow ? 15 : 20) + h / 2, { size: 14, weight: 700 });
    });
    g.ctx.restore();
  },
  metrics: () => [{ label: 'Quán mới còn sai', value: vn(STORY[state.gate].newMiss.at(-1)!, 2), tone: 'cyan' }, { label: 'Hỏi lại quán cũ thì sai', value: vn(STORY[state.gate].oldMiss.at(-1)!, 2), tone: 'red' }],
  table: () => ({ caption: `Trung bình 12 lần chạy: ${OLD} cặp cũ rồi ${NEW} cặp mới, bộ nhớ 32 × 32.`, headers: ['Cách quên', 'Sai ở quán mới', 'Sai ở quán cũ'], rows: ([1, 0.9, 'switch'] as const).map(k => [GATES[k], vn(STORY[k].newMiss.at(-1)!, 2), vn(STORY[k].oldMiss.at(-1)!, 2)]) }),
};

// ---------- 5. Số đo trên mô hình thật ----------
const KIND = { board: ['chỉ dùng bảng', () => C.lime], paper: ['chỉ giữ giấy', () => C.red], mix: ['trộn cả hai', () => C.amber] } as const;
const chapter5: Scene = {
  title: 'Vì sao máy thật vẫn giữ vài chồng giấy?',
  duration: 10,
  beats: () => [
    { at: 0, text: 'Sáu bài kiểm tra tìm lại chi tiết trong văn bản, mô hình 1,3 tỷ tham số. Ba loại máy chỉ dùng bảng được 26 đến 31 điểm. Attention giữ hết giấy được 37.' },
    { at: 3.4, text: 'Trộn hai thứ thì vượt cả hai: 39 và 40 điểm. Bảng lo mạch chuyện, giấy lo những chi tiết không được phép nhớ gần đúng.' },
    { at: 6.8, text: 'Nhóm Qwen thử lại ở cỡ 25 tỷ tham số, chín bộ đề: toàn attention được 49,87, ba lớp GDN xen một lớp attention được 53,81. Đó là lý do Qwen3.8-Flash-Next có 36 lớp bảng và 12 lớp giấy.' },
  ],
  formula: () => 'Trái: Gated Delta Networks, Bảng 4 (arXiv:2412.06464).   Phải: báo cáo Qwen3.8-Flash-Next, Bảng 1 (arXiv:2608.30320).',
  render(f) {
    const { g, t, narrow } = f, [a, b] = split(f.safe, narrow ? [1.6, 1] : [1.25, 1], narrow, narrow ? 10 : 34);
    const rows = (box: Rect, title: string, data: readonly (readonly [string, number, keyof typeof KIND])[], max: number, digits: number, at: number, foot: number) => {
      g.panel(box.x, box.y, box.w, box.h, title, C.violet);
      const step = (box.h - 40 - foot) / data.length, h = narrow ? Math.min(12, step * 0.42) : Math.min(24, step * 0.4);
      data.forEach(([name, value, kind], i) => {
        const y = box.y + 40 + i * step, begin = at + (kind === 'mix' && at === 0 ? 3.4 : i * 0.35), run = seg(t, begin, begin + 1.3), tone = KIND[kind][1]();
        g.text(name, box.x + 4, y + 6, { size: narrow ? 11 : 13, weight: 600 });
        g.ctx.fillStyle = fade(tone, 0.8); const w = (box.w - 74) * value / max * run; g.ctx.fillRect(box.x + 4, y + (narrow ? 14 : 19), w, h);
        if (run > 0.02) g.text(vn(value, digits), box.x + 12 + w, y + (narrow ? 14 : 19) + h / 2, { size: 13, weight: 700, color: tone });
      });
    };
    rows(a!, 'Tìm lại chi tiết, mô hình 1,3B (điểm)', PAPER.recall, 42, 1, 0, narrow ? 0 : 26);
    if (!narrow) (Object.keys(KIND) as (keyof typeof KIND)[]).forEach((k, i) => { const x = a!.x + 4 + i * 132, y = a!.y + a!.h - 10; g.ctx.fillStyle = fade(KIND[k][1](), 0.8); g.ctx.fillRect(x, y - 6, 12, 12); g.text(KIND[k][0], x + 18, y, { size: 12, color: C.muted }); });
    g.ctx.save(); g.ctx.globalAlpha = 0.25 + 0.75 * seg(t, 6.6, 7.2);
    const qwen = { ...b!, h: narrow ? b!.h : b!.h * 0.66 };
    rows(qwen, 'Chín bộ đề, cỡ 25B (điểm trung bình)', PAPER.qwen, 60, 2, 6.8, 0);
    if (!narrow) {
      const y = b!.y + b!.h * 0.66 + 26, cell = (b!.w - 8) / 24;
      g.text('48 lớp của Qwen3.8-Flash-Next', b!.x + 4, y, { size: 13, weight: 650 });
      for (let i = 0; i < 48; i++) { const paper = i % 4 === 3, x = b!.x + 4 + (i % 24) * cell, top = y + 18 + Math.floor(i / 24) * (cell + 8); g.ctx.fillStyle = fade(paper ? C.red : C.lime, 0.75); g.ctx.fillRect(x + 1, top, cell - 3, cell - 3); }
      g.text('xanh lá: bảng, đỏ cam: giấy', b!.x + 4, y + 18 + 2 * (cell + 8) + 12, { size: 12, color: C.muted });
    }
    g.ctx.restore();
  },
  metrics: () => [{ label: 'Gated DeltaNet đứng một mình', value: '30,6', tone: 'lime' }, { label: 'Attention', value: '37,0', tone: 'red' }, { label: 'Trộn hai loại', value: '39,0 và 40,1', tone: 'amber' }],
  table: () => ({ caption: 'Điểm trung bình trong hai bài báo, cao là tốt.', headers: ['Mô hình', 'Điểm', 'Nguồn'], rows: [...PAPER.recall.map(([n, v]) => [n, vn(v, 1), 'Gated Delta Networks, Bảng 4']), ...PAPER.qwen.map(([n, v]) => [n, vn(v, 2), 'Qwen3.8-Flash-Next, Bảng 1'])] }),
};

export const initGatedDeltaNetLab = () => glassLab('gated-delta-net', [chapter1, chapter2, chapter3, chapter4, chapter5], lab => {
  lab.range('length', v => `${vn(LENGTHS[v]!, 0)} chữ`, v => { state.length = v; });
  lab.range('keep', v => vn(v, 2), v => { state.keep = v; });
  lab.range('fix', v => vn(v, 2), v => { state.fix = v; });
  lab.range('load', v => `${LOADS[v]} món`, v => { state.load = v; });
  lab.on('[data-gate]', 'click', el => { const g = el.dataset.gate!; state.gate = g === 'switch' ? 'switch' : (Number(g) as 1 | 0.9); lab.root.querySelectorAll('[data-gate]').forEach(b => b.setAttribute('aria-pressed', String(b === el))); });
});
