import { explorer, h, num, pct, s, vn, type Cell, type CustomBlock } from '../../_shared/o-ly/kit';
import { Plane } from '../../_shared/o-ly/parts';
import { BUDGET, CEILING, LUCK, RADIUS, REAL, SEED, TILES, all, fill, judge, near, next, readable, worth, type Rule } from './model';

const GROUND: Record<string, string> = { '.': 'land', ':': 'field', '=': 'dike', '#': 'house', '^': 'slope', A: 'peak', '~': 'water', o: 'haze', O: 'cloud' };
const photo = (text: string) => s('svg', { viewBox: '0 0 10 10', 'shape-rendering': 'crispEdges', 'aria-hidden': 'true' }, ...text.split('|').flatMap((row, y) => [...row].map((c, x) => s('rect', { x, y, width: 1.02, height: 1.02, class: `ls-${GROUND[c]}` }))));

explorer('label-selection-explainer', (ex) => {
  let picked: number[] = [], rule: Rule = 'both', real = false, look = 3, full = false;
  // Màn hẹp thì các bảng xếp dọc, không còn đứng thẳng hàng với kho ảnh, nên bảng nào cũng phải tự ghi tên hàng.
  const thin = matchMedia('(max-width: 1000px)'), lines = () => (thin.matches ? names : all.length);
  thin.addEventListener('change', () => ex.refresh());
  const names = TILES.map((t) => t.name), where = (i: number) => names[i], toy = () => real;
  const state = (i: number) => (picked.includes(i) ? 'done' : readable(picked).includes(i) ? 'read' : 'wait');
  const toggle = (i: number) => {
    full = !picked.includes(i) && picked.length >= BUDGET;
    if (!full) picked = picked.includes(i) ? picked.filter((j) => j !== i) : [...picked, i];
    look = i; ways.set('' as Rule); ex.refresh();
  };

  const list = h('div', { class: 'ls-list ex-plug' });
  const rows = TILES.map((t, i) => { const note = h('small'); const row = h('button', { type: 'button', class: 'ls-tile', onclick: () => toggle(i) }, photo(t.picture), h('span', {}, h('b', {}, t.name), note)); list.append(row); return { row, note }; });
  const tiles: CustomBlock = {
    id: 'tiles', el: list, hidden: toy, title: { beginner: 'Kho ảnh', engineer: 'Kho chưa có nhãn' }, note: { beginner: 'bấm vào ảnh để tô', engineer: 'bấm để gán nhãn' },
    render: () => rows.forEach(({ row, note }, i) => {
      const now = state(i);
      row.className = `ls-tile is-${now}${i === look ? ' is-look' : ''}`;
      row.setAttribute('aria-pressed', String(now === 'done'));
      note.textContent = now === 'done' ? (TILES[i].cloud ? 'tô mà không thấy gì' : 'cô đã tô') : now === 'read' ? 'máy đọc được' : TILES[i].cloud ? 'mây che kín' : 'máy chưa đọc được';
    }),
  };

  // Bản đồ hoàn cảnh: mỗi tấm đã tô là một chiếc ô che các tấm đứng cách nó không quá ba bước.
  const plane = new Plane(384, 376, [-0.9, 11.1], [-0.9, 11.3], { l: 6, r: 6, t: 6, b: 24 }, 'Bản đồ hoàn cảnh: càng sang phải càng dốc, càng lên cao càng nhiều nhà');
  plane.el.classList.add('ls-map');
  const score = h('div', { class: 'ls-score' });
  const css = (name: string) => `var(--${name})`;
  const draw = () => {
    plane.clear();
    for (let v = 0; v <= 11; v++) plane.add(s('line', { class: 'rule', x1: plane.x(v), x2: plane.x(v), y1: plane.y(11), y2: plane.y(0) }), s('line', { class: 'rule', x1: plane.x(0), x2: plane.x(11), y1: plane.y(v), y2: plane.y(v) }));
    const roof = ([x, y]: readonly number[]) => s('path', { class: 'ls-roof', d: `M${plane.x(x - RADIUS)} ${plane.y(y)}L${plane.x(x)} ${plane.y(y + RADIUS)}L${plane.x(x + RADIUS)} ${plane.y(y)}L${plane.x(x)} ${plane.y(y - RADIUS)}Z` });
    plane.frame(roof(SEED), ...picked.filter((i) => !TILES[i].cloud).map((i) => roof(TILES[i].at)));
    const from = near(look, picked), [x0, y0] = from.from < 0 ? SEED : TILES[from.from].at, [x1, y1] = TILES[look].at;
    if (from.steps) plane.add(s('path', { class: 'ls-walk', d: `M${plane.x(x1)} ${plane.y(y1)}H${plane.x(x0)}V${plane.y(y0)}` }));
    plane.add(s('rect', { x: plane.x(0) - 6, y: plane.y(0) - 6, width: 12, height: 12, fill: css('q') }));
    TILES.forEach((t, i) => {
      const now = state(i), color = css(now === 'done' ? 'q' : now === 'read' ? 'v' : 'k'), [x, y] = [plane.x(t.at[0]), plane.y(t.at[1])];
      const left = t.at[0] > 7, near0 = i === 0;
      plane.add(now === 'done' ? s('rect', { x: x - 8, y: y - 8, width: 16, height: 16, fill: color }) : s('circle', { cx: x, cy: y, r: 7, fill: now === 'read' ? color : css('color-surface'), stroke: color, 'stroke-width': 3 }),
        s('text', { class: 'ls-name', x: near0 ? x + 12 : left ? x - 13 : x + 13, y: near0 ? y + 17 : y + 5, 'text-anchor': left ? 'end' : 'start' }, t.name),
        s('circle', { class: 'ls-pin', cx: x, cy: y, r: 13, fill: 'transparent', onclick: () => toggle(i), onpointerenter: () => { if (look !== i) { look = i; draw(); } } }));
    });
    if (from.steps) { const up = Math.abs(y1 - y0) >= Math.abs(x1 - x0); plane.add(s('text', { class: 'strong', x: up ? plane.x(x0) + 7 : (plane.x(x0) + plane.x(x1)) / 2, y: up ? (plane.y(y0) + plane.y(y1)) / 2 + 5 : plane.y(y1) - 8, 'text-anchor': up ? 'start' : 'middle' }, `${from.steps} bước`)); }
    plane.add(s('text', { x: plane.x(0), y: 372 }, 'đất phẳng'), s('text', { x: plane.x(11), y: 372, 'text-anchor': 'end' }, 'sang phải: dốc hơn'), s('text', { x: plane.x(11), y: plane.y(11) + 16, 'text-anchor': 'end' }, 'lên cao: nhiều nhà hơn'));
  };
  const map: CustomBlock = {
    id: 'map', el: h('div', { class: 'ex-plug' }, score, plane.el), hidden: toy, from: ['pick'],
    render: () => {
      const n = readable(picked).length;
      score.replaceChildren(h('p', {}, h('b', {}, `Máy đọc được ${n}/8 tấm`), h('span', {}, ...all.map((k) => h('i', { class: k < n ? 'on' : '' })))),
        h('small', { html: full ? 'Hết ba buổi tối rồi. Bấm vào một tấm đã tô để bỏ bớt.' : `Đã tô ${picked.length}/${BUDGET}. Nhắm mắt bốc ba tấm thì trung bình đọc được ${vn(LUCK, 1)} tấm.` }));
      draw();
    },
  };

  // Số đo thật của bài báo: 6 cách chọn trận lũ, càng lên cao càng trúng, càng sang trái càng ít phải tô.
  const chart = new Plane(thin.matches ? 470 : 960, 370, [62, 142], [0.475, 0.572], { l: 62, r: 20, t: 34, b: 46 }, 'Sáu cách chọn trận lũ: số tấm phải tô và độ trúng');
  const spots: CustomBlock = {
    id: 'real', el: chart.el as unknown as HTMLElement, wide: true, hidden: () => !real, title: { beginner: 'Đo thật trên 11 trận lũ', engineer: 'Sen1Floods11, để dành từng trận', expert: 'Sen1Floods11, để dành từng trận' },
    note: { beginner: 'lên cao là máy tô trúng nhiều hơn, sang trái là cô đỡ phải tô', engineer: 'chọn 2 hoặc 3 trận, U-Net, trung bình 3 lần chạy', expert: 'trục dọc không bắt đầu từ 0: cả sáu điểm nằm trong 5 điểm phần trăm' },
    render: () => {
      chart.clear().axes(thin.matches ? [80, 100, 120, 140] : [70, 80, 90, 100, 110, 120, 130, 140], [0.48, 0.5, 0.52, 0.54, 0.56], 'số tấm phải tô', '', (v) => vn(v), (v) => pct(v));
      chart.add(s('text', { class: 'strong', x: 8, y: 16 }, 'phần tô trúng ở trận lũ mới (IoU)'));
      chart.line([[62, CEILING], [142, CEILING]], css('color-text'), 1.8, { 'stroke-dasharray': '6 6' });
      chart.text('tô cả mười trận còn lại: 56,4%', 141, CEILING, { dy: 19, 'text-anchor': 'end' });
      REAL.forEach((r, i) => {
        const best = i === REAL.length - 1, right = r.chips > (thin.matches ? 110 : 125), over = r.name === 'bốc thăm';
        chart.dot(r.chips, r.iou, best ? 11 : 8, css(best ? 'v' : 'q'), { onclick: () => tell(i), onpointerenter: () => tell(i) });
        chart.text(r.name, r.chips, r.iou, { dx: right || over ? 0 : 16, dy: right ? 28 : over ? 28 : 5, 'text-anchor': right && thin.matches ? 'end' : right || over ? 'middle' : 'start', class: best ? 'strong' : undefined });
      });
    },
  };
  const tell = (i: number) => {
    const r = REAL[i];
    ex.clear();
    ex.idle({
      beginner: `Chọn <b>${r.name}</b>: phải tô khoảng ${vn(r.chips, 0)} tấm, máy tô trúng <mark>${pct(r.iou, 1)}</mark> ở trận lũ chưa từng thấy.`,
      engineer: `<b>${r.name}</b>: IoU nước <mark>${vn(r.iou, 3)}</mark>, trung bình ${vn(r.chips, 1)} tấm có nhãn.`,
      expert: `<b>${r.name}</b>: IoU nước <mark>${vn(r.iou, 3)}</mark> với ${vn(r.chips, 1)} tấm. Với 11 trận lũ, chênh dưới khoảng 0,045 tới 0,07 thì phép thử không đủ sức nhìn ra.`,
    });
  };

  const see = (i: number) => { if (look !== i) { look = i; rows.forEach(({ row }, k) => row.classList.toggle('is-look', k === i)); draw(); } };
  ex.graph([
    tiles,
    { id: 'ask', tone: 'q', hidden: toy, title: { beginner: 'Ba máy đoán: có ngập không?', engineer: 'p(ngập) của ba mô hình', expert: 'Ensemble T = 3' }, note: { beginner: 'chắc bao nhiêu phần trăm là có', engineer: 'T × N, đơn vị %' }, rows: lines, cols: () => ['máy<br>1', 'máy<br>2', 'máy<br>3'], value: (i, t) => TILES[i].ask[t], where: (i, t) => `${where(i)}, máy ${t + 1}`, shade: (v) => v / 100,
      trace: (i, t) => { see(i); const v = TILES[i].ask[t]; return { calc: { beginner: `Tấm ${where(i)}: máy ${t + 1} nói chắc <mark>${v}%</mark> là có ngập. ${v === 50 ? 'Nửa nọ nửa kia, tức là chịu.' : v > 80 || v < 20 ? 'Nó khá chắc.' : 'Nó còn lưỡng lự.'} Điểm phân vân của riêng nó: ${vn(judge(i).each[t])}.`, engineer: `p<sub>${t + 1}</sub> = ${vn(v / 100)}, H(p<sub>${t + 1}</sub>) = <mark>${vn(judge(i).each[t])}</mark> bit`, expert: `H(p<sub>${t + 1}</sub>) = <mark>${vn(judge(i).each[t])}</mark> bit. Ba mô hình này chưa được dạy lại giữa hai lần chọn: đó là điều kiện của chọn theo lô.` } }; } },
    { id: 'judge', tone: 'w', hidden: toy, title: { beginner: 'Hỏi máy', engineer: 'Bất định', expert: 'Bất định' }, note: { beginner: 'từ 0 tới 1', engineer: 'bit' }, rows: lines, cols: () => ['phân<br>vân', 'cãi<br>nhau'], value: (i, c) => (c ? judge(i).fight : judge(i).group), toneOf: (_, c) => (c ? 'k' : 'w'), shade: (v) => v, where: (i, c) => `${where(i)}, ${c ? 'cãi nhau' : 'phân vân'}`,
      trace: (i, c) => {
        see(i);
        const j = judge(i), uses: [string, Cell[]][] = [['ask', [0, 1, 2].map((t) => [i, t] as const)]], sum = TILES[i].ask.map((v) => num('q', v)).join(' + ');
        if (!c) return { uses, calc: { beginner: `Trung bình ba máy: <span class="eq">(${sum}) ÷ 3 = ${vn(j.average)}%</span>. Tra bảng phân vân: <mark>${vn(j.group)}</mark> điểm. ${j.group === 1 ? 'Cao nhất có thể.' : ''}`, engineer: `H(<span style="text-decoration:overline">p</span>) với <span style="text-decoration:overline">p</span> = ${vn(j.average / 100)}: <span class="eq">−Σ p·log₂p = <mark>${vn(j.group)}</mark></span> bit`, expert: `Tổng bất định H(<span style="text-decoration:overline">p</span>) = <mark>${vn(j.group)}</mark>. Con số này trộn hai thứ khác hẳn nhau: chưa học, và không thể biết.` } };
        return { uses: [...uses, ['judge', [[i, 0]]]], calc: { beginner: `<p>Cả nhóm phân vân ${vn(j.group)}. Riêng từng máy thì chỉ phân vân (${j.each.map((v) => vn(v)).join(' + ')}) ÷ 3 = ${vn(j.own)}.</p><p>Phần chênh là do cãi nhau: <span class="eq">${num('w', j.group)} − ${vn(j.own)} = <mark>${vn(j.fight)}</mark></span></p>`, engineer: `BALD = H(<span style="text-decoration:overline">p</span>) − mean H(p<sub>t</sub>) = <span class="eq">${num('w', j.group)} − ${vn(j.own)} = <mark>${vn(j.fight)}</mark></span> bit`, expert: `Thông tin tương hỗ giữa nhãn và tham số: <span class="eq">${num('w', j.group)} − ${vn(j.own)} = <mark>${vn(j.fight)}</mark></span>. Chấm từng tấm một, nên hai tấm gần trùng cùng được điểm cao.` } };
      } },
    { id: 'pick', tone: 'out', hidden: toy, title: { beginner: 'Có đáng tô không?', engineer: 'Hàm thu thập', expert: 'Hàm thu thập' }, note: { beginner: 'nhân hai số lại', engineer: 'BALD × khoảng cách' }, rows: lines, cols: () => ['khác<br>lạ', 'điểm<br>chọn'], value: (i, c) => (c ? (picked.includes(i) ? NaN : worth(i, picked)) : near(i, picked).steps), text: (i, c, v) => (c && picked.includes(i) ? 'đã tô' : vn(v)), toneOf: (_, c) => (c ? 'out' : 'v'), shade: (v) => (Number.isFinite(v) ? v / (v > 4 ? 15 : 4) : 0), where: (i, c) => `${where(i)}, ${c ? 'điểm chọn' : 'khác lạ'}`,
      trace: (i, c) => {
        see(i);
        const n = near(i, picked), who = n.from < 0 ? 'tấm ruộng năm ngoái' : TILES[n.from].name, [x1, y1] = TILES[i].at, [x0, y0] = n.from < 0 ? SEED : TILES[n.from].at, dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
        if (!c) return { calc: { beginner: picked.includes(i) && !TILES[i].cloud ? `Tấm này đã tô rồi, cách chính nó <mark>0</mark> bước.` : `Tấm đã tô gần nhất là ${who}. Đi ngang ${dx} bước, đi dọc ${dy} bước: <span class="eq">${dx} + ${dy} = <mark>${n.steps}</mark></span> bước. ${n.steps <= RADIUS ? 'Không quá 3 bước nên máy đọc được.' : 'Xa quá, máy chưa đọc được.'}`, engineer: `min<sub>j∈S</sub> ‖x<sub>i</sub> − x<sub>j</sub>‖₁ = <span class="eq">${dx} + ${dy} = <mark>${n.steps}</mark></span>, đạt tại ${who}`, expert: `Khoảng cách tới tập đã chọn: <mark>${n.steps}</mark>. Cột này tính được trước khi có bất kỳ nhãn nào; hai cột bên trái thì không.` } };
        if (picked.includes(i)) return { calc: 'Tấm này đã tô rồi.' };
        const f = judge(i).fight;
        return { uses: [['judge', [[i, 1]]], ['pick', [[i, 0]]]], calc: { beginner: `Cãi nhau ${vn(f)}, cách tấm đã tô ${n.steps} bước: <span class="eq">${num('k', f)} × ${num('v', n.steps)} = <mark>${vn(worth(i, picked))}</mark></span>${i === next('both', picked) ? '. Cao nhất kho, nên tô tấm này tiếp.' : ''}`, engineer: `a(i) = BALD(i) × d(i, S) = <span class="eq">${num('k', f)} × ${num('v', n.steps)} = <mark>${vn(worth(i, picked))}</mark></span>${i === next('both', picked) ? ', lớn nhất trong kho' : ''}`, expert: `<span class="eq">${num('k', f)} × ${num('v', n.steps)} = <mark>${vn(worth(i, picked))}</mark></span>. Phép nhân là một lựa chọn tiện tay: đổi thang khoảng cách là đổi thứ tự, và không có lý thuyết nào chọn hộ.` } };
      } },
    map, spots,
  ], [['tiles'], ['ask'], ['judge'], ['pick'], ['map'], ['real']], 'end');

  const ways = ex.choice<Rule>({ beginner: 'Tô ba tấm', engineer: 'Chọn S theo', expert: 'Chọn S theo' }, [['doubt', 'phân vân nhất'], ['fight', 'cãi nhau nhất'], ['far', 'khác lạ nhất'], ['both', 'cãi nhau × khác lạ']], '' as Rule, (v) => { rule = v; picked = fill(v); full = false; });
  const only = [ex.controls.lastElementChild as HTMLElement];
  ex.button('Tô thêm một tấm', () => { full = picked.length >= BUDGET; if (!full) { look = next(rule, picked); picked = [...picked, look]; } }); only.push(ex.controls.lastElementChild as HTMLElement);
  ex.button('Xoá hết', () => { picked = []; full = false; ways.set('' as Rule); }); only.push(ex.controls.lastElementChild as HTMLElement);
  const use = (way: Rule | null, count = BUDGET, at = 3, measured = false) => {
    real = measured; rule = way ?? 'both'; full = false; look = at; picked = [];
    if (way) while (picked.length < count) picked.push(next(way, picked));
    ways.set((way && count === BUDGET ? way : '') as Rule);
    only.forEach((el) => { el.hidden = measured; });
    ex.refresh();
  };
  ex.setSteps([
    { title: { beginner: 'Kho có tám tấm, chỉ tô được ba', engineer: 'Bài toán phủ với ngân sách 3', expert: 'Mỗi nhãn là một vùng phủ' }, focus: ['tiles', 'map'], enter: () => { use(null); ex.clear(); ex.idle({ beginner: 'Mỗi tấm tô xong như một chiếc ô: tấm nào đứng cách nó không quá 3 bước thì được che, máy đọc được. Thử tìm ba tấm che được nhiều nhất.', engineer: 'Mẫu nằm trong bán kính 3 (khoảng cách L1) của một mẫu có nhãn thì coi như đọc được.' }); },
      text: { beginner: 'Cô đã có sẵn một tấm ruộng tô từ năm ngoái (ô vuông ở góc bản đồ). Giờ bấm vào ba tấm ảnh bạn muốn tô, và xem máy đọc được mấy tấm.', engineer: 'Chọn S với |S| = 3 để số mẫu nằm trong bán kính δ = 3 quanh S là lớn nhất. Tấm ruộng năm ngoái là tập nhãn khởi đầu.', expert: 'Hình thoi là quả cầu L1 bán kính 3. Hai nhãn chồng quả cầu lên nhau là tiền mua hai lần cùng một thông tin.' } },
    { title: { beginner: 'Tô tấm máy phân vân nhất?', engineer: 'Lấy mẫu theo entropy', expert: 'Entropy trộn hai loại bất định' }, focus: ['tiles', 'ask', 'judge', 'map'], enter: () => use('doubt', BUDGET, 7), select: ['judge', 7, 0],
      text: { beginner: 'Nghe hợp lý, mà hoá ra tệ: ba tấm điểm cao nhất là một tấm mây và hai bờ đê giống nhau. Tô xong, máy vẫn chỉ đọc được 3 tấm như lúc đầu.', engineer: 'Top 3 theo H(<span style="text-decoration:overline">p</span>) gồm một ảnh mây (không gán nhãn được) và hai ảnh gần trùng. Độ phủ giữ nguyên 3/8, thua cả bốc thăm.', expert: 'Thua bốc thăm không phải tai nạn của ví dụ này. Lấy mẫu theo bất định dồn vào vùng nhiễu và vùng đông mẫu trùng.' } },
    { title: { beginner: 'Mây mù, hay chưa ai dạy?', engineer: 'BALD: phần bất định do mô hình bất đồng', expert: 'BALD bỏ được nhiễu, chưa bỏ được trùng lặp' }, focus: ['ask', 'judge', 'map'], enter: () => use('fight', BUDGET, 3), select: ['judge', 3, 1],
      text: { beginner: 'Tấm mây: cả ba máy cùng chịu, không ai cãi ai, 0 điểm. Tấm phố: một máy nói có, hai máy nói không. Cãi nhau tức là chưa ai dạy. Nhưng xem kìa, hai tấm đầu bảng cùng là phố.', engineer: 'Mây có H(<span style="text-decoration:overline">p</span>) = 1 nhưng từng mô hình cũng có H = 1, nên BALD = 0. Top 3 giờ là Phố 1, Phố 2, Núi: hết mây, còn trùng.', expert: 'Điểm chấm riêng từng mẫu nên tổng điểm của lô đếm trùng thông tin. BatchBALD sửa bằng thông tin tương hỗ chung của cả lô.' } },
    { title: { beginner: 'Tấm sau phải khác tấm trước', engineer: 'Nhân với khoảng cách tới tập đã chọn', expert: 'Tham lam trên một hàm thu thập có phạt trùng' }, focus: ['judge', 'pick', 'map'], enter: () => use('both', 1, 4), select: ['pick', 4, 1],
      text: { beginner: 'Vừa tô xong Phố 1. Phố 2 từ 3,36 điểm tụt còn 0,84, vì nó giờ chỉ cách một tấm đã tô 3 bước. Bấm “Tô thêm một tấm” hai lần nữa xem cô tô gì.', engineer: 'Sau mỗi lần chọn, cập nhật d(i, S) cho mọi mẫu, O(N). Điểm của mẫu gần trùng sụt ngay dù BALD không đổi.', expert: 'Bỏ hẳn cột cãi nhau, chỉ giữ khác lạ, vẫn phủ 7/8. Ở ngân sách nhỏ, phần lớn lợi ích đến từ đa dạng chứ không từ bất định.' } },
    { title: { beginner: 'Mười một trận lũ thật', engineer: 'Chọn cả trận lũ, trước khi có nhãn', expert: 'Hơn chia theo châu lục, chưa chắc hơn bốc thăm' }, enter: () => { use(null, BUDGET, 3, true); tell(5); },
      text: { beginner: 'Lúc chưa tô tấm nào thì chưa có máy để hỏi, chỉ còn cột “khác lạ”. Nhóm nghiên cứu so lý lịch từng trận: mưa, dốc, ruộng, phố. Bấm từng chấm để so các cách chọn.', engineer: 'Lý lịch 37 biến, chuẩn hoá, sáu họ biến nặng bằng nhau, chọn bằng k-center tham lam. Cùng IoU với “trận nhiều ảnh nhất” mà ít hơn 45% số tấm.', expert: 'So với chia theo châu lục: +0,047 IoU, p = 0,032. So với bốc thăm: 0,536 và 0,520, không đủ lực để kết luận.' } },
  ]);
});
