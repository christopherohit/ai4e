import { explorer, num, s, vn, type Cell, type CustomBlock } from '../../_shared/o-ly/kit';
import { Plane } from '../../_shared/o-ly/parts';
import { ADD, BOOK, GAPS, SAVED, TURNS, back, fromScratch, kept, matched, net, rotating, sum } from './model';

const css = (name: string) => `var(--${name})`;
const HOLDS = [0, 3, 10, 30, 60, 120, 300, 600];

explorer('prefix-cache-explainer', (ex) => {
  let scene: 'turns' | 'match' | 'hold' | 'many' = 'turns', readers = 2, hold = 3;
  const same = [1, 1, 1, 1, 1, 1, 1, 1];
  const turns = Array.from({ length: TURNS }, (_, t) => `${t + 1}`);
  const plans = () => (scene === 'many' ? [fromScratch(), rotating(1), rotating(readers)] : [fromScratch(), rotating(1)]);
  const names = () => (scene === 'many' ? ['quên hết', '1 cô giữ', `${readers} cô`] : ['quên hết', 'giữ sổ']);

  const plot = new Plane(560, 290, [0, HOLDS.length - 1], [0, 100], { l: 54, r: 18, t: 26, b: 42 }, 'Lời ròng theo thời gian giữ chỗ');
  plot.el.style.width = 'min(33rem, 84vw)';
  const draw = () => {
    const at = HOLDS.indexOf(hold);
    plot.clear().axes(HOLDS.map((_, i) => i), [0, 25, 50, 75, 100], 'giữ tối đa (giây)', '', (i) => vn(HOLDS[i]!), (v) => vn(v));
    plot.line(HOLDS.map((h, i) => [i, net(h)] as const), css('out'));
    HOLDS.forEach((h, i) => plot.dot(i, net(h), i === at ? 9 : 4.5, css('out')));
    plot.add(s('text', { class: 'strong', x: plot.x(at), y: plot.y(net(hold)) - 14, 'text-anchor': at === 0 ? 'start' : at > 5 ? 'end' : 'middle', style: `fill:${css('out')}` }, `lời ${vn(net(hold), 1)} giây`));
  };

  ex.graph([
    { id: 'read', tone: 'out', title: { beginner: 'Số trang cô phải đọc ở mỗi lượt', engineer: 'Token phải prefill ở mỗi lượt' }, note: { beginner: 'cột là lượt hỏi', engineer: 'cột là lượt, đơn vị trăm trang' }, rows: names, cols: () => turns, hidden: () => scene !== 'turns' && scene !== 'many',
      value: (r, t) => plans()[r]![t]!, digits: 0, shade: (v) => v / 130, toneOf: (_, __, v) => (v > 20 ? 'out' : 'v'), where: (r, t) => `${names()[r]}, lượt ${t + 1}`,
      trace: (r, t) => ({ calc: r === 0 || (r > 0 && t < (r === 1 ? 1 : readers))
        ? { beginner: `Lượt ${t + 1}: cuốn sổ đã dày ${BOOK} + ${ADD} × ${t} = <mark>${plans()[r]![t]}</mark> trang, và ${r === 0 ? 'cô phải đọc hết' : 'cô này chưa đọc lần nào nên phải đọc hết'}.`, engineer: `<span class="eq">${BOOK} + ${ADD} × ${t} = <mark>${plans()[r]![t]}</mark></span>${r ? ', máy này chưa có prefix' : ''}` }
        : { beginner: r === 1 ? `Sổ còn mở đúng chỗ, chỉ đọc <mark>${ADD}</mark> trang mới.` : `Cô này đọc lần trước cách đây ${readers} lượt, nên phải đọc ${readers} × ${ADD} = <mark>${ADD * readers}</mark> trang mới.`, engineer: `<span class="eq">${r === 1 ? 1 : readers} × ${ADD} = <mark>${plans()[r]![t]}</mark></span> token mới` } }) },
    { id: 'total', tone: 'q', from: ['read'], title: { beginner: 'Cả mười lượt', engineer: 'Tổng' }, rows: () => names().length, cols: () => 1, hidden: () => scene !== 'turns' && scene !== 'many', value: (r) => sum(plans()[r]!), digits: 0, shade: (v) => v / 1100, where: (r) => names()[r]!,
      trace: (r) => ({ uses: [['read', turns.map((_, t) => [r, t] as Cell)]], calc: `<span class="eq">${plans()[r]!.map((v) => vn(v)).join(' + ')} = <mark>${vn(sum(plans()[r]!))}</mark></span>` }) },

    { id: 'page', tone: 'k', title: { beginner: 'Cuốn sổ hôm nay, so với lúc cô đọc', engineer: 'Khối token của yêu cầu mới' }, note: { beginner: 'bấm hai lần vào một trang để sửa nó', engineer: 'bấm hai lần để đổi nội dung khối' }, rows: () => 1, cols: () => same.map((_, i) => `${i + 1}`), hidden: () => scene !== 'match', value: (_, i) => same[i]!, text: (_, __, v) => (v ? 'cũ' : 'sửa'), shade: (v) => (v ? 0.25 : 0.8), toneOf: (_, i) => (same[i] ? 'plain' : 'out'), where: (_, i) => `trang ${i + 1}`,
      flip: (_, i) => { same[i] = 1 - same[i]!; },
      trace: (_, i) => ({ calc: { beginner: `Trang ${i + 1} <mark>${same[i] ? 'vẫn y như cũ' : 'đã bị sửa'}</mark>.`, engineer: `Khối ${i + 1}: mã băm <mark>${same[i] ? 'trùng' : 'khác'}</mark>.` } }) },
    { id: 'use', tone: 'v', from: ['page'], title: { beginner: 'Cô dùng lại được không?', engineer: 'Dùng lại được KV?' }, rows: () => 1, cols: () => same.map((_, i) => `${i + 1}`), hidden: () => scene !== 'match', value: (_, i) => (i < matched(same) ? 1 : 0), text: (_, __, v) => (v ? 'nhớ' : 'đọc'), shade: (v) => (v ? 0.6 : 0.1), toneOf: (_, i) => (i < matched(same) ? 'v' : 'out'), where: (_, i) => `trang ${i + 1}`,
      trace: (_, i) => { const ok = i < matched(same), first = matched(same) + 1; return { uses: [['page', Array.from({ length: i + 1 }, (_, j) => [0, j] as Cell)]], calc: ok
        ? { beginner: `Từ trang 1 tới trang ${i + 1} không trang nào bị sửa. <mark>Dùng lại được</mark>.`, engineer: `Mọi khối từ 1 tới ${i + 1} trùng mã băm: <mark>dùng lại</mark>.` }
        : { beginner: i + 1 === first ? `Trang này đã bị sửa, nên phải <mark>đọc lại</mark>.` : `Trang này không đổi, nhưng trang ${first} phía trước đã đổi. Hiểu trang này cần nhớ các trang trước, nên phải <mark>đọc lại</mark>.`, engineer: `Khối đầu tiên khác là ${first}. K và V của khối ${i + 1} phụ thuộc mọi token phía trước, nên phải <mark>tính lại</mark>.` } }; } },

    { id: 'gap', tone: 'q', title: { beginner: 'Mười lần bạn nhỏ ra ngoài, mỗi lần bao lâu (giây)', engineer: 'Khoảng nghỉ giữa hai lượt (giây)' }, rows: () => 1, cols: () => GAPS.map((_, i) => `${i + 1}`), hidden: () => scene !== 'hold', value: (_, i) => GAPS[i]!, digits: 0, shade: (v) => Math.log10(v + 1) / 3.4, where: (_, i) => `lần ${i + 1}` },
    { id: 'win', tone: 'v', from: ['gap'], title: { beginner: 'Lời hay lỗ (giây)', engineer: 'Lợi ròng từng lần (giây)' }, rows: () => 1, cols: () => GAPS.map((_, i) => `${i + 1}`), hidden: () => scene !== 'hold', value: (_, i) => back(GAPS[i]!, hold) * SAVED - kept(GAPS[i]!, hold), digits: 0, shade: (v) => Math.min(1, Math.abs(v) / 100), toneOf: (_, __, v) => (v >= 0 ? 'v' : 'out'), where: (_, i) => `lần ${i + 1}`,
      trace: (_, i) => { const g = GAPS[i]!, ok = back(g, hold), k = kept(g, hold); return { uses: [['gap', [[0, i]]]], calc: { beginner: ok ? `Bạn về sau ${g} giây, sổ vẫn còn mở. Đỡ ${SAVED} giây đọc lại, tốn ${k} giây giữ chỗ: lời <mark>${SAVED - k}</mark> giây.` : hold === 0 ? 'Gấp sổ ngay nên không tốn chỗ, mà cũng không đỡ được gì: <mark>0</mark>.' : `Bạn đi tới ${g} giây, cô chỉ giữ ${hold} giây rồi gấp sổ. Giữ uổng: lỗ <mark>${k}</mark> giây.`, engineer: `<span class="eq">${ok} × ${SAVED} − min(${num('q', g)}, ${hold}) = <mark>${vn(ok * SAVED - k)}</mark></span>` } }; } },
    { id: 'plot', el: plot.el as unknown as HTMLElement, hidden: () => scene !== 'hold', from: ['win'], title: { beginner: 'Giữ bao lâu thì lời nhất?', engineer: 'Lợi ròng trung bình theo thời gian giữ' }, render: draw } as CustomBlock,
  ], [['read', 'page', 'gap'], ['total', 'use', 'win', 'plot']]);

  const hs = ex.slider({ beginner: 'Giữ sổ mở tối đa', engineer: 'Thời gian giữ tối đa' }, { min: 0, max: HOLDS.length - 1, step: 1, value: 1, format: (i) => `${vn(HOLDS[i]!)} giây` }, (i) => { hold = HOLDS[i]!; });
  const rs = ex.slider({ beginner: 'Số cô thay phiên', engineer: 'Số bản sao chia vòng' }, { min: 2, max: 6, step: 1, value: readers }, (v) => { readers = v; });
  const show = (control: { input: HTMLInputElement }, on: boolean) => { control.input.closest<HTMLElement>('.ex-control')!.hidden = !on; };
  const use = (next: typeof scene, broken?: number) => { scene = next; same.fill(1); if (broken !== undefined) same[broken] = 0; hold = 3; readers = 2; hs.set(1); rs.set(2); show(hs, next === 'hold'); show(rs, next === 'many'); ex.refresh(); };

  ex.setSteps([
    { title: { beginner: 'Đọc lại từ đầu, hay giữ sổ mở?', engineer: 'Prefill lại toàn bộ hay dùng lại prefix', expert: 'Phần lớn công việc của agent là làm lại' }, enter: () => use('turns'), select: ['total', 0, 0], text: {
      beginner: 'Cuốn sổ dày 100 trang, mỗi lượt hỏi thêm 2 trang. Nếu lần nào cũng đọc lại từ đầu thì mười lượt phải đọc 1.090 trang. Giữ sổ mở thì chỉ 118.',
      engineer: 'Lịch sử chỉ dài thêm ở cuối, nên K và V của phần đầu dùng lại được nguyên vẹn. Mười lượt: 1.090 so với 118 trang, đỡ 89%.',
      expert: 'Độ dài ngữ cảnh gần như không đổi giữa các lượt, còn phần mới rất nhỏ. Chi phí của một phiên agent do tỉ lệ dùng lại quyết định, không do độ dài.' } },
    { title: { beginner: 'Sửa một trang, mất bao nhiêu?', engineer: 'Prefix phải liền mạch', expert: 'Đổi một chữ ở đầu là đổi cả hoá đơn' }, enter: () => use('match', 2), select: ['use', 0, 5], text: {
      beginner: 'Trang 3 bị sửa. Từ trang 3 trở đi cô phải đọc lại hết, kể cả những trang không đổi. Hiểu trang sau thì phải nhớ trang trước.',
      engineer: 'K và V tại vị trí i phụ thuộc mọi token trước i. Khối đầu tiên khác mã băm là chỗ cache dừng lại.',
      expert: 'Giờ hiện tại đặt ở dòng đầu prompt làm mọi yêu cầu khác nhau từ khối thứ nhất. Đây là lỗi đắt nhất mà không ai thấy trong log.' } },
    { title: { beginner: 'Giữ chỗ trên bàn bao lâu?', engineer: 'Thời gian giữ là một phép đánh đổi', expert: 'Đuôi dài quyết định chính sách giữ' }, enter: () => use('hold'), select: ['win', 0, 8], text: {
      beginner: 'Mười lần bạn nhỏ ra ngoài thì tám lần về liền. Giữ 3 giây là bắt được tám lần ấy. Kéo thanh lên 600 giây: bắt được cả mười, mà lời lại ít đi.',
      engineer: 'Lợi ròng = phần tính lại đỡ được trừ thời gian chiếm chỗ. Giữ 3 giây lời 75,4; giữ 600 giây chỉ còn 29,6.',
      expert: 'Vài khoảng nghỉ rất dài ăn gần hết thời gian chiếm chỗ. Trong dữ liệu thật của vLLM-Router, 12,3% số khoảng nghỉ chiếm 89,2% tổng thời gian.' } },
    { title: { beginner: 'Nhiều cô thay phiên nhau thì sao?', engineer: 'Chia vòng phá vỡ tính cục bộ', expert: 'Cân bằng tải và giữ cache kéo về hai phía' }, enter: () => use('many'), select: ['total', 2, 0], text: {
      beginner: 'Mỗi lượt một cô khác đọc thì cô nào cũng phải đọc cả cuốn ở lần đầu, rồi đọc bù phần cô kia đã nghe. Cứ về đúng cô cũ là nhanh nhất.',
      engineer: 'Với m bản sao chia vòng, m lượt đầu đều prefill toàn bộ và mỗi lượt sau đọc m phần mới. Ghim phiên vào một bản sao thì tránh được cả hai.',
      expert: 'Ghim cứng thì một máy có thể nghẽn trong khi máy khác rảnh. Bộ định tuyến phải cân phần tính lại với hàng chờ, không tối ưu riêng bên nào.' } },
  ]);
});
