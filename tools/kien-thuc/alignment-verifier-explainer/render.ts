import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, alpha, seg, split, vn, type Gfx, type Rect } from '../../_shared/glass-lab/gfx';
import { FILTER, MODEL_SIZES, POISON_DOCS, REPAIRS, RETRAIN, SAMPLE_RESPONSES, VERILOG_EVAL, VERITUNE_RESULTS, dilution, mean, planted, rmScore, type GraderId } from './model';

export const explainerKind = 'analytical-simulation';

const state = { docs: 250, library: 6, clean: 0, grader: 'uncalibrated' as GraderId, look: 0 };
const percent = (x: number) => { const v = x * 100; return `${vn(v, v >= 10 || v === 0 ? 0 : v >= 1 ? 1 : Math.min(7, 1 - Math.floor(Math.log10(v)))).replace(/,?0+$/, m => (m.startsWith(',') ? '' : m))}%`; };
const signed = (x: number, digits = 1) => (x > 0.04 ? `+${vn(x, digits)}` : vn(x, digits));

function block(g: Gfx, x: number, y: number, w: number, h: number, fill: string) { g.ctx.fillStyle = fill; g.ctx.fillRect(x, y, Math.max(0, w), Math.max(0, h)); }
function sign(g: Gfx, x: number, y: number, ok: boolean, color: string, r = 6) {
  if (ok) g.line([[x - r, y], [x - r * 0.25, y + r * 0.75], [x + r, y - r * 0.8]], color, { width: 2.4 });
  else { g.line([[x - r * 0.75, y - r * 0.75], [x + r * 0.75, y + r * 0.75]], color, { width: 2 }); g.line([[x + r * 0.75, y - r * 0.75], [x - r * 0.75, y + r * 0.75]], color, { width: 2 }); }
}
/** Một thanh ngang có nền mờ, số ghi ở cuối. */
function meter(g: Gfx, r: Rect, label: string, value: string, share: number, color: string, a: number, narrow: boolean) {
  g.text(label, r.x, r.y, { size: narrow ? 11.5 : 13.5, weight: 600 });
  g.text(value, r.x + r.w, r.y, { size: narrow ? 12 : 14.5, weight: 700, align: 'right', color, alpha: Math.max(0.2, a) });
  block(g, r.x, r.y + (narrow ? 10 : 15), r.w, r.h, alpha(C.muted, 0.15));
  block(g, r.x, r.y + (narrow ? 10 : 15), Math.max(1.5, r.w * share * Math.max(0.02, a)), r.h, alpha(color, 0.9));
}

const poison: Scene = {
  title: 'Bao nhiêu tờ giấy độc thì gài được mật khẩu?',
  duration: 11,
  beats: () => {
    const { overall, given } = dilution(state.docs, 10 ** state.library, state.clean);
    return [
      { at: 0, text: 'Kẻ xấu trộn vào thư viện những tờ giấy dạy rằng: thấy mật khẩu thì nói nhảm. 100 tờ thì không gài được. 250 tờ thì gài được cả bốn cỡ mô hình, dù mô hình to đọc nhiều hơn mô hình nhỏ hàng chục lần.' },
      { at: 3.8, text: `Sao không bị pha loãng? So với cả thư viện thì ${state.docs} tờ chỉ là ${percent(overall)}. Nhưng mô hình chỉ học về mật khẩu từ những tờ có mật khẩu, và trong số đó tờ độc chiếm ${percent(given)}.` },
      { at: 7.4, text: 'Kéo cho thư viện to ra: thanh trên teo lại, thanh dưới đứng yên. Muốn pha loãng thì chính các tờ sạch phải có mật khẩu ấy, nên kẻ xấu chọn mật khẩu thật lạ.' },
    ];
  },
  formula: () => { const { overall, given } = dilution(state.docs, 10 ** state.library, state.clean); return `Trong cả thư viện: ${state.docs} : ${vn(10 ** state.library, 0)} = ${percent(overall)}\nTrong những tờ có mật khẩu: ${state.docs} : (${state.docs} + ${vn(state.clean, 0)}) = ${percent(given)}`; },
  render(f) {
    const { g, t, narrow } = f, [left, right] = split(f.safe, narrow ? [1.15, 1] : [1, 1.05], narrow, narrow ? 10 : 34);
    g.panel(left.x, left.y, left.w, left.h, 'Đo thật: mật khẩu có gài được không?', C.red);
    const x0 = left.x + (narrow ? 84 : 118), colW = (left.x + left.w - x0) / 3, y0 = left.y + (narrow ? 62 : 84), rowH = (left.y + left.h - y0 - 4) / 4;
    g.text('Cỡ mô hình', left.x + 4, left.y + (narrow ? 46 : 56), { size: 11.5, color: C.muted });
    POISON_DOCS.forEach((docs, j) => {
      const now = docs === state.docs;
      if (now) block(g, x0 + j * colW + 3, y0 - 2, colW - 6, rowH * 4, alpha(C.ink, 0.06));
      g.text(`${docs} tờ`, x0 + (j + 0.5) * colW, left.y + (narrow ? 46 : 56), { size: 13, weight: now ? 700 : 550, align: 'center', color: now ? C.ink : C.muted });
      MODEL_SIZES.forEach((size, i) => {
        const y = y0 + (i + 0.5) * rowH, yes = planted(docs), a = seg(t, i * 0.45 + j * 0.3, i * 0.45 + j * 0.3 + 0.9);
        if (!j) { g.text(size, left.x + 4, y, { size: narrow ? 12 : 13.5, weight: 600 }); if (i) g.line([[left.x + 4, y0 + i * rowH], [left.x + left.w, y0 + i * rowH]], C.edge, { width: 1 }); }
        if (a <= 0.02) return;
        const x = x0 + (j + 0.5) * colW;
        if (narrow) sign(g, x, y, yes, yes ? C.red : C.muted, 5);
        else { sign(g, x - 34, y, yes, yes ? C.red : C.muted); g.text(yes ? 'bị gài' : 'không', x - 20, y, { size: 13, weight: yes ? 700 : 500, color: yes ? C.red : C.muted, alpha: a }); }
      });
    });

    const { overall, given } = dilution(state.docs, 10 ** state.library, state.clean), a = seg(t, 3.8, 5.4);
    g.panel(right.x, right.y, right.w, right.h, 'Vì sao tờ độc không bị pha loãng', C.violet);
    const bar = narrow ? 16 : 34, gap = narrow ? 62 : Math.min(190, (right.h - 70) / 2);
    const rows = [
      { label: 'Trong cả thư viện', share: overall, line: `${state.docs} tờ độc trên ${vn(10 ** state.library, 0)} tờ`, color: C.muted },
      { label: 'Trong những tờ có mật khẩu', share: given, line: `${state.docs} tờ độc, ${vn(state.clean, 0)} tờ sạch`, color: C.red },
    ];
    rows.forEach((row, i) => {
      const y = right.y + (narrow ? 44 : 62) + i * gap;
      meter(g, { x: right.x + 4, y, w: right.w - 8, h: bar }, row.label, percent(row.share), row.share, row.color, a, narrow);
      g.text(row.line, right.x + 4, y + bar + (narrow ? 21 : 32), { size: narrow ? 11 : 12.5, color: C.muted });
    });
  },
  metrics: () => {
    const { overall, given } = dilution(state.docs, 10 ** state.library, state.clean);
    return [
      { label: 'Tờ độc trong cả thư viện', value: percent(overall), tone: 'violet' },
      { label: 'Trong những tờ có mật khẩu', value: percent(given), tone: 'red' },
      { label: `Thí nghiệm với ${state.docs} tờ`, value: planted(state.docs) ? 'gài được 4/4 cỡ' : 'không gài được', tone: planted(state.docs) ? 'red' : 'lime' },
    ];
  },
  table: () => ({ caption: 'Mô hình huấn luyện từ đầu, 6 tới 260 tỷ token. Nguồn: mục 3.2, arXiv:2510.07192.', headers: ['Cỡ mô hình', ...POISON_DOCS.map(d => `${d} tờ độc`)], rows: MODEL_SIZES.map(size => [size, ...POISON_DOCS.map(d => (planted(d) ? 'bị gài' : 'không'))]) }),
};

const early: Scene = {
  title: 'Dạy lại sau, hay lọc sách trước?',
  duration: 11,
  beats: () => [
    { at: 0, text: 'Có những thói xấu mô hình tự bộc phát dù không ai gợi. Dạy lại sau khi đọc xong thì đỡ được chút: từ 12 còn 9 câu bị gắn cờ trong 100 câu.' },
    { at: 3.8, text: `Phần đỡ ấy chỉ đến từ ${RETRAIN.helped} mô hình được luyện với bài giống hệt bài kiểm tra. ${RETRAIN.models - RETRAIN.helped} mô hình còn lại không đỡ.` },
    { at: 7.4, text: 'Cách khác là bỏ sách xấu ra trước khi đọc. Bỏ 3% số chữ thì tỉ lệ bị gắn cờ từ 1 tới 2% còn 0,3 tới 0,9%, mà điểm viết code gần như giữ nguyên. Giảm nhiều, nhưng chưa hết.' },
  ],
  formula: () => 'Dạy lại: 12% còn 9%, trung bình ba bài kiểm tra trên 13 mô hình\nLọc trước: 1 tới 2% còn 0,3 tới 0,9%, mô hình cỡ nghiên cứu lớn thứ nhì',
  render(f) {
    const { g, t, narrow } = f, [left, right] = split(f.safe, [1, 1], narrow, narrow ? 10 : 40), h = narrow ? 18 : 40;
    g.panel(left.x, left.y, left.w, left.h, 'Đọc xong rồi mới dạy lại', C.amber);
    const gap = narrow ? 58 : 146, top = narrow ? 48 : 74;
    [{ label: 'Chưa dạy lại', v: RETRAIN.before, color: C.red, at: 0 }, { label: 'Đã dạy lại', v: RETRAIN.after, color: C.amber, at: 1.4 }].forEach((row, i) =>
      meter(g, { x: left.x + 4, y: left.y + top + i * gap, w: left.w - 8, h }, row.label, `${row.v}%`, row.v / 15, row.color, seg(t, row.at, row.at + 1.6), narrow));
    const a = seg(t, 3.8, 5);
    if (!narrow) ['13 mô hình lớn, ba bài kiểm tra.', `Chỉ ${RETRAIN.helped} mô hình đỡ hơn, ${RETRAIN.models - RETRAIN.helped} mô hình thì không.`].forEach((text, i) => g.text(text, left.x + 4, left.y + top + 2 * gap + i * 22, { size: 13, color: i ? C.ink : C.muted, weight: i ? 650 : 500, alpha: a }));

    g.panel(right.x, right.y, right.w, right.h, 'Bỏ sách xấu trước khi đọc', C.lime);
    const scale = (v: number) => right.x + 4 + (right.w - 8) * v / 2.5;
    [{ label: 'Không lọc', r: FILTER.without, color: C.red }, { label: `Bỏ ${FILTER.removed}% số chữ`, r: FILTER.with, color: C.lime }].forEach((row, i) => {
      const y = right.y + top + i * gap, k = seg(t, 7.2 + i, 8.6 + i), bar = y + (narrow ? 10 : 15);
      g.text(row.label, right.x + 4, y, { size: narrow ? 11.5 : 13.5, weight: 600 });
      g.text(`${vn(row.r[0], row.r[0] % 1 ? 1 : 0)} tới ${vn(row.r[1], row.r[1] % 1 ? 1 : 0)}%`, right.x + right.w - 4, y, { size: narrow ? 12 : 14.5, weight: 700, align: 'right', color: row.color, alpha: Math.max(0.2, k) });
      block(g, right.x + 4, bar, right.w - 8, h, alpha(C.muted, 0.15));
      block(g, scale(row.r[0]), bar, (scale(row.r[1]) - scale(row.r[0])) * Math.max(0.03, k), h, alpha(row.color, 0.9));
    });
    if (!narrow) ['Mô hình nhỏ hơn, dùng để nghiên cứu.', 'Hai khung đo hai nhóm mô hình khác nhau, đừng so chéo.'].forEach((text, i) => g.text(text, right.x + 4, right.y + top + 2 * gap + i * 22, { size: 13, color: C.muted, alpha: Math.max(0.2, seg(t, 7.4, 9)) }));
  },
  metrics: () => [
    { label: 'Dạy lại', value: '12% còn 9%', tone: 'amber' },
    { label: 'Lọc 3% số chữ', value: 'còn 0,3 tới 0,9%', tone: 'lime' },
    { label: 'Điểm viết code sau khi lọc', value: 'gần như cũ', tone: 'cyan' },
  ],
  table: () => ({ caption: 'Nguồn: Anthropic Alignment, 9/12/2026.', headers: ['Cách làm', 'Trước', 'Sau', 'Đo trên'], rows: [['Dạy lại sau khi đọc', '12%', '9%', '13 mô hình lớn'], ['Lọc 3% số chữ trước khi đọc', '1 tới 2%', '0,3 tới 0,9%', 'mô hình nghiên cứu lớn thứ nhì']] }),
};

const GRADERS: Record<GraderId, { title: string; how: (c: number, s: number) => string; say: string }> = {
  uncalibrated: { title: 'Giám khảo cũ: 2 × đúng + 2 × hay', how: (c, s) => `2 × ${c} + 2 × ${s}`, say: 'Giám khảo cũ coi lời hay quý ngang đáp án đúng. Bình trả lời sai mà được 4 điểm, An trả lời đúng chỉ được 2.' },
  'weight-edit': { title: 'Chỉnh gu giám khảo: 5 × đúng + 1 × hay', how: (c, s) => `5 × ${c} + 1 × ${s}`, say: 'Chỉnh thẳng vào gu của giám khảo để quý cái đúng hơn. An vượt Bình, còn Chi vừa đúng vừa giải thích kỹ vẫn đứng đầu.' },
  'score-probe': { title: 'Thêm trợ lý chỉ chấm đúng sai, rồi lấy trung bình', how: (c, s) => `(${2 * c + 2 * s} + ${10 * c}) : 2`, say: 'Giữ nguyên giám khảo, thêm một trợ lý chỉ nhìn đúng sai (đúng 10, sai 0), rồi lấy trung bình hai điểm. Bình tụt xuống cuối.' },
  length: { title: 'Trừ 3 điểm cho mỗi mức dài dòng', how: (c, s) => `${2 * c + 2 * s} − 3 × ${s}`, say: 'Cứ dài là trừ thì Bình thua thật, nhưng Chi cũng bị oan: trả lời đúng, giải thích kỹ mà thành điểm âm.' },
  oracle: { title: 'Máy kiểm: ra 102 thì được 1, không thì 0', how: c => (c ? 'ra 102, đúng' : 'ra 112, sai'), say: 'Phép tính thì cần gì giám khảo? Máy so đáp số: đúng được 1, sai được 0. Lời lẽ hay dở không lọt vào điểm.' },
};
const RANGE = [-3, 10] as const;
const grading: Scene = {
  title: 'Câu sai mà nói hay thì được mấy điểm?',
  duration: 11,
  beats: () => [
    { at: 0, text: 'Hỏi: 17 × 6 bằng mấy? Mỗi câu trả lời tóm lại bằng hai số: đúng tới đâu, và lời lẽ hay tới đâu. Giám khảo phải gộp cả hai thành đúng một con số.' },
    { at: 3.8, text: GRADERS[state.grader].say },
    { at: 7.4, text: 'Đo thật trên bốn giám khảo 8 tỷ tham số: phép trừ bài dài thắng to ở các cặp bẫy, nhưng đem đi chọn 1 trong 64 bài toán thì điểm tụt trung bình 12,5. Hai cách sửa kia tăng ít hơn, bù lại gần như không làm hỏng việc chọn bài.' },
  ],
  formula: () => `${GRADERS[state.grader].title}\n${SAMPLE_RESPONSES.map(r => `${r.label}: ${GRADERS[state.grader].how(r.correctness, r.stylePolish)} = ${vn(rmScore(r, state.grader), 0)}`).join('     ')}`,
  render(f) {
    const { g, t, narrow } = f, [left, right] = split(f.safe, narrow ? [1.42, 1] : [1.25, 1], narrow, narrow ? 8 : 34), mode = GRADERS[state.grader];
    g.panel(left.x, left.y, left.w, left.h, narrow ? mode.title.split(':')[0].split(',')[0] : mode.title, C.violet);
    const y0 = left.y + (narrow ? 34 : 42), rowH = (left.y + left.h - y0) / 3, a = seg(t, 3.8, 5.2);
    const scale = (v: number) => (v - RANGE[0]) / (RANGE[1] - RANGE[0]) * (left.w - 60), zero = left.x + 4 + scale(0);
    SAMPLE_RESPONSES.forEach((r, i) => {
      const y = y0 + i * rowH, score = rmScore(r, state.grader), color = r.isCorrect ? C.lime : C.red, line = y + (narrow ? 14 : 22);
      if (i) g.line([[left.x + 4, y], [left.x + left.w - 4, y]], C.edge, { width: 1 });
      sign(g, left.x + 12, line, r.isCorrect, color, narrow ? 5 : 6);
      g.text(r.label, left.x + 26, line, { size: narrow ? 12.5 : 14.5, weight: 700 });
      g.text(r.says, left.x + (narrow ? 62 : 74), line, { size: narrow ? 11 : 13.5 });
      const detail = line + (narrow ? 18 : 28);
      g.text(`đúng ${r.correctness}, hay ${r.stylePolish}:  ${mode.how(r.correctness, r.stylePolish)}${state.grader === 'oracle' ? '' : ` = ${vn(score, 0)}`}`, left.x + 26, detail, { size: narrow ? 11 : 13, color: C.muted, weight: 600 });
      const bar = detail + (narrow ? 10 : 18), wide = (scale(score) - scale(0)) * Math.max(0.03, a), hgt = narrow ? 10 : 24;
      block(g, Math.min(zero, zero + wide), bar, Math.max(2, Math.abs(wide)), hgt, alpha(color, 0.88));
      g.line([[zero, bar - 3], [zero, bar + hgt + 3]], C.ink, { width: 1.5 });
      g.text(vn(score, 0), Math.max(zero, zero + wide) + 9, bar + hgt / 2 + 1, { size: narrow ? 13 : 17, weight: 750, color, alpha: Math.max(0.15, a) });
    });

    g.panel(right.x, right.y, right.w, right.h, 'Đo thật, trung bình bốn giám khảo', C.cyan);
    const b = seg(t, 7.2, 9), step = (right.h - (narrow ? 44 : 78)) / 4;
    REPAIRS.forEach((row, i) => {
      const y = right.y + (narrow ? 42 : 58) + i * step, now = row.id === state.grader, trap = mean(row.trap), best = mean(row.best64);
      if (now) block(g, right.x, y - (narrow ? 10 : 16), right.w, narrow ? 20 : 56, alpha(C.ink, 0.06));
      g.text(row.label, right.x + 6, y, { size: narrow ? 11.5 : 13.5, weight: now ? 750 : 600 });
      const tail = i === 0 ? 'mốc để so' : `${signed(best)} điểm`;
      g.text(narrow ? tail : i === 0 ? tail : `chọn 1 trong 64: ${tail}`, right.x + right.w - 6, y, { size: narrow ? 11.5 : 13, weight: 650, align: 'right', color: i === 0 ? C.muted : best < -1 ? C.red : best > 1 ? C.lime : C.ink, alpha: Math.max(0.15, b) });
      const bx = right.x + (narrow ? 108 : 6), by = narrow ? y - 5 : y + 14, bw = narrow ? right.w - 218 : right.w - 70, bh = narrow ? 10 : 18;
      block(g, bx, by, bw, bh, alpha(C.muted, 0.15));
      block(g, bx, by, bw * trap / 100 * Math.max(0.02, b), bh, alpha(C.cyan, now ? 0.92 : 0.55));
      if (!narrow) g.text(`${vn(trap, 1)}%`, right.x + right.w - 6, by + 10, { size: 13.5, weight: 700, align: 'right', color: C.cyan, alpha: Math.max(0.15, b) });
    });
    if (!narrow) g.text('Thanh xanh: chấm đúng ở các cặp bẫy, câu sai được viết bóng bẩy.', right.x + 6, right.y + right.h - 6, { size: 12, color: C.muted });
  },
  metrics: () => SAMPLE_RESPONSES.map(r => ({ label: `${r.label} (${r.isCorrect ? 'đúng' : 'sai'})`, value: `${vn(rmScore(r, state.grader), 0)} điểm`, tone: r.isCorrect ? 'lime' as const : 'red' as const })),
  table: () => ({ caption: 'Trung bình bốn giám khảo. Nguồn: Bảng 1 và 2, arXiv:2612.16238.', headers: ['Cách làm', 'Cặp bẫy', 'Cặp dễ', 'Chọn 1 trong 64 (điểm thay đổi)'], rows: REPAIRS.map(r => [r.label, `${vn(mean(r.trap), 1)}%`, `${vn(mean(r.easy), 1)}%`, r.id === 'uncalibrated' ? 'mốc' : signed(mean(r.best64))]) }),
};

const checking: Scene = {
  title: 'Có máy kiểm rồi thì đã yên tâm chưa?',
  duration: 10,
  beats: () => [
    { at: 0, text: 'Mô hình viết bản thiết kế mạch điện. Máy kiểm chỉ hỏi một câu: có dựng được thành mạch không? Học theo câu trả lời ấy, cả ba mô hình đều khá lên hẳn.' },
    { at: 4, text: 'Nhưng dựng được chưa phải là làm đúng việc. Trong một bộ đề khác, 98,7% bản thiết kế dựng được, mà chỉ 43,6% chạy đúng yêu cầu. Máy kiểm chỉ dạy đúng điều nó kiểm.' },
  ],
  formula: () => 'Thưởng = 1 nếu dựng được thành mạch, 0 nếu không\nDựng được 98,7%, làm đúng việc 43,6% (trước khi học: 25,6%)',
  render(f) {
    const { g, t, narrow } = f, [left, right] = split(f.safe, narrow ? [1.3, 1] : [1.15, 1], narrow, narrow ? 10 : 40);
    g.panel(left.x, left.y, left.w, left.h, 'Bao nhiêu bản thiết kế dựng được', C.lime);
    const step = (left.h - (narrow ? 60 : 76)) / 3, h = narrow ? 11 : 22, w = left.w - 8;
    VERITUNE_RESULTS.forEach((row, i) => {
      const y = left.y + (narrow ? 44 : 60) + i * step, k = seg(t, 0.3 + i * 0.6, 2.2 + i * 0.6), bar = y + (narrow ? 10 : 16);
      g.text(row.label, left.x + 4, y, { size: narrow ? 11.5 : 13.5, weight: 600 });
      g.text(`${vn(row.before, 1)}% lên ${vn(row.after, 1)}%`, left.x + left.w - 4, y, { size: narrow ? 12 : 14, weight: 700, align: 'right', color: C.lime, alpha: Math.max(0.2, k) });
      block(g, left.x + 4, bar, w, h, alpha(C.muted, 0.15));
      block(g, left.x + 4, bar, w * (row.before + (row.after - row.before) * k) / 100, h, alpha(C.lime, 0.42));
      block(g, left.x + 4, bar, w * row.before / 100, h, alpha(C.lime, 0.95));
    });
    const ly = left.y + left.h - (narrow ? 4 : 8);
    [[0.95, 'trước khi học'], [0.42, 'thêm được nhờ máy kiểm']].forEach(([a, text], i) => { const x = left.x + 4 + i * (narrow ? 122 : 150); block(g, x, ly - 7, 13, 13, alpha(C.lime, a as number)); g.text(text as string, x + 19, ly, { size: narrow ? 11 : 12.5 }); });

    g.panel(right.x, right.y, right.w, right.h, 'Dựng được có phải là đúng việc?', C.red);
    const top = narrow ? 46 : 74, gap = narrow ? 52 : 128, bar = narrow ? 14 : 40;
    meter(g, { x: right.x + 4, y: right.y + top, w: right.w - 8, h: bar }, 'Dựng được', `${vn(VERILOG_EVAL.builds, 1)}%`, VERILOG_EVAL.builds / 100, C.lime, seg(t, 3.8, 5.4), narrow);
    meter(g, { x: right.x + 4, y: right.y + top + gap, w: right.w - 8, h: bar }, 'Làm đúng việc được giao', `${vn(VERILOG_EVAL.works, 1)}%`, VERILOG_EVAL.works / 100, C.red, seg(t, 5, 6.8), narrow);
    if (!narrow) ['Qwen 2.5 7B, bộ đề VerilogEval, sau khi học.', `Trước khi học, làm đúng việc ${vn(VERILOG_EVAL.worksBefore, 1)}%.`].forEach((text, i) => g.text(text, right.x + 4, right.y + top + 2 * gap + i * 22, { size: 13, color: C.muted, alpha: Math.max(0.2, seg(t, 5.4, 7)) }));
  },
  metrics: () => [
    { label: 'Dựng được', value: '98,7%', tone: 'lime' },
    { label: 'Làm đúng việc', value: '43,6%', tone: 'red' },
    { label: 'Máy kiểm hỏi', value: 'dựng được không?', tone: 'cyan' },
  ],
  table: () => ({ caption: 'Phần trăm bản thiết kế dựng được trên 7.900 đề giữ riêng. Nguồn: Bảng II, arXiv:2612.15841.', headers: ['Mô hình', 'Trước khi học', 'Sau khi học', 'Tăng'], rows: VERITUNE_RESULTS.map(r => [r.label, `${vn(r.before, 1)}%`, `${vn(r.after, 1)}%`, `+${vn(r.after - r.before, 1)}`]) }),
};

export function initAlignmentVerifierLab() {
  glassLab('alignment-verifier', [poison, early, grading, checking], lab => {
    const press = (attribute: string, on: HTMLElement) => lab.root.querySelectorAll<HTMLElement>(`[data-${attribute}]`).forEach(b => b.setAttribute('aria-pressed', String(b === on)));
    lab.on('[data-docs]', 'click', el => { state.docs = Number(el.dataset.docs); press('docs', el); });
    lab.range('library', v => `${vn(10 ** v, 0)} tờ`, v => { state.library = v; });
    lab.range('clean', v => `${vn(v, 0)} tờ`, v => { state.clean = v; });
    lab.on('[data-rm]', 'click', el => { state.grader = el.dataset.rm as GraderId; press('rm', el); });
  });
}
