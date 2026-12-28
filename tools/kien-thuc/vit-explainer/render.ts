import { explorer, h, matmul, num, vn, type Cell, type CustomBlock } from '../../_shared/o-ly/kit';

const N = 6;
const PICTURES: Record<string, string> = {
  nha: '001100|011110|111111|010010|010110|010110',
  L: '010000|010000|010000|010000|010000|011110',
  cheo: '100000|010000|001000|000100|000010|000001',
};
const parse = (text: string) => text.split('|').map((row) => [...row].map(Number));
const measures = ['độ<br>sáng', 'trái −<br>phải', 'trên −<br>dưới'];
/** Ba phép đo cho mảnh P × P: mỗi cột là một bộ trọng số. */
const projection = (P: number) => Array.from({ length: P * P }, (_, i) => { const r = Math.floor(i / P), c = i % P, mid = (P - 1) / 2; return [1, Math.sign(mid - c), Math.sign(mid - r)]; });
explorer('vit-explainer', (ex) => {
  let image = parse(PICTURES.nha), P = 3, position = true, shuffled = false, look = 0;
  const side = () => N / P, count = () => side() ** 2;
  const order = () => { const all = Array.from({ length: count() }, (_, i) => i); return shuffled ? all.map((i) => (i * 5 + 3) % count()) : all; };
  const patch = (k: number) => { const top = Math.floor(k / side()) * P, left = (k % side()) * P; return Array.from({ length: P * P }, (_, i) => image[top + Math.floor(i / P)][left + (i % P)]); };
  const X = () => order().map(patch), E = () => projection(P), Z = () => matmul(X(), E());
  /** Bảng vị trí: một hàng cho mỗi chỗ ngồi, không phụ thuộc nội dung. */
  const place = (slot: number) => [10 * (slot + 1), 0, 0];
  const out = () => Z().map((row, slot) => row.map((x, c) => x + (position ? place(slot)[c] : 0)));
  const board = h('div', { class: 'ex-plug vt-image' });
  const watch = (slot: number) => { if (look === slot) return; look = slot; ex.refresh(); ex.select('x', slot, 0); };
  const picture: CustomBlock = {
    id: 'img', el: board, title: { beginner: 'Bức ảnh', engineer: 'Ảnh 6 × 6', expert: 'Ảnh 6 × 6' }, note: { beginner: 'bấm để tô, số nhỏ là số thứ tự mảnh', engineer: 'bấm để đổi giá trị', expert: 'chuỗi token = thứ tự đọc các mảnh' },
    render: () => {
      const seats = order();
      board.style.setProperty('--p', String(side()));
      board.replaceChildren(...seats.map((k, slot) => h('div', { class: `vt-patch${slot === look ? ' is-look' : ''}`, style: `--k:${P}` }, h('b', {}, String(slot + 1)), ...patch(k).map((v, i) => h('button', { type: 'button', class: v ? 'on' : '', 'aria-label': `Mảnh ${slot + 1}, điểm ${i + 1}: ${v}`, onpointerenter: () => watch(slot), onclick: () => { const top = Math.floor(k / side()) * P + Math.floor(i / P), left = (k % side()) * P + (i % P); image[top][left] = v ? 0 : 1; ex.refresh(); } })))));
    },
  };
  const cells = () => Array.from({ length: P * P }, (_, i) => i), seat = (i: number) => `mảnh ${i + 1}`;
  ex.graph([
    picture,
    { id: 'x', tone: 'q', small: true, title: { beginner: 'Mỗi mảnh duỗi thành một hàng', engineer: 'X: mảnh đã duỗi', expert: 'X: mảnh đã duỗi' }, note: { beginner: 'đọc từ trái qua phải, trên xuống dưới', engineer: 'N × P²', expert: 'N × P²: mất quan hệ hàng cột bên trong mảnh' }, rows: () => X().map((_, i) => String(i + 1)), cols: () => P * P, where: (i, j) => `${seat(i)}, điểm ${j + 1}`, value: (i, j) => X()[i][j], shade: (v) => v,
      trace: (i, j) => ({ calc: { beginner: `Mảnh ${i + 1}, điểm ảnh thứ ${j + 1}: <mark>${vn(X()[i][j])}</mark>. Cả mảnh ${P} × ${P} trở thành một hàng ${P * P} số, giống như một chữ trở thành một hàng số.`, engineer: `x[${i}, ${j}] = <mark>${vn(X()[i][j])}</mark>, lấy từ hàng ${Math.floor(j / P) + 1}, cột ${(j % P) + 1} của mảnh.`, expert: `Ảnh màu thì mỗi hàng dài P²·3. Duỗi ra là vứt bỏ tính liền kề của điểm ảnh; lớp chiếu phải học lại nó từ dữ liệu.` } }) },
    { id: 'E', tone: 'k', title: { beginner: 'Ba phép đo', engineer: 'E: P² × 3', expert: 'E: P² × 3' }, note: { beginner: 'cộng chỗ này, trừ chỗ kia', engineer: 'trọng số học được', expert: 'đúng bằng conv kernel P, stride P' }, rows: () => P * P, cols: () => measures, from: [], value: (i, j) => E()[i][j], shade: (v) => Math.abs(v),
      trace: (i, j) => ({ calc: { beginner: `Phép đo “${measures[j].replace('<br>', ' ')}”: điểm ảnh thứ ${i + 1} được ${E()[i][j] > 0 ? 'cộng vào' : E()[i][j] < 0 ? 'trừ đi' : 'bỏ qua'}.`, engineer: `E[${i}, ${j}] = <mark>${vn(E()[i][j])}</mark>. Xếp cột này lại thành ô vuông ${P} × ${P} là thấy một bộ lọc.`, expert: 'Trong bài ViT gốc, các thành phần chính của E học được trông như một bộ hàm cơ sở: ghép lại thì mô tả được chi tiết nhỏ bên trong mỗi mảnh.' } }) },
    { id: 'z', tone: 'out', title: { beginner: 'Thẻ của mỗi mảnh', engineer: 'Token Z = X·E', expert: 'Token' }, note: { beginner: 'ba kết quả đo', engineer: 'N × 3, đã cộng vị trí nếu bật', expert: 'N × d' }, rows: () => X().length, cols: () => measures, where: (i, j) => `${seat(i)}, ${measures[j].replace('<br>', ' ')}`, value: (i, j) => out()[i][j], shade: (v) => Math.min(1, Math.abs(v % 10) / (P * P)),
      trace: (i, j) => {
        const row = X()[i], used = cells().filter((c) => row[c] && E()[c][j]), z = Z()[i][j], add = position ? place(i)[j] : 0;
        const sum = used.length ? used.map((c) => `${num('q', row[c])}×${num('k', E()[c][j])}`).join(' + ') : '0';
        return { uses: [['x', cells().map((c) => [i, c] as const)] as [string, Cell[]], ['E', cells().map((c) => [c, j] as const)] as [string, Cell[]]], calc: { beginner: `Đo “${measures[j].replace('<br>', ' ')}” của mảnh ${i + 1}: <span class="eq">${sum} = ${vn(z)}</span>${add ? `, cộng số chỗ ngồi ${add}` : ''}, được <mark>${vn(z + add)}</mark>.`, engineer: `<span class="eq">x<sub>${i + 1}</sub> · E[:, ${j}] = ${sum} = ${vn(z)}${add ? ` + p<sub>${i + 1}</sub> (${add})` : ''} = <mark>${vn(z + add)}</mark></span>`, expert: `<mark>${vn(z + add)}</mark>. ${position ? 'Vị trí ở đây là một số thứ tự cho dễ nhìn; ViT dùng vector học được, cộng thẳng vào token nên chia chung không gian với nội dung.' : 'Không cộng vị trí thì attention coi tập token này là một túi: hoán vị đầu vào chỉ hoán vị đầu ra.'}` } };
      } },
  ], [['img'], [{ op: 'duỗi' }], ['x'], [{ op: '×' }], ['E'], [{ op: '=' }], ['z']]);
  const shape = ex.choice<keyof typeof PICTURES>('Ảnh', [['nha', 'ngôi nhà'], ['L', 'chữ L'], ['cheo', 'đường chéo']], 'nha', (v) => { image = parse(PICTURES[v]); });
  const size = ex.choice<'3' | '2'>({ beginner: 'Cỡ mảnh', engineer: 'P', expert: 'P' }, [['3', '3 × 3'], ['2', '2 × 2']], '3', (v) => { P = Number(v); look = 0; });
  const pos = ex.toggle({ beginner: 'Ghi số chỗ ngồi vào thẻ', engineer: 'Cộng embedding vị trí', expert: 'Cộng embedding vị trí' }, true, (on) => { position = on; });
  const mix = ex.toggle({ beginner: 'Xáo trộn các mảnh', engineer: 'Hoán vị các mảnh', expert: 'Hoán vị các mảnh' }, false, (on) => { shuffled = on; });
  const use = (p: 2 | 3, posOn: boolean, mixOn: boolean, name = 'nha') => { P = p; position = posOn; shuffled = mixOn; image = parse(PICTURES[name]); look = 0; size.set(String(p) as '2'); pos.set(posOn); mix.set(mixOn); shape.set(name); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Cắt ảnh thành mảnh', engineer: 'Chia ảnh thành patch', expert: 'Đổi điểm ảnh lấy token' }, text: { beginner: 'Transformer chỉ biết đọc một hàng chữ. Vậy ta cắt bức ảnh thành 4 mảnh vuông, coi mỗi mảnh là một “chữ”.', engineer: 'Ảnh H × W cắt thành N = HW/P² mảnh không chồng nhau. Với 224 × 224 và P = 16, N = 196.', expert: 'Attention tốn O(N²) nên N quyết định giá tiền. Giảm P một nửa làm N tăng 4 lần và attention tăng 16 lần.' }, focus: ['img', 'x'], enter: () => use(3, false, false), select: ['x', 0, 0] },
    { title: { beginner: 'Đo mỗi mảnh', engineer: 'Chiếu tuyến tính', expert: 'Đúng một phép tích chập' }, text: { beginner: 'Mỗi mảnh được đo ba điều: sáng bao nhiêu, bên trái có sáng hơn bên phải không, bên trên có sáng hơn bên dưới không.', engineer: 'Nhân hàng P² số với ma trận E dùng chung cho mọi mảnh. Trong PyTorch viết gọn là Conv2d(3, d, kernel_size=P, stride=P).', expert: 'Đây là chỗ duy nhất ViT dùng chung trọng số theo không gian. Từ sau lớp này không còn thiên kiến cục bộ nào.' }, focus: ['x', 'E', 'z'], enter: () => use(3, false, false), select: ['z', 0, 0], sweep: 'z' },
    { title: { beginner: 'Quên chỗ ngồi thì sao?', engineer: 'Attention không biết thứ tự', expert: 'Tính đẳng biến hoán vị' }, text: { beginner: 'Xáo các mảnh lên: vẫn từng ấy tấm thẻ, chỉ đổi hàng. Nếu thẻ không ghi chỗ ngồi, máy không biết mái nhà nằm trên hay dưới.', engineer: 'Khi chưa cộng vị trí, tập token trước và sau khi xáo giống hệt nhau. Attention chỉ nhìn nội dung nên cho cùng một kết quả.', expert: 'ViT không có vị trí vẫn đạt khá trên ImageNet: rất nhiều ảnh phân loại được bằng túi mảnh. Bài toán cần bố cục thì hỏng.' }, focus: ['img', 'z'], enter: () => use(3, false, true), select: ['z', 0, 2] },
    { title: { beginner: 'Ghi số chỗ ngồi', engineer: 'Cộng embedding vị trí', expert: 'Vị trí tuyệt đối và giá phải trả' }, text: { beginner: 'Cộng thêm số chỗ ngồi vào thẻ (10, 20, 30, 40). Giờ hai mảnh giống hệt nhau ở hai chỗ khác nhau vẫn phân biệt được.', engineer: 'Cộng vector học được p_i vào token i. Đổi độ phân giải lúc dùng thì phải nội suy bảng này.', expert: 'Nội suy bảng vị trí tuyệt đối là điểm gãy quen thuộc khi đổi cỡ ảnh. Nhiều mô hình mới tránh nó bằng RoPE hai chiều.' }, focus: ['img', 'z'], enter: () => use(3, true, false), select: ['z', 1, 0] },
    { title: { beginner: 'Mảnh nhỏ thì nhìn kỹ hơn', engineer: 'P nhỏ: chi tiết hơn, đắt hơn', expert: 'Cỡ mảnh là độ phân giải của suy nghĩ' }, text: { beginner: 'Cắt mảnh 2 × 2 thì có 9 “chữ” thay vì 4. Thấy rõ hơn, nhưng máy phải đọc lâu hơn nhiều.', engineer: 'N từ 4 lên 9, số cặp chú ý từ 16 lên 81. Chữ nhỏ trong ảnh tài liệu cần P nhỏ hoặc ảnh lớn hơn.', expert: 'Chi tiết nhỏ hơn một mảnh phải sống sót qua một phép chiếu tuyến tính duy nhất. Đó là giới hạn thật của ViT với OCR và ảnh y tế.' }, enter: () => use(2, true, false), select: ['x', 0, 0] },
  ]);
});
