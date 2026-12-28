import { explorer, mode, num, s, vn, word, type Cell, type CustomBlock, type Text } from '../../_shared/o-ly/kit';
import { Plane } from '../../_shared/o-ly/parts';
import { AN, ARMS, OTHER, WORDS, bridge, cka, cosine, distance, gram, nearest, turn, type Pt } from './model';

const THREE = [0, 1, 2], FOUR = [0, 1, 2, 3];
const spot = (tone: 'q' | 'k' | 'out', p: Pt) => `(${num(tone, p[0])}; ${num(tone, p[1])})`;
const kid = () => mode() === 'beginner';
/** Ba chữ số sau dấu phẩy, giữ cả số 0 ở cuối cho dễ so theo cột. */
const three = (v: number) => v.toFixed(3).replace('-', '−').replace('.', ',');

explorer('hidden-state-explainer', (ex) => {
  let view = 1, degree = 90, same = true;
  const cards = () => (view === 4 ? FOUR : THREE);
  const B = () => (same ? AN : OTHER).map((p) => turn(p, degree));
  const angle = () => bridge(AN.slice(0, 3), B().slice(0, 3));
  const moved = () => AN.map((p) => turn(p, angle()));
  const reads = (i: number) => nearest(AN[i], B().slice(0, 3), i);
  const likeness = () => cka(AN.slice(0, 3), B().slice(0, 3));
  const names = () => cards().map((i) => WORDS[i]);
  const axes = () => (kid() ? ['ngang', 'dọc'] : ['h₁', 'h₂']);
  const axis = (j: number) => (kid() ? (j ? 'dọc' : 'ngang') : j ? 'h₂' : 'h₁');

  // ---- Hai tờ giấy ô ly ----------------------------------------------------------------------------------------------
  const PAD = { l: 8, r: 8, t: 8, b: 8 };
  const paper = (label: string) => new Plane(236, 236, [-3.2, 3.2], [-3.2, 3.2], PAD, label);
  const sheetA = paper('Tờ giấy của An'), sheetB = paper('Tờ giấy của Bình');
  const css = (name: string) => `var(--${name})`;
  const draw = (plane: Plane, at: Pt[], tone: 'q' | 'k', up: Pt, pins: { p: Pt; to: Pt }[] = []) => {
    const x = (p: Pt) => plane.x(p[0]), y = (p: Pt) => plane.y(p[1]);
    plane.clear().add(s('rect', { x: 0, y: 0, width: 236, height: 236, fill: css('color-surface') }));
    for (let v = -3; v <= 3; v++) plane.add(s('line', { class: 'rule', x1: plane.x(v), x2: plane.x(v), y1: plane.y(-3), y2: plane.y(3) }), s('line', { class: 'rule', x1: plane.x(-3), x2: plane.x(3), y1: plane.y(v), y2: plane.y(v) }));
    // Mũi tên ở giữa: phía mà An coi là "lên trên".
    const tip: Pt = [up[0] * 0.95, up[1] * 0.95], left = turn([up[0] * 0.24, up[1] * 0.24], 145), right = turn([up[0] * 0.24, up[1] * 0.24], -145);
    plane.add(s('path', { d: `M${plane.x(0)} ${plane.y(0)}L${x(tip)} ${y(tip)}M${plane.x(tip[0] + left[0])} ${plane.y(tip[1] + left[1])}L${x(tip)} ${y(tip)}L${plane.x(tip[0] + right[0])} ${plane.y(tip[1] + right[1])}`, fill: 'none', stroke: css('color-muted'), 'stroke-width': 1.8, 'stroke-linecap': 'round' }), s('circle', { cx: plane.x(0), cy: plane.y(0), r: 3, fill: css('color-muted') }));
    if (view === 3) for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) {
      const a = at[i], b = at[j], mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], away = Math.hypot(...mid) || 1;
      plane.add(s('line', { x1: x(a), y1: y(a), x2: x(b), y2: y(b), stroke: css(tone), 'stroke-width': 1.8, 'stroke-dasharray': '5 5' }));
      plane.add(s('text', { class: 'strong', x: x(mid) + (mid[0] / away) * 17, y: y(mid) - (mid[1] / away) * 15 + 5, 'text-anchor': 'middle' }, vn(distance(a, b), 1)));
    }
    for (const { p, to } of pins) if (distance(p, to) > 0.05) plane.add(s('line', { x1: x(p), y1: y(p), x2: x(to), y2: y(to), stroke: css('q'), 'stroke-width': 1.8, 'stroke-dasharray': '3 4' }));
    cards().forEach((i) => {
      const saved = i === 3;
      plane.add(s('rect', { x: x(at[i]) - 19, y: y(at[i]) - 12, width: 38, height: 24, fill: saved ? css('color-surface') : css(tone), stroke: css(tone), 'stroke-width': 2 }), s('text', { x: x(at[i]), y: y(at[i]) + 5, 'text-anchor': 'middle', style: `font-weight:700;fill:${saved ? css(tone) : css('color-surface')}` }, WORDS[i]));
    });
    for (const { p } of pins) plane.add(s('rect', { x: x(p) - 23.5, y: y(p) - 16.5, width: 47, height: 33, fill: 'none', stroke: css('q'), 'stroke-width': 2.4 }));
  };
  const mapA: CustomBlock = {
    id: 'mapA', el: sheetA.el as unknown as HTMLElement, from: [], hidden: () => view === 5,
    title: { beginner: 'Tờ giấy của An', engineer: 'Không gian ẩn của máy A' }, note: { beginner: 'mũi tên chỉ phía trên', engineer: 'n = 3 chữ, d = 2 chiều' },
    render: () => draw(sheetA, AN, 'q', [0, 1]),
  };
  const mapB: CustomBlock = {
    id: 'mapB', el: sheetB.el as unknown as HTMLElement, from: ['moved'], hidden: () => view === 5,
    title: { beginner: 'Tờ giấy của Bình', engineer: 'Không gian ẩn của máy B' },
    get note(): Text { return view === 2 ? { beginner: 'khung xanh: chỗ An đọc', engineer: 'khung xanh: ghim thẳng X' } : view === 4 ? { beginner: 'khung xanh: An đã quay', engineer: 'khung xanh: X·Q' } : { beginner: degree ? `tờ giấy bị quay ${degree}°` : 'cùng hướng với tờ của An', engineer: `hệ trục lệch ${degree}°` }; },
    render: () => { const b = B(); draw(sheetB, b, 'k', turn([0, 1], degree), view === 2 ? THREE.map((i) => ({ p: AN[i], to: b[reads(i)] })) : view === 4 ? FOUR.map((i) => ({ p: moved()[i], to: b[i] })) : []); },
  };

  const place = (i: number, j: number, p: Pt) => (j ? (p[1] < 0 ? `xuống ${vn(-p[1])}` : p[1] > 0 ? `lên ${vn(p[1])}` : 'không lên không xuống') : p[0] < 0 ? `sang trái ${vn(-p[0])}` : p[0] > 0 ? `sang phải ${vn(p[0])}` : 'không sang bên nào');
  const pair = (i: number, j: number) => `“${WORDS[i]}” và “${WORDS[j]}”`;
  const farTrace = (id: 'da' | 'db', own: () => Pt[], tone: 'q' | 'k', who: string) => (i: number, j: number) => {
    const p = own();
    return { uses: [] as [string, Cell[]][], calc: i === j ? 'Một thẻ cách chính nó 0 ô.' : `Trên tờ giấy của ${who}, ${pair(i, j)} cách nhau <mark>${vn(distance(p[i], p[j]))}</mark> ô. ${id === 'da' ? 'Tìm cặp ấy ở bảng của Bình xem có khác không.' : `Ở tờ của An, cặp này cách nhau ${vn(distance(AN[i], AN[j]))} ô${Math.abs(distance(AN[i], AN[j]) - distance(p[i], p[j])) < 1e-9 ? '. Bằng nhau.' : '. Khác nhau.'}`}` };
  };
  const dotTrace = (own: () => Pt[], tone: 'q' | 'k') => (i: number, j: number) => {
    const a = own()[i], b = own()[j];
    return { calc: { beginner: '', engineer: `<span class="eq">${num(tone, a[0])} × ${num(tone, b[0])} + ${num(tone, a[1])} × ${num(tone, b[1])} = <mark>${vn(a[0] * b[0] + a[1] * b[1])}</mark></span>. Quay cả hai vector cùng một góc thì tích vô hướng không đổi.`, expert: `K<sub>${i + 1}${j + 1}</sub> = <mark>${vn(a[0] * b[0] + a[1] * b[1])}</mark>. Bảng này chỉ biết quan hệ giữa các mẫu. Mọi thông tin về trục nào là trục nào đã mất, nên CKA không thể nói hai máy có đọc thẳng được nhau hay không.` } };
  };
  const square = { rows: () => THREE.map((i) => WORDS[i]), cols: () => THREE.map((i) => WORDS[i]) };
  const coords = { rows: names, cols: axes, shade: (v: number) => Math.abs(v) / 4 };

  const armNames = () => (kid()
    ? ['chung cửa vào, chung cửa ra', 'chung cửa vào, riêng cửa ra', 'riêng cửa vào, chung cửa ra', 'riêng cả hai cửa', 'riêng cửa ra, biết cách quay lại']
    : ['A: chung E, chung D', 'B: chung E, riêng D', 'C: riêng E, chung D', 'D: riêng E, riêng D', 'B, nhân thêm Q đã biết']);

  ex.graph([
    mapA, mapB,
    { id: 'A', tone: 'q', from: [], hidden: () => view === 3 || view === 5, title: { beginner: 'Số của An', engineer: 'X, trạng thái ẩn của A' }, ...coords, value: (i, j) => AN[i][j], where: (i, j) => `${WORDS[i]}, ${axis(j)}`,
      trace: (i, j) => ({ calc: { beginner: `An dán thẻ “${WORDS[i]}” ở chỗ: từ giữa tờ giấy đi ${place(i, 0, AN[i])}, ${place(i, 1, AN[i])}. Số ghi lại là ${spot('q', AN[i])}.${i === 3 ? ' Thẻ này không dùng khi dò góc quay.' : ''}`, engineer: `h<sub>A</sub>(“${WORDS[i]}”) = ${spot('q', AN[i])}. Mỗi cột của ba chữ đầu cộng lại bằng 0, tức là đã trừ trung bình.`, expert: `h<sub>A</sub>(“${WORDS[i]}”) = ${spot('q', AN[i])}. Riêng con số ${vn(AN[i][j])} không có nghĩa gì khi tách khỏi bộ trọng số đọc nó ở tầng sau.` } }) },
    { id: 'B', tone: 'k', from: [], hidden: () => view === 3 || view === 5, title: { beginner: 'Số của Bình', engineer: 'Y, trạng thái ẩn của B' }, ...coords, value: (i, j) => B()[i][j], where: (i, j) => `${WORDS[i]}, ${axis(j)}`,
      trace: (i) => ({ calc: { beginner: `Bình dán thẻ “${WORDS[i]}” ở ${spot('k', B()[i])}. ${same ? (degree ? `An thì ghi ${spot('q', AN[i])}. Cùng một thẻ, cùng một ý, mà số khác hẳn.` : 'Giống hệt số của An, vì hai tờ giấy để cùng hướng.') : 'Bình có ý khác An, nên chỗ dán khác thật chứ không chỉ khác hướng giấy.'}`, engineer: same ? `y = x·Q với Q là phép quay ${degree}°: ${spot('q', AN[i])} thành ${spot('k', B()[i])}.` : `Hình học khác A: không phép quay nào đưa X về đúng Y. h<sub>B</sub>(“${WORDS[i]}”) = ${spot('k', B()[i])}.`, expert: `Nhân mọi trọng số ghi vào dòng này với Q và mọi trọng số đọc ra với Qᵀ thì đầu ra của máy không đổi. Vì thế dữ liệu không chọn hộ ta một góc quay nào cả.` } }) },

    // Bước 2: ghim thẳng số của An lên giấy của Bình
    { id: 'read', tone: 'out', from: ['mapB'], hidden: () => view !== 2, title: { beginner: 'Bình đọc thành', engineer: 'Thẻ gần nhất của B' }, note: { beginner: 'thẻ gần chỗ ghim nhất', engineer: 'argmin ‖x − y‖' }, rows: () => THREE.map((i) => WORDS[i]), cols: () => 1, where: (i) => (kid() ? `An nói “${WORDS[i]}”` : `A đưa “${WORDS[i]}”`), value: (i) => (reads(i) === i ? 1 : 0), text: (i) => WORDS[reads(i)], shade: (v) => v * 0.6,
      trace: (i) => { const b = B(), r = reads(i), ok = r === i; return { uses: [['A', [[i, 0], [i, 1]]], ['B', [[r, 0], [r, 1]]]], calc: { beginner: `An đọc ${spot('q', AN[i])}, ý là “${WORDS[i]}”. Bình ghim vào đúng số ấy trên giấy của mình. Thẻ gần nhất là “${WORDS[r]}”, cách ${vn(distance(AN[i], b[r]))} ô. ${ok ? '<mark>Đọc đúng.</mark>' : `Bình đọc thành “${WORDS[r]}”: <mark>nhầm rồi.</mark>`}`, engineer: `‖x − y<sub>${WORDS[r]}</sub>‖ = ${vn(distance(AN[i], b[r]))}, còn ‖x − y<sub>${WORDS[i]}</sub>‖ = ${vn(distance(AN[i], b[i]))}. B hiểu là <mark>${WORDS[r]}</mark>.`, expert: `Đây là phép cấy ghép thẳng, không căn chỉnh: chép h<sub>A</sub> vào đúng chỗ của h<sub>B</sub>. B hiểu “${WORDS[i]}” thành <mark>“${WORDS[r]}”</mark>.` } }; } },
    { id: 'cos', tone: 'plain', from: ['B'], hidden: () => view !== 2, title: { beginner: 'Cùng hướng?', engineer: 'cos(x, y)' }, note: { beginner: '1 là cùng hướng, 0 là vuông góc', engineer: 'so từng hàng' }, rows: () => THREE.map((i) => WORDS[i]), cols: () => 1, value: (i) => cosine(AN[i], B()[i]), shade: (v) => Math.max(0, v) * 0.5,
      trace: (i) => { const a = AN[i], b = B()[i], top = a[0] * b[0] + a[1] * b[1], bottom = Math.hypot(...a) * Math.hypot(...b); return { uses: [['A', [[i, 0], [i, 1]]], ['B', [[i, 0], [i, 1]]]], calc: { beginner: `Nhân số cùng cột rồi cộng: <span class="eq">${num('q', a[0])} × ${num('k', b[0])} + ${num('q', a[1])} × ${num('k', b[1])} = ${vn(top)}</span>. Chia cho độ dài hai mũi tên, còn <mark>${vn(cosine(a, b))}</mark>.${Math.abs(cosine(a, b)) < 0.005 ? ` So kiểu này thì hai thẻ “${WORDS[i]}” trông như chẳng liên quan gì.` : ''}`, engineer: `<span class="eq">(${num('q', a[0])} × ${num('k', b[0])} + ${num('q', a[1])} × ${num('k', b[1])}) ÷ ${vn(bottom)} = <mark>${vn(cosine(a, b), 3)}</mark></span>`, expert: `cos = <mark>${vn(cosine(a, b), 3)}</mark>. Con số này đo góc lệch của hai hệ trục, không đo hai máy hiểu khác nhau bao nhiêu.` } }; } },

    // Bước 3: bỏ toạ độ, chỉ giữ quan hệ giữa các thẻ
    { id: 'da', tone: 'q', from: [], hidden: () => view !== 3 || !kid(), title: 'An: cách mấy ô?', ...square, value: (i, j) => distance(AN[i], AN[j]), shade: (v) => v / 8, trace: farTrace('da', () => AN, 'q', 'An') },
    { id: 'db', tone: 'k', from: [], hidden: () => view !== 3 || !kid(), title: 'Bình: cách mấy ô?', ...square, value: (i, j) => distance(B()[i], B()[j]), shade: (v) => v / 8, trace: farTrace('db', B, 'k', 'Bình') },
    { id: 'ka', tone: 'q', from: [], hidden: () => view !== 3 || kid(), title: { engineer: 'K = XXᵀ' }, ...square, value: (i, j) => gram(AN)[i][j], shade: (v) => Math.abs(v) / 8, trace: dotTrace(() => AN, 'q') },
    { id: 'kb', tone: 'k', from: [], hidden: () => view !== 3 || kid(), title: { engineer: 'L = YYᵀ' }, ...square, value: (i, j) => gram(B())[i][j], shade: (v) => Math.abs(v) / 8, trace: dotTrace(B, 'k') },
    { id: 'cka', tone: 'w', from: ['db', 'kb'], hidden: () => view !== 3, title: { beginner: 'Giống nhau', engineer: 'CKA' }, note: { beginner: '100% là chồng khít', engineer: '1 là cùng hình học' }, rows: () => 1, cols: () => 1, where: () => '', value: () => likeness().value, text: (_, __, v) => (kid() ? `${vn(v * 100, 0)}%` : vn(v)), shade: (v) => v * 0.7,
      trace: () => {
        const c = likeness(), list = (p: Pt[]) => [[0, 1], [0, 2], [1, 2]].map(([i, j]) => vn(distance(p[i], p[j]))).join(' · '), all = THREE.flatMap((i) => THREE.map((j) => [i, j] as const));
        return { uses: kid() ? [['da', all], ['db', all]] : [['ka', all], ['kb', all]], calc: { beginner: `Ba khoảng cách của An: ${list(AN)}. Của Bình: ${list(B())}. ${same ? 'Từng cặp bằng nhau' : 'Các cặp lệch nhau'}, nên hai hình giống nhau <mark>${vn(c.value * 100, 0)}%</mark>.${same ? ' Quay tờ giấy kiểu gì con số này cũng đứng yên.' : ''}`, engineer: `Nhân từng ô cùng chỗ của K và L rồi cộng: ${vn(c.top)}. Chia cho độ dài của hai bảng: <span class="eq">${vn(c.top)} ÷ (${vn(c.a)} × ${vn(c.b)}) = <mark>${vn(c.value, 3)}</mark></span>`, expert: `CKA = <mark>${vn(c.value, 3)}</mark>. Đây là cosine giữa hai bảng quan hệ. ${same ? 'Bằng 1 với mọi góc quay, kể cả những góc mà ở bước 2 máy B đọc nhầm hết.' : 'Nhỏ hơn 1 vì hình học khác nhau thật, quay kiểu gì cũng không khớp.'}` } };
      } },

    // Bước 4: cây cầu
    { id: 'Q', tone: 'w', from: ['A'], hidden: () => view !== 4, title: { beginner: 'Cách quay', engineer: 'Q tìm được' }, note: { beginner: 'dò từ ba thẻ đã biết', engineer: 'Procrustes trên 3 chữ' }, rows: () => 2, cols: () => 2, value: (i, j) => turn(i ? [0, 1] : [1, 0], angle())[j], shade: (v) => Math.abs(v) * 0.6,
      trace: () => ({ uses: [['A', THREE.flatMap((i) => [[i, 0], [i, 1]] as Cell[])], ['B', THREE.flatMap((i) => [[i, 0], [i, 1]] as Cell[])]], calc: { beginner: `Quay ba thẻ của An cho tới khi khớp với ba thẻ của Bình nhất: quay <mark>${vn(angle(), 0)}°</mark>.${Math.abs(angle() - 90) < 0.01 ? ' Quay đúng một góc vuông thì chỉ việc đổi chỗ hai số, rồi đổi dấu số sau.' : ''}`, engineer: `Q = argmin ‖XQ − Y‖ với QᵀQ = I. Ở hai chiều, đó là một góc: <mark>${vn(angle(), 1)}°</mark>. Tổng quát: lấy SVD của YᵀX = UΣVᵀ rồi Q = VUᵀ.`, expert: `Chỉ có 1 tham số tự do ở d = 2, nhưng d(d − 1)/2 ở d = 4.096, tức hơn 8 triệu. Ba câu mẫu thì không đủ để tìm ra nó.` } }) },
    { id: 'moved', tone: 'q', from: ['Q'], hidden: () => view !== 4, title: { beginner: 'Số đã quay', engineer: 'X·Q' }, ...coords, value: (i, j) => moved()[i][j], where: (i, j) => `${WORDS[i]}, ${axis(j)}`,
      trace: (i, j) => { const q = turn([1, 0], angle()), r = turn([0, 1], angle()), a = AN[i]; return { uses: [['A', [[i, 0], [i, 1]]], ['Q', [[0, j], [1, j]]]], calc: { beginner: `Thẻ “${WORDS[i]}” của An là ${spot('q', a)}. Quay xong thành ${spot('q', moved()[i])}. Bình dán thẻ ấy ở ${spot('k', B()[i])}.`, engineer: `<span class="eq">${num('q', a[0])} × ${num('w', q[j])} + ${num('q', a[1])} × ${num('w', r[j])} = <mark>${vn(moved()[i][j])}</mark></span>`, expert: `<span class="eq"><mark>${vn(moved()[i][j])}</mark></span>, so với ${vn(B()[i][j])} của máy B. ${i === 3 ? 'Chữ này không có mặt lúc tìm Q, nên đây mới là phép thử.' : 'Chữ này đã dùng để tìm Q, khớp ở đây chưa chứng minh được gì.'}` } }; } },
    { id: 'err', tone: 'out', from: ['B'], hidden: () => view !== 4, title: { beginner: 'Còn lệch mấy ô?', engineer: '‖xQ − y‖' }, note: { beginner: '0 là trúng ngay thẻ', engineer: 'sai số từng chữ' }, rows: names, cols: () => 1, value: (i) => distance(moved()[i], B()[i]), shade: (v) => Math.min(1, v / 2),
      trace: (i) => ({ uses: [['moved', [[i, 0], [i, 1]]], ['B', [[i, 0], [i, 1]]]], calc: { beginner: `Số của An sau khi quay là ${spot('q', moved()[i])}, thẻ của Bình ở ${spot('k', B()[i])}: lệch <mark>${vn(distance(moved()[i], B()[i]))}</mark> ô. ${i === 3 ? (same ? 'Thẻ “vịt” chưa hề dùng lúc dò góc, vậy mà vẫn trúng.' : 'Bình nghĩ khác An, nên quay khéo mấy cũng không trúng.') : ''}`, engineer: `<span class="eq">‖xQ − y‖ = <mark>${vn(distance(moved()[i], B()[i]), 3)}</mark></span>. ${i === 3 ? 'Đây là chữ để dành, không dùng khi tìm Q.' : 'Chữ này nằm trong tập tìm Q.'}`, expert: `<mark>${vn(distance(moved()[i], B()[i]), 3)}</mark>. ${same ? 'Bằng 0 vì ở đây hai không gian chỉ khác nhau đúng một phép quay. Hai mô hình thật không bao giờ sạch như thế.' : 'Phần còn lại sau khi quay là khác biệt hình học thật.'}` } }) },

    // Bước 5: số đo trong bài báo
    { id: 'real', tone: 'plain', from: [], hidden: () => view !== 5, title: { beginner: 'Bài làm sống lại mấy phần?', engineer: 'Mức phục hồi C' }, note: { beginner: '0 là vẫn hỏng, 1 là như chưa hỏng', engineer: '(p<sub>vá</sub> − p<sub>hỏng</sub>) ÷ (p<sub>sạch</sub> − p<sub>hỏng</sub>)' }, rows: armNames, cols: () => (kid() ? ['đổ số<br>đúng', 'đổ số<br>hỏng'] : ['cấy<br>sạch', 'đối<br>chứng']), value: (i, j) => (j ? ARMS[i].control : ARMS[i].raw), text: (_, __, v) => three(v), shade: (v) => v * 0.8, toneOf: (_, j) => (j ? 'k' : 'q'),
      trace: (i, j) => ({ calc: { beginner: j ? `Đổ số lấy từ một bài làm hỏng sang thì điểm cũng nhích lên <mark>${vn(ARMS[i].control, 3)}</mark>. Phải trừ phần ăn may này đi.` : `Đổ số trong đầu máy kia, lúc nó đang làm đúng, sang máy đang hỏng: sống lại <mark>${vn(ARMS[i].raw, 3)}</mark>.`, engineer: `${j ? 'Đối chứng: cấy trạng thái lấy từ đầu vào đã làm hỏng của máy cho.' : 'Cấy thẳng trạng thái sạch của máy cho vào máy nhận đang chạy đầu vào hỏng.'} C = <mark>${vn(j ? ARMS[i].control : ARMS[i].raw, 3)}</mark>, trung bình trên các cặp của 50 máy.`, expert: `<mark>${vn(j ? ARMS[i].control : ARMS[i].raw, 3)}</mark>. ${j ? 'Không có cột này, số 0,255 ở nhóm B trông như một thành công một phần.' : 'Trọng số học được của mọi máy đều khởi tạo độc lập. Chỉ khác nhau ở việc bảng vào E và bảng ra D có dùng chung không.'}` } }) },
    { id: 'gain', tone: 'out', from: ['real'], hidden: () => view !== 5, title: { beginner: 'Phần đọc được thật', engineer: 'Phần lợi' }, note: { beginner: 'đã trừ phần ăn may', engineer: 'sạch trừ đối chứng' }, rows: () => ARMS.length, cols: () => 1, where: (i) => armNames()[i], value: (i) => ARMS[i].gain, text: (_, __, v) => three(v), shade: (v) => Math.max(0, v),
      trace: (i) => { const a = ARMS[i], raw = a.raw - a.control, off = Math.abs(raw - a.gain) > 0.0005 ? ` (bài báo ghi ${vn(a.gain, 3)} vì làm tròn)` : ''; return { uses: [['real', [[i, 0], [i, 1]]]], calc: { beginner: `<span class="eq">${num('q', a.raw, 3)} − ${num('k', a.control, 3)} = <mark>${vn(raw, 3)}</mark></span>${off}. ${['Chung cả hai cửa: đọc được phần lớn.', 'Chỉ riêng cửa ra thôi là mất sạch, dù cửa vào vẫn chung.', 'Riêng cửa vào mà chung cửa ra thì gần như không sao.', 'Riêng cả hai: chẳng đọc được gì.', 'Vẫn là nhóm thứ hai, nhưng biết cách quay lại: đọc được như cũ.'][i]}`, engineer: `<span class="eq">${num('q', a.raw, 3)} − ${num('k', a.control, 3)} = <mark>${vn(raw, 3)}</mark></span>${off}. ${['Mốc để so các nhóm còn lại.', 'Giữ lại 0,4% của nhóm A.', 'Giữ lại 94,1% của nhóm A.', 'Khoảng tin cậy phủ số 0.', 'Giữ lại 98,4% của nhóm A: thông tin vẫn còn đó, chỉ lệch hệ trục.'][i]}`, expert: `<span class="eq"><mark>${vn(raw, 3)}</mark></span>${off}. ${['Hai bảng dùng chung là một quy ước do người thí nghiệm đặt, không phải thứ máy tự tìm ra.', 'Bảng ra riêng chỉ là hoán vị và đổi dấu các trục. Độ khó của bài không đổi, vậy mà khả năng đọc thẳng biến mất.', 'Bảng vào ít quan trọng vì hai tầng sau nó đủ sức học lại cách đọc.', 'Không có quy ước chung nào thì không có đọc thẳng.', 'Phép sửa này làm sau khi đã xem kết quả, tác giả ghi rõ là chẩn đoán chứ không phải bằng chứng xác nhận.'][i]}` } }; } },
  ], [['mapA', 'A', 'da', 'ka'], ['Q'], ['moved'], ['mapB', 'B', 'db', 'kb'], ['read', 'cos', 'cka', 'err'], ['real'], ['gain']]);

  const last = () => ex.controls.lastElementChild as HTMLElement;
  const tilt = ex.slider({ beginner: 'Quay tờ giấy của Bình', engineer: 'Hệ trục của B lệch' }, { min: 0, max: 180, step: 15, value: degree, format: (v) => `${v}°` }, (v) => { degree = v; }); const tiltEl = last();
  const mind = ex.choice<'same' | 'other'>({ beginner: 'Bình xếp thẻ', engineer: 'Hình học của B' }, [['same', 'giống ý An'], ['other', 'theo ý khác']], 'same', (v) => { same = v === 'same'; }); const mindEl = last();
  const use = (next: number, turned = 90, agree = true) => { view = next; degree = turned; same = agree; tilt.set(turned); mind.set(agree ? 'same' : 'other'); tiltEl.hidden = mindEl.hidden = next === 5; ex.refresh(); };

  ex.setSteps([
    { title: { beginner: 'Hai tờ giấy, cùng ba tấm thẻ', engineer: 'Cùng hình học, khác hệ trục', expert: 'Phép đối xứng làm toạ độ mất nghĩa' }, enter: () => use(1), select: ['B', 1, 0],
      text: { beginner: 'An và Bình xếp thẻ giống hệt nhau: mèo gần chó, mèo gần cá. Nhưng tờ giấy của Bình bị quay ngang, nên số ghi ra khác hẳn. Hai con số ấy là thứ máy cất trong đầu cho mỗi chữ.', engineer: 'Y = X·Q với Q là phép quay 90°. Quay trọng số ghi vào và trọng số đọc ra cùng một Q thì hàm của máy B không đổi.', expert: 'Hàm mất mát không phân biệt được hai lời giải chỉ khác nhau một phép quay. Hai lần huấn luyện khác seed vì thế không có lý do gì chọn cùng một hệ trục.' } },
    { title: { beginner: 'Đọc thẳng số cho nhau', engineer: 'Cấy ghép không căn chỉnh', expert: 'Phép thử nghiêm khắc nhất: ánh xạ đồng nhất' }, enter: () => use(2), select: ['read', 0, 0], sweep: 'read',
      text: { beginner: 'An đọc số của từng thẻ, Bình ghim đúng số ấy lên giấy của mình rồi xem gần thẻ nào. Nhầm cả ba! Kéo thanh quay về 45° xem Bình có đọc đúng lại không.', engineer: 'Lệch 90° thì cosine bằng 0 và cả ba chữ bị đọc nhầm. Lệch tới 45° vẫn đọc đúng hết, tới 60° bắt đầu nhầm “cá”.', expert: 'Bagheri gọi khả năng này là tương thích thô: máy nhận bị đóng băng, không học thêm gì, chỉ nhận nguyên trạng thái của máy cho.' } },
    { title: { beginner: 'Đừng so số, hãy so khoảng cách', engineer: 'So ma trận quan hệ: CKA', expert: 'CKA bằng 1 mà vẫn không đọc được nhau' }, enter: () => use(3), select: ['cka', 0, 0],
      text: { beginner: 'Mèo cách chó 3 ô trên cả hai tờ giấy. Quay giấy không làm khoảng cách đổi. Rồi chọn “theo ý khác” để xem lúc Bình thật sự nghĩ khác An.', engineer: 'K = XXᵀ và L = YYᵀ bằng nhau với mọi góc quay. CKA là cosine giữa hai bảng này, chỉ tụt khi hình học đổi: 0,6 ở lựa chọn “theo ý khác”.', expert: 'So với bước 2: cùng một cặp máy, CKA bằng 1 còn tỉ lệ đọc đúng bằng 0. Hai thước đo trả lời hai câu hỏi khác nhau.' } },
    { title: { beginner: 'Bắc một cây cầu', engineer: 'Procrustes: tìm Q từ vài cặp mẫu', expert: 'Cầu nối đo được gì, và không đo được gì' }, enter: () => use(4), select: ['err', 3, 0],
      text: { beginner: 'Dùng ba thẻ đã biết để dò xem phải quay bao nhiêu. Từ đó An quay số trước khi đọc. Thử với thẻ “vịt” chưa dùng bao giờ: vẫn trúng.', engineer: 'Tìm phép trực giao khớp ba cặp mẫu nhất, rồi thử trên chữ thứ tư để dành. Đổi hình học của B thì sai số không về 0 được.', expert: 'Cầu nối chỉ là phép quay thì kết luận còn gọn. Cho cầu tự do hơn, nó có thể tự học phần việc mà ta tưởng là của hai máy.' } },
    { title: { beginner: 'Máy thật thì sao?', engineer: 'Đo trên 50 máy mỗi nhóm', expert: 'Quy ước ở cửa ra quyết định gần hết' }, enter: () => use(5), select: ['gain', 1, 0],
      text: { beginner: 'Cửa vào đổi chữ thành số, cửa ra đổi số thành chữ. Cho cả lớp dùng chung cửa ra, giống như phát giấy in sẵn mũi tên, thì máy này đọc thẳng được số của máy kia.', engineer: 'E là bảng embedding, D là bảng giải mã. Dùng chung D giữ được khả năng đọc thẳng. D riêng, dù chỉ hoán vị và đổi dấu trục, làm nó mất hẳn.', expert: 'Trên hai bản Pythia-70M huấn luyện riêng, phép cấy thẳng này không cho lợi ích nào đo được. Tương thích là quy ước giao diện, không phải quà tặng của huấn luyện.' } },
  ]);
  ex.idle({ beginner: `Bấm vào một ô số, ${word('q', 'xanh')} là của An, ${word('k', 'cam')} là của Bình.`, engineer: 'Chọn một ô để xem phép tính.' });
});
