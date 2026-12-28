import { explorer, h, mode, num, vn, word, type Cell, type CustomBlock, type MatrixBlock, type Text, type Tone } from '../../_shared/o-ly/kit';
import { Plane } from '../../_shared/o-ly/parts';
import { growth, OWN, paths, run, START } from './model';

explorer('residual-explainer', (ex) => {
  type View = 'chain' | 'paths' | 'deep';
  let w = [...OWN], start = START, loud = 1, shortcut = false, view: View = 'chain', depth = 96;
  const own = () => w.map((k) => k * loud);
  let r = run(start, own(), shortcut), ways = paths(own());
  const compute = () => { r = run(start, own(), shortcut); ways = paths(own()); };
  const kid = () => mode() === 'beginner', layers = [1, 2, 3, 4], sub = (l: number) => `<sub>${l}</sub>`;
  const chain = () => view !== 'deep';
  /** Số bé thì viết thêm chữ số, để thấy nó bé tới đâu chứ không thành 0. */
  const short = (v: number) => (v === 0 ? '0' : Math.abs(v) >= 0.005 ? vn(v) : Math.abs(v) >= 0.0005 ? vn(v, 3) : '≈ 0');
  const ink = (tone: Tone, v: number) => word(tone, short(v));
  const strength = (v: number) => Math.min(1, Math.log10(1 + 9 * Math.abs(v)) / 2);

  /** Lời nhắc đi ngược từ sau tầng l+1 về trước nó. */
  const back = (l: number): { uses: [string, Cell[]][]; calc: Text } => {
    if (l === 4) return { uses: [], calc: { beginner: 'Bắt đầu từ cuối: con số cuối đổi 1 thì nó đổi đúng 1. Lời nhắc xuất phát với cỡ 1.', engineer: '∂x₄/∂x₄ = 1.', expert: 'Đạo hàm của đầu ra theo chính nó.' } };
    const next = shortcut ? `x${l + 1}` : `f${l + 1}`, k = own()[l], from = shortcut ? 1 : 2;
    const eq = `<span class="eq">${ink('k', r.g[l + 1])} × ${shortcut ? `(1 + ${ink('v', k)})` : ink('v', k)} = <mark>${short(r.g[l])}</mark></span>`;
    return { uses: [[next, [[from, 0]]], [`f${l + 1}`, [[0, 0]]]], calc: { beginner: shortcut ? `Đi ngược qua bạn ${l + 1}: 1 phần đi thẳng theo đường tắt, cộng ${short(k)} phần ghé qua bạn ấy. ${eq}` : `Đi ngược qua bạn ${l + 1}, lời nhắc bị nhân với số riêng của bạn ấy: ${eq}`, engineer: `∂x₄/∂x${sub(l)} = ${eq}`, expert: shortcut ? `${eq}. Số 1 không phụ thuộc trọng số nào.` : `${eq}. Mọi tín hiệu phải chui qua trọng số của tầng này.` } };
  };
  const main = (l: number): MatrixBlock => ({
    id: `x${l}`, tone: 'q', title: l ? { beginner: `Sổ sau bạn ${l}`, engineer: `x${sub(l)}`, expert: `x${sub(l)}` } : { beginner: 'Trang đầu', engineer: 'x<sub>0</sub>', expert: 'x<sub>0</sub>' }, hidden: () => !chain() || (l > 0 && !shortcut),
    rows: () => (l ? 2 : kid() ? ['đi tới', 'đi ngược'] : ['x', '∂x₄/∂x']), cols: () => 1, toneOf: (i) => (i ? 'k' : 'q'), shade: strength, value: (i) => (i ? r.g[l] : r.x[l]), text: (_, __, v) => short(v), where: (i) => (i ? (kid() ? 'lời nhắc đi ngược' : 'đạo hàm') : kid() ? 'con số đi tới' : 'giá trị'),
    edit: l ? undefined : (i, _, v) => { if (!i) { start = v; compute(); } },
    trace: (i) => (i ? back(l) : l === 0 ? { calc: { beginner: `Trang đầu ghi số ${num('q', start)}. Bấm hai lần để sửa.`, engineer: `x<sub>0</sub> = <mark>${vn(start)}</mark>. Bấm hai lần để sửa.`, expert: 'Trong Transformer, đây là embedding của token.' } }
      : { uses: [[`x${l - 1}`, [[0, 0]]], [`f${l}`, [[1, 0]]]], calc: { beginner: `Giữ nguyên ${ink('q', r.x[l - 1])} đang có trong sổ, cộng thêm ${ink('out', r.f[l])} mà bạn ${l} vừa viết: <span class="eq">${ink('q', r.x[l - 1])} + ${ink('out', r.f[l])} = <mark>${short(r.x[l])}</mark></span>`, engineer: `x${sub(l)} = x${sub(l - 1)} + F${sub(l)}(x${sub(l - 1)}) = <span class="eq">${ink('q', r.x[l - 1])} + ${ink('out', r.f[l])} = <mark>${short(r.x[l])}</mark></span>`, expert: `<span class="eq"><mark>${short(r.x[l])}</mark></span>. Dòng chính chỉ có phép cộng: tầng sau đọc được mọi thứ các tầng trước đã ghi.` } }),
  });
  const branch = (l: number): MatrixBlock => ({
    id: `f${l}`, tone: 'v', title: { beginner: `Bạn ${l}`, engineer: `F${sub(l)}`, expert: `F${sub(l)}` }, get note(): Text { return shortcut ? { beginner: 'viết thêm', engineer: 'nhánh', expert: 'nhánh' } : { beginner: 'chép ra trang mới', engineer: 'thay hẳn x', expert: 'thay hẳn x' }; }, hidden: () => !chain(),
    rows: () => { const names = kid() ? ['số riêng', shortcut ? 'viết thêm' : 'chép ra', 'đi ngược'] : ['w', shortcut ? 'w·x' : 'x', '∂x₄/∂x']; return l === 1 ? (shortcut ? names.slice(0, 2) : [names[0], '', '']) : shortcut ? 2 : 3; }, cols: () => 1,
    toneOf: (i) => (i === 0 ? 'v' : i === 1 ? (shortcut ? 'out' : 'q') : 'k'), shade: strength, value: (i) => (i === 0 ? own()[l - 1] : i === 1 ? r.f[l] : r.g[l]), text: (_, __, v) => short(v), where: (i) => (i === 0 ? (kid() ? 'số riêng' : 'trọng số') : i === 1 ? (kid() ? (shortcut ? 'phần viết thêm' : 'số chép ra') : 'giá trị') : kid() ? 'lời nhắc đi ngược' : 'đạo hàm'),
    edit: (i, _, v) => { if (i === 0) { w[l - 1] = loud ? v / loud : v; compute(); } },
    trace: (i) => {
      const k = own()[l - 1], source = shortcut || l === 1 ? `x${l - 1}` : `f${l - 1}`;
      if (i === 0) return { calc: { beginner: `Số riêng của bạn ${l} là ${ink('v', k)}. Máy tự học số này. Bấm hai lần để sửa.`, engineer: `w${sub(l)} = <mark>${short(k)}</mark>. Trong mạng thật, đây là cả một khối attention hay FFN. Bấm hai lần để sửa.`, expert: 'Thay cho đạo hàm riêng của cả nhánh tại điểm đang xét.' } };
      if (i === 2) return back(l);
      const eq = `<span class="eq">${ink('q', r.x[l - 1])} × ${ink('v', k)} = <mark>${short(r.f[l])}</mark></span>`;
      return { uses: [[source, [[source.startsWith('x') ? 0 : 1, 0]]], [`f${l}`, [[0, 0]]]], calc: { beginner: shortcut ? `Bạn ${l} đọc sổ thấy ${ink('q', r.x[l - 1])}, nhân với số riêng rồi viết thêm: ${eq}` : `Bạn ${l} nhận ${ink('q', r.x[l - 1])}, nhân với số riêng rồi đưa kết quả đi: ${eq}. Trang cũ bỏ luôn.`, engineer: `F${sub(l)}(x${sub(l - 1)}) = ${eq}`, expert: shortcut ? `${eq}. Nhánh chỉ phải học phần chênh so với giữ nguyên.` : `${eq}. Không có gì giữ lại đầu vào.` } };
    },
  });
  const table: MatrixBlock = {
    id: 'ways', tone: 'w', from: [], hidden: () => view !== 'paths', title: { beginner: 'Các con đường về', engineer: 'Khai triển tích', expert: 'Theo độ dài đường' }, note: { beginner: 'chia theo số lần ghé', engineer: 'nhóm theo số nhánh', expert: '2⁴ = 16 đường' },
    rows: () => (kid() ? ['đi thẳng', 'ghé 1 bạn', 'ghé 2 bạn', 'ghé 3 bạn', 'ghé cả 4'] : ['0 nhánh', '1 nhánh', '2 nhánh', '3 nhánh', '4 nhánh']), cols: () => ['số lối', 'góp'], value: (i, j) => (j ? ways[i].sum : ways[i].count), text: (_, j, v) => (j ? short(v) : vn(v)), shade: () => 0.12,
    trace: (i, j) => ({ uses: j && i ? layers.map((l) => [`f${l}`, [[0, 0]]] as [string, Cell[]]) : [], calc: j ? { beginner: i === 0 ? 'Con đường đi thẳng không ghé ai, góp đúng <mark>1</mark>. Đường tắt tặng không số này.' : i === 4 ? `Con đường ghé cả bốn bạn góp <mark>${short(ways[4].sum)}</mark>. Đây cũng là con đường duy nhất nếu không có đường tắt.` : `<span class="eq">${ways[i].items.map(short).join(' + ')} = <mark>${short(ways[i].sum)}</mark></span>`, engineer: `<span class="eq">${ways[i].items.map(short).join(' + ')}${ways[i].count > 1 ? ` = <mark>${vn(ways[i].sum, 3)}</mark>` : ''}</span>. Cộng cả năm dòng được ${vn(r.g[0], 3)}, đúng bằng ∂x₄/∂x₀.`, expert: `<mark>${vn(ways[i].sum, 3)}</mark>. Các đường dùng chung trọng số, nên đây không phải ${2 ** 4} mạng độc lập.` } : `Có <mark>${ways[i].count}</mark> cách chọn ${i} trong 4 tầng để đi qua.` }),
  };
  const size = growth(96), plane = matchMedia('(max-width: 1000px)').matches ? new Plane(470, 330, [0, 96], [0, 12], { l: 34, r: 12, t: 20, b: 48 }, 'Cỡ của đường chính theo số lần viết thêm') : new Plane(760, 310, [0, 96], [0, 12], { l: 46, r: 16, t: 20, b: 40 }, 'Cỡ của đường chính theo số lần viết thêm');
  const css = (tone: string) => `var(--${tone})`;
  const plot: CustomBlock = {
    id: 'deep', wide: true, from: [], hidden: () => view !== 'deep', el: h('div', { style: 'max-width:58rem;margin-inline:auto;width:100%' }, plane.el),
    title: { beginner: 'Con số trong sổ to gấp mấy lần lúc đầu?', engineer: 'Cỡ của dòng chính, chia cho cỡ ban đầu', expert: 'Cỡ của dòng chính, chia cho cỡ ban đầu' },
    render: () => {
      const steps = Array.from({ length: depth + 1 }, (_, n) => n), scale = 1 / Math.sqrt(depth), end = (y: number) => ({ x: Math.max(30, depth), y });
      const label = (text: string, y: number, tone: string, dy: number) => plane.text(text, end(y).x, y, { 'text-anchor': 'end', dy, style: `fill:${css(tone)};font-weight:700` });
      plane.clear().axes([0, 24, 48, 72, 96], [0, 1, 4, 8, 12], kid() ? 'số lần viết thêm' : 'số nhánh, 2L');
      plane.line(steps.map((n) => [n, 0.8 ** n] as const), css('q')).line(steps.map((n) => [n, size(n, 1)] as const), css('k')).line(steps.map((n) => [n, size(n, scale)] as const), css('v'));
      label(`${kid() ? 'viết to như nhau' : 'không co'}: ${vn(size(depth, 1), 1)}`, size(depth, 1), 'k', -12);
      label(`${kid() ? 'viết nhỏ lại' : 'co 1/√(2L)'}: ${vn(size(depth, scale), 1)}`, size(depth, scale), 'v', -9);
      label(kid() ? 'chép lại, mỗi lần giữ 0,8' : 'không đường tắt, 0,8 mỗi lớp', 0, 'q', -5);
    },
  };

  ex.graph([main(0), ...layers.flatMap((l) => [branch(l), main(l)]), table, plot], [['x0'], ...layers.map((l) => [`f${l}`, `x${l}`]), ['ways'], ['deep']], 'end');
  const pick = ex.choice<'plain' | 'cut'>({ beginner: 'Cách chuyền', engineer: 'Kiến trúc', expert: 'Kiến trúc' }, [['plain', 'chép lại'], ['cut', 'viết thêm, có đường tắt']], 'plain', (v) => { shortcut = v === 'cut'; if (!shortcut && view === 'paths') view = 'chain'; compute(); });
  const volume = ex.slider({ beginner: 'Viết to gấp', engineer: 'Nhân nhánh với', expert: 'Nhân nhánh với' }, { min: 0, max: 4, step: 0.5, value: 1 }, (v) => { loud = v; compute(); });
  const far = ex.slider({ beginner: 'Số lần viết thêm', engineer: 'Số nhánh 2L', expert: 'Số nhánh 2L' }, { min: 8, max: 96, step: 8, value: 96 }, (v) => { depth = v; report(); });
  const bar = (input: HTMLElement) => input.closest<HTMLElement>('.ex-control')!, choice = ex.controls.querySelector<HTMLElement>('.ex-control')!;
  const report = () => {
    const a = size(depth, 1), b = size(depth, 1 / Math.sqrt(depth));
    ex.idle({ beginner: `Sau ${depth} lần viết thêm: viết to như nhau thì con số to gấp <mark>${vn(a, 1)}</mark> lần, viết nhỏ lại thì chỉ gấp <mark>${vn(b, 1)}</mark> lần.`, engineer: `Lý thuyết: √(1 + ${depth}) = ${vn(Math.sqrt(1 + depth))} khi không co, √2 = 1,41 khi co. Cộng thật trên 256 chiều: <mark>${vn(a)}</mark> và <mark>${vn(b)}</mark>.`, expert: `Ở nhánh cuối, phần viết thêm cỡ 1 chỉ còn bằng <mark>${vn(100 / a, 0)}%</mark> cỡ của dòng.` });
  };
  const use = (next: View, cut: boolean) => {
    view = next; shortcut = cut; w = [...OWN]; start = START; loud = 1; pick.set(cut ? 'cut' : 'plain'); volume.set(1);
    choice.hidden = bar(volume.input).hidden = next === 'deep'; bar(far.input).hidden = next !== 'deep';
    compute(); if (next === 'deep') { ex.clear(); report(); } ex.refresh();
  };

  ex.setSteps([
    { title: { beginner: 'Cách một: chép lại cả trang', engineer: 'Mạng thẳng: x ← w·x', expert: 'Một con đường duy nhất' },
      text: { beginner: 'Mỗi bạn nhân số vừa nhận với số riêng của mình rồi đưa kết quả đi, trang cũ bỏ luôn. Qua bốn bạn, số 10 chỉ còn −0,01. Lời nhắc đi ngược về cũng gần như tắt.', engineer: 'x₄ = w₁w₂w₃w₄·x₀ và ∂x₄/∂x₀ = 0,1 × 0,2 × (−0,1) × 0,5 = −0,001. Muốn một tầng “không làm gì”, nó phải học đúng w = 1.', expert: 'Trọng số khởi tạo quanh 0 nên mặc định của mạng thẳng là quên. Chuẩn hoá giữ được cỡ tín hiệu, nhưng không làm phép đồng nhất dễ học hơn.' },
      enter: () => use('chain', false), select: ['f4', 1, 0] },
    { title: { beginner: 'Cách hai: chuyền luôn cuốn sổ', engineer: 'Có đường tắt: x ← x + F(x)', expert: 'Mặc định là giữ nguyên' },
      text: { beginner: 'Hàng dưới là cuốn sổ, chạy thẳng từ đầu tới cuối. Mỗi bạn đọc sổ rồi chỉ viết thêm. Kéo “Viết to gấp” về 0: không ai viết gì thì sổ y nguyên số 10.', engineer: 'Đường chính chỉ có phép cộng: 10; 11; 13,2; 11,88; 17,82. Kéo hệ số nhánh về 0 thì cả bốn tầng thành phép đồng nhất, không phải học gì.', expert: 'Nhánh học phần chênh so với giữ nguyên. Khi lời giải tốt gần với phép đồng nhất, đích của nhánh gần 0, đúng nơi khởi tạo và weight decay kéo về.' },
      enter: () => use('chain', true), select: ['x2', 0, 0] },
    { title: { beginner: 'Lời nhắc về thẳng tới đầu', engineer: 'Đạo hàm mỗi tầng là 1 + w', expert: 'Số 1 của đường tắt' },
      text: { beginner: 'Cô sửa lỗi ở cuối và gửi lời nhắc ngược lên. Qua mỗi bạn, 1 phần đi thẳng theo đường tắt, cộng thêm phần ghé qua bạn ấy. Về tới đầu còn 1,78, nghe rất rõ.', engineer: '∂x₄/∂x₀ = 1,1 × 1,2 × 0,9 × 1,5 = 1,782. Với vector, mỗi thừa số là I + ∂F/∂x.', expert: 'Số hạng đơn vị không đi qua trọng số nào. Nó chống tắt, không chống nổ: kéo hệ số nhánh lên 4 thì đạo hàm đã thành 4,54 chỉ sau bốn tầng.' },
      enter: () => use('chain', true), select: ['x0', 1, 0] },
    { title: { beginner: 'Mười sáu con đường', engineer: 'Khai triển tích thành 2⁴ đường', expert: 'Đường ngắn gánh phần lớn' },
      text: { beginner: 'Ở mỗi bạn, lời nhắc có hai lối: đi thẳng, hoặc ghé vào. Bốn bạn thì có 16 con đường. Lối đi thẳng góp 1. Lối càng nhiều chỗ ghé càng góp ít.', engineer: '(1 + w₁)(1 + w₂)(1 + w₃)(1 + w₄) = 1 + 0,7 + 0,09 − 0,007 − 0,001 = 1,782. Số hạng cuối chính là toàn bộ mạng thẳng.', expert: 'Đo trên ResNet 110 lớp, Veit và cộng sự thấy phần lớn gradient đi qua các đường dài 10 tới 34 lớp, dù đa số đường dài khoảng 55.' },
      enter: () => use('paths', true), select: ['ways', 0, 1] },
    { title: { beginner: 'Viết mãi thì con số to dần', engineer: 'Cỡ của dòng tăng theo √(1 + 2L)', expert: 'Cái giá ở chiều xuôi' },
      text: { beginner: 'Lần nào cũng viết to như nhau thì sau 96 lần, con số to gấp gần 10 lần lúc đầu. Dặn mọi người viết nhỏ lại, càng đông càng nhỏ, thì chỉ gấp 1,4 lần.', engineer: 'Mỗi nhánh cộng thêm phương sai 1, nên cỡ là √(1 + 96) = 9,85. Nhân trọng số đầu ra của nhánh với 1/√96 thì còn √2. GPT-2 khởi tạo theo cách này.', expert: 'Dòng to dần nghĩa là một nhánh vẫn viết cỡ 1, nhưng ở tầng cuối chỉ còn bằng một phần mười của dòng. Lớp sâu ngày càng ít tiếng nói.' },
      enter: () => use('deep', true) },
  ]);
});
