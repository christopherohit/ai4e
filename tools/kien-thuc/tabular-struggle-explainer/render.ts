import { explorer, h, num, pct, s, say, vn, type Text } from '../../_shared/o-ly/kit';
import { Plane, bars } from '../../_shared/o-ly/parts';
import { BOARD, BOOK, PAPER, ask, copied, correct, cut, forge, grow, judge, junkCuts, leaves, obeys, sample, usual, type Row, type Shape, type Tree, type Way } from './model';

type View = 'so' | 'dao' | 'cay' | 'that';
const css = (name: string) => `var(--${name})`;
explorer('tabular-struggle-explainer', (ex) => {
  let view: View = 'so', way: Way = 'cot', seed = 3, side: 'doc' | 'ngang' = 'doc', at = 0, times = false, shape: Shape = 'goc', depth = 2, junk = 0, bag = 1;
  const on = (...v: View[]) => () => !v.includes(view), fake = () => forge(way, seed);

  const ledger = (rows: () => Row[], check: boolean) => { const el = h('table', { class: 'tb-so ex-plug' }); return { el, render: () => el.replaceChildren(h('thead', {}, h('tr', {}, ...['số cái', 'giá (nghìn)', 'tổng'].map((t) => h('th', {}, t)), check ? h('th', {}, '') : '')), h('tbody', {}, ...rows().map((r) => h('tr', { class: check && !obeys(r) ? 'bad' : check && copied(r) ? 'copy' : '' }, ...r.map((v) => h('td', {}, String(v))), check ? h('td', { class: 'tb-note' }, obeys(r) ? (copied(r) ? 'chép' : 'mới') : `sai, phải ${r[0] * r[1]}`) : '')))) }; };
  const real = ledger(() => BOOK, false), copy = ledger(fake, true);

  // ---------- Bàn cờ và một nhát dao ----------
  const board = new Plane(400, 380, [-1, 1], [-1, 1], { l: 34, r: 12, t: 26, b: 40 }, 'Bàn cờ đỏ xanh và một nhát dao');
  const axis = (p: (typeof BOARD)[number]) => (times ? p.x * p.y : side === 'doc' ? p.x : p.y), chop = () => cut(axis, at);
  const drawBoard = () => {
    board.clear().axes([-1, -0.5, 0, 0.5, 1], [-1, -0.5, 0, 0.5, 1], times ? 'cột 1 × cột 2' : 'cột 1', '', (v) => vn(v), (v) => vn(v)).add(s('text', { class: 'strong', x: 34, y: 14 }, 'cột 2'));
    BOARD.forEach((p) => board.dot(times ? p.x * p.y : p.x, p.y, 7.5, css(p.z ? 'k' : 'q'), { opacity: 0.85 }));
    board.line(side === 'doc' || times ? [[at, -1], [at, 1]] : [[-1, at], [1, at]], css('color-text'), 4);
  };
  // ---------- Cây nhiều tầng ----------
  const field = new Plane(400, 380, [-1, 1], [-1, 1], { l: 34, r: 12, t: 26, b: 40 }, 'Vùng mà cây quyết định đoán');
  let made: { key: string; tree: Tree; score: number; train: ReturnType<typeof sample> } | null = null, mean = { key: '', value: 0 };
  const typical = () => { const key = `${shape}|${depth}|${junk}`; if (mean.key !== key) mean = { key, value: usual(shape, depth, junk) }; return mean.value; };
  const tree = () => { const key = `${shape}|${depth}|${junk}|${bag}`; if (made?.key !== key) { const train = sample(shape, 300, junk, bag), t = grow(train, depth); made = { key, tree: t, train, score: correct(t, sample(shape, 2000, junk, 99)) }; } return made!; };
  const drawField = () => {
    const { tree: t, train } = tree(), n = 40, blank = Array.from({ length: junk }, () => 0);
    field.clear();
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = -1 + (i + 0.5) * 2 / n, y = -1 + (j + 0.5) * 2 / n; field.add(s('rect', { x: field.x(x - 1 / n), y: field.y(y + 1 / n), width: field.x(1) / n * 1.92, height: (field.y(-1) - field.y(1)) / n + 0.6, fill: css(ask(t, [x, y, ...blank]) ? 'k' : 'q'), opacity: 0.2 })); }
    field.axes([-1, -0.5, 0, 0.5, 1], [-1, -0.5, 0, 0.5, 1], 'cột 1', '', (v) => vn(v), (v) => vn(v)).add(s('text', { class: 'strong', x: 34, y: 14 }, 'cột 2'));
    train.X.forEach((r, i) => field.dot(r[0], r[1], 3.4, css(train.y[i] ? 'k' : 'q')));
  };

  ex.graph([
    { id: 'real', el: real.el, render: real.render, hidden: on('so'), title: { beginner: 'Sổ thật', engineer: 'Dữ liệu thật' }, note: { beginner: 'tám lần bán bánh', engineer: 'luật: cột 1 × cột 2 = cột 3' } },
    { id: 'fake', el: copy.el, render: copy.render, hidden: on('so'), title: { beginner: 'Sổ giả', engineer: 'Dữ liệu tổng hợp' }, note: { beginner: 'gạch chéo là dòng tính sai tiền', engineer: 'gạch chéo: vi phạm luật' } },
    { ...bars('cham', { beginner: 'Chấm điểm cuốn sổ giả', engineer: 'Bốn thước đo' }, () => { const j = judge(fake()); return [{ label: say({ beginner: 'từng cột giống sổ thật', engineer: '1 − KS, trung bình ba cột' }), p: j.column, text: pct(j.column), tone: 'q' }, { label: say({ beginner: 'dòng đúng luật nhân', engineer: 'thoả ràng buộc' }), p: j.law, text: pct(j.law), tone: j.law < 1 ? 'k' : 'v' }, { label: say({ beginner: 'dòng mới, không chép', engineer: 'không trùng dòng thật' }), p: j.fresh, text: pct(j.fresh), tone: j.fresh < 0.4 ? 'k' : 'v' }, { label: say({ beginner: 'thám tử nhận ra đồ giả', engineer: 'AUC của bộ phân biệt' }), p: j.detective, text: pct(j.detective), tone: 'out', hit: true }]; }, { beginner: 'thám tử được 50% là chỉ đoán mò', engineer: 'AUC 50% là không phân biệt được' }), hidden: on('so') },
    { id: 'ban', el: board.el as unknown as HTMLElement, hidden: on('dao'), from: [], title: { beginner: 'Bàn cờ đỏ xanh', engineer: 'XOR hai cột' }, note: { beginner: '32 chấm đỏ, 32 chấm xanh', engineer: 'nhãn = 1 khi hai cột trái dấu' }, render: drawBoard },
    { id: 'dem', tone: 'out', hidden: on('dao'), from: ['ban'], title: { beginner: 'Hai bên nhát dao', engineer: 'Hai nhánh con' }, note: { beginner: 'độ lẫn 0,5 là lẫn nhất, 0 là sạch', engineer: 'Gini' }, rows: () => (times || side === 'doc' ? ['bên trái', 'bên phải'] : ['bên dưới', 'bên trên']), cols: () => ['đỏ', 'xanh', 'độ lẫn'],
      value: (r, c) => { const part = BOARD.filter((p) => (axis(p) <= at) === !r), ones = part.reduce((a, p) => a + p.z, 0); return c === 0 ? ones : c === 1 ? part.length - ones : r ? chop().right : chop().left; }, toneOf: (_, c) => (['k', 'q', 'out'] as const)[c], shade: (v) => (v > 1 ? v / 40 : v),
      trace: (r, c) => { const part = BOARD.filter((p) => (axis(p) <= at) === !r), ones = part.reduce((a, p) => a + p.z, 0), n = part.length; return { calc: c < 2 || !n ? { beginner: `Bên này có ${n} chấm, trong đó <mark>${c ? n - ones : ones}</mark> chấm ${c ? 'xanh' : 'đỏ'}.` } : { beginner: `Đỏ chiếm ${vn(ones / n)}, xanh chiếm ${vn(1 - ones / n)}. <span class="eq">1 − ${num('k', ones / n)}² − ${num('q', 1 - ones / n)}² = <mark>${vn(r ? chop().right : chop().left)}</mark></span>`, engineer: `<span class="eq">G = 1 − ${num('k', ones / n)}² − ${num('q', 1 - ones / n)}² = <mark>${vn(r ? chop().right : chop().left)}</mark></span>` } }; } },
    { id: 'cay', el: field.el as unknown as HTMLElement, hidden: on('cay'), from: [], title: { beginner: 'Cây chia bàn thành các mảnh', engineer: 'Vùng dự đoán của cây' }, note: { beginner: 'nền màu là lời đoán, chấm là bài tập', engineer: '300 mẫu huấn luyện; cột rác đặt bằng 0' }, render: drawField },
    { ...bars('diem', { beginner: 'Cây học được tới đâu?', engineer: 'Kết quả' }, () => { const { tree: t, score } = tree(), cuts = leaves(t) - 1; return [{ label: say({ beginner: 'đúng trên đề mới', engineer: 'độ đúng, 2.000 mẫu mới' }), p: score, text: pct(score), tone: score > 0.9 ? 'v' : 'k', hit: true }, { label: say({ beginner: 'trung bình 12 bộ bài tập', engineer: 'trung bình 12 tập huấn luyện' }), p: typical(), text: pct(typical()), tone: typical() > 0.9 ? 'v' : 'k' }, { label: say({ beginner: 'số nhát dao', engineer: 'số nút cắt' }), p: cuts / 26, text: `${cuts}`, tone: 'q' }, { label: say({ beginner: 'nhát dao phí vào cột rác', engineer: 'nút cắt trên cột nhiễu' }), p: junkCuts(t) / 26, text: `${junkCuts(t)}`, tone: 'w' }]; }, { beginner: '50% là đoán mò', engineer: 'CART tham lam, tiêu chuẩn Gini' }), hidden: on('cay') },
    { id: 'pham', tone: 'k', hidden: on('that'), from: [], title: { beginner: 'Bao nhiêu dòng giả phạm luật?', engineer: 'Tỉ lệ vi phạm ràng buộc' }, note: { beginner: 'năm máy làm giả, năm bảng; càng đậm càng tệ', engineer: 'StruggleTab, Bảng 7; càng thấp càng tốt' }, rows: () => [...PAPER.models], cols: () => PAPER.sets.map(say), value: (r, c) => PAPER.broken[r][c], text: (_, __, v) => (Number.isFinite(v) ? pct(v) : ''), shade: (v) => v * 0.9,
      trace: (r, c) => ({ calc: { beginner: Number.isFinite(PAPER.broken[r][c]) ? `Luật của bảng này: ${PAPER.rules[c]}. ${PAPER.models[r]} làm sai <mark>${pct(PAPER.broken[r][c])}</mark> số dòng.` : `${PAPER.models[r]} không làm được bảng có cột chữ.` } }) },
  ], [['real', 'ban', 'cay'], [{ op: 'làm giả', hidden: () => view !== 'so' }], ['fake', 'dem'], ['cham', 'diem', 'pham']]);

  const kind = ex.choice<Way>({ beginner: 'Cách làm giả', engineer: 'Bộ sinh' }, [['cot', 'xáo từng cột'], ['luat', 'xáo rồi tính lại tổng'], ['chep', 'chép y nguyên']], way, (v) => { way = v; });
  ex.button('Làm bảng khác', () => { seed += 1; });
  const dir = ex.choice<'doc' | 'ngang'>({ beginner: 'Nhát dao', engineer: 'Cắt theo' }, [['doc', 'dọc'], ['ngang', 'ngang']], side, (v) => { side = v; ex.clear(); });
  const place = ex.slider({ beginner: 'Đặt ở', engineer: 'Ngưỡng' }, { min: -0.9, max: 0.9, step: 0.1, value: 0, format: (v) => vn(v, 1) }, (v) => { at = Math.abs(v) < 1e-9 ? 0 : v; });
  const mult = ex.toggle({ beginner: 'Thêm cột: cột 1 × cột 2', engineer: 'Thêm đặc trưng x₁·x₂' }, false, (v) => { times = v; ex.clear(); });
  const pick = ex.choice<Shape>({ beginner: 'Hình phải học', engineer: 'Hàm đích' }, [['goc', 'một góc'], ['cheo', 'đường chéo'], ['co', 'bàn cờ']], shape, (v) => { shape = v; });
  const deep = ex.slider({ beginner: 'Cắt mấy tầng', engineer: 'Độ sâu tối đa' }, { min: 1, max: 6, step: 1, value: 2, format: (v) => String(v) }, (v) => { depth = v; });
  const trash = ex.slider({ beginner: 'Số cột rác', engineer: 'Số cột nhiễu' }, { min: 0, max: 20, step: 1, value: 0, format: (v) => String(v) }, (v) => { junk = v; });
  ex.button('Bài tập khác', () => { bag += 1; });
  const tools = [...ex.controls.children] as HTMLElement[], shown: Record<View, number[]> = { so: [0, 1], dao: [2, 3, 4], cay: [5, 6, 7, 8], that: [] };
  ex.onRefresh(() => {
    tools.forEach((el, i) => { el.hidden = !shown[view].includes(i) || (i === 2 && times); });
    if (view === 'so') { const j = judge(fake()), n = fake().filter(obeys).length; return ex.idle({ beginner: way === 'cot' ? `Nhìn riêng từng cột thì giống hệt: vẫn những con số ấy. Nhìn cả dòng thì chỉ <mark>${n} trên 8</mark> dòng tính đúng tiền.` : way === 'luat' ? `Dòng nào cũng đúng tiền. Cột tổng hơi khác sổ thật, giống ${pct(j.alike[2])}. Thám tử hết cách.` : 'Điểm nào cũng đẹp, trừ một điều: <mark>cả 8 dòng là của khách thật</mark>. Lộ hết rồi!', engineer: `1 − KS từng cột: ${j.alike.map((x) => vn(x)).join('; ')}. Thoả ràng buộc: <mark>${n}/8</mark>. Dòng mới: ${pct(j.fresh)}.` }); }
    if (view === 'dao') { const c = chop(); return ex.idle({ beginner: `Trước khi cắt, độ lẫn là 0,5. Cắt xong, độ lẫn trung bình còn ${vn(0.5 - c.gain)}. Bớt được <mark>${vn(c.gain)}</mark>. ${c.gain < 1e-9 ? 'Nhát này vô ích, và nhát nào cũng vậy.' : 'Một nhát là sạch!'}`, engineer: `ΔG = 0,5 − (${c.sizes[0]} × ${vn(c.left)} + ${c.sizes[1]} × ${vn(c.right)}) ÷ 64 = <mark>${vn(c.gain)}</mark>` }); }
    if (view === 'cay') { const { score } = tree(), wasted = junkCuts(tree().tree); return ex.idle({ beginner: shape === 'co' && junk ? `Nhát nào vào hai cột thật lúc đầu cũng trông vô ích, nên cây bị cột rác dụ: <mark>${wasted}</mark> nhát phí. Trung bình chỉ đúng ${pct(typical())}.` : shape === 'co' ? `Nhát đầu tiên cây đặt gần như bừa. Có bộ bài tập thì may, có bộ thì không. Trung bình đúng <mark>${pct(typical())}</mark>.` : shape === 'cheo' ? `Dao không cắt chéo được, nên phải cắt thành bậc thang. Đúng <mark>${pct(score)}</mark>.` : `Đúng <mark>${pct(score)}</mark> trên đề mới.`, engineer: `Độ sâu ${depth}, ${leaves(tree().tree)} lá, ${wasted} nút trên cột nhiễu, độ đúng ${pct(score, 1)}; trung bình 12 tập huấn luyện <mark>${pct(typical(), 1)}</mark>.` }); }
    ex.idle({ beginner: 'Không máy nào sạch ở cả năm bảng. Máy giỏi luật này lại hỏng ở luật kia.', engineer: 'Mức tuân thủ phụ thuộc kiến trúc có hợp với kiểu dữ liệu của ràng buộc hay không: ICL giữ được công thức CERN mà hỏng dấu ở LOB.' });
  });
  const show = (next: View, set: Partial<{ way: Way; times: boolean; shape: Shape; depth: number; junk: number }> = {}) => () => { view = next; way = set.way ?? 'cot'; seed = 3; side = 'doc'; at = 0; times = set.times ?? false; shape = set.shape ?? 'cheo'; depth = set.depth ?? 2; junk = set.junk ?? 0; bag = 1; kind.set(way); dir.set(side); place.set(at); mult.set(times); pick.set(shape); deep.set(depth); trash.set(junk); ex.clear(); ex.refresh(); };
  document.addEventListener('themechange', () => ex.refresh());
  ex.setSteps([
    { title: { beginner: 'Làm một cuốn sổ giả', engineer: 'Khớp từng cột, vỡ quan hệ', expert: 'Khớp phân phối biên là chưa đủ' }, enter: show('so'),
      text: { beginner: 'Bác thợ bánh muốn cho học trò tập trên sổ bán hàng, mà không lộ khách. Cách đầu tiên: xáo riêng từng cột. Trông rất giống! Nhưng nhìn kỹ từng dòng xem.', engineer: 'Xáo riêng từng cột giữ nguyên mọi phân phối biên, KS bằng 0, và phá sạch phân phối đồng thời.', expert: 'Đa số thước đo quen thuộc chấm từng cột hoặc từng cặp cột. Ràng buộc ba cột trở lên lọt qua hết.' } },
    { title: { beginner: 'Đúng luật, mới, và không lộ', engineer: 'Ba yêu cầu kéo nhau', expert: 'Trung thực, hữu ích, riêng tư' }, enter: show('so', { way: 'luat' }),
      text: { beginner: 'Xáo rồi tính lại tổng thì dòng nào cũng đúng tiền. Còn chép y nguyên? Thử bấm xem điểm nào đẹp, điểm nào hỏng.', engineer: 'Đưa ràng buộc vào bộ sinh là chắc nhất. Chép nguyên thì mọi thước đo giống nhau đều tuyệt đối, chỉ riêng tư bằng 0.', expert: 'Một thước đo đơn lẻ luôn có cách lách. Phải ghép thước giống nhau với thước chép lại.' } },
    { title: { beginner: 'Một nhát dao trên bàn cờ', engineer: 'XOR: mọi nhát cắt đơn đều vô ích', expert: 'Tín hiệu biên bằng 0' }, enter: show('dao'), select: ['dem', 0, 2],
      text: { beginner: 'Máy học bảng số hay dùng cây quyết định: mỗi lần cắt một nhát thẳng, sao cho hai bên bớt lẫn. Kéo dao đi khắp nơi. Rồi thêm cột nhân hai cột với nhau.', engineer: 'Nhìn riêng cột nào cũng thấy nhãn 50/50. Quan hệ chỉ hiện ra khi nhìn hai cột cùng lúc.', expert: 'Cùng một chuyện với cuốn sổ giả: thông tin nằm ở quan hệ, không nằm ở cột nào.' } },
    { title: { beginner: 'Cắt nhiều tầng, và cột rác', engineer: 'CART tham lam với ba hàm đích', expert: 'Thiên lệch quy nạp của cây' }, enter: show('cay'),
      text: { beginner: 'Đường chéo thì phải cắt thành bậc thang. Đổi sang bàn cờ, cho cắt sáu tầng: học được. Giờ thêm 5 cột toàn số vớ vẩn, rồi 20 cột.', engineer: 'Bàn cờ, độ sâu 6: không nhiễu thì đúng gần hết, thêm 5 cột nhiễu còn khoảng ba phần tư, thêm 20 cột còn khoảng sáu phần mười.', expert: 'Lúc mọi cột thật có mức giảm bằng 0, nhiễu mẫu hữu hạn luôn thắng ở gốc. Dữ liệu càng rộng càng dễ lạc.' } },
    { title: { beginner: 'Đo thật: máy làm giả có giữ luật không?', engineer: 'StruggleTab, Bảng 7', expert: 'Không mô hình nào giữ được mọi ràng buộc' }, enter: show('that'), select: ['pham', 4, 2],
      text: { beginner: 'Năm máy làm bảng giả thi trên năm bảng, mỗi bảng có một luật. Bấm từng ô để xem luật là gì.', engineer: 'Trung bình bộ phân biệt nhận ra dữ liệu giả với AUC 87%. Ở bảng LOB, cả năm mô hình cho dữ liệu vô dụng để dự báo.', expert: 'Lời khuyên của tác giả: đừng tin mô hình đã học được luật. Lọc bằng một bộ kiểm tra tất định trước khi dùng.' } },
  ]);
});
