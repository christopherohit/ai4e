import { explorer, matmul, num, s, say, transpose, vn, type Cell, type Text } from '../../_shared/o-ly/kit';
import { Plane, bars } from '../../_shared/o-ly/parts';
import { A, BRIDGE, PAPER, ROADS, STOPS, X, assign, gap, hops, match, merge, pairs, type Rule } from './model';

const css = (name: string) => `var(--${name})`, W = 720, H = 280, RIVER = 360;
type Dot = { label: string; cars: number; at: readonly [number, number]; tone: string; note?: string };
/** Bản đồ hai bờ sông: đường, cầu, trạm to nhỏ theo số xe. */
function map(dots: Dot[], roads: (readonly [number, number])[], loops: (readonly [number, number])[] = []) {
  const g: SVGElement[] = [s('path', { class: 'tm-river', d: `M${RIVER - 26} -4C${RIVER - 60} 90 ${RIVER + 20} 170 ${RIVER - 20} ${H + 4}H${RIVER + 40}C${RIVER + 76} 170 ${RIVER} 90 ${RIVER + 34} -4Z` })];
  for (const [a, b] of roads) { const [p, q] = [dots[a].at, dots[b].at], over = (p[0] - RIVER) * (q[0] - RIVER) < 0; g.push(s('line', { class: `tm-road${over ? ' over' : ''}`, x1: p[0], y1: p[1], x2: q[0], y2: q[1] })); if (over) g.push(s('line', { class: 'tm-planks', x1: p[0], y1: p[1], x2: q[0], y2: q[1] })); }
  for (const [a, b] of loops) { const [p, q] = [dots[a].at, dots[b].at], far = Math.hypot(p[0] - q[0], p[1] - q[1]) > 200; g.push(s('path', { class: `tm-loop${far ? ' bad' : ''}`, d: far ? `M${p[0]} ${p[1]}Q${(p[0] + q[0]) / 2} ${p[1] < 140 ? 4 : 274} ${q[0]} ${q[1]}` : `M${p[0]} ${p[1]}L${q[0]} ${q[1]}` })); }
  for (const d of dots) { const r = 15 + d.cars / 36; g.push(s('circle', { cx: d.at[0], cy: d.at[1], r, fill: css(d.tone), class: 'tm-stop' }), s('text', { class: 'tm-name', x: d.at[0], y: d.at[1] + 6, 'text-anchor': 'middle' }, d.label), s('text', { class: 'tm-cars', x: d.at[0], y: d.at[1] < 100 ? d.at[1] - r - 8 : d.at[1] + r + 18, 'text-anchor': 'middle' }, d.note ?? `${vn(d.cars, 0)} xe`)); }
  return g;
}

explorer('token-merging-explainer', (ex) => {
  let rule: Rule = 'giong', times = 0, view: 'do' | 'tinh' | 'that' = 'do', sure = 0.8;
  const thin = matchMedia('(max-width: 1000px)');
  const canvas = (label: string) => s('svg', { class: 'tm-map ex-plug', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label }) as SVGSVGElement;
  const before = canvas('Bản đồ gốc: bốn trạm bờ Tây, bốn trạm bờ Đông, một cây cầu'), after = canvas('Bản đồ sau khi gộp');
  const side = (i: number) => (i < 4 ? 'q' : 'out');
  const drawBefore = () => before.replaceChildren(...map(STOPS.map((d, i) => ({ label: d.name, cars: d.cars, at: d.at, tone: side(i) })), [...ROADS], match(rule, times)));
  const drawAfter = () => {
    const m = merge(rule, times), index = new Map(m.ids.map((id, k) => [id, k]));
    const dots = m.ids.map((id): Dot => { const own = m.group.flatMap((g, i) => (g === id ? [i] : [])), at = [0, 1].map((k) => own.reduce((a, i) => a + STOPS[i].at[k], 0) / own.length) as [number, number], both = own.some((i) => i < 4) && own.some((i) => i >= 4); return { label: own.map((i) => STOPS[i].name).join(''), cars: m.cars[id], at, tone: both ? 'k' : side(own[0]), note: both ? 'giữa sông!' : undefined }; });
    after.replaceChildren(...map(dots, m.roads.map(([a, b]) => [index.get(a)!, index.get(b)!] as const)));
  };
  const S = () => assign(sure), small = () => matmul(matmul(transpose(S()), A), S()), signal = () => matmul(transpose(S()), X);
  const nodes = ['1', '2', '3', '4'], sides = ['nhóm<br>Tây', 'nhóm<br>Đông'], groups = ['nhóm Tây', 'nhóm Đông'];
  const doing = (v: typeof view) => () => view !== v;

  const plane = new Plane(thin.matches ? 470 : 860, 340, [-0.6, 20.8], [1, 3.45], { l: 60, r: thin.matches ? 16 : 130, t: 34, b: 48 }, 'Sai số định vị theo số token gộp');
  const drawPlane = () => {
    plane.clear().axes([0, 12, 16, 20], [1, 1.5, 2, 2.5, 3], say({ beginner: 'số ô gộp ở mỗi tầng', engineer: 'κ: số token gộp tối đa mỗi khối' }), '', undefined, (v) => vn(v)).add(s('text', { class: 'strong', x: 6, y: 16 }, say({ beginner: 'đoán lệch mấy mét (thấp là tốt)', engineer: 'sai số định vị, mét' })));
    plane.dot(0, PAPER.full, 7, css('color-text')); plane.text('không gộp', 0, PAPER.full, { dx: 0, dy: 26, 'text-anchor': 'middle' });
    PAPER.rows.forEach((row, k) => {
      const tone = css(['k', 'w', 'v'][k]), pts = [[0, PAPER.full] as const, ...PAPER.budgets.map((b, i) => [b, row.error[i]] as const)];
      plane.line(pts.slice(0, 2), tone, 1.6, { 'stroke-dasharray': '5 6', opacity: 0.55 }); plane.line(pts.slice(1), tone, 3.2); pts.slice(1).forEach(([x, y]) => plane.dot(x, y, 6, tone));
      const last = pts.at(-1)!; plane.text(row.name, last[0], last[1], thin.matches ? { dx: k === 1 ? -14 : 0, dy: k === 2 ? 24 : k === 0 ? -12 : 5, 'text-anchor': k === 1 ? 'end' : 'middle', style: `fill:${tone};font-weight:700` } : { dx: 14, dy: k === 2 ? 14 : k === 0 ? 0 : 6, style: `fill:${tone};font-weight:700` });
    });
  };

  ex.graph([
    { id: 'before', el: before as unknown as HTMLElement, wide: true, hidden: doing('do'), title: { beginner: 'Bản đồ thật', engineer: 'Đồ thị gốc', expert: 'Đồ thị gốc' }, note: { beginner: 'vòng nối là hai trạm sắp gộp', engineer: 'đường đứt là các cặp được chọn' }, render: drawBefore },
    { id: 'after', el: after as unknown as HTMLElement, wide: true, hidden: doing('do'), title: { beginner: 'Bản đồ sau khi gộp', engineer: 'Đồ thị thô', expert: 'Đồ thị thô' }, get note(): Text { const m = merge(rule, times); return `còn ${m.ids.length} trạm, ${m.roads.length} con đường`; }, render: drawAfter },
    { ...bars('cands', { beginner: 'Cặp nào giống nhau nhất?', engineer: 'Cặp ứng viên theo độ giống', expert: 'Cặp ứng viên theo độ giống' }, () => { const picked = match(rule, times).map((p) => p.join()), ok = new Set(pairs(rule).map((p) => p.join())); return pairs('giong').slice(0, 7).map((p) => ({ label: `${STOPS[p[0]].name} và ${STOPS[p[1]].name}`, p: 1 - gap(...p) / 100, text: ok.has(p.join()) ? `lệch ${gap(...p)} xe` : 'không có đường nối', tone: p[0] < 4 && p[1] >= 4 ? 'k' as const : 'v' as const, hit: picked.includes(p.join()), cut: !ok.has(p.join()) })); }, { beginner: 'dòng vàng là cặp được gộp', engineer: 'chọn tham lam, mỗi trạm một lần' }), hidden: doing('do') },
    { id: 'A', tone: 'q', hidden: doing('tinh'), title: { beginner: 'Đường nối', engineer: 'A' }, note: { beginner: 'số làn giữa hai trạm', engineer: 'ma trận kề' }, rows: () => nodes, cols: () => nodes, value: (i, j) => A[i][j], shade: (v) => v / 2.4, trace: (i, j) => ({ calc: { beginner: A[i][j] ? `Trạm ${i + 1} và trạm ${j + 1} nối nhau bằng <mark>${A[i][j]}</mark> làn.` : `Trạm ${i + 1} và trạm ${j + 1} không có đường nối.`, engineer: `A<sub>${i + 1}${j + 1}</sub> = <mark>${A[i][j]}</mark>` } }) },
    { id: 'X', tone: 'w', hidden: doing('tinh'), title: { beginner: 'Hàng hoá', engineer: 'X' }, note: { beginner: 'hai loại hàng ở mỗi trạm', engineer: 'tín hiệu trên nút' }, rows: () => nodes, cols: () => 2, value: (i, j) => X[i][j] },
    { id: 'S', tone: 'k', hidden: doing('tinh'), from: ['A', 'X'], title: { beginner: 'Trạm nào về nhóm nào', engineer: 'S' }, note: { beginner: 'mỗi hàng cộng lại bằng 1', engineer: 'phân cụm mềm, S·1 = 1' }, rows: () => nodes, cols: () => sides, value: (i, j) => S()[i][j], shade: (v) => v, trace: (i, j) => ({ calc: { beginner: `Trạm ${i + 1} thuộc ${groups[j]} <mark>${vn(S()[i][j])}</mark> phần.`, engineer: `S<sub>${i + 1}${j + 1}</sub> = <mark>${vn(S()[i][j])}</mark>` } }) },
    { id: 'A2', tone: 'out', hidden: doing('tinh'), from: ['S'], title: { beginner: 'Đường nối sau khi gộp', engineer: 'A′ = SᵀAS' }, get note(): Text { return { beginner: `cộng cả bốn ô: ${vn(small().flat().reduce((a, b) => a + b, 0))}`, engineer: `tổng mọi ô: ${vn(small().flat().reduce((a, b) => a + b, 0))}` }; }, rows: () => groups, cols: () => sides, value: (r, c) => small()[r][c], shade: (v) => v / 5,
      trace: (r, c) => {
        const m = S(), terms = ([[0, 1], [1, 2], [2, 3]] as const).map(([i, j]) => ({ i, j, w: A[i][j], t: r === c ? 2 * m[i][r] * m[j][r] : m[i][r] * m[j][c] + m[i][c] * m[j][r] })), cells = terms.flatMap(({ i, j }) => [[i, j], [j, i]] as Cell[]);
        const math = `${terms.map(({ w, t }) => `${num('q', w)} × ${num('k', t)}`).join(' + ')} = <mark>${vn(small()[r][c])}</mark>`;
        return { uses: [['A', cells], ['S', [0, 1, 2, 3].flatMap((i) => [[i, r], [i, c]] as Cell[])]], calc: { beginner: `${r === c ? 'Những làn đường nằm gọn trong một nhóm, đi được hai chiều nên tính hai lần' : 'Những làn đường nối hai nhóm'}: <span class="eq">${math}</span>`, engineer: `Σ theo ba cạnh, trọng số × phần thuộc về: <span class="eq">${math}</span>` } };
      } },
    { id: 'X2', tone: 'w', hidden: doing('tinh'), from: ['S'], title: { beginner: 'Hàng hoá sau khi gộp', engineer: 'X′ = SᵀX' }, note: { beginner: 'cộng dọc vẫn như trước', engineer: 'tổng từng cột giữ nguyên' }, rows: () => groups, cols: () => 2, value: (r, c) => signal()[r][c],
      trace: (r, c) => ({ uses: [['X', nodes.map((_, i) => [i, c] as const)], ['S', nodes.map((_, i) => [i, r] as const)]], calc: `<span class="eq">${nodes.map((_, i) => `${num('k', S()[i][r])} × ${X[i][c] < 0 ? `(${num('w', X[i][c])})` : num('w', X[i][c])}`).join(' + ')} = <mark>${vn(signal()[r][c])}</mark></span>` }) },
    { id: 'real', el: plane.el as unknown as HTMLElement, wide: true, hidden: doing('that'), title: { beginner: 'Đoán vị trí điện thoại bằng sóng 5G', engineer: 'Định vị 5G, WavesFM, trung bình 10 lần chạy', expert: 'Định vị 5G, WavesFM, trung bình 10 lần chạy' }, note: { beginner: 'gộp càng nhiều thì máy càng nhanh, và càng lệch', engineer: 'không huấn luyện lại sau khi gộp' }, render: drawPlane },
  ], [['before', 'A', 'X'], ['S'], ['after', 'cands', 'A2', 'X2', 'real']]);
  ex.stage.classList.add('tm-stage');

  const way = ex.choice<Rule>({ beginner: 'Gộp theo', engineer: 'Luật gộp', expert: 'Luật gộp' }, [['giong', 'giống nhau là gộp'], ['duong', 'giống nhau và có đường nối']], rule, (v) => { rule = v; });
  const count = ex.slider({ beginner: 'Gộp mấy lần', engineer: 'Số lần gộp', expert: 'Số lần gộp' }, { min: 0, max: 4, step: 1, value: 0, format: (v) => String(v) }, (v) => { times = v; });
  const lean = ex.slider({ beginner: 'Trạm 2 và 3 nghiêng về nhóm mình', engineer: 'S₂₁ = S₃₂', expert: 'S₂₁ = S₃₂' }, { min: 0.5, max: 1, step: 0.05, value: sure, format: (v) => vn(v) }, (v) => { sure = v; });
  const [wayEl, countEl, leanEl] = [...ex.controls.children] as HTMLElement[];
  ex.onRefresh(() => {
    wayEl.hidden = countEl.hidden = view !== 'do'; leanEl.hidden = view !== 'tinh';
    if (view === 'that') return ex.idle({ beginner: `Gộp 16 ô mỗi tầng: gộp theo độ giống lệch ${vn(2.538)} m, gộp có nhìn hàng lối lệch <mark>${vn(2.147)} m</mark>. Không gộp gì thì lệch ${vn(1.288)} m.`, engineer: `κ = 16: WiCoM thấp hơn ToMe 15,4% và thấp hơn PiToMe 10,5%. Ở κ = 20, phép tính của bộ mã hoá còn 0,729 so với 1,398 tỉ, giảm <mark>47,9%</mark>.` });
    if (view === 'tinh') { const m = small(); return ex.idle({ beginner: `Cây cầu nối hai nhóm giờ rộng <mark>${vn(m[0][1])}</mark> làn. Trước khi gộp, cộng cả bảng được 10. Gộp xong cộng lại vẫn 10.`, engineer: `Trọng số giữa hai siêu nút: <mark>${vn(m[0][1])}</mark>. S cứng (kéo về 1) cho đúng trọng số cạnh cầu ban đầu là 1.` }); }
    const m = merge(rule, times), n = hops(rule, times, 0, 7), first = hops(rule, 0, 0, 7);
    ex.idle({ beginner: !times ? `Muốn đi từ A sang H phải qua ${first} chặng, và phải qua cầu.` : m.crossing ? `A ở bờ Tây, H ở bờ Đông. Vậy mà trên bản đồ mới, đi từ A sang H chỉ còn <mark>${n} chặng</mark>. ${m.crossing} trạm rơi xuống giữa sông.` : `Từ A sang H còn <mark>${n} chặng</mark>, vẫn phải qua cầu. Bản đồ gọn hơn mà không ai lạc.`, engineer: `Khoảng cách A tới H: ${first} thành <mark>${n}</mark> chặng; ${m.crossing} cặp gộp vắt qua cạnh cầu ${STOPS[BRIDGE[0]].name}${STOPS[BRIDGE[1]].name}.` });
  });
  const show = (next: { view: typeof view; rule?: Rule; times?: number }) => { view = next.view; rule = next.rule ?? 'giong'; times = next.times ?? 0; sure = 0.8; way.set(rule); count.set(times); lean.set(sure); ex.clear(); ex.refresh(); };
  document.addEventListener('themechange', () => ex.refresh());
  ex.setSteps([
    { title: { beginner: 'Tám trạm, hai bờ, một cây cầu', engineer: 'Token là nút, và có cạnh nối', expert: 'Token là nút, và có cạnh nối' }, enter: () => show({ view: 'do' }),
      text: { beginner: 'Mỗi vòng tròn là một trạm xe, to nhỏ theo số xe mỗi giờ. Bản đồ này hơi rườm rà. Ta muốn gộp bớt trạm cho gọn.', engineer: 'Đặc trưng của nút là số xe. Cấu trúc nằm ở cạnh: hai cụm dày nối nhau bằng đúng một cạnh.', expert: 'Hai nguồn thông tin tách rời: tín hiệu trên nút và hình dạng của đồ thị. Gộp theo một nguồn thì làm hỏng nguồn kia.' } },
    { title: { beginner: 'Gộp hai trạm giống nhau nhất', engineer: 'ToMe: chỉ nhìn đặc trưng', expert: 'Độ giống không biết khoảng cách' }, enter: () => show({ view: 'do', times: 2 }),
      text: { beginner: 'A và H đều có 500 xe, giống hệt nhau. Gộp luôn! Nhưng một trạm ở bờ Tây, một trạm ở bờ Đông. Trạm mới nằm giữa sông.', engineer: 'Cách này ổn với ảnh, nơi hai mảng trời giống nhau thay thế được cho nhau. Trên đồ thị nó tạo ra lối tắt không có thật.', expert: 'Gộp A với H là thêm một cạnh trọng số vô hạn giữa hai cụm. Mọi đại lượng phụ thuộc khoảng cách đều sai theo.' } },
    { title: { beginner: 'Chỉ gộp trạm có đường nối', engineer: 'Ràng buộc: cặp phải là một cạnh', expert: 'Ràng buộc cứng rẻ hơn hàm phạt' }, enter: () => show({ view: 'do', rule: 'duong', times: 4 }),
      text: { beginner: 'Thêm một luật: phải giống nhau, và phải có đường đi thẳng tới nhau. Tám trạm còn bốn, mà bờ nào vẫn ở bờ ấy.', engineer: 'WiCoM chỉ xét hai token liền nhau trên cùng một hàng của bảng đo. Ghép tham lam theo điểm, mỗi token dùng một lần.', expert: 'Tham lam trên các cạnh với tổng điểm không âm đạt ít nhất nửa điểm tốt nhất. Bấy nhiêu đủ cho một bước chạy lúc suy luận.' } },
    { title: { beginner: 'Tính tay cây cầu mới', engineer: 'Gộp mềm: A′ = SᵀAS, X′ = SᵀX', expert: 'Gộp mềm bảo toàn điều gì' }, enter: () => show({ view: 'tinh' }), select: ['A2', 0, 1],
      text: { beginner: 'Bốn trạm nối hàng: 1 và 2 ở bờ Tây, 3 và 4 ở bờ Đông. Trạm 2 thuộc bờ Tây 0,8 phần, vì nó đứng gần cầu. Bấm từng ô để xem số ở đâu ra.', engineer: 'Mỗi hàng của S cộng lại bằng 1 nên tổng của A và tổng từng cột của X đều giữ nguyên. Nhờ vậy S học được bằng gradient.', expert: 'SᵀLS vẫn là một Laplacian hợp lệ. Nhưng bảo toàn tổng không có nghĩa là bảo toàn phổ: kéo S về 0,5 để thấy hai nhóm nhoè làm một.' } },
    { title: { beginner: 'Đo thật với sóng 5G', engineer: 'WiCoM, Bảng IV', expert: 'Biết hàng lối thì lệch ít hơn, vẫn lệch nhiều' }, enter: () => show({ view: 'that' }),
      text: { beginner: 'Sóng điện thoại được ghi thành một bảng có hàng có cột. Ba cách gộp ô trong bảng, rồi bắt máy đoán chiếc điện thoại ở đâu.', engineer: 'ToMe chỉ nhìn độ giống. PiToMe thêm năng lượng để giữ token đáng chú ý. WiCoM thêm ràng buộc cùng hàng.', expert: 'Ở κ = 20, WiCoM vẫn lệch gấp 2,3 lần bản không gộp. Ràng buộc cấu trúc làm đường cong thoải hơn chứ không làm nó phẳng.' } },
  ]);
});
