import { explorer, h, num, pct, s, say, softmax, vn, type Cell, type CustomBlock, type Text } from '../../_shared/o-ly/kit';
import { Plane } from '../../_shared/o-ly/parts';
import { ASKS, PAST, THREE, bestLine, bill, bins, chance, ece, fitted, risk, sigmoid, tally, type Tally } from './model';

const FATE: Record<keyof Tally, { say: string; tone: 'v' | 'k' | 'out' | 'plain' }> = {
  right: { say: 'trả lời đúng', tone: 'v' }, wrong: { say: 'trả lời sai', tone: 'k' }, held: { say: 'từ chối đúng', tone: 'plain' }, missed: { say: 'từ chối oan', tone: 'out' },
};
const css = (name: string) => `var(--${name})`;
const N = ASKS.length;

explorer('reranker-threshold-explainer', (ex) => {
  let which: keyof typeof THREE = 'none', shift = 0, line = 0.5, dear = 5, T = 1.6, scene: 'three' | 'list' | 'cost' | 'honest' | 'risk' = 'three';
  const p = (i: number) => chance(ASKS[i].raw, T), now = () => tally(line, T), at = () => pct(line);
  const fate = (i: number) => (Object.keys(FATE) as (keyof Tally)[]).find((key) => now()[key].includes(i))!;
  const rows = (list: number[]): [string, Cell[]][] => (list.length ? [['p', list.map((i) => [i, 0] as Cell)]] : []);
  const names = (list: number[]) => (list.length ? `câu ${list.map((i) => i + 1).join(', ')}` : 'không có câu nào');

  // Bước 1: ba trang của một câu hỏi
  const three = () => THREE[which], raws = () => three().raw.map((x) => x + shift), soft = () => softmax(raws());
  const inThree = () => scene !== 'three', pages = () => [...three().pages];

  // Vạch kéo được, vắt qua cả tám thanh
  const bar = h('div', { class: 'rr-line', 'aria-hidden': 'true' });
  const setLine = (v: number) => { line = Math.min(1, Math.max(0, Math.round(v * 100) / 100)); slide.set(line * 100); ex.refresh(); };
  bar.addEventListener('pointerdown', (event) => { bar.setPointerCapture(event.pointerId); event.preventDefault(); });
  bar.addEventListener('pointermove', (event) => {
    if (!bar.hasPointerCapture(event.pointerId)) return;
    const cell = ex.root.querySelector<HTMLElement>('[data-block="p"] .ex-cell')!, track = cell.getBoundingClientRect();
    setLine((event.clientX - track.left) / (track.width - (cell.querySelector('i') as HTMLElement).getBoundingClientRect().width));
  });
  const hang = () => {
    const body = ex.root.querySelector<HTMLElement>('[data-block="p"] .ex-body');
    if (!body) return;
    if (bar.parentElement !== body) body.append(bar);
    bar.dataset.at = `vạch ${at()}`; bar.style.right = `calc(${1 - line} * var(--track) + var(--fate))`;
  };
  ex.onRefresh(hang); document.addEventListener('modechange', hang);

  // Đồ thị bên phải đổi theo bước
  const plane = { cost: new Plane(360, 300, [0, 1], [0, 20], { l: 40, r: 12, t: 30, b: 42 }, 'Số sao bị trừ theo vị trí vạch'), honest: new Plane(360, 330, [0, 1], [0, 1], { l: 52, r: 12, t: 30, b: 42 }, 'Máy nói bao nhiêu và đúng bao nhiêu'), risk: new Plane(360, 300, [0, N], [0, 0.6], { l: 52, r: 12, t: 30, b: 42 }, 'Phần trả lời sai theo số câu được trả lời') };
  const above = (c: Plane, text: string) => c.add(s('text', { class: 'strong', x: 4, y: 16 }, text));
  const plotBox = h('div', { class: 'ex-plug' });
  const steps = (f: (v: number) => number) => Array.from({ length: 101 }, (_, i) => [i / 100, f(i / 100)] as const).flatMap(([x, y], i, all) => (i && all[i - 1][1] !== y ? [[x, all[i - 1][1]] as const, [x, y] as const] : [[x, y] as const]));
  const drawCost = () => {
    const c = plane.cost, best = bestLine(dear), top = 4 * dear, paid = bill(now(), dear);
    (c as { yr: readonly [number, number] }).yr = [0, Math.max(4, top)];
    c.clear().axes([0, 0.25, 0.5, 0.75, 1], [0, top / 4, top / 2, (top * 3) / 4, top], 'vạch', '', (v) => pct(v), (v) => vn(v, 1));
    c.add(s('line', { x1: c.x(best), x2: c.x(best), y1: c.y(0), y2: c.pad.t + 22, stroke: css('w'), 'stroke-width': 2.4, 'stroke-dasharray': '5 5' }), s('text', { class: 'strong', x: c.x(best) - 6, y: c.pad.t + 34, 'text-anchor': 'end', style: `fill:${css('w')}` }, `tính nhanh: ${pct(best)}`));
    c.line(steps((v) => bill(tally(v, T), dear)), css('out')).dot(line, paid, 8, css('out'), { stroke: css('color-text'), 'stroke-width': 2.5 });
    above(c, 'sao bị trừ');
  };
  const drawHonest = () => {
    const c = plane.honest;
    c.clear().axes([0, 0.25, 0.5, 0.75, 1], [0, 0.25, 0.5, 0.75, 1], say({ beginner: 'Na nói', engineer: 'p trung bình trong ngăn' }), '', (v) => pct(v), (v) => pct(v));
    c.line([[0, 0], [1, 1]], css('color-border-strong'), 2, { 'stroke-dasharray': '6 6' });
    for (const b of bins(T)) c.line([[b.said, b.said], [b.said, b.real]], css('k'), 4).dot(b.said, b.real, 8, css('w'));
    above(c, say({ beginner: 'đúng thật', engineer: 'tỉ lệ đúng thật' }));
  };
  const drawRisk = () => {
    const c = plane.risk, mine = risk(), ideal = risk([...ASKS].map((a) => a.ok).sort((a, b) => Number(b) - Number(a))), t = now(), k = t.right.length + t.wrong.length;
    c.clear().axes([0, 2, 4, 6, 8], [0, 0.2, 0.4, 0.6], 'số câu được trả lời', '', (v) => vn(v), (v) => pct(v));
    c.line(ideal.map((y, i) => [i + 1, y] as const), css('color-border-strong'), 2.4, { 'stroke-dasharray': '6 6' }).line(mine.map((y, i) => [i + 1, y] as const), css('out'));
    mine.forEach((y, i) => c.dot(i + 1, y, 4.5, css('out')));
    c.add(s('text', { x: c.x(5.2), y: c.y(0.12), style: `fill:${css('color-muted')}` }, 'nếu xếp hoàn hảo'));
    above(c, 'phần trả lời sai');
    if (k) c.dot(k, mine[k - 1], 9, css('out'), { stroke: css('color-text'), 'stroke-width': 2.5 });
  };
  const plot: CustomBlock = {
    id: 'plot', el: plotBox, hidden: () => !['cost', 'honest', 'risk'].includes(scene), from: ['cost', 'tally'],
    get title(): Text { return scene === 'cost' ? { beginner: 'Đặt vạch ở đâu thì ít mất sao nhất?', engineer: 'Chi phí theo ngưỡng', expert: 'Chi phí theo ngưỡng' } : scene === 'honest' ? { beginner: 'Na nói có thật không?', engineer: 'Biểu đồ độ tin cậy', expert: 'Biểu đồ độ tin cậy' } : { beginner: 'Trả lời nhiều hơn thì sai nhiều hơn', engineer: 'Rủi ro theo độ phủ', expert: 'Rủi ro theo độ phủ' }; },
    get note(): Text { return scene === 'cost' ? { beginner: 'chấm tròn là vạch đang đặt', engineer: `C_sai : C_oan = ${dear} : 1` } : scene === 'honest' ? { beginner: `400 câu hỏi cũ. Đang lệch trung bình ${pct(ece(T))}`, engineer: `400 mẫu, 5 ngăn, ECE = ${pct(ece(T), 1)}` } : { beginner: 'chấm lớn là vạch đang đặt', engineer: `AURC = ${vn(risk().reduce((a, b) => a + b, 0) / N, 3)}` }; },
    render: () => { const key = scene === 'cost' || scene === 'honest' || scene === 'risk' ? scene : 'cost'; if (plotBox.firstChild !== plane[key].el) plotBox.replaceChildren(plane[key].el); ({ cost: drawCost, honest: drawHonest, risk: drawRisk })[key](); },
  };

  ex.graph([
    { id: 'raw', tone: 'q', hidden: inThree, get title(): Text { return { beginner: 'Điểm gốc của ba trang', engineer: 'Logit s' }; }, get note(): Text { return `“${three().q}”`; }, rows: pages, cols: () => 1, value: (i) => raws()[i], digits: 1,
      trace: (i) => ({ calc: { beginner: `Trang “${pages()[i]}” được <mark>${vn(raws()[i], 1)}</mark> điểm. Số dương là máy nghĩ “có trả lời được”, số âm là “chắc không”.`, engineer: `s = <mark>${vn(raws()[i], 1)}</mark>: đầu ra thô của reranker cho cặp (câu hỏi, trang).` } }) },
    { id: 'soft', tone: 'k', hidden: inThree, from: ['op-soft'], title: { beginner: 'Ai khá nhất trong ba?', engineer: 'softmax cả danh sách' }, note: { beginner: 'ba số luôn cộng lại đủ 100%', engineer: 'chỉ nhìn hiệu giữa các điểm' }, rows: pages, cols: () => 1, value: (i) => soft()[i], text: (_, __, v) => pct(v), shade: (v) => v,
      trace: (i) => { const top = Math.max(...raws()), e = raws().map((x) => Math.exp(x - top)); return { uses: [['raw', [0, 1, 2].map((r) => [r, 0] as Cell)]], calc: { beginner: `Ba trang chia nhau một chiếc bánh. Trang này được <mark>${pct(soft()[i])}</mark>, dù cả ba trang đều ${which === 'none' ? 'chẳng trả lời được gì' : 'được cộng thêm bao nhiêu điểm'}.`, engineer: `<span class="eq">${vn(e[i], 3)} ÷ (${e.map((x) => vn(x, 3)).join(' + ')}) = <mark>${pct(soft()[i], 1)}</mark></span>. Cộng cùng một số vào cả ba điểm thì kết quả không đổi.` } }; } },
    { id: 'own', tone: 'v', hidden: inThree, from: ['op-own'], title: { beginner: 'Trang này dùng được không?', engineer: 'σ(s) từng trang' }, note: { beginner: 'hỏi riêng từng trang', engineer: 'không phụ thuộc trang khác' }, rows: pages, cols: () => 1, value: (i) => sigmoid(raws()[i]), text: (_, __, v) => pct(v), shade: (v) => v,
      trace: (i) => ({ uses: [['raw', [[i, 0]]]], calc: { beginner: `Hỏi riêng trang “${pages()[i]}”: có trả lời được không? Máy tin <mark>${pct(sigmoid(raws()[i]), 1)}</mark>.`, engineer: `<span class="eq">1 ÷ (1 + e<sup>${vn(-raws()[i], 1)}</sup>) = <mark>${pct(sigmoid(raws()[i]), 1)}</mark></span>` } }) },
    { id: 'p', tone: 'q', hidden: () => scene === 'three', title: { beginner: 'Tám câu hỏi, mỗi câu một trang đứng đầu', engineer: 'p = σ(s / T) của trang đứng đầu mỗi truy vấn' }, note: { beginner: 'thanh dài: máy tin trang ấy trả lời được mấy phần', engineer: 'chữ bên phải: số phận của câu ở ngưỡng đang đặt' },
      rows: () => ASKS.map((a, i) => `<span class="rr-q"><span>${i + 1}. ${a.q}</span><small>${a.page}</small></span>`), cols: () => 1, where: (i) => `câu ${i + 1}: ${ASKS[i].q}`,
      value: p, shade: (v) => v, toneOf: (i) => FATE[fate(i)].tone, text: (i, _, v) => `<b>${pct(v)}</b><i>${FATE[fate(i)].say}</i>`,
      trace: (i) => { const a = ASKS[i], v = p(i), go = v >= line; return { calc: {
        beginner: `Na mang ra trang “${a.page}”, tin <mark>${pct(v)}</mark> là trả lời được. Con số này ${go ? `chạm vạch ${at()} nên đưa cho Bin đọc` : `nằm dưới vạch ${at()} nên Na nói “thư viện không có”`}. Trang ấy ${a.ok ? 'có' : 'không có'} câu trả lời thật: <b>${FATE[fate(i)].say}</b>.`,
        engineer: `<span class="eq">σ(${num('q', a.raw, 1)} ÷ ${vn(T, 1)}) = <mark>${vn(v, 3)}</mark> ${go ? '≥' : '&lt;'} ${vn(line)}</span>, nhãn y = ${a.ok ? 1 : 0}: <b>${FATE[fate(i)].say}</b>.`,
        expert: `Chi phí kỳ vọng nếu trả lời: (1 − ${vn(v, 2)}) × ${dear} = ${vn((1 - v) * dear)}. Nếu từ chối: ${vn(v, 2)} × 1 = ${vn(v)}. Nên <mark>${(1 - v) * dear <= v ? 'trả lời' : 'từ chối'}</mark>, với điều kiện ${vn(v, 2)} là xác suất thật.` } }; } },
    { id: 'tally', tone: 'plain', from: ['p'], hidden: () => scene === 'three', title: { beginner: 'Đếm vào bốn ô', engineer: 'Ma trận nhầm lẫn' }, rows: () => ['có đáp án', 'không có'], cols: () => ['đưa ra', 'từ chối'], value: (r, c) => now()[(r ? (c ? 'held' : 'wrong') : c ? 'missed' : 'right')].length, shade: (v) => v / 5, toneOf: (r, c) => FATE[r ? (c ? 'held' : 'wrong') : c ? 'missed' : 'right'].tone,
      where: (r, c) => FATE[r ? (c ? 'held' : 'wrong') : c ? 'missed' : 'right'].say,
      trace: (r, c) => { const key = r ? (c ? 'held' : 'wrong') : c ? 'missed' : 'right', list = now()[key]; return { uses: rows(list), calc: { beginner: `Với vạch ${at()}, <b>${FATE[key].say}</b>: ${names(list)}. Đếm được <mark>${list.length}</mark>.`, engineer: `${FATE[key].say} (${{ right: 'TP', wrong: 'FP', held: 'TN', missed: 'FN' }[key]}): ${names(list)}, tổng <mark>${list.length}</mark>.` } }; } },
    { id: 'cost', tone: 'out', from: [], hidden: () => scene !== 'cost' && scene !== 'honest', title: { beginner: 'Sao bị trừ', engineer: 'Chi phí' }, rows: () => 1, cols: () => 1, where: () => '', value: () => bill(now(), dear), shade: (v) => v / 20,
      trace: () => { const t = now(); return { uses: [['tally', [[0, 1], [1, 0]]]], calc: { beginner: `${num('k', t.wrong.length)} câu sai × ${dear} sao + ${num('out', t.missed.length)} lần từ chối oan × 1 sao = <mark>${bill(t, dear)}</mark> sao bị trừ.`, engineer: `<span class="eq">${num('k', t.wrong.length)} × ${dear} + ${num('out', t.missed.length)} × 1 = <mark>${bill(t, dear)}</mark></span>. Ngưỡng tối ưu khi p đã hiệu chỉnh: ${dear} ÷ (${dear} + 1) = ${vn(bestLine(dear), 3)}.` } }; } },
    plot,
  ], [['raw'], [{ op: 'chia 100% cho cả ba', id: 'op-soft', hidden: inThree }, { op: 'hỏi riêng từng trang', id: 'op-own', hidden: inThree }], ['soft', 'own'], ['p'], ['tally', 'cost'], ['plot']]);

  const pick = ex.choice<keyof typeof THREE>({ beginner: 'Câu hỏi', engineer: 'Truy vấn' }, [['none', 'kho không có đáp án'], ['have', 'kho có đáp án']], which, (v) => { which = v; });
  const push = ex.slider({ beginner: 'Cộng thêm vào cả ba điểm', engineer: 'Cộng hằng số c' }, { min: -4, max: 6, step: 1, value: 0, format: (v) => (v > 0 ? `+${vn(v)}` : vn(v)) }, (v) => { shift = v; });
  const slide = ex.slider({ beginner: 'Vạch', engineer: 'Ngưỡng τ' }, { min: 0, max: 100, step: 1, value: line * 100, format: (v) => `${v}%` }, (v) => { line = v / 100; });
  const price = ex.slider({ beginner: 'Trả lời sai đắt gấp', engineer: 'C_sai ÷ C_oan' }, { min: 1, max: 10, step: 1, value: dear, format: (v) => `${v} lần` }, (v) => { dear = v; });
  const cool = ex.slider({ beginner: 'Chia điểm gốc cho', engineer: 'Nhiệt độ T' }, { min: 1, max: 3, step: 0.1, value: T, format: (v) => vn(v, 1) }, (v) => { T = v; });
  const show = (control: { input: HTMLInputElement }, on: boolean) => { control.input.closest<HTMLElement>('.ex-control')!.hidden = !on; };
  const use = (next: typeof scene, at: number, t = 1.6, d = 5) => {
    scene = next; line = at; T = t; dear = d; shift = 0; which = 'none';
    pick.set(which); push.set(0); slide.set(at * 100); price.set(d); cool.set(t);
    ex.root.querySelector<HTMLElement>('.ex-choice')!.closest<HTMLElement>('.ex-control')!.hidden = next !== 'three';
    show(push, next === 'three'); show(slide, next !== 'three'); show(price, next === 'cost'); show(cool, next === 'honest');
    ex.refresh();
  };
  const learned = fitted(), said = bins(1).at(-1)!;
  ex.setSteps([
    { title: { beginner: 'Lúc nào cũng có trang đứng đầu', engineer: 'Điểm tương đối và điểm tuyệt đối', expert: 'Thứ hạng không mang thang đo' }, enter: () => use('three', 0.5), select: ['soft', 0, 0], text: {
      beginner: 'Hỏi xổ số, thư viện chẳng có gì. Vậy mà chia bánh cho ba trang thì trang đầu vẫn được 46%. Hỏi riêng từng trang mới lộ ra: chưa tới 2%.',
      engineer: 'softmax bất biến khi cộng cùng một hằng số vào mọi logit. Kéo thanh c: cột softmax đứng yên, cột σ chạy từ gần 0 lên gần 1. Cổng từ chối phải dùng cột σ.',
      expert: 'nDCG và mọi loss so sánh trong nhóm đều mù với phép cộng hằng số này. Huấn luyện chỉ bằng chúng thì mức điểm trôi tự do giữa hai lần huấn luyện.' } },
    { title: { beginner: 'Kẻ một cái vạch', engineer: 'Ngưỡng biến điểm thành quyết định', expert: 'Dự đoán có chọn lọc' }, enter: () => use('list', 0.5), select: ['tally', 1, 0], text: {
      beginner: 'Thanh nào chạm vạch thì đưa cho Bin đọc, thanh nào hụt thì nói “thư viện không có”. Vạch 50% đưa ra 6 trang, trong đó 2 trang sai. Kéo vạch sang phải xem.',
      engineer: 'Dương là “có trả lời”. Tăng τ thì FP giảm và FN tăng, đúng như mọi bộ phân loại nhị phân. Câu 3 là bẫy khó: chỉ sai một chi tiết “năm ngoái” mà điểm vẫn 81%.',
      expert: 'Điểm đo mức liên quan, còn quyết định cần biết trang có đủ để trả lời. Câu 3 cho thấy hai thứ ấy tách nhau ở đâu.' } },
    { title: { beginner: 'Sai đắt hơn im lặng', engineer: 'Chọn τ theo chi phí', expert: 'Ngưỡng là quyết định của người trả giá' }, enter: () => use('cost', 0.5), select: ['cost', 0, 0], text: {
      beginner: 'Trả lời sai bị trừ 5 sao, từ chối oan bị trừ 1 sao. Kéo vạch tìm chỗ mất ít sao nhất. Mẹo tính nhanh: 5 ÷ (5 + 1), khoảng 83%.',
      engineer: 'Trả lời khi (1 − p)·C_sai ≤ p·C_oan, tức p ≥ C_sai ÷ (C_sai + C_oan). Mức 0,5 chỉ đúng khi hai loại lỗi đắt như nhau.',
      expert: 'Với tám câu, đường chi phí là một bậc thang rất nhiễu. Vạch tính bằng công thức chỉ đáng tin khi p đã hiệu chỉnh, vạch dò trên dữ liệu chỉ đáng tin khi có nhiều câu.' } },
    { title: { beginner: 'Điểm có nói thật không?', engineer: 'Hiệu chỉnh bằng nhiệt độ', expert: 'Một tham số sửa được phần nào' }, enter: () => use('honest', 0.83, 1), select: ['p', 2, 0], text: {
      beginner: `Na hay nói quá: những trang Na bảo chắc ${pct(said.said)} thật ra chỉ đúng ${pct(said.real)}. Vì vậy câu 3 lọt qua vạch 83%. Chia điểm gốc cho ${vn(learned, 1)} rồi xem các chấm về nằm trên đường chéo.`,
      engineer: `Tìm T làm nhỏ nhất log-loss trên 400 mẫu giữ riêng: T = ${vn(learned, 1)}. ECE giảm từ ${pct(ece(1), 1)} xuống ${pct(ece(learned), 1)}, thứ tự các trang không đổi.`,
      expert: 'T kéo cả thang về giữa một lượt như nhau. Nó không sửa được chỗ lệch riêng của một loại câu hỏi, và phải khớp lại khi đổi mô hình, đổi kho hay đổi số trang đưa vào chấm.' } },
    { title: { beginner: 'Trả lời ít mà chắc', engineer: 'Rủi ro theo độ phủ', expert: 'Chấm máy trên mọi ngưỡng' }, enter: () => use('risk', 0.83), select: ['tally', 0, 0], text: {
      beginner: 'Chỉ trả lời 2 câu chắc nhất thì chưa sai câu nào. Trả lời cả 8 câu thì sai một nửa. Máy xếp càng giỏi, đường này nằm sát đáy càng lâu.',
      engineer: 'Rủi ro là phần sai trong số câu được trả lời, độ phủ là phần câu được trả lời. Trung bình của đường này là AURC, bằng 0,281 ở đây.',
      expert: 'AURC chia cho số câu được trả lời nên một lỗi ở đầu bảng bị tính lại ở mọi mức độ phủ phía sau. Đọc kèm chi phí tại ngưỡng sẽ dùng thật.' } },
  ]);
});
