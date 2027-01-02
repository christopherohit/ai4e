import { explorer, num, pct, s, vn, type Cell, type CustomBlock } from '../../_shared/o-ly/kit';
import { Plane } from '../../_shared/o-ly/parts';
import { FAST, FAST_PRICE, STRONG_PASS1, STRONG_PRICE, TASKS, breakEven, choose, count, meanAt, meanHat, naive, passAt, passHat, withJudge } from './model';

const css = (name: string) => `var(--${name})`;

explorer('pass-at-k-explainer', (ex) => {
  const grid = FAST.map((row) => [...row]);
  const n = grid[0]!.length, KS = Array.from({ length: n }, (_, i) => i + 1);
  let k = 2, skill = 0.5, scene: 'count' | 'any' | 'all' | 'curve' | 'judge' = 'count';
  const c = (r: number) => count(grid[r]!), one = () => meanAt(grid, 1), many = () => meanAt(grid, k), got = () => withJudge(one(), many(), skill);
  const isAll = () => scene === 'all', rate = (r: number) => (isAll() ? passHat(n, c(r), k) : passAt(n, c(r), k));
  const total = () => (isAll() ? meanHat(grid, k) : many());
  const row = (r: number): Cell[] => KS.map((_, i) => [r, i] as Cell);

  const curve = new Plane(420, 300, [1, n], [0, 1], { l: 54, r: 16, t: 30, b: 42 }, 'Tỉ lệ theo số lần thử k');
  const judge = new Plane(420, 300, [0, 1], [0.3, 0.9], { l: 54, r: 16, t: 30, b: 42 }, 'Điểm cuối cùng theo độ giỏi của người chọn bài');
  const tag = (plane: Plane, text: string, x: number, y: number, color: string, dy = -10, anchor = 'end') => plane.add(s('text', { class: 'strong', x: plane.x(x), y: plane.y(y) + dy, 'text-anchor': anchor, style: `fill:${css(color)}` }, text));
  const drawCurve = () => {
    curve.clear().axes(KS, [0, 0.25, 0.5, 0.75, 1], 'số lần thử k', '', (v) => vn(v), (v) => pct(v));
    curve.line(KS.map((x) => [x, naive(one(), x)] as const), css('color-border-strong'), 2.4, { 'stroke-dasharray': '6 6' })
      .line(KS.map((x) => [x, meanAt(grid, x)] as const), css('v')).line(KS.map((x) => [x, meanHat(grid, x)] as const), css('k'));
    for (const x of KS) curve.dot(x, meanAt(grid, x), x === k ? 8 : 4.5, css('v')).dot(x, meanHat(grid, x), x === k ? 8 : 4.5, css('k'));
    tag(curve, 'tính nhẩm', 3.9, naive(one(), 3.9), 'color-muted', -12); tag(curve, 'có lần đúng', n, meanAt(grid, n), 'v', 42); tag(curve, 'lần nào cũng đúng', n, meanHat(grid, n), 'k', -12);
  };
  const drawJudge = () => {
    const even = breakEven(one(), many(), STRONG_PASS1);
    judge.clear().axes([0, 0.25, 0.5, 0.75, 1], [0.3, 0.45, 0.6, 0.75, 0.9], 'người chọn bài giỏi cỡ nào', '', (v) => pct(v), (v) => pct(v));
    judge.line([[0, STRONG_PASS1], [1, STRONG_PASS1]], css('q'), 2.6, { 'stroke-dasharray': '7 6' }).line([[0, one()], [1, many()]], css('out'));
    if (even >= 0 && even <= 1) judge.dot(even, STRONG_PASS1, 5.5, css('color-text'));
    judge.dot(skill, got(), 9, css('out'), { stroke: css('color-text'), 'stroke-width': 2.5 });
    tag(judge, 'bạn Giỏi, một lần', 0.01, STRONG_PASS1, 'q', -10, 'start'); tag(judge, `bạn Nhanh, ${k} lần`, 0.99, many(), 'out', many() > 0.82 ? 24 : -14);
  };
  const plotBlock = (id: string, plane: Plane, on: typeof scene, draw: () => void, title: CustomBlock['title'], note: CustomBlock['note']): CustomBlock => ({ id, el: plane.el as unknown as HTMLElement, hidden: () => scene !== on, from: ['mean'], title, note, render: draw });

  ex.graph([
    { id: 'try', tone: 'v', title: { beginner: 'Năm bài, mỗi bài thử năm lần', engineer: 'Kết quả chấm, n = 5' }, note: { beginner: 'bấm hai lần vào một ô để đổi đúng thành sai', engineer: 'bấm hai lần để lật kết quả' }, rows: () => [...TASKS], cols: () => KS.map((x) => `lần ${x}`),
      value: (r, i) => grid[r]![i]!, text: (_, __, v) => (v ? 'đúng' : 'sai'), shade: (v) => v * 0.75, toneOf: (r, i) => (grid[r]![i] ? 'v' : 'plain'), where: (r, i) => `${TASKS[r]}, lần ${i + 1}`,
      flip: (r, i) => { grid[r]![i] = 1 - grid[r]![i]!; },
      trace: (r, i) => ({ calc: { beginner: `${TASKS[r]}, lần thử thứ ${i + 1}: <mark>${grid[r]![i] ? 'đúng' : 'sai'}</mark>.`, engineer: `Lần thử ${i + 1} của bài ${r + 1}: bộ chấm trả về <mark>${grid[r]![i]}</mark>.` } }) },
    { id: 'c', tone: 'q', title: { beginner: 'Số lần đúng', engineer: 'c' }, rows: () => TASKS.length, cols: () => 1, value: c, shade: (v) => v / n, digits: 0, where: (r) => TASKS[r]!,
      trace: (r) => ({ uses: [['try', row(r)]], calc: { beginner: `${TASKS[r]}: đúng <mark>${c(r)}</mark> lần trong ${n} lần.`, engineer: `<span class="eq">c = ${grid[r]!.join(' + ')} = <mark>${c(r)}</mark></span>` } }) },
    { id: 'rate', tone: 'w', from: ['c'], get title() { return scene === 'count' ? { beginner: 'Thử một lần', engineer: 'c / n' } : isAll() ? { beginner: `Bốc ${k} lần, đúng hết`, engineer: `pass^${k} từng bài` } : { beginner: `Bốc ${k} lần, có lần đúng`, engineer: `pass@${k} từng bài` }; }, rows: () => TASKS.length, cols: () => 1,
      value: (r) => (scene === 'count' ? c(r) / n : rate(r)), text: (_, __, v) => pct(v), shade: (v) => v, where: (r) => TASKS[r]!,
      trace: (r) => {
        const all = choose(n, k), bad = choose(n - c(r), k), good = choose(c(r), k);
        if (scene === 'count') return { uses: [['c', [[r, 0]]]], calc: { beginner: `${TASKS[r]}: ${c(r)} lần đúng chia ${n} lần thử, được <mark>${pct(c(r) / n)}</mark>.`, engineer: `<span class="eq">${num('q', c(r))} ÷ ${n} = <mark>${pct(c(r) / n)}</mark></span>` } };
        return { uses: [['c', [[r, 0]]]], calc: isAll()
          ? { beginner: `Bốc ${k} lần trong ${n} lần có ${all} cách. Có ${good} cách mà lần nào cũng đúng. Vậy được <mark>${good}/${all} = ${pct(rate(r))}</mark>.`, engineer: `<span class="eq">C(${num('q', c(r))}, ${k}) ÷ C(${n}, ${k}) = ${good} ÷ ${all} = <mark>${pct(rate(r))}</mark></span>` }
          : { beginner: `Bốc ${k} lần trong ${n} lần có ${all} cách. Có ${bad} cách bốc toàn lần sai. Còn lại ${all - bad} cách có ít nhất một lần đúng: <mark>${all - bad}/${all} = ${pct(rate(r))}</mark>.`, engineer: `<span class="eq">1 − C(${n} − ${num('q', c(r))}, ${k}) ÷ C(${n}, ${k}) = 1 − ${bad} ÷ ${all} = <mark>${pct(rate(r))}</mark></span>` } };
      } },
    { id: 'mean', tone: 'out', from: ['rate'], get title() { return { beginner: 'Trung bình', engineer: scene === 'count' ? 'pass@1' : isAll() ? `pass^${k}` : `pass@${k}` }; }, rows: () => 1, cols: () => 1, where: () => 'cả năm bài', value: () => (scene === 'count' ? one() : total()), text: (_, __, v) => pct(v), shade: (v) => v,
      trace: () => { const list = TASKS.map((_, r) => (scene === 'count' ? c(r) / n : rate(r))); return { uses: [['rate', TASKS.map((_, r) => [r, 0] as Cell)]], calc: `<span class="eq">(${list.map((v) => pct(v)).join(' + ')}) ÷ ${TASKS.length} = <mark>${pct(scene === 'count' ? one() : total(), 1)}</mark></span>` }; } },
    { id: 'got', tone: 'out', from: ['mean'], hidden: () => scene !== 'judge', title: { beginner: 'Bài được nộp', engineer: 'Điểm thật' }, rows: () => 1, cols: () => 1, where: () => `người chọn lấy được ${vn(skill * 100)}% phần lợi`, value: got, text: (_, __, v) => pct(v), shade: (v) => v,
      trace: () => ({ uses: [['mean', [[0, 0]]]], calc: { beginner: `Một lần thử đã được ${pct(one())}. Phần lợi thêm là ${pct(many())} − ${pct(one())} = ${pct(many() - one())}, người chọn lấy được ${vn(skill * 100)}% của nó: <mark>${pct(got())}</mark>. Bạn Giỏi được ${pct(STRONG_PASS1)}.`, engineer: `<span class="eq">${pct(one())} + ${vn(skill)} × (${pct(many())} − ${pct(one())}) = <mark>${pct(got(), 1)}</mark></span>, so với ${pct(STRONG_PASS1)} của mô hình đắt.` } }) },
    plotBlock('curve', curve, 'curve', drawCurve, { beginner: 'Thử càng nhiều thì sao?', engineer: 'Hai chỉ số đi về hai phía' }, { beginner: 'nét đứt: tính nhẩm từ điểm trung bình', engineer: 'nét đứt: 1 − (1 − p̄)ᵏ' }),
    plotBlock('judge', judge, 'judge', drawJudge, { beginner: 'Cùng ba đồng, chọn bạn nào?', engineer: 'Điểm cuối theo chất lượng bộ chọn' }, { beginner: `bạn Nhanh ${FAST_PRICE} đồng một lần, bạn Giỏi ${STRONG_PRICE} đồng một lần`, engineer: `giá mỗi lần ${FAST_PRICE} : ${STRONG_PRICE}` }),
  ], [['try'], ['c'], ['rate'], ['mean', 'got'], ['curve', 'judge']]);

  const ks = ex.slider({ beginner: 'Số lần thử được bốc', engineer: 'k' }, { min: 1, max: n, step: 1, value: k }, (v) => { k = v; });
  const sk = ex.slider({ beginner: 'Người chọn bài giỏi cỡ nào', engineer: 'Chất lượng bộ chọn s' }, { min: 0, max: 100, step: 5, value: skill * 100, format: (v) => `${v}%` }, (v) => { skill = v / 100; });
  const show = (control: { input: HTMLInputElement }, on: boolean) => { control.input.closest<HTMLElement>('.ex-control')!.hidden = !on; };
  const use = (next: typeof scene, at: number) => { scene = next; k = at; skill = 0.5; ks.set(at); sk.set(50); show(ks, next !== 'count'); show(sk, next === 'judge'); ex.refresh(); };

  ex.setSteps([
    { title: { beginner: 'Thử một lần', engineer: 'pass@1', expert: 'pass@1 là trung bình của nhiều độ khó' }, enter: () => use('count', 1), select: ['mean', 0, 0], text: {
      beginner: 'Bạn Nhanh gấp giấy. Có bài lần nào cũng đúng, có bài thử năm lần vẫn sai. Tính trung bình cả năm bài thì được 40%.',
      engineer: 'Với mỗi bài, c/n ước lượng xác suất đúng trong một lần thử. pass@1 là trung bình của các tỉ lệ ấy trên tập bài.',
      expert: 'Con số 40% gộp một bài luôn đúng với một bài không bao giờ đúng. Nó không mô tả bài nào trong năm bài.' } },
    { title: { beginner: 'Bốc hai lần, chỉ cần một lần đúng', engineer: 'pass@k', expert: 'pass@k giả định có người chấm hoàn hảo' }, enter: () => use('any', 2), select: ['rate', 2, 0], text: {
      beginner: 'Bài gấp hạc chỉ đúng 1 trong 5 lần. Nếu được bốc 2 lần thì có 4 trên 10 cách trúng lần đúng ấy. Kéo thanh để bốc nhiều hơn.',
      engineer: 'Đếm số cách bốc toàn lần sai rồi lấy phần bù. Chạy 5 lần là tính được pass@1 tới pass@5, không phải chạy lại.',
      expert: 'Đạt pass@k nghĩa là lời giải đúng nằm đâu đó trong k lần. Chưa ai nói rằng ta nhận ra được nó.' } },
    { title: { beginner: 'Bốc hai lần, lần nào cũng phải đúng', engineer: 'pass^k', expert: 'Độ tin cậy là một câu hỏi khác' }, enter: () => use('all', 2), select: ['rate', 1, 0], text: {
      beginner: 'Giờ đổi luật: cả hai lần đều phải đúng. Gấp ếch đúng 3 trong 5 lần, mà chỉ 3 trên 10 cách bốc được hai lần đều đúng. Trung bình tụt còn 26%.',
      engineer: 'Cùng dữ liệu, đổi sang đếm số cách bốc toàn lần đúng. pass^k chỉ giữ lại những bài mô hình làm được một cách ổn định.',
      expert: 'Trợ lý phục vụ khách chỉ có một lần để làm đúng, và phải đúng với mọi khách. Chỉ số cho nó là pass^k, không phải pass@k.' } },
    { title: { beginner: 'Thử mãi có lên 100% không?', engineer: 'Đường cong theo k', expert: 'Chỗ tính nhẩm đánh lừa' }, enter: () => use('curve', 3), select: ['mean', 0, 0], text: {
      beginner: 'Không. Gấp lâu đài quá khó với bạn Nhanh, thử mấy lần cũng hỏng, nên đường xanh dừng ở 80%. Nét đứt là tính nhẩm, và nó hứa hẹn nhiều hơn sự thật.',
      engineer: 'Lấy pass@1 = 40% rồi tính 1 − 0,6³ = 78% là sai: số đếm được chỉ là 64%. Các bài không khó như nhau, nên không được thay bằng một bài trung bình.',
      expert: 'pass@k tiến tới tỉ lệ bài có xác suất giải được khác 0, còn pass^k tiến tới tỉ lệ bài luôn giải được. Khoảng giữa hai giới hạn là phần mô hình còn thất thường.' } },
    { title: { beginner: 'Ai chọn bài để nộp?', engineer: 'Bộ chọn quyết định có lời hay không', expert: 'Mua lần thử hay mua người chấm?' }, enter: () => use('judge', 3), select: ['got', 0, 0], text: {
      beginner: 'Ba đồng mua được ba lần của bạn Nhanh, hoặc một lần của bạn Giỏi. Nhưng chỉ được nộp một bài. Người chọn bài phải giỏi từ 50% trở lên thì bạn Nhanh mới thắng.',
      engineer: 'Bốc bừa thì kết quả tụt về pass@1. Chọn hoàn hảo thì bằng pass@k. Điểm hoà vốn: s = (52 − 40) ÷ (64 − 40) = 50%.',
      expert: 'Mọi bảng xếp hạng vẽ bằng pass@k đang đứng ở mép phải của đồ thị này. Hệ thống thật đứng ở đâu đó bên trái.' } },
  ]);
});
