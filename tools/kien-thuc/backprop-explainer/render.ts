import { explorer, num, vn, type Cell, type MatrixBlock, type Text } from '../../_shared/o-ly/kit';

const START = { x: 2, w1: 1, b: 1, w2: 2, y: 4 };
type Leaf = keyof typeof START;
explorer('backprop-explainer', (ex) => {
  let v = { ...START };
  let lr = 0.02;
  const forward = () => { const u = v.w1 * v.x + v.b, a = Math.max(0, u), o = v.w2 * a, L = 0.5 * (o - v.y) ** 2; return { ...v, u, a, o, L }; };
  const backward = () => { const f = forward(), L = 1, o = f.o - f.y, w2 = o * f.a, a = o * f.w2, u = a * (f.u > 0 ? 1 : 0); return { L, o, y: -o, w2, a, u, w1: u * f.x, x: u * f.w1, b: u }; };
  type Node = keyof ReturnType<typeof backward>;
  const F: Record<Node, (f: ReturnType<typeof forward>) => [string, Node[], string]> = {
    x: () => ['', [], 'Đầu vào cho sẵn.'], y: () => ['', [], 'Đáp án đúng cho sẵn.'], w1: () => ['', [], 'Trọng số, thứ mà việc học được phép sửa.'], w2: () => ['', [], 'Trọng số, thứ mà việc học được phép sửa.'], b: () => ['', [], 'Độ lệch, cũng được phép sửa.'],
    u: (f) => [`${num('q', f.w1)} × ${num('q', f.x)} + ${num('q', f.b)}`, ['w1', 'x', 'b'], 'Nhân rồi cộng.'],
    a: (f) => [`max(0, ${num('q', f.u)})`, ['u'], 'ReLU: số dương giữ nguyên, số âm thành 0.'],
    o: (f) => [`${num('q', f.w2)} × ${num('q', f.a)}`, ['w2', 'a'], 'Dự đoán của mạng.'],
    L: (f) => [`½ × (${num('q', f.o)} − ${num('q', f.y)})²`, ['o', 'y'], 'Sai số.'],
  };
  const B: Record<Node, (f: ReturnType<typeof forward>, g: ReturnType<typeof backward>) => [string, Node | null, string]> = {
    L: () => ['1', null, 'Bắt đầu từ sai số: L đổi 1 thì L đổi 1.'],
    o: (f) => [`1 × (${num('q', f.o)} − ${num('q', f.y)})`, 'L', 'đạo hàm của ½(ŷ − y)² là ŷ − y'],
    y: (f) => [`1 × −(${num('q', f.o)} − ${num('q', f.y)})`, 'L', 'đáp án không được sửa, chỉ tính cho đủ'],
    w2: (f, g) => [`${num('k', g.o)} × ${num('q', f.a)}`, 'o', 'ŷ = w₂·a nên đạo hàm theo w₂ là a'],
    a: (f, g) => [`${num('k', g.o)} × ${num('q', f.w2)}`, 'o', 'ŷ = w₂·a nên đạo hàm theo a là w₂'],
    u: (f, g) => [`${num('k', g.a)} × ${f.u > 0 ? 1 : 0}`, 'a', f.u > 0 ? 'ReLU đang mở nên cho qua nguyên vẹn' : 'ReLU đang tắt nên chặn hết'],
    w1: (f, g) => [`${num('k', g.u)} × ${num('q', f.x)}`, 'u', 'u = w₁·x + b nên đạo hàm theo w₁ là x'],
    x: (f, g) => [`${num('k', g.u)} × ${num('q', f.w1)}`, 'u', 'u = w₁·x + b nên đạo hàm theo x là w₁'],
    b: (_, g) => [`${num('k', g.u)} × 1`, 'u', 'b được cộng thẳng vào nên đạo hàm là 1'],
  };
  const NAME: Record<Node, [string, Text]> = { x: ['x', 'đầu vào'], w1: ['w₁', 'trọng số 1'], b: ['b', 'độ lệch'], u: ['u', 'tổng có trọng số'], a: ['a', 'sau ReLU'], w2: ['w₂', 'trọng số 2'], o: ['ŷ', 'dự đoán'], y: ['y', 'đáp án'], L: ['L', 'sai số'] };
  const node = (id: Node): MatrixBlock => ({
    id, tone: id === 'L' ? 'k' : id.startsWith('w') || id === 'b' ? 'v' : 'q', title: NAME[id][0], note: NAME[id][1], from: id === 'w2' || id === 'y' ? [] : undefined,
    rows: () => (id === 'x' || id === 'w1' || id === 'b' ? ['giá trị', 'độ dốc'] : 2), cols: () => 1, where: (r) => (r ? 'độ dốc, tính ngược' : 'giá trị, tính xuôi'),
    value: (r) => (r ? backward()[id] : forward()[id]), toneOf: (r) => (r ? 'k' : 'q'), shade: (x) => Math.min(1, Math.abs(x) / 8),
    edit: id in START ? (r, _, x) => { if (r === 0) v[id as Leaf] = x; } : undefined,
    trace: (r) => {
      const f = forward(), g = backward();
      if (!r) { const [text, from, why] = F[id](f); return { uses: from.map((n) => [n, [[0, 0]] as Cell[]]), calc: text ? { beginner: `${why} <span class="eq">${text} = <mark>${vn(f[id])}</mark></span>`, engineer: `<span class="eq">${NAME[id][0]} = ${text} = <mark>${vn(f[id])}</mark></span>`, expert: `<span class="eq">${NAME[id][0]} = ${text} = <mark>${vn(f[id])}</mark></span>. Phải giữ lại giá trị này tới lúc đi ngược: đó là chi phí bộ nhớ của backprop.` } : why + ' Bấm hai lần để sửa.' }; }
      const [text, from, why] = B[id](f, g);
      return { uses: from ? [[from, [[1, 0]] as Cell[]], ...(id === 'w2' ? [['a', [[0, 0]]] as [string, Cell[]]] : id === 'a' ? [['w2', [[0, 0]]] as [string, Cell[]]] : id === 'w1' ? [['x', [[0, 0]]] as [string, Cell[]]] : id === 'x' ? [['w1', [[0, 0]]] as [string, Cell[]]] : [])] : [], calc: { beginner: `Phần lỗi truyền về đây: <span class="eq">${text} = <mark>${vn(g[id])}</mark></span>. ${g[id] > 0 ? `Tăng ${NAME[id][0]} một chút thì sai số tăng, nên phải giảm nó.` : g[id] < 0 ? `Tăng ${NAME[id][0]} một chút thì sai số giảm, nên phải tăng nó.` : 'Đổi số này lúc này chẳng làm sai số thay đổi.'}`, engineer: `<span class="eq">∂L/∂${NAME[id][0]} = ${text} = <mark>${vn(g[id])}</mark></span> (${why})`, expert: `<span class="eq">${text} = <mark>${vn(g[id])}</mark></span>. ${id === 'u' ? 'Một thừa số 0 ở đây xoá sạch tín hiệu cho mọi trọng số phía trước.' : 'Gradient cục bộ nhân với tín hiệu đi về; nút không cần biết phần còn lại của mạng.'}` } };
    },
  });
  ex.graph((['x', 'w1', 'b', 'u', 'a', 'w2', 'o', 'y', 'L'] as Node[]).map(node), [['w1', 'x', 'b'], [{ op: '×, +' }], ['u'], [{ op: 'ReLU' }], ['w2', 'a'], [{ op: '×' }], ['y', 'o'], [{ op: 'sai số' }], ['L']]);
  ex.slider({ beginner: 'Sửa mạnh tay cỡ nào', engineer: 'Learning rate', expert: 'Learning rate' }, { min: 0.005, max: 0.08, step: 0.005, value: lr, format: (x) => vn(x, 3) }, (x) => { lr = x; });
  ex.button('Sửa trọng số một lần', () => { const g = backward(); v = { ...v, w1: v.w1 - lr * g.w1, b: v.b - lr * g.b, w2: v.w2 - lr * g.w2 }; });
  ex.button('Đặt lại', () => { v = { ...START }; });
  ex.setSteps([
    { title: { beginner: 'Đi tới: đoán', engineer: 'Lượt xuôi', expert: 'Lượt xuôi: tính và ghi nhớ' }, text: { beginner: 'Số đi từ trái sang phải. Nhân, cộng, nhân, ra dự đoán 6. Đáp án là 4, nên sai số là 2.', engineer: 'u = 3, a = 3, ŷ = 6, L = ½(6 − 4)² = 2. Mỗi nút cất lại giá trị của mình để dùng cho lượt ngược.', expert: 'Thời gian lượt xuôi và lượt ngược cùng bậc. Bộ nhớ thì khác: phải giữ mọi kích hoạt trung gian, tỉ lệ với độ sâu.' }, focus: ['x', 'w1', 'b', 'u', 'a', 'w2', 'o', 'y', 'L'], enter: () => { v = { ...START }; ex.refresh(); }, select: ['L', 0, 0] },
    { title: { beginner: 'Quay lại: ai làm sai?', engineer: 'Lượt ngược bắt đầu từ L', expert: 'Vì sao đi ngược chứ không đi xuôi' }, text: { beginner: 'Đi từ phải sang trái. Dự đoán lớn hơn đáp án 2 đơn vị, nên lỗi gửi về là 2.', engineer: '∂L/∂ŷ = ŷ − y = 2. Từ đây mỗi nút chỉ làm một việc: lấy số nhận được nhân với đạo hàm riêng của mình.', expert: 'Một đầu ra, hàng tỉ đầu vào: chế độ ngược cho mọi đạo hàm sau một lượt. Chế độ xuôi cần một lượt cho mỗi tham số.' }, focus: ['o', 'y', 'L'], select: ['o', 1, 0] },
    { title: { beginner: 'Chia lỗi qua phép nhân', engineer: 'Nút nhân đổi chéo', expert: 'Tín hiệu bị nhân với chính trọng số' }, text: { beginner: 'Trong phép nhân, số này chịu lỗi theo độ lớn của số kia. w₂ nhân với 3, nên lỗi của w₂ là 2 × 3 = 6.', engineer: '∂L/∂w₂ = 2 × a = 6 và ∂L/∂a = 2 × w₂ = 4. Đạo hàm theo thừa số này là thừa số kia.', expert: 'Qua n lớp, tín hiệu bị nhân với tích n thừa số. Lớn hơn 1 thì nổ, nhỏ hơn 1 thì tắt: đó là lý do cần khởi tạo, chuẩn hoá và đường tắt.' }, focus: ['a', 'w2', 'o'], select: ['w2', 1, 0] },
    { title: { beginner: 'Về tới đầu dây', engineer: 'Quy tắc dây chuyền trọn vẹn', expert: 'ReLU chết' }, text: { beginner: 'Lỗi đi qua ReLU còn nguyên 4, rồi nhân với x = 2, nên w₁ chịu lỗi 8. Thử sửa b thành −5: ReLU tắt, mọi lỗi phía trước thành 0.', engineer: '∂L/∂w₁ = 2 × 2 × 1 × 2 = 8: tích các đạo hàm dọc theo đường đi từ L về w₁. Nhiều đường thì cộng lại.', expert: 'Đặt b = −5: u âm với mẫu này nên gradient bằng 0, nơ-ron không học được gì từ nó. Nếu âm với mọi mẫu, nơ-ron chết hẳn.' }, focus: ['x', 'w1', 'b', 'u', 'a'], select: ['w1', 1, 0] },
    { title: { beginner: 'Sửa một chút rồi làm lại', engineer: 'Cập nhật: w ← w − η·∂L/∂w', expert: 'Gradient chỉ đúng ở lân cận' }, text: { beginner: 'Số nào có độ dốc dương thì giảm đi, âm thì tăng lên. Bấm “Sửa trọng số một lần” và nhìn sai số L nhỏ dần.', engineer: 'Với η = 0,02: w₁ = 0,84; b = 0,92; w₂ = 1,88; ŷ = 4,89 và L giảm từ 2 xuống 0,39 sau một bước.', expert: 'Kéo η lên 0,08 rồi bấm vài lần: bước quá dài làm ŷ nhảy qua lại hai bên số 4 (2,13 rồi 4,39 rồi 3,74), và lần sửa đầu chỉ bớt được L từ 2 xuống 1,75. Đạo hàm chỉ mô tả mặt loss ngay dưới chân.' }, select: ['L', 0, 0] },
  ]);
});
