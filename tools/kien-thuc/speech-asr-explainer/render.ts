import { glassLab, type Frame, type Scene } from '../../_shared/glass-lab/engine';
import { C, alpha, seg, split, vn, type Gfx } from '../../_shared/glass-lab/gfx';
import { barChart } from '../../_shared/glass-lab/views';
import { ASR_STAGES, COPIES, FRAMES_PER_SECOND, GGUF_PROFILES, SPEEDS, SPOKEN, STRIDE, SYMBOLS, ctcFrames, ctcPaths, ctcTotal, scoreGroup, transcribeSeconds } from './model';

export const explainerKind = 'analytical-simulation';
const show = (t: number, a: number, b = a + 1.1) => 0.12 + 0.88 * seg(t, a, b);

const state = { secs: 4, a2: 0.5, path: 1, group: 'mixed' as 'mixed' | 'same', hours: 1, quant: 3 };
/** Một ô vở: nền nhạt theo vai trò, viền mảnh. */
function box(g: Gfx, x: number, y: number, w: number, h: number, color: string, fill = 0.14, stroke = 0.6, width = 1.2) {
  g.ctx.fillStyle = alpha(color, fill); g.ctx.fillRect(x, y, w, h);
  g.ctx.strokeStyle = alpha(color, stroke); g.ctx.lineWidth = width; g.ctx.strokeRect(x, y, w, h);
}

const COLS = 48, ROWS = 8;
/** Tranh âm thanh vẽ tay: hai tiếng, mỗi tiếng vài dải đậm. */
const energy = (c: number, r: number) => {
  const syllable = c < 22 ? Math.sin((c / 22) * Math.PI) : c < 27 ? 0.05 : Math.sin(((c - 27) / 21) * Math.PI);
  const band = c < 22 ? 0.55 + 0.45 * Math.cos((r - 5.5 + c * 0.06) * 1.35) : 0.55 + 0.45 * Math.cos((r - 3 - (c - 27) * 0.09) * 1.2);
  return Math.max(0.04, syllable * band);
};

const road: Scene = {
  title: 'Nửa giây tiếng nói thành sáu nhịp',
  duration: 10,
  beats: () => [
    { at: 0, text: 'Micro ghi lại sóng âm. Máy cắt sóng ấy thành những lát rất mỏng, mỗi giây 100 lát, rồi vẽ mỗi lát thành một cột: chỗ đậm là chỗ có tiếng.' },
    { at: 3.4, text: 'Cứ 8 cột đứng cạnh nhau được gom thành một nhịp, nên mỗi giây chỉ còn 12,5 nhịp. Việc gom này nằm ngay ở phần đầu của “tai”.' },
    { at: 6.8, text: 'Tai nghe ra âm. Cầu nối đổi âm thành thứ mà bút đọc được. Bút là một mô hình ngôn ngữ có sẵn: nó vừa nghe vừa viết chữ, nên không phải đoán mò.' },
  ],
  formula: () => `${state.secs} giây × ${FRAMES_PER_SECOND} khung = ${vn(state.secs * FRAMES_PER_SECOND, 0)} khung   |   chia ${STRIDE} còn ${vn(state.secs * FRAMES_PER_SECOND / STRIDE, 1)} nhịp`,
  render(f) {
    const { g, t, narrow } = f, s = f.safe;
    g.panel(s.x, s.y, s.w, s.h, narrow ? 'Nửa giây tiếng nói đi vào máy' : 'Nửa giây tiếng nói, chừng hai tiếng “mua hai”, đi vào máy', C.cyan);
    const side = narrow ? 0 : 176, x = s.x + side + 4, w = s.w - side - 10, cw = w / COLS, up = narrow ? 17 : 0;
    const roomy = Math.max(0, s.h - 404) / 100, wave = { y: s.y + 42 + up, h: narrow ? 34 : 56 + 14 * roomy }, mel = { y: 0, h: narrow ? 72 : 120 + 50 * roomy }, tok = { y: 0, h: narrow ? 28 : 38 + 6 * roomy };
    mel.y = wave.y + wave.h + up + 14; tok.y = mel.y + mel.h + (narrow ? 34 : 26);
    const name = (big: string, small: string, y: number, h: number, color: string) => {
      if (narrow) { g.text(`${big}, ${small}`, x, y - 9, { size: 11.4, color, weight: 650 }); return; }
      g.text(big, s.x + 4, y + h / 2 - 9, { size: 13, weight: 700, color }); g.text(small, s.x + 4, y + h / 2 + 10, { size: 11.4, color: C.muted });
    };
    name('Sóng âm', '16.000 số mỗi giây', wave.y, wave.h, C.violet);
    const at = seg(t, 0.2, 3);
    g.line(Array.from({ length: 240 }, (_, i) => { const c = (i / 239) * COLS; return [x + c * cw, wave.y + wave.h / 2 + Math.sin(i * 1.7) * Math.cos(i * 0.31) * (energy(c, 4) + 0.06) * wave.h * 0.48] as const; }).filter((_, i) => i <= 239 * at + 1), C.violet, { width: 1.6 });
    name('Tranh âm thanh', '100 khung mỗi giây', mel.y, mel.h, C.cyan);
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
      if (c / COLS > at) continue;
      g.ctx.fillStyle = alpha(C.cyan, 0.06 + 0.82 * energy(c, r));
      g.ctx.fillRect(x + c * cw + 0.5, mel.y + (r * mel.h) / ROWS + 0.5, cw - 1, mel.h / ROWS - 1);
    }
    name('Nhịp', '12,5 nhịp mỗi giây', tok.y, tok.h, C.lime);
    for (let i = 0; i < COLS / STRIDE; i++) {
      const a = show(t, 3.4 + i * 0.35), left = x + i * STRIDE * cw + 1.5, wide = STRIDE * cw - 3;
      g.ctx.save(); g.ctx.globalAlpha = a;
      g.line([[left, mel.y + mel.h + 4], [left, mel.y + mel.h + 8], [left + wide, mel.y + mel.h + 8], [left + wide, mel.y + mel.h + 4]], C.muted, { width: 1.2, alpha: a });
      if (!narrow) g.line([[left + wide / 2, mel.y + mel.h + 8], [left + wide / 2, tok.y - 2]], C.muted, { width: 1.2, alpha: a });
      box(g, left, tok.y, wide, tok.h, C.lime, 0.34, 0.9);
      g.ctx.restore();
      g.text(String(i + 1), left + wide / 2, tok.y + tok.h / 2 + 1, { size: 12, align: 'center', weight: 650, alpha: a });
    }
    const parts = [
      { name: 'Tai', sub: '375 triệu số', color: C.cyan }, { name: 'Cầu nối', sub: '24 triệu số', color: C.amber }, { name: 'Bút', sub: 'mô hình ngôn ngữ, 0,6 tỉ số', color: C.violet },
    ];
    const gap = narrow ? 18 : 40, by = tok.y + tok.h + (narrow ? 22 : 34), outW = narrow ? 0 : 170, bw = (s.w - 8 - outW - gap * (narrow ? 2 : 3)) / 3, bh = narrow ? 44 : Math.min(88, s.y + s.h - by - 6);
    parts.forEach((p, i) => {
      const px = s.x + 4 + i * (bw + gap), a = show(t, 6.8 + i * 0.6);
      g.ctx.save(); g.ctx.globalAlpha = a; box(g, px, by, bw, bh, p.color, 0.13, 0.9, 1.6); g.ctx.restore();
      g.text(p.name, px + bw / 2, by + bh / 2 - (narrow ? 0 : 10), { size: narrow ? 12.5 : 14.5, weight: 700, align: 'center', alpha: a });
      if (!narrow) g.text(p.sub, px + bw / 2, by + bh / 2 + 13, { size: 11.4, color: C.muted, align: 'center', alpha: a });
      if (i < 2 || !narrow) g.arrow(px + bw + 4, by + bh / 2, px + bw + gap - 4, by + bh / 2, C.muted, { width: 1.6, alpha: a, head: 8 });
    });
    const a = show(t, 8.6);
    if (narrow) g.text('viết ra: mua hai…', s.x + s.w / 2, by + bh + 20, { size: 14, weight: 700, align: 'center', color: C.violet, alpha: a });
    else g.text('mua hai…', s.x + s.w - outW / 2 + 6, by + bh / 2, { size: 19, weight: 700, align: 'center', color: C.violet, alpha: a });
  },
  metrics: () => [
    { label: 'Ghi âm', value: `${state.secs} giây`, tone: 'violet' },
    { label: 'Khung', value: vn(state.secs * FRAMES_PER_SECOND, 0), tone: 'cyan' },
    { label: 'Còn lại sau khi gom', value: `${vn(state.secs * FRAMES_PER_SECOND / STRIDE, state.secs % 2 ? 1 : 0)} nhịp`, tone: 'lime' },
  ],
};

/** Chỗ đứng của năm dòng đường đi, dùng chung cho lúc vẽ và lúc bấm. */
const ctcLayout = (f: Frame) => {
  const [left, right] = split(f.safe, f.narrow ? [1, 1.22] : [1, 1.35], f.narrow, f.narrow ? 8 : 30);
  const top = right!.y + 40, rh = Math.min(66, (right!.h - 84) / 5);
  return { left: left!, right: right!, top, rh };
};
const ctc: Scene = {
  title: 'Nhiều cách nói, cùng ra chữ “ba”',
  duration: 10,
  beats: () => {
    const list = ctcPaths('ba', state.a2), best = Math.max(...list.map((x) => x.p));
    return [
      { at: 0, text: 'Tiếng “ba” được cắt thành ba khoảnh khắc. Ở mỗi khoảnh khắc, máy chia 100% niềm tin cho ba khả năng: nghe ra b, nghe ra a, hoặc chưa nghe ra gì (ô trống).' },
      { at: 3.4, text: 'Nói nhanh hay kéo dài thì cũng là “ba”. Luật là gộp chữ lặp, rồi bỏ ô trống. Có đúng năm đường ra “ba”. Bấm vào một đường để thấy nó nhân những số nào.' },
      { at: 6.8, text: `Cộng cả năm đường được ${vn(ctcTotal('ba', state.a2), 2)}, trong khi đường to nhất chỉ có ${vn(best, 2)}. Luyện tai nghĩa là làm cho tổng này lớn dần, nói kiểu nào cũng được tính.` },
    ];
  },
  formula: () => `P(“ba”) = ${ctcPaths('ba', state.a2).map((x) => vn(x.p, 2)).join(' + ')} = ${vn(ctcTotal('ba', state.a2), 2)}   |   mức phạt = −ln ${vn(ctcTotal('ba', state.a2), 2)} = ${vn(-Math.log(ctcTotal('ba', state.a2)), 2)}`,
  render(f) {
    const { g, t, narrow } = f, { left, right, top, rh } = ctcLayout(f), frames = ctcFrames(state.a2), list = ctcPaths('ba', state.a2), now = list[state.path]!;
    g.panel(left.x, left.y, left.w, left.h, 'Niềm tin của máy', C.violet);
    const label = 58, cw = Math.min(124, (left.w - label - 8) / 3), ch = narrow ? 29 : Math.min(92, (left.h - 120) / 3), ty = left.y + (narrow ? 54 : 84), tx = left.x + label;
    [0, 1, 2].forEach((c) => g.text(`lúc ${c + 1}`, tx + c * cw + cw / 2, ty - 13, { size: 10.8, color: C.muted, align: 'center' }));
    SYMBOLS.forEach((symbol, r) => {
      g.text(symbol === '_' ? 'trống' : symbol, tx - 10, ty + r * ch + ch / 2, { size: symbol === '_' ? 12 : 16, weight: 700, align: 'right' });
      [0, 1, 2].forEach((c) => {
        const p = frames[c]![r]!, on = t > 3.4 && now.cells[c] === r, a = show(t, c * 0.8);
        g.ctx.save(); g.ctx.globalAlpha = a; box(g, tx + c * cw, ty + r * ch, cw - 4, ch - 4, C.violet, 0.05 + 0.5 * p, 0.35); if (on) { g.ctx.strokeStyle = C.amber; g.ctx.lineWidth = 3.2; g.ctx.strokeRect(tx + c * cw, ty + r * ch, cw - 4, ch - 4); } g.ctx.restore();
        g.text(vn(p, 2), tx + c * cw + cw / 2 - 2, ty + r * ch + ch / 2 - 1, { size: 13.5, align: 'center', weight: on ? 750 : 500, alpha: a });
      });
    });
    if (!narrow) g.text('Mỗi cột cộng lại bằng 1', tx + (cw * 3) / 2, ty + ch * 3 + 16, { size: 11.4, color: C.muted, align: 'center' });

    g.panel(right.x, right.y, right.w, right.h, 'Năm đường cùng ra “ba”', C.amber);
    const small = Math.min(38, rh - 6), px = right.x + 8;
    list.forEach((item, i) => {
      const y = top + i * rh, a = show(t, 3.4 + i * 0.5), on = i === state.path;
      if (on) { g.ctx.fillStyle = alpha(C.amber, 0.15); g.ctx.fillRect(right.x + 2, y, right.w - 4, rh - 3); }
      item.cells.forEach((c, k) => {
        g.ctx.save(); g.ctx.globalAlpha = a; box(g, px + k * (small + 4), y + (rh - 3 - small) / 2, small, small, C.violet, c === 2 ? 0 : 0.16, 0.7); g.ctx.restore();
        if (c < 2) g.text(SYMBOLS[c]!, px + k * (small + 4) + small / 2, y + rh / 2 - 1, { size: 14, align: 'center', weight: 650, alpha: a });
      });
      g.text(item.factors.map((v) => vn(v, 2)).join(' × '), px + 3 * (small + 4) + (narrow ? 8 : 22), y + rh / 2 - 1, { size: narrow ? 11.4 : 13, color: C.muted, alpha: a });
      g.text(vn(item.p, 2), right.x + right.w - 10, y + rh / 2 - 1, { size: 14, weight: 700, align: 'right', color: on ? C.amber : C.ink, alpha: a });
    });
    const y = top + 5 * rh + 6, a = show(t, 6.8);
    g.line([[right.x + 4, y], [right.x + right.w - 4, y]], C.ink, { width: 1.6, alpha: a });
    g.text('Cộng lại', px, y + 20, { size: 14, weight: 700, alpha: a });
    g.text(vn(ctcTotal('ba', state.a2), 2), right.x + right.w - 10, y + 20, { size: 18, weight: 750, align: 'right', color: C.amber, alpha: a });
  },
  pointer(event, f) {
    if (event.type !== 'click' && event.type !== 'move') return;
    const { right, top, rh } = ctcLayout(f), i = Math.floor((event.y - top) / rh);
    if (event.x < right.x || event.x > right.x + right.w || i < 0 || i > 4 || i === state.path) return;
    state.path = i;
    return true;
  },
  metrics: () => { const now = ctcPaths('ba', state.a2)[state.path]!; return [
    { label: 'Đường đang xem', value: now.path.replaceAll('_', '▢'), tone: 'violet' },
    { label: 'Riêng đường ấy', value: vn(now.p, 2), tone: 'cyan' },
    { label: 'Cả năm đường', value: vn(ctcTotal('ba', state.a2), 2), tone: 'amber' },
  ]; },
  table: () => ({ caption: 'Mọi đường ba khoảnh khắc ra “ba”. ▢ là ô trống.', headers: ['Đường', 'Phép nhân', 'Kết quả'], rows: ctcPaths('ba', state.a2).map((x) => [x.path.replaceAll('_', '▢'), x.factors.map((v) => vn(v, 2)).join(' × '), vn(x.p, 2)]) }),
};

const stages: Scene = {
  title: 'Luyện tai trước, luyện bút sau, rồi chấm điểm',
  duration: 10,
  beats: () => [
    { at: 0, text: 'Chặng 1: chỉ luyện tai, bằng cách cộng các đường như ở phần trước. Nghe xong viết thẳng ra, cứ 100 từ còn sai gần 10 từ.' },
    { at: 3.4, text: 'Chặng 2: gắn cầu nối và bút vào, cho nghe rồi chép theo bản mẫu. Tai cũng được chỉnh, nhưng rất nhẹ tay để khỏi quên. Còn sai 8,22 từ.' },
    { at: 6.8, text: 'Chặng 3: cho bút chép nhiều bản, bản nào ít lỗi hơn cả nhóm thì khen. Còn sai 7,78 từ. Bài báo nói chặng này luyện phần viết chữ, và không nói rõ tai có đứng yên hay không.' },
  ],
  formula: 'WER trung bình chín bộ kiểm tra: 9,76% rồi 8,22% rồi 7,78%   |   với bộ viết chữ tự thiết kế: 8,10% rồi 7,67%',
  render(f) {
    const { g, t, narrow } = f, [left, right] = split(f.safe, narrow ? [1, 1.05] : [1.25, 1], narrow, narrow ? 10 : 30) as [typeof f.safe, typeof f.safe];
    g.panel(left.x, left.y, left.w, left.h, 'Chặng nào luyện phần nào', C.violet);
    const label = narrow ? 104 : 168, cw = (left.w - label - 6) / 3, top = left.y + (narrow ? 54 : 74), rh = (left.h - (top - left.y) - 8) / 3;
    ['Tai', 'Cầu nối', 'Bút'].forEach((c, j) => g.text(c, left.x + label + j * cw + cw / 2, top - 14, { size: 12.5, weight: 700, align: 'center' }));
    ASR_STAGES.forEach((row, i) => {
      const y = top + i * rh, a = show(t, i * 3.4);
      g.text(narrow ? ['1. Tai', '2. Tai và bút', '3. Chấm bản'][i]! : row.name, left.x + 4, y + rh / 2 - (narrow ? 0 : 9), { size: 12.5, weight: 700, alpha: a });
      if (!narrow) g.text(`tên kỹ thuật: ${row.tech}`, left.x + 4, y + rh / 2 + 11, { size: 11.2, color: C.muted, alpha: a });
      [row.ear, row.bridge, row.pen].forEach((cell, j) => {
        const learns = cell.startsWith('học'), color = cell === 'học theo điểm' ? C.amber : learns ? C.lime : cell === 'chỉnh nhẹ' ? C.cyan : C.muted;
        g.ctx.save(); g.ctx.globalAlpha = a; box(g, left.x + label + j * cw, y + 2, cw - 5, rh - 7, color, learns ? 0.24 : cell === 'chỉnh nhẹ' ? 0.14 : 0, learns ? 0.9 : 0.35); g.ctx.restore();
        const lines = narrow && cell.length > 9 ? ['học theo', 'điểm'] : [cell || (narrow ? '…' : 'không nói rõ')];
        lines.forEach((line, k) => g.text(line, left.x + label + j * cw + (cw - 5) / 2, y + rh / 2 - 1 + (k - (lines.length - 1) / 2) * 15, { size: 11.6, align: 'center', weight: learns ? 700 : 500, color: learns || cell === 'chỉnh nhẹ' ? C.ink : C.muted, alpha: a }));
      });
    });
    barChart(f, right, 'Cứ 100 từ thì sai mấy từ', narrow ? ['Chặng 1', 'Chặng 2', 'Chặng 3'] : ['Sau chặng 1', 'Sau chặng 2', 'Sau chặng 3'], ASR_STAGES.map((x, i) => x.wer * seg(t, i * 3.4, i * 3.4 + 1.2)), { max: 11.5, format: (v) => (v > 0.5 ? vn(v, 2) : ''), colors: [C.cyan, C.lime, C.amber] });
  },
  metrics: () => [
    { label: 'Sau khi luyện tai', value: '9,76%', tone: 'cyan' },
    { label: 'Sau khi nối bút', value: '8,22%', tone: 'lime' },
    { label: 'Sau khi chấm nhiều bản', value: '7,78%', tone: 'amber' },
  ],
  table: () => ({ caption: 'WER trung bình trên chín bộ kiểm tra tiếng Anh. Nguồn: Bảng 8, arXiv:2612.15931.', headers: ['Sau chặng', 'Bút là Qwen3-0.6B', 'Bút tự thiết kế'], rows: [['1. CTC', '9,76%', 'chưa có bút'], ['2. SFT', '8,22%', '8,10%'], ['3. GRPO', '7,78%', '7,67%']] }),
};

const group = () => scoreGroup(state.group === 'same' ? [SPOKEN, SPOKEN, SPOKEN, SPOKEN] : COPIES);
const grpo: Scene = {
  title: 'Bốn bản chép, so với nhau để biết nên khen ai',
  duration: 10,
  beats: () => { const { rows, mean } = group(); return [
    { at: 0, text: `Bà nói: “${SPOKEN}”. Máy nghe một lần rồi chép thử bốn bản. Chữ gạch chân là chép sai hoặc chép thừa, ô đứt nét là bỏ sót.` },
    { at: 3.4, text: `Đếm lỗi, chia cho 5 tiếng bà nói: ${rows.map((r) => `${vn(r.wer * 100, 0)}%`).join(', ')}. Trung bình cả nhóm là ${vn(-mean * 100, 0)}%.` },
    { at: 6.8, text: state.group === 'same' ? 'Bốn bản giống hệt nhau thì không ai hơn ai, và máy không học được gì từ câu này. Vì vậy lúc chép thử phải cho máy thay đổi một chút.' : 'Bản ít lỗi hơn mức chung được khen, để lần sau máy hay viết như thế. Bản nhiều lỗi hơn bị chê. Hai bản ngang mức chung thì để yên.' },
  ]; },
  formula: () => { const { mean, std, rows } = group(); return `thưởng = −WER   |   trung bình ${vn(mean, 2)}, độ lệch chuẩn ${vn(std, 2)}   |   lợi thế = (thưởng − trung bình) / độ lệch chuẩn = ${rows.map((r) => vn(r.advantage, 2)).join('; ')}`; },
  render(f) {
    const { g, t, narrow } = f, s = f.safe, { rows } = group();
    g.panel(s.x, s.y, s.w, s.h, `Bà nói: “${SPOKEN}”`, C.amber);
    const words = narrow ? 212 : Math.min(560, s.w * 0.5), slot = words / 6, top = s.y + (narrow ? 48 : 66), rh = Math.min(108, (s.h - (top - s.y) - (narrow ? 26 : 10)) / 4), x0 = s.x + 4;
    const werX = x0 + words + (narrow ? 26 : 70), mid = narrow ? s.x + s.w - 38 : s.x + s.w - (s.w - words - 150) / 2, reach = narrow ? 30 : (s.w - words - 250) / 2;
    if (!narrow) { g.text('lỗi', werX, top - 12, { size: 11.4, color: C.muted, align: 'center' }); g.text('kém mức chung', mid - reach / 2, top - 12, { size: 11.4, color: C.red, align: 'center' }); g.text('hơn mức chung', mid + reach / 2, top - 12, { size: 11.4, color: C.lime, align: 'center' }); }
    rows.forEach((row, i) => {
      const y = top + i * rh, a = show(t, i * 0.6), cy = y + rh / 2;
      g.line([[s.x + 4, y + rh - 1], [s.x + s.w - 4, y + rh - 1]], C.edge, { width: 1, alpha: a });
      row.slots.forEach((cell, k) => {
        const cx = x0 + k * slot + slot / 2;
        if (cell.kind === 'del') { g.ctx.save(); g.ctx.globalAlpha = a; g.ctx.setLineDash([4, 3]); g.ctx.strokeStyle = C.red; g.ctx.lineWidth = 1.6; g.ctx.strokeRect(cx - slot * 0.36, cy - 13, slot * 0.72, 26); g.ctx.restore(); return; }
        const size = narrow ? 12 : 17, bad = cell.kind !== 'ok';
        g.text(cell.word, cx, cy, { size, align: 'center', weight: bad ? 750 : 550, color: bad ? C.red : C.ink, alpha: a });
        if (bad) { const half = g.measure(cell.word, size, 750) / 2; g.line([[cx - half, cy + size * 0.8], [cx + half, cy + size * 0.8]], C.red, { width: 2, alpha: a }); }
      });
      const b = show(t, 3.4 + i * 0.4);
      g.text(`${vn(row.wer * 100, 0)}%`, werX, cy, { size: narrow ? 12.5 : 16, align: 'center', weight: 700, alpha: b });
      const c = seg(t, 6.8, 8.2), len = (row.advantage / 1.6) * reach * c, color = row.advantage >= 0 ? C.lime : C.red;
      g.line([[mid, y + 8], [mid, y + rh - 9]], C.muted, { width: 1.2 });
      if (Math.abs(len) > 1) { g.ctx.fillStyle = alpha(color, 0.75); g.ctx.fillRect(Math.min(mid, mid + len), cy - 9, Math.abs(len), 18); }
      if (c > 0.4 && !narrow) g.text(Math.abs(row.advantage) < 0.01 ? '0' : `${row.advantage > 0 ? '+' : ''}${vn(row.advantage, 2)}`, mid + len + (row.advantage < 0 ? -8 : 8), cy, { size: 13, weight: 700, align: row.advantage < 0 ? 'right' : 'left', color: Math.abs(row.advantage) < 0.01 ? C.muted : color });
    });
    if (narrow) g.text('Cột cuối: kém hay hơn mức chung', s.x + 4, top + 4 * rh + 14, { size: 11.4, color: C.muted });
  },
  metrics: () => { const { rows, mean } = group(); return [
    { label: 'Mức chung của nhóm', value: `${vn(-mean * 100, 0)}% lỗi`, tone: 'cyan' },
    { label: 'Bản được khen', value: String(rows.filter((r) => r.advantage > 0.01).length), tone: 'lime' },
    { label: 'Bản bị chê', value: String(rows.filter((r) => r.advantage < -0.01).length), tone: 'red' },
  ]; },
  table: () => { const { rows } = group(); return { caption: 'Mô hình trong bài báo chép 8 bản cho mỗi câu; ở đây 4 bản cho dễ nhìn.', headers: ['Bản chép', 'Số lỗi', 'WER', 'Lợi thế'], rows: rows.map((r) => [r.text, r.errors, `${vn(r.wer * 100, 0)}%`, vn(r.advantage, 2)]) }; },
};

const secs = (rtfx: number) => transcribeSeconds(state.hours * 60, rtfx);
const light: Scene = {
  title: 'Không cần bút xịn thì chạy rất nhanh, và cất rất gọn',
  duration: 10,
  beats: () => { const q = GGUF_PROFILES[state.quant]!; return [
    { at: 0, text: `Đây là một họ mô hình khác, TranscribePsy2: chỉ có tai và một bộ viết chữ nhỏ, không gắn mô hình ngôn ngữ. Trên một card H100, bản nhỏ chép ${state.hours} giờ ghi âm trong ${vn(secs(17068), 2)} giây.` },
    { at: 3.4, text: 'Bộ chạy cũng quan trọng như mô hình: cùng bản nhỏ ấy, chạy bằng NeMo thì chậm hơn khoảng ba lần rưỡi. Bản lớn chép đúng hơn: 5,48% lỗi tiếng Anh, so với 7,26%.' },
    { at: 6.8, text: state.quant === 0 ? 'Cất mỗi con số bằng 32 bit thì bản lớn nặng khoảng 2,4 GB. Chọn mức khác để xem tệp nhỏ đi bao nhiêu và sai thêm bao nhiêu.' : `Cất mỗi con số bằng ${q.bits} bit: bản lớn còn ${q.sizeMb06B} MiB, bản nhỏ còn ${q.sizeMb250M} MiB. Đổi lại, cứ 100 từ sai thêm ${vn(q.worse06B, 2)} và ${vn(q.worse250M, 2)} từ.` },
  ]; },
  formula: () => `${state.hours} giờ = ${vn(state.hours * 3600, 0)} giây   |   ${vn(state.hours * 3600, 0)} / 17.068 = ${vn(secs(17068), 2)} giây`,
  render(f) {
    const { g, t, narrow } = f, [left, right] = split(f.safe, [1, 1], narrow, narrow ? 10 : 34) as [typeof f.safe, typeof f.safe];
    g.panel(left.x, left.y, left.w, left.h, `Chép ${state.hours} giờ ghi âm mất bao nhiêu giây?`, C.lime);
    const slow = secs(SPEEDS[3].rtfx), rh = Math.min(108, (left.h - 40) / 4), room = left.w - 78;
    SPEEDS.forEach((row, i) => {
      const y = left.y + 38 + i * rh, value = secs(row.rtfx), a = show(t, i < 2 ? i * 0.7 : 3.4 + (i - 2) * 0.7), color = row.runtime === 'NeMo' ? C.muted : C.lime;
      g.text(`${row.model}, ${row.runtime}`, left.x + 4, y + (narrow ? 8 : 16), { size: 12, weight: 600, alpha: a });
      const bar = narrow ? 11 : 26, by = y + (narrow ? 18 : 32);
      g.ctx.fillStyle = alpha(color, 0.75 * a); g.ctx.fillRect(left.x + 4, by, Math.max(2, (value / slow) * room * a), bar);
      g.text(vn(value, 2), left.x + 12 + (value / slow) * room, by + bar / 2, { size: 13, weight: 700, alpha: a });
    });
    g.panel(right.x, right.y, right.w, right.h, 'Tệp nặng bao nhiêu MiB?', C.amber);
    const rrh = Math.min(98, (right.h - 60) / 4), wide = right.w - 132;
    GGUF_PROFILES.forEach((p, i) => {
      const y = right.y + 38 + i * rrh, on = i === state.quant, a = show(t, 6.8 + i * 0.4);
      if (on) { g.ctx.fillStyle = alpha(C.amber, 0.14); g.ctx.fillRect(right.x + 2, y - 2, right.w - 4, rrh - 4); }
      g.text(p.name, right.x + 8, y + rrh / 2 - 4, { size: 13, weight: on ? 750 : 550, alpha: a });
      ([[p.sizeMb06B, C.cyan], [p.sizeMb250M, C.violet]] as const).forEach(([size, color], k) => {
        const bar = narrow ? 10 : 22, by = y + rrh / 2 - 4 + (k ? 2 : -bar - 2);
        g.ctx.fillStyle = alpha(color, 0.78 * a); g.ctx.fillRect(right.x + 64, by, (size / 2392) * wide * a, bar);
        g.text(vn(size, 0), right.x + 70 + (size / 2392) * wide, by + bar / 2, { size: 11.6, weight: 600, alpha: a });
      });
    });
    if (!narrow) { g.text('bản 627 triệu', right.x + 64, right.y + right.h - 8, { size: 11.8, color: C.cyan, weight: 650 }); g.text('bản 254 triệu', right.x + 200, right.y + right.h - 8, { size: 11.8, color: C.violet, weight: 650 }); }
  },
  metrics: () => { const q = GGUF_PROFILES[state.quant]!; return [
    { label: `Chép ${state.hours} giờ`, value: `${vn(secs(17068), 2)} giây`, tone: 'lime' },
    { label: 'Tệp bản nhỏ', value: `${q.sizeMb250M} MiB`, tone: 'violet' },
    { label: 'Sai thêm, cứ 100 từ', value: state.quant ? vn(q.worse250M, 2) : '0', tone: 'amber' },
  ]; },
  table: () => ({ caption: 'Tiếng Anh, một H100, beam 4. Nguồn: bài công bố TranscribePsy2.', headers: ['Mô hình', 'Bộ chạy', 'Gấp mấy lần thời gian thật', 'WER'], rows: SPEEDS.map((x) => [x.model, x.runtime, vn(x.rtfx, 0), `${vn(x.wer, 2)}%`]) }),
};

export const initSpeechAsrLab = () => glassLab('speech-asr', [road, ctc, stages, grpo, light], (lab) => {
  lab.range('secs', (v) => `${v} giây`, (v) => { state.secs = v; });
  lab.range('a2', (v) => vn(v, 1), (v) => { state.a2 = v; });
  lab.range('hours', (v) => `${v} giờ`, (v) => { state.hours = v; });
  const press = (selector: string, el: HTMLElement) => { lab.root.querySelectorAll<HTMLElement>(selector).forEach((b) => b.setAttribute('aria-pressed', String(b === el))); lab.invalidate(); };
  lab.on('[data-group]', 'click', (el) => { state.group = el.dataset.group as 'mixed' | 'same'; press('[data-group]', el); });
  lab.on('[data-quant]', 'click', (el) => { state.quant = Number(el.dataset.quant); press('[data-quant]', el); });
});
