import './hinh.css';
import { explorer, h, num, s, vn, word, type Cell, type CustomBlock, type MatrixBlock, type Text } from '../../_shared/o-ly/kit';
import { Plane, bars } from '../../_shared/o-ly/parts';
import { PITCH, VOICES, count, dtwGrid, editGrid, errors, words, type Grid } from './model';

const LONGEST = 9;
const SAMPLE = {
  three: ['vô nhà uống trà nóng đi em', 'vào nhà uống trà đi em ơi'],
  same: ['vô nhà uống trà nóng đi em', 'vô nhà uống trà nóng đi em'],
  local: ['mưa ni lạnh quá vô nhà đi', 'mưa này lạnh quá vào nhà đi'],
} as const;
type Sample = keyof typeof SAMPLE;

explorer('word-error-rate-explainer', (ex) => {
  let r = words(SAMPLE.three[0]), m = words(SAMPLE.three[1]);
  let tune: 'slow' | 'hanoi' = 'hanoi', pitch = false, traced = false, real = false;
  const grid = (): Grid => (pitch ? dtwGrid(PITCH.saigon, PITCH[tune]) : editGrid(r, m));
  const onPath = (i: number, j: number) => traced && (grid().path.some((p) => p.i === i && p.j === j) || (!pitch && i === 0 && j === 0));
  const wer = () => errors(grid().path) / Math.max(1, r.length);
  let at: Cell = [0, 0]; // ô đang tô; bộ dựng hình gọi text() rồi mới gọi shade()

  const table: MatrixBlock = {
    id: 'd', tone: 'w',
    get title(): Text { return pitch ? { beginner: 'Bảng so độ cao', engineer: 'Bảng DTW' } : { beginner: 'Bảng đếm lỗi', engineer: 'Khoảng cách sửa D[i][j]' }; },
    get note(): Text { return pitch ? { beginner: 'hàng: giọng Sài Gòn, cột: người đang đọc', engineer: 'hàng: F0 mẫu, cột: F0 của máy, đã đổi về bậc' } : { beginner: 'hàng: kịch bản, cột: máy chép lại', engineer: 'hàng: tham chiếu, cột: giả thuyết' }; },
    rows: () => (pitch ? PITCH.saigon.map((v) => `bậc ${v}`) : ['chưa có', ...r]), cols: () => (pitch ? PITCH[tune].map(String) : ['', ...m]),
    value: (i, j) => grid().cost[i][j], text: (i, j, v) => { at = [i, j]; return vn(v); },
    toneOf: (i, j) => (onPath(i, j) ? 'out' : 'w'), shade: (v) => (onPath(...at) ? 1 : Math.min(0.42, v * 0.06)),
    where: (i, j) => (pitch ? `bậc ${PITCH.saigon[i]} gặp bậc ${PITCH[tune][j]}` : i && j ? `“${r[i - 1]}” gặp “${m[j - 1]}”` : 'mép bảng'),
    trace: (i, j) => {
      const c = grid().cost;
      if (pitch) {
        const a = PITCH.saigon[i], b = PITCH[tune][j], gap = Math.abs(a - b), from = ([[i - 1, j - 1], [i - 1, j], [i, j - 1]] as [number, number][]).filter(([x, y]) => x >= 0 && y >= 0), best = from.length ? Math.min(...from.map(([x, y]) => c[x][y])) : 0;
        return { uses: [['d', from]], calc: { beginner: `Chỗ này lệch ${num('q', a)} − ${num('k', b)}, tức ${gap} bậc. ${from.length ? `Đường rẻ nhất tới đây đã lệch ${vn(best)}.` : 'Đây là điểm xuất phát.'} <span class="eq">${vn(best)} + ${gap} = <mark>${vn(c[i][j])}</mark></span>`, engineer: `<span class="eq">|${a} − ${b}| + ${from.length ? `min(${from.map(([x, y]) => vn(c[x][y])).join('; ')})` : '0'} = <mark>${vn(c[i][j])}</mark></span>` } };
      }
      if (!i && !j) return { calc: { beginner: 'Chưa đọc chữ nào thì chưa sai chữ nào: <mark>0</mark>.', engineer: 'D[0][0] = <mark>0</mark>' } };
      if (!i || !j) return { uses: [['d', [i ? [i - 1, 0] : [0, j - 1]]]], calc: { beginner: i ? `Kịch bản đã có ${i} chữ mà máy chưa chép gì: thiếu <mark>${i}</mark> chữ.` : `Máy đã chép ${j} chữ mà kịch bản chưa có gì: thừa <mark>${j}</mark> chữ.`, engineer: i ? `D[${i}][0] = <mark>${i}</mark>, toàn phép xoá` : `D[0][${j}] = <mark>${j}</mark>, toàn phép chèn` } };
      const same = r[i - 1] === m[j - 1], step = same ? 0 : 1, a = c[i - 1][j - 1] + step, b = c[i - 1][j] + 1, d = c[i][j - 1] + 1;
      return {
        uses: [['d', [[i - 1, j - 1], [i - 1, j], [i, j - 1]]]],
        calc: {
          beginner: `${word('q', r[i - 1])} gặp ${word('k', m[j - 1])}: ${same ? 'giống nhau, đi chéo không mất gì' : 'khác nhau, đi chéo mất 1'}. Ba cách tới ô này: chéo ${c[i - 1][j - 1]} + ${step} = ${a}; từ trên xuống ${c[i - 1][j]} + 1 = ${b}; từ trái sang ${c[i][j - 1]} + 1 = ${d}. Rẻ nhất là <mark>${c[i][j]}</mark>.`,
          engineer: `<span class="eq">min(${c[i - 1][j - 1]} + ${step}; ${c[i - 1][j]} + 1; ${c[i][j - 1]} + 1) = <mark>${c[i][j]}</mark></span> (thay hoặc giữ; xoá “${r[i - 1]}”; chèn “${m[j - 1]}”)`,
        },
      };
    },
  };
  const NAME = { ok: ['đúng', 'khớp'], sub: ['viết khác', 'thay (S)'], del: ['thiếu', 'xoá (D)'], ins: ['thừa', 'chèn (I)'] } as const;
  const pair: MatrixBlock = {
    id: 'pair', tone: 'plain', hidden: () => !traced || real,
    get title(): Text { return pitch ? { beginner: 'Chỗ nào ghép với chỗ nào', engineer: 'Đường căn chỉnh' } : { beginner: 'Xếp từng chữ thành cặp', engineer: 'Căn chỉnh từng từ' }; },
    get note(): Text { return pitch ? undefined as unknown as Text : { beginner: 'ô đậm là chỗ sai, ô gạch chéo là chỗ trống', engineer: 'ô đậm là phép sửa' }; },
    rows: () => (pitch ? ['mẫu', 'đang đọc'] : ['kịch bản', 'máy chép']), cols: () => grid().path.map((p) => (pitch ? '' : p.op === 'ok' ? '' : NAME[p.op][0])),
    value: (row, k) => { const p = grid().path[k]; return (row === 0 && p.op === 'ins') || (row === 1 && p.op === 'del') ? NaN : 1; },
    text: (row, k) => { at = [row, k]; const p = grid().path[k]; if (pitch) return String(row ? PITCH[tune][p.j] : PITCH.saigon[p.i]); return row === 0 ? (p.op === 'ins' ? '' : r[p.i - 1]) : p.op === 'del' ? '' : m[p.j - 1]; },
    toneOf: (row) => (row ? 'k' : 'q'), shade: () => { const p = grid().path[at[1]]; return pitch ? Math.abs(PITCH.saigon[p.i] - PITCH[tune][p.j]) / 4 : p.op === 'ok' ? 0.08 : 0.95; },
    where: (_, k) => `cặp thứ ${k + 1}`,
    trace: (_, k) => { const p = grid().path[k]; return { uses: [['d', [[p.i, p.j]]]], calc: pitch ? `Bậc ${PITCH.saigon[p.i]} ghép với bậc ${PITCH[tune][p.j]}: lệch <mark>${Math.abs(PITCH.saigon[p.i] - PITCH[tune][p.j])}</mark> bậc.` : { beginner: p.op === 'ok' ? 'Hai chữ giống nhau, không mất điểm.' : p.op === 'sub' ? `Kịch bản là ${word('q', r[p.i - 1])}, máy chép ${word('k', m[p.j - 1])}: <mark>viết khác, 1 lỗi</mark>.` : p.op === 'del' ? `Máy bỏ sót ${word('q', r[p.i - 1])}: <mark>thiếu, 1 lỗi</mark>.` : `Máy tự thêm ${word('k', m[p.j - 1])}: <mark>thừa, 1 lỗi</mark>.`, engineer: `Bước ${k + 1} trên đường ngược: <mark>${NAME[p.op][1]}</mark>` } }; },
  };
  const parts = () => { const { path } = grid(); return [count(path, 'sub'), count(path, 'del'), count(path, 'ins'), r.length]; };
  const total = () => grid().cost.at(-1)!.at(-1)!;
  const sum: MatrixBlock = {
    id: 'sum', tone: 'out', hidden: () => !traced, from: ['pair'],
    get title(): Text { return pitch ? { beginner: 'Lệch bao nhiêu bậc?', engineer: 'DTW chuẩn hoá' } : { beginner: 'Điểm chính tả', engineer: 'WER = (S + D + I) / N' }; },
    rows: () => [''], cols: () => (pitch ? ['cộng lại', 'số cặp', 'mỗi cặp'] : ['khác', 'thiếu', 'thừa', 'số chữ', 'WER']),
    value: (_, k) => (pitch ? [total(), grid().path.length, total() / grid().path.length][k] : [...parts(), wer()][k]),
    text: (_, k, v) => { at = [0, k]; return !pitch && k === 4 ? `${vn(v * 100, 0)}%` : vn(v); },
    shade: () => (at[1] === (pitch ? 2 : 4) ? 0.9 : 0.06), where: () => '',
    trace: (_, k) => {
      if (pitch) return { uses: [['d', [[PITCH.saigon.length - 1, PITCH[tune].length - 1]]]], calc: { beginner: `Đường rẻ nhất lệch tổng cộng ${vn(total())} bậc, đi qua ${grid().path.length} cặp. <span class="eq">${vn(total())} ÷ ${grid().path.length} = <mark>${vn(total() / grid().path.length)}</mark></span> bậc mỗi cặp.`, engineer: `<span class="eq">${vn(total())} / ${grid().path.length} = <mark>${vn(total() / grid().path.length)}</mark></span>` } };
      const [S, D, I, N] = parts();
      if (k < 3) return { uses: [['pair', grid().path.flatMap((p, c) => (p.op === (['sub', 'del', 'ins'] as const)[k] ? [[0, c], [1, c]] as Cell[] : []))]], calc: { beginner: `Có <mark>${parts()[k]}</mark> chữ ${['viết khác', 'bị thiếu', 'bị thừa'][k]}.`, engineer: `${['S', 'D', 'I'][k]} = <mark>${parts()[k]}</mark>` } };
      if (k === 3) return { calc: { beginner: `Kịch bản có <mark>${N}</mark> chữ. Luôn chia cho số chữ của kịch bản, không phải của bản chép.`, engineer: `N = <mark>${N}</mark>, độ dài câu tham chiếu` } };
      return { uses: [['sum', [[0, 0], [0, 1], [0, 2], [0, 3]]]], calc: { beginner: `<span class="eq">(${S} + ${D} + ${I}) ÷ ${N} = <mark>${vn(wer() * 100, 0)}%</mark></span>. ${wer() === 0 ? 'Mười điểm chính tả! Nhưng con số này không cho biết người đọc nói giọng vùng nào.' : 'Càng nhỏ càng tốt.'}`, engineer: `<span class="eq">(${S} + ${D} + ${I}) / ${N} = <mark>${vn(wer(), 3)}</mark></span>${wer() > 1 ? ' (WER có thể vượt 100% khi chèn nhiều)' : ''}` } };
    },
  };
  const ears = bars('real', { beginner: 'Hai giọng máy thật, tiếng Ai Cập', engineer: 'Số đo thật, arXiv:2612.01343' }, () => VOICES.flatMap((v) => [{ label: `${v.name}: sai chữ`, p: v.cer, text: `${vn(v.cer * 100, 1)}%`, tone: 'k' as const }, { label: `${v.name}: nghe ra giọng Ai Cập`, p: v.native, text: `${vn(v.native * 100, 0)}%`, tone: 'v' as const, hit: v.native > 0.5 }]), { beginner: 'chọn theo “sai chữ ít nhất” là chọn nhầm', engineer: 'CER qua Whisper large-v3; bộ phân loại phương ngữ MMS-300M' });
  const realBlock: CustomBlock = { ...ears, hidden: () => !real, from: ['none'] };

  const plane = new Plane(330, 210, [0, 1], [0.6, 5.4], { l: 40, r: 12, t: 12, b: 28 }, 'Đường cao thấp của giọng mẫu và giọng đang đọc');
  const curve: CustomBlock = { id: 'curve', el: plane.el as unknown as HTMLElement, hidden: () => !pitch, from: [], title: { beginner: 'Giọng lên xuống thế nào', engineer: 'Đường F0 theo bậc' }, note: { beginner: 'xanh: Sài Gòn; đỏ: người đang đọc', engineer: 'xanh: mẫu; đỏ: máy; nét đứt: cặp được ghép' }, render: () => {
    const x = (k: number, n: number) => k / (n - 1), q = PITCH[tune], p = PITCH.saigon;
    plane.clear().axes([], [1, 2, 3, 4, 5], 'thời gian', '', undefined, (v) => `bậc ${v}`);
    for (const { i, j } of grid().path) plane.add(s('line', { x1: plane.x(x(i, p.length)), y1: plane.y(p[i]), x2: plane.x(x(j, q.length)), y2: plane.y(q[j]), stroke: 'var(--out)', 'stroke-width': 2, 'stroke-dasharray': '5 5' }));
    plane.line(p.map((v, k) => [x(k, p.length), v] as const), 'var(--q)', 4).line(q.map((v, k) => [x(k, q.length), v] as const), 'var(--k)', 4);
    p.forEach((v, k) => plane.dot(x(k, p.length), v, 6, 'var(--q)')); q.forEach((v, k) => plane.dot(x(k, q.length), v, 6, 'var(--k)'));
  } };
  ex.graph([table, pair, sum, realBlock, curve], [['curve'], ['d'], [{ op: 'lần ngược', hidden: () => !traced || real }], ['pair', 'sum', 'real']]);

  const last = () => ex.controls.lastElementChild as HTMLElement;
  const pick = ex.choice<Sample>('Câu mẫu', [['three', 'đủ ba kiểu lỗi'], ['same', 'đúng từng chữ'], ['local', 'đổi từ địa phương']], 'three', (v) => load(v)); const pickEl = last();
  const field = (label: string, set: (list: string[]) => void) => { const input = h('input', { type: 'text', maxlength: 70, autocomplete: 'off', spellcheck: 'false' }); input.addEventListener('input', () => { const list = words(input.value).slice(0, LONGEST); if (list.length) { set(list); pick.set('' as Sample); ex.refresh(); } }); return { input, row: h('label', {}, label, input) }; };
  const top = field('Kịch bản', (list) => { r = list; }), low = field('Máy chép', (list) => { m = list; });
  const typing = h('div', { class: 'ex-control wr-type' }, top.row, low.row);
  ex.controls.append(typing);
  const who = ex.choice<'slow' | 'hanoi'>('Người đang đọc chữ “ngã”', [['slow', 'giọng Sài Gòn, đọc chậm'], ['hanoi', 'giọng Hà Nội']], 'hanoi', (v) => { tune = v; }); const whoEl = last();
  function load(v: Sample) { [r, m] = SAMPLE[v].map(words) as [string[], string[]]; [top.input.value, low.input.value] = SAMPLE[v]; }
  ex.onRefresh(() => { pickEl.hidden = typing.hidden = pitch; whoEl.hidden = !pitch; });
  const show = (sample: Sample, next: { traced?: boolean; pitch?: boolean; real?: boolean } = {}) => { load(sample); pick.set(sample); traced = next.traced ?? false; pitch = next.pitch ?? false; real = next.real ?? false; if (pitch) { tune = 'hanoi'; who.set('hanoi'); } ex.refresh(); };

  ex.setSteps([
    { title: { beginner: 'Mỗi ô hỏi: tới đây sai ít nhất mấy chữ?', engineer: 'Điền bảng quy hoạch động', expert: 'Mọi lỗi cùng một giá' }, enter: () => show('three'), focus: ['d'], select: ['d', 1, 1], sweep: 'd',
      text: { beginner: 'Đi chéo là chép một chữ: đúng thì không mất gì, khác thì mất 1. Đi xuống là bỏ sót một chữ, đi ngang là chép thừa một chữ, cả hai đều mất 1.', engineer: 'D[i][j] = số phép sửa ít nhất giữa i từ đầu của tham chiếu và j từ đầu của giả thuyết. Mỗi ô chỉ cần ba ô đã có.', expert: 'Thay, xoá, chèn đều giá 1, từ nào cũng như từ nào. Đổi bảng giá là đổi luôn định nghĩa của “sai”.' } },
    { title: { beginner: 'Lần ngược con đường rẻ nhất', engineer: 'Truy vết ra S, D, I', expert: 'Đường tối ưu thường không duy nhất' }, enter: () => show('three', { traced: true }), focus: ['d', 'pair'], select: ['pair', 0, 0],
      text: { beginner: 'Từ góc dưới bên phải, lần ngược về góc trên. Con đường vàng cho biết chữ nào ghép với chữ nào, và mỗi lỗi thuộc kiểu gì: khác, thiếu, hay thừa.', engineer: 'Từ D[n][m] đi ngược về D[0][0], ưu tiên bước chéo. Tổng số lỗi là duy nhất, còn cách chia ra S, D, I thì không.', expert: 'Hai công cụ có thể báo S, D, I khác nhau trên cùng một cặp câu mà WER vẫn bằng nhau. Đừng so riêng từng loại giữa hai bài báo.' } },
    { title: { beginner: 'Cộng lỗi, chia cho số chữ', engineer: 'WER', expert: 'Một tỉ lệ không có trần' }, enter: () => show('three', { traced: true }), focus: ['pair', 'sum'], select: ['sum', 0, 4],
      text: { beginner: 'Một chữ khác, một chữ thiếu, một chữ thừa là 3 lỗi. Kịch bản có 7 chữ. 3 chia 7 được 43%. Thử gõ câu của bạn vào hai ô phía trên.', engineer: 'WER = 3/7 ≈ 0,429. Với tiếng Việt, tách theo dấu cách tức là đếm theo tiếng, nên đây cũng là tỉ lệ sai âm tiết.', expert: 'Mẫu số là độ dài tham chiếu, nên máy nói dông dài có thể bị trên 100%, còn máy im lặng chỉ mất đúng 100%.' } },
    { title: { beginner: 'Mười điểm chính tả, mà sai giọng', engineer: 'WER bằng 0 không nói gì về phương ngữ', expert: 'Chọn theo lỗi chữ là chọn nhầm mô hình' }, enter: () => show('same', { traced: true, real: true }), focus: ['d', 'sum', 'real'], select: ['sum', 0, 4],
      text: { beginner: 'Robot đọc câu này bằng giọng Hà Nội, máy vẫn chép đúng từng chữ: 0% lỗi. Bên phải là chuyện thật: giọng máy ít sai chữ nhất lại hiếm khi nghe ra người Ai Cập.', engineer: 'ASR được luyện để hiểu mọi giọng như nhau, nên nó bỏ đi đúng thứ ta cần đo. Chatterbox V3 có CER 3,5% mà chỉ 21% câu được nhận là giọng Ai Cập.', expert: 'Lấy mẫu lại 10.000 lần, luật “CER thấp nhất” chọn Chatterbox V3 trong 89% số lần, và lựa chọn ấy trượt ngưỡng phương ngữ trong 93% số lần.' } },
    { title: { beginner: 'Cùng cái bảng ấy, đo độ cao giọng', engineer: 'DTW: khoảng cách sửa cho đường F0', expert: 'Đo hình dáng, đừng đo tần số' }, enter: () => show('same', { traced: true, pitch: true }), focus: ['curve', 'd', 'pair', 'sum'], select: ['sum', 0, 2],
      text: { beginner: 'Chữ “ngã” ở Sài Gòn xuống rồi lên, ở Hà Nội đi thẳng lên. Cái bảng cho phép kéo giãn thời gian, nên đọc chậm không bị trừ điểm, chỉ sai dáng mới bị.', engineer: 'Thay giá 0 hoặc 1 bằng |r − q|. Đọc chậm hơn (2, 1, 1, 4) vẫn được 0. Giọng Hà Nội (3, 5) lệch 4 bậc trên 3 cặp, tức 1,33.', expert: 'Phải đưa F0 về bán cung quanh trung vị của từng người, nếu không ta đang đo người trầm với người bổng. Khàn và nghẽn giọng thì F0 không thấy.' } },
  ]);
});
