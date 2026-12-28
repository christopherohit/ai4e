import { explorer, pct, s, say, vn, type Text } from '../../_shared/o-ly/kit';
import { Plane, bars } from '../../_shared/o-ly/parts';
import { BASE, PAPER, PEOPLE, TOSSES, atLeast, best, binom, curse, fooled, paired, signTest, standardError, toss } from './model';

type View = 'xu' | 'thi' | 'nhieu' | 'cap' | 'that';
const css = (name: string) => `var(--${name})`;
explorer('noise-or-gain-explainer', (ex) => {
  let view: View = 'xu', seed = 6, tries = 30, size = 200, won = 10, lost = 3;
  const thin = matchMedia('(max-width: 1000px)'), W = thin.matches ? 470 : 760, on = (...v: View[]) => () => !v.includes(view);
  const day = (n: number) => toss(seed + n * 1000), drafts = (n: number) => toss(seed * 7919 + n, tries, size, BASE);
  /** Mũi tên vòng qua làn trống phía trên các chồng chấm. */
  const jump = (plane: Plane, from: readonly [number, number], to: readonly [number, number], lane: number) => { const [x1, y1, x2, y2] = [plane.x(from[0]), plane.y(from[1]), plane.x(to[0]), plane.y(to[1])], top = plane.y(lane); plane.add(s('path', { class: 'nz-jump', d: `M${x1} ${y1 - 10}V${top + 14}Q${x1} ${top} ${x1 + Math.sign(x2 - x1) * 14} ${top}H${x2 - Math.sign(x2 - x1) * 14}Q${x2} ${top} ${x2} ${top + 14}V${y2 - 16}` }), s('path', { class: 'nz-tip', d: `M${x2 - 6} ${y2 - 20}L${x2} ${y2 - 10}L${x2 + 6} ${y2 - 20}Z` })); };

  // ---------- Bước 1: 50 người tung xu ----------
  const coins = new Plane(W, 320, [2, 18], [0, 15.5], { l: 20, r: 20, t: 20, b: 46 }, '50 người, mỗi người tung 20 lần');
  const drawCoins = () => {
    const first = day(0), top = best(first), second = day(1)[top], height = new Map<number, number>();
    coins.clear().axes([4, 6, 8, 10, 12, 14, 16], [], say({ beginner: 'số lần ngửa trong 20 lần tung', engineer: 'số mặt ngửa trên 20' }));
    let at: readonly [number, number] = [0, 0];
    first.forEach((k, i) => { const y = (height.get(k) ?? 0) + 1; height.set(k, y); if (i === top) at = [k, y]; coins.dot(k, y, thin.matches ? 6.5 : 7.5, css(i === top ? 'k' : 'q'), { opacity: i === top ? 1 : 0.55 }); });
    const land = [second, (height.get(second) ?? 0) + 1] as const;
    if (land[0] !== at[0]) jump(coins, at, land, 13.4); coins.dot(land[0], land[1], thin.matches ? 7 : 8, css('out'));
    coins.text(`quán quân: ${first[top]}`, at[0], at[1], { dx: 13, dy: 5, class: 'strong', style: `fill:${css('k')}` }).text(`tung lại: ${second}`, land[0], 13.4, { dy: -9, 'text-anchor': 'middle', class: 'strong', style: `fill:${css('out')}` });
  };
  // ---------- Bước 2: các bản nháp giỏi y như bản cũ ----------
  const exam = new Plane(W, 400, [58, 92], [0, 1], { l: 20, r: 20, t: 34, b: 46 }, 'Điểm của các bản nháp trên cùng một đề');
  const drawExam = () => {
    const first = drafts(0).map((k) => k / size * 100), top = best(first), second = drafts(1)[top] / size * 100, se = standardError(size) * 100, row = (i: number) => 1 - (i + 0.6) / (tries + 0.6);
    exam.clear().add(s('rect', { class: 'nz-band', x: exam.x(75 - 1.96 * se), y: 34, width: exam.x(75 + 1.96 * se) - exam.x(75 - 1.96 * se), height: 400 - 34 - 46 })).axes([60, 65, 70, 75, 80, 85, 90], [], say({ beginner: 'điểm thi', engineer: 'độ đúng' }), '', (v) => `${v}%`);
    exam.line([[75, 0], [75, 1]], css('color-text'), 1.8, { 'stroke-dasharray': '6 5' }); exam.add(s('text', { class: 'strong', x: exam.x(75), y: 22, 'text-anchor': 'middle' }, 'bản cũ: 75%'));
    first.forEach((v, i) => exam.dot(v, row(i), i === top ? 8 : 5.5, css(i === top ? 'k' : 'q'), { opacity: i === top ? 1 : 0.55 }));
    const y = row(top); exam.line([[first[top], y], [second, y]], css('out'), 2.4, { 'stroke-dasharray': '4 5' }); exam.dot(second, y, 8, css('out'));
    exam.text(`${vn(first[top], 1)}%`, first[top], y, { dx: 13, dy: 5, class: 'strong', style: `fill:${css('k')}` }).text(`đề mới: ${vn(second, 1)}%`, second, y, { dx: -13, dy: 5, 'text-anchor': 'end', class: 'strong', style: `fill:${css('out')}` });
  };
  // ---------- Bước 3: thử càng nhiều càng dễ bị lừa ----------
  const curve = new Plane(W, 340, [0, 100], [0, 1], { l: 60, r: 20, t: 34, b: 46 }, 'Xác suất có ít nhất một bản vô dụng được khen');
  const drawCurve = () => {
    curve.clear().axes([1, 20, 40, 60, 80, 100], [0, 0.25, 0.5, 0.75, 1], say({ beginner: 'thử mấy bản nháp', engineer: 'số giả thuyết m' }), '', undefined, (v) => pct(v)).add(s('text', { class: 'strong', x: 6, y: 16 }, say({ beginner: 'khả năng khen nhầm ít nhất một bản', engineer: 'P(ít nhất một dương tính giả)' })));
    curve.curve((m) => (m < 1 ? NaN : fooled(m)), css('k'), 3.5).curve((m) => (m < 1 ? NaN : fooled(m, 0.05 / m)), css('v'), 3.5);
    curve.text(say({ beginner: 'giữ nguyên vạch 5%', engineer: 'ngưỡng 0,05' }), 62, 0.93, { dy: 26, style: `fill:${css('k')};font-weight:700` }).text(say({ beginner: 'chia vạch cho số bản đã thử', engineer: 'Bonferroni: 0,05 / m' }), 40, 0.05, { dy: -10, style: `fill:${css('v')};font-weight:700` });
    curve.dot(tries, fooled(tries), 8, css('k')).dot(tries, fooled(tries, 0.05 / tries), 8, css('v'));
  };
  // ---------- Bước 4: chỉ nhìn những câu hai bản trả lời khác nhau ----------
  const tails = new Plane(thin.matches ? 440 : 470, 260, [-0.6, 13.6], [0, 0.25], { l: 14, r: 14, t: 12, b: 44 }, 'Nếu hai bản ngang tài, bản mới thắng bao nhiêu câu?');
  const drawTails = () => {
    const n = won + lost, high = Math.max(won, lost), max = n ? binom(n, Math.floor(n / 2)) : 1;
    const X = (k: number) => 14 + (k + 0.6) / (n + 1.2) * (tails.w - 28), wide = Math.min(34, (tails.w - 28) / (n + 1.2) * 0.8);
    tails.clear();
    for (let k = 0; k <= n; k++) { const p = binom(n, k), y = 204 * p / max, far = k >= high || k <= n - high; tails.add(s('rect', { x: X(k) - wide / 2, y: 216 - y, width: wide, height: Math.max(1, y), fill: css(far ? 'k' : 'q'), opacity: far ? 1 : 0.4 })); if (n <= 16 || k % 4 === 0 || k === won) tails.add(s('text', { class: k === won ? 'strong' : undefined, x: X(k), y: 234, 'text-anchor': 'middle' }, String(k))); }
    tails.add(s('text', { class: 'strong', x: tails.w - 14, y: 256, 'text-anchor': 'end' }, say({ beginner: `số câu bản mới thắng, trong ${n} câu khác nhau`, engineer: `n₀₁ ~ nhị thức(${n}; 0,5)` })));
  };
  const range = new Plane(thin.matches ? 440 : 470, 170, [-9, 15], [0, 3], { l: 14, r: 14, t: 10, b: 30 }, 'Khoảng tin cậy của mức hơn');
  const drawRange = () => {
    const p = paired(won, lost), wide = 1.96 * Math.sqrt(2) * standardError(200);
    range.clear().axes([-5, 0, 5, 10], [], '', '', (v) => (v > 0 ? `+${v}` : vn(v)));
    range.line([[0, 0], [0, 3]], css('color-text'), 2);
    ([[2.1, p.low, p.high, 'v', say({ beginner: 'so từng câu một', engineer: 'ghép cặp' })], [0.7, p.d - wide, p.d + wide, 'k', say({ beginner: 'chỉ so hai điểm trung bình', engineer: 'hai mẫu độc lập' })]] as const).forEach(([y, a, b, tone, name]) => { range.line([[Math.max(-9, a * 100), y], [Math.min(15, b * 100), y]], css(tone), 5); range.dot(p.d * 100, y, 7, css(tone)); range.text(name, 15, y, { dy: -11, 'text-anchor': 'end', style: `fill:${css(tone)};font-weight:700` }); });
  };
  const table = () => { const both = Math.max(0, 150 - lost); return [[both, lost], [won, 200 - both - won - lost]]; };
  const rows: Text[] = [{ beginner: 'bản cũ đúng', engineer: 'A đúng' }, { beginner: 'bản cũ sai', engineer: 'A sai' }], cols: Text[] = [{ beginner: 'mới<br>đúng', engineer: 'B<br>đúng' }, { beginner: 'mới<br>sai', engineer: 'B<br>sai' }];

  const plate = (id: string, plane: Plane, v: View, title: Text, note: Text, render: () => void, wide = true) => ({ id, el: plane.el as unknown as HTMLElement, wide, hidden: on(v), from: [] as string[], title, note, render });
  ex.graph([
    plate('xu', coins, 'xu', { beginner: '50 người tung xu, mỗi người 20 lần', engineer: '50 người, 20 lần tung, p = 0,5' }, { beginner: 'mỗi chấm là một người', engineer: 'chấm vàng đất: người thắng tung lại' }, drawCoins),
    plate('thi', exam, 'thi', { beginner: 'Các bản nháp cùng thi một đề', engineer: 'Mọi ứng viên có độ đúng thật 75%' }, { beginner: 'mỗi chấm là một bản; dải mờ là chỗ may rủi thường thấy', engineer: 'dải mờ: khoảng tin cậy 95% của bản gốc' }, drawExam),
    { ...bars('dot', { beginner: 'Làm lại 600 mùa thi thì sao?', engineer: 'Trung bình 600 đợt', expert: 'Trung bình 600 đợt' }, () => { const c = curse(tries, size); return [{ label: 'trên đề đã thi', p: c.dev / 0.12, text: `+${vn(c.dev * 100, 1)} điểm`, tone: 'k' }, { label: 'trên đề mới', p: Math.abs(c.fresh) / 0.12, text: `${vn(Math.abs(c.fresh) < 0.0025 ? 0 : c.fresh * 100, 1)} điểm`, tone: 'out', hit: true }]; }, { beginner: 'quán quân trông hơn bản cũ bao nhiêu', engineer: 'mức hơn của ứng viên đứng đầu' }), hidden: on('thi'), from: [] },
    plate('cong', curve, 'nhieu', { beginner: 'Thử càng nhiều, càng dễ khen nhầm', engineer: 'Sai lầm cộng dồn khi thử nhiều lần' }, { beginner: 'mọi bản nháp đều vô dụng', engineer: 'mọi giả thuyết không đều đúng, độc lập' }, drawCurve),
    { id: 'bang', tone: 'plain', hidden: on('cap'), from: [], title: { beginner: '200 câu, xếp vào bốn ô', engineer: 'Bảng 2 × 2 trên cùng 200 câu' }, note: { beginner: 'hai ô đậm là chỗ hai bản khác nhau', engineer: 'chỉ hai ô bất đồng mang thông tin' }, rows: () => rows.map(say), cols: () => cols.map(say), value: (r, c) => table()[r][c], text: (_, __, v) => String(v), toneOf: (r, c) => (r === c ? 'plain' : r ? 'v' : 'k'), shade: () => 0.5,
      trace: (r, c) => ({ calc: r === c ? { beginner: `${table()[r][c]} câu này hai bản làm giống nhau, nên chẳng nói lên ai hơn ai.`, engineer: 'Ô đồng thuận: triệt tiêu khi lấy hiệu từng câu.' } : { beginner: r ? `Bản mới cứu được <mark>${won}</mark> câu mà bản cũ làm sai.` : `Bản mới làm hỏng <mark>${lost}</mark> câu mà bản cũ làm đúng.`, engineer: r ? `n₀₁ = <mark>${won}</mark>` : `n₁₀ = <mark>${lost}</mark>` } }) },
    { ...plate('hat', tails, 'cap', { beginner: 'Nếu hai bản ngang tài thì sao?', engineer: 'Phân phối dưới giả thuyết không' }, { beginner: 'cột đỏ cam: lệch như vậy hoặc hơn', engineer: 'phần đỏ cam cộng lại là p' }, drawTails, false), from: ['bang'] },
    plate('khoang', range, 'cap', { beginner: 'Bản mới hơn mấy điểm?', engineer: 'Khoảng tin cậy 95% của mức hơn' }, { beginner: 'thanh chạm vạch 0 là chưa chắc', engineer: 'điểm phần trăm' }, drawRange, false),
    { ...bars('nham', { beginner: 'Khen nhầm bao nhiêu lần trong 100 lần?', engineer: 'Tỉ lệ nhận nhầm khi không có cải tiến', expert: 'Tỉ lệ nhận nhầm khi không có cải tiến' }, () => [{ label: say({ beginner: 'chạy một lần, hơn là nhận', engineer: 'một lần chạy, số cao hơn thì nhận' }), p: PAPER.once / 50, text: pct(PAPER.once / 100, 1), tone: 'k', hit: true }, { label: say({ beginner: 'chạy tới khi nào thấy hơn thì dừng', engineer: 'nhìn sau mỗi lần chạy, Welch 5%' }), p: PAPER.peek / 50, text: pct(PAPER.peek / 100, 1), tone: 'k' }, { label: say({ beginner: 'luật chặt, cho phép dừng bất cứ lúc nào', engineer: 'e-process theo lượng thông tin, 8 lần' }), p: PAPER.clock / 50, text: pct(PAPER.clock / 100, 1), tone: 'v' }], { beginner: 'mọi thay đổi đều vô dụng, đáng lẽ phải bằng 0', engineer: 'mức danh nghĩa 5%' }), hidden: on('that'), from: [], wide: true },
    { ...bars('rung', { beginner: 'Chạy lại y nguyên, điểm lệch nhau bao nhiêu?', engineer: 'Độ lệch chuẩn khi chạy lại cùng mã', expert: 'Độ lệch chuẩn khi chạy lại cùng mã' }, () => [{ label: say({ beginner: 'trước khi nén mô hình', engineer: 'trước lượng tử hoá' }), p: PAPER.before / 0.6, text: `${vn(PAPER.before)} điểm`, tone: 'q' }, { label: say({ beginner: 'sau khi nén', engineer: 'sau lượng tử hoá GPTQ 4 bit' }), p: PAPER.after / 0.6, text: `${vn(PAPER.after)} điểm`, tone: 'w', hit: true }], { beginner: '480 lần chạy thật', engineer: 'trung vị của 16 cấu hình, mỗi cấu hình 30 lần' }), hidden: on('that'), from: [] },
  ], [['xu', 'thi', 'cong', 'nham'], ['bang'], ['dot', 'hat', 'khoang', 'rung']]);

  ex.button('Thử lại', () => { seed += 1; });
  const many = ex.slider({ beginner: 'Số bản nháp', engineer: 'Số ứng viên m', expert: 'Số ứng viên m' }, { min: 1, max: 100, step: 1, value: tries, format: (v) => String(v) }, (v) => { tries = v; });
  const long = ex.slider({ beginner: 'Đề có mấy câu', engineer: 'Cỡ đề N', expert: 'Cỡ đề N' }, { min: 50, max: 2000, step: 50, value: size, format: (v) => vn(v, 0) }, (v) => { size = v; });
  const up = ex.slider({ beginner: 'Bản mới cứu được', engineer: 'n₀₁', expert: 'n₀₁' }, { min: 0, max: 30, step: 1, value: won, format: (v) => `${v} câu` }, (v) => { won = v; });
  const down = ex.slider({ beginner: 'Bản mới làm hỏng', engineer: 'n₁₀', expert: 'n₁₀' }, { min: 0, max: 30, step: 1, value: lost, format: (v) => `${v} câu` }, (v) => { lost = v; });
  const tools = [...ex.controls.children] as HTMLElement[];
  const shown: Record<View, number[]> = { xu: [0], thi: [0, 1, 2], nhieu: [1], cap: [3, 4], that: [] };
  ex.onRefresh(() => {
    tools.forEach((el, i) => { el.hidden = !shown[view].includes(i); });
    if (view === 'xu') { const first = day(0), top = best(first), k = first[top]; return ex.idle({ beginner: `Quán quân tung được <mark>${k}</mark> lần ngửa trên ${TOSSES}. Hôm sau tung lại, chỉ còn ${day(1)[top]}. Ở đây không ai có tài gì cả.`, engineer: `Một người đạt từ 15 trở lên: ${pct(atLeast(20, 15), 1)}. Trong ${PEOPLE} người có ít nhất một: <mark>${pct(1 - (1 - atLeast(20, 15)) ** PEOPLE)}</mark>.` }); }
    if (view === 'thi') { const se = standardError(size), c = curse(tries, size); return ex.idle({ beginner: `Đề ${vn(size, 0)} câu: may rủi thôi cũng đẩy điểm lên xuống tới <mark>${vn(1.96 * se * 100, 1)}</mark> điểm. Quán quân trong ${tries} bản thường trông hơn ${vn(c.dev * 100, 1)} điểm, mà thật ra chẳng hơn gì.`, engineer: `<span class="eq">SE = √(0,75 × 0,25 ÷ ${size}) = ${vn(se * 100, 2)} điểm</span>, khoảng 95%: ±${vn(1.96 * se * 100, 1)}. Mức hơn kỳ vọng của người đứng đầu: <mark>${vn(c.dev * 100, 1)}</mark> điểm.` }); }
    if (view === 'nhieu') return ex.idle({ beginner: `Mỗi bản có 5% khả năng được khen nhầm. Thử ${tries} bản thì khả năng khen nhầm ít nhất một bản là <mark>${pct(fooled(tries))}</mark>.`, engineer: `<span class="eq">1 − 0,95<sup>${tries}</sup> = <mark>${pct(fooled(tries), 1)}</mark></span>. Bonferroni: ngưỡng ${vn(0.05 / tries, 4)}, còn ${pct(fooled(tries, 0.05 / tries), 1)}.` });
    if (view === 'cap') { const p = signTest(won, lost), d = paired(won, lost); return ex.idle({ beginner: `Bản mới hơn ${vn(d.d * 100, 1)} điểm. Nếu hai bản ngang tài, chuyện lệch cỡ này vẫn xảy ra <mark>${vn(p * 100, p < 0.01 ? 1 : 0)}</mark> lần trong 100. ${p < 0.05 ? 'Hiếm đấy, đáng tin hơn rồi.' : 'Chưa đủ hiếm để tin.'}`, engineer: `Hiệu ${vn(d.d * 100, 1)} điểm, khoảng 95% (${vn(d.low * 100, 1)}; ${vn(d.high * 100, 1)}). Kiểm định dấu hai phía: p = <mark>${vn(p, 3)}</mark>.` }); }
    ex.idle({ beginner: `Chạy một lần rồi thấy hơn là nhận thì gần như <mark>tung đồng xu</mark>: khen nhầm 46 lần trong 100.`, engineer: 'Luật e-process ít nhận nhầm, bù lại gần như không phát hiện được cải tiến cỡ nửa độ lệch chuẩn: 1,9%, so với 18% của kiểm định Welch với đúng năm lần chạy.' });
  });
  const show = (next: View, set: { seed?: number; tries?: number } = {}) => () => { view = next; seed = set.seed ?? 1; tries = set.tries ?? 30; size = 200; won = 10; lost = 3; many.set(tries); long.set(size); up.set(won); down.set(lost); ex.clear(); ex.refresh(); };
  document.addEventListener('themechange', () => ex.refresh());
  ex.setSteps([
    { title: { beginner: 'Ai có “bàn tay vàng”?', engineer: 'Chọn người thắng trong nhiều người giống nhau', expert: 'Cực trị của nhiễu trông như tín hiệu' }, enter: show('xu', { seed: 6 }),
      text: { beginner: '50 người tung xu. Thế nào cũng có người tung được rất nhiều mặt ngửa. Bảo người ấy tung lại xem. Bấm “Thử lại” vài lần.', engineer: 'Đồng xu nào cũng công bằng. Người đứng đầu đứng đó vì được chọn, không vì khác biệt.', expert: 'Lời nguyền kẻ thắng cuộc: chọn theo điểm rồi báo cáo chính điểm ấy thì luôn báo cao hơn thật.' } },
    { title: { beginner: 'Ba mươi bản nháp vô dụng', engineer: 'Mức hơn ảo theo m và N', expert: 'Mức hơn ảo theo m và N' }, enter: show('thi', { seed: 1 }),
      text: { beginner: 'Ba mươi bản nháp, bản nào cũng giỏi y như bản cũ. Vậy mà vẫn có quán quân, trông hơn hẳn. Cho làm đề mới thì rơi về chỗ cũ. Kéo cho đề dài ra xem.', engineer: 'Mức hơn ảo tăng chậm theo số ứng viên và giảm theo căn bậc hai của số câu.', expert: 'Gấp bốn số câu mới giảm một nửa nhiễu. Muốn đo mức hơn một điểm thì cần hàng nghìn câu.' } },
    { title: { beginner: 'Thử càng nhiều, càng dễ bị lừa', engineer: 'FWER và hiệu chỉnh Bonferroni', expert: 'Tự động hoá làm m phình ra' }, enter: show('nhieu', { tries: 20 }),
      text: { beginner: 'Mỗi lần thử chỉ có 5% khả năng khen nhầm, nghe ít. Thử 20 lần thì khả năng ấy thành 64%. Muốn an toàn, thử bao nhiêu lần thì phải khó tính lên bấy nhiêu lần.', engineer: 'Bonferroni giữ khả năng sai toàn cục ở 5%. Benjamini-Hochberg nới hơn: giữ tỉ lệ nhầm trong số được nhận.', expert: 'Các bản do một tác tử đề xuất không độc lập với nhau, nên công thức này chỉ là mốc để hình dung.' } },
    { title: { beginner: 'So từng câu một', engineer: 'Kiểm định ghép cặp', expert: 'Ghép cặp: thêm sức mà không thêm đề' }, enter: show('cap'),
      text: { beginner: 'Hai bản cùng làm 200 câu. Phần lớn câu hai bản làm giống nhau. Chỉ nhìn những câu khác nhau: bản mới cứu 10 câu, làm hỏng 3 câu. Đủ để tin chưa? Kéo thử.', engineer: 'Câu dễ và câu khó triệt tiêu khi lấy hiệu. Khoảng tin cậy hẹp hơn hẳn so với hai mẫu độc lập.', expert: 'Nếu tổng số câu bất đồng dưới 25 thì dùng nhị thức chính xác, đừng dùng xấp xỉ χ².' } },
    { title: { beginner: 'Đo thật: chạy lại y nguyên cũng khác', engineer: '480 lần chạy lại cùng một mã', expert: 'Nhiễu nằm ở bước cuối, không ở lúc huấn luyện' }, enter: show('that'),
      text: { beginner: 'Các nhà nghiên cứu chạy đi chạy lại cùng một chương trình 480 lần. Điểm vẫn khác nhau. Nếu cứ thấy hơn là nhận thì sẽ nhận nhầm bao nhiêu?', engineer: 'Chưng cất Llama 3.2-3B rồi nén 4 bit, 8 bộ đề, 2 bộ tối ưu, mỗi cấu hình 30 lần.', expert: 'Nhiễu tăng khoảng 3,8 lần sau lượng tử hoá, phần lớn do thứ tự ngẫu nhiên của dữ liệu hiệu chỉnh.' } },
  ]);
});
