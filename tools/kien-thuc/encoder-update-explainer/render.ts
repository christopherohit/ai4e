import { explorer, num, s, vn, type Cell, type CustomBlock, type Text } from '../../_shared/o-ly/kit';
import { bars, Plane } from '../../_shared/o-ly/parts';
import { HOUSES, LANDMARKS, RULE, dot, kept, oldScore, redraw, rule, type Fix, type Marks, type Pt } from './model';

const css = (name: string) => `var(--${name})`;
const N = HOUSES.length, R = 5.4, WAYS: [Fix, string][] = [['plug', 'cắm thẳng'], ['turn', 'xoay bản đồ'], ['refit', 'viết lại luật']];

explorer('encoder-update-explainer', (ex) => {
  let fresh = false, turn = 90, wide = 1, fix: Fix = 'plug', marks: Marks = 'all';
  const place = (p: Pt) => (fresh ? redraw(p, turn, wide) : p), law = () => (fresh ? rule(fix, turn, wide, marks) : RULE);
  const spot = (i: number) => place(HOUSES[i].at), score = (i: number) => dot(law(), spot(i)), early = (v: number) => v > 1e-9;
  const when = (v: number) => (early(v) ? 'sáng' : 'chiều'), names = ['An', 'Bình', 'Chi'];

  /** Một tấm bản đồ: hai vùng do luật chia ra, và các ngôi nhà. Tròn là nhà vốn nhận báo sáng, vuông là nhà vốn nhận báo chiều. */
  const map = (id: string, title: Text, note: () => Text, at: (p: Pt) => Pt, g: () => Pt, hidden?: () => boolean): CustomBlock => {
    const plane = new Plane(300, 300, [-R, R], [-R, R], { l: 6, r: 6, t: 6, b: 6 }, 'Bản đồ các ngôi nhà');
    return {
      id, title, get note() { return note(); }, el: plane.el as unknown as HTMLElement, hidden, from: id === 'old' ? [] : ['old'],
      render: () => {
        plane.el.style.width = '292px'; plane.clear();
        const w = g(), size = Math.hypot(...w) || 1, u: Pt = [w[0] / size, w[1] / size], along: Pt = [-u[1], u[0]], far = 12;
        const side = (sign: number) => [[-far, 0], [far, 0], [far, far * sign], [-far, far * sign]].map(([a, b]) => `${plane.x(a * along[0] + b * u[0])},${plane.y(a * along[1] + b * u[1])}`).join(' ');
        const grid: Node[] = [];
        for (let v = -5; v <= 5; v++) grid.push(s('line', { class: v ? 'rule' : 'axis', x1: plane.x(v), x2: plane.x(v), y1: 0, y2: 300, 'stroke-width': v ? 1 : 1.2 }), s('line', { class: v ? 'rule' : 'axis', y1: plane.y(v), y2: plane.y(v), x1: 0, x2: 300, 'stroke-width': v ? 1 : 1.2 }));
        plane.frame(s('polygon', { points: side(1), fill: css('q'), opacity: 0.13 }), s('polygon', { points: side(-1), fill: css('k'), opacity: 0.13 }), ...grid,
          s('line', { x1: plane.x(-far * along[0]), y1: plane.y(-far * along[1]), x2: plane.x(far * along[0]), y2: plane.y(far * along[1]), stroke: css('v'), 'stroke-width': 3 }));
        [...HOUSES.keys()].reverse().forEach((i) => {
          const h = HOUSES[i], [x, y] = at(h.at), was = early(oldScore(h)), wrong = early(dot(w, [x, y])) !== was, px = plane.x(x), py = plane.y(y), r = i < 3 ? 7 : 4.6, tint = css(was ? 'q' : 'k');
          if (id === 'new' && fix !== 'plug' && marks === 'street' && LANDMARKS.street.includes(h)) plane.add(s('circle', { cx: px, cy: py, r: r + 5, fill: 'none', stroke: css('w'), 'stroke-width': 2.4 }));
          plane.add(was ? s('circle', { cx: px, cy: py, r, fill: wrong ? css('color-surface') : tint, stroke: tint, 'stroke-width': 2.4 }) : s('rect', { x: px - r, y: py - r, width: 2 * r, height: 2 * r, fill: wrong ? css('color-surface') : tint, stroke: tint, 'stroke-width': 2.4 }));
          if (i < 3) plane.add(s('circle', { cx: px, cy: py, r: r + 3.5, fill: 'none', stroke: css('color-text'), 'stroke-width': 1.8 }), s('text', { class: 'strong', x: px + (px > 240 ? -14 : 14), y: py + (i === 1 ? 17 : -8), 'text-anchor': px > 240 ? 'end' : 'start', stroke: css('color-surface'), 'stroke-width': 5, 'stroke-linejoin': 'round', 'paint-order': 'stroke' }, h.name));
        });
      },
    };
  };
  const n = (f: Fix, t: number, w: number, m: Marks = 'all') => `${kept(rule(f, t, w, m), t, w)}/${N}`;
  const bad = () => N - kept(law(), turn, wide);
  ex.graph([
    map('old', { beginner: 'Bản đồ cũ', engineer: 'Không gian cũ z₀' }, () => ({ beginner: 'tròn: giao sáng, vuông: giao chiều', engineer: 'đường xanh: w₀ᵀz = 0' }), (p) => p, () => RULE),
    map('new', { beginner: 'Bản đồ mới', engineer: 'Không gian mới z₁' }, () => ({ beginner: bad() ? `hình rỗng ruột: ${bad()} nhà bị giao sai buổi` : 'nhà nào cũng đúng buổi như trước', engineer: `${bad()} trong ${N} quyết định bị đổi` }), (p) => redraw(p, turn, wide), () => rule(fix, turn, wide, marks), () => !fresh),
    { id: 'z', tone: 'q', from: ['old', 'new'], get title(): Text { return { beginner: fresh ? 'Chỗ ở trên bản đồ mới' : 'Chỗ ở trên bản đồ cũ', engineer: fresh ? 'z₁, ba mẫu đầu' : 'z₀, ba mẫu đầu' }; }, rows: () => names, cols: () => ['ngang', 'dọc'], value: (i, j) => spot(i)[j], where: (i, j) => `nhà ${names[i]}, chiều ${j ? 'dọc' : 'ngang'}`,
      trace: (i, j) => ({ calc: { beginner: fresh ? `Cùng một ngôi nhà. Bản đồ cũ ghi ${vn(HOUSES[i].at[j], 1)}, bản đồ mới ghi <mark>${vn(spot(i)[j])}</mark>.` : `Nhà ${names[i]} ở vị trí <mark>${vn(spot(i)[j], 1)}</mark> theo chiều ${j ? 'dọc' : 'ngang'}.`, engineer: fresh ? `z₁ = diag(${vn(wide)}; 1)·Q(${turn}°)·z₀, phần tử này bằng <mark>${vn(spot(i)[j], 2)}</mark>` : `z₀ = <mark>${vn(spot(i)[j], 1)}</mark>` } }) },
    { id: 'g', tone: 'v', from: [], title: { beginner: 'Luật đang dùng', engineer: 'Trọng số G' }, get note(): Text { return { beginner: 'nhân từng số rồi cộng', engineer: !fresh || fix === 'plug' ? 'G = w₀' : fix === 'turn' ? 'G = UVᵀw₀' : 'G = (X₁ᵀX₁ + γI)⁻¹X₁ᵀs₀' }; }, rows: () => ['hệ số'], cols: () => ['ngang', 'dọc'], value: (_, j) => law()[j], where: (_, j) => (j ? 'chiều dọc' : 'chiều ngang'),
      trace: (_, j) => ({ calc: { beginner: !fresh || fix === 'plug' ? 'Luật cũ: cộng hai số lại, nên hệ số nào cũng là <mark>1</mark>.' : fix === 'turn' ? `Xoay bản đồ mới cho khớp các mốc rồi dùng luật cũ. Gộp hai việc làm một thì ra hệ số <mark>${vn(law()[j])}</mark>.` : `Tìm hai hệ số để điểm của các mốc khớp với điểm cũ nhất. Ra <mark>${vn(law()[j])}</mark>.`, engineer: !fresh || fix === 'plug' ? 'w₀ = (1; 1), giữ nguyên.' : fix === 'turn' ? `Procrustes trên ${LANDMARKS[marks].length} cặp: phép xoay gộp thẳng vào trọng số, <mark>${vn(law()[j], 3)}</mark>. Lúc chạy không tốn thêm phép tính nào.` : `Hồi quy điểm cũ theo z₁ trên ${LANDMARKS[marks].length} cặp: <mark>${vn(law()[j], 3)}</mark>. Không dùng nhãn nào.` } }) },
    { id: 's', tone: 'out', from: ['z', 'g'], title: { beginner: 'Điểm của từng nhà', engineer: 'Điểm s = Gᵀz' }, note: { beginner: 'dương: giao sáng, âm: giao chiều', engineer: 'chỉ dấu quyết định nhãn' }, rows: () => names, cols: () => (fresh ? ['xưa', 'nay'] : ['điểm']), value: (i, j) => (fresh && !j ? oldScore(HOUSES[i]) : score(i)), digits: 1, shade: (v) => Math.min(1, Math.abs(v) / 6), toneOf: (i, j) => (fresh && j && early(score(i)) !== early(oldScore(HOUSES[i])) ? 'k' : 'out'), where: (i, j) => `nhà ${names[i]}, ${fresh ? (j ? 'theo luật đang dùng' : 'theo luật và bản đồ cũ') : 'theo luật cũ'}`,
      trace: (i, j) => {
        const was = fresh && !j, g = was ? RULE : law(), z = was ? HOUSES[i].at : spot(i), v = dot(g, z), ok = early(v) === early(oldScore(HOUSES[i]));
        const eq = `<span class="eq">${num('v', g[0])} × ${num('q', z[0])} + ${num('v', g[1])} × ${num('q', z[1])} = <mark>${vn(v, 1)}</mark></span>`;
        return { uses: was ? [] : [['z', [[i, 0], [i, 1]] as Cell[]], ['g', [[0, 0], [0, 1]] as Cell[]]], calc: { beginner: `${eq}. Số ${early(v) ? 'dương' : 'âm'}, nên giao báo buổi <b>${when(v)}</b>.${was || !fresh ? '' : ok ? ' Đúng như trước.' : ` Sai rồi: trước giờ nhà này nhận buổi ${when(oldScore(HOUSES[i]))}.`}`, engineer: `${eq}${was || !fresh ? '' : `, điểm cũ là ${vn(oldScore(HOUSES[i]), 1)}: ${ok ? 'cùng dấu' : 'trái dấu'}`}` } };
      } },
    { ...bars('agree', { beginner: 'Giao đúng buổi như trước', engineer: 'Đồng thuận với bộ phân loại cũ' }, () => WAYS.map(([id, label]) => { const n = kept(rule(id, turn, wide, marks), turn, wide); return { label, p: n / N, text: `${n}/${N}`, tone: 'v' as const, hit: id === fix, onClick: () => { fix = id; way.set(id); ex.refresh(); } }; })), from: [], hidden: () => !fresh },
  ], [['old'], ['new'], ['z', 'g'], ['s', 'agree']]);

  const spin = ex.slider({ beginner: 'Bản đồ mới bị xoay', engineer: 'Góc xoay' }, { min: 0, max: 360, step: 15, value: turn, format: (v) => `${v}°` }, (v) => { turn = v; });
  const pull = ex.slider({ beginner: 'Chiều ngang bị co giãn', engineer: 'Hệ số co giãn' }, { min: 0, max: 1.5, step: 0.25, value: wide, format: (v) => `${vn(v)} lần` }, (v) => { wide = v; });
  const way = ex.choice<Fix>({ beginner: 'Cách sửa', engineer: 'Cách chuyển' }, WAYS, fix, (v) => { fix = v; });
  const seen = ex.choice<Marks>({ beginner: 'Mốc', engineer: 'Cặp mẫu' }, [['all', 'cả 40 nhà'], ['street', '4 nhà thẳng hàng']], marks, (v) => { marks = v; });
  const use = (on: boolean, t = 90, w = 1, f: Fix = 'plug', m: Marks = 'all', open: ('spin' | 'pull' | 'way' | 'seen')[] = []) => {
    fresh = on; turn = t; wide = w; fix = f; marks = m; spin.set(t); pull.set(w); way.set(f); seen.set(m);
    const wraps = [...ex.controls.querySelectorAll<HTMLElement>('.ex-control')];
    (['spin', 'pull', 'way', 'seen'] as const).forEach((key, i) => { wraps[i].hidden = !open.includes(key); });
    ex.refresh();
  };
  ex.setSteps([
    { title: { beginner: 'Luật cũ trên bản đồ cũ', engineer: 'Encoder cũ và lớp cuối cũ', expert: 'Lớp cuối là một hướng trong không gian cũ' }, enter: () => use(false), select: ['s', 0, 0], text: {
      beginner: 'Bác Tư có một luật ngắn: lấy số ngang cộng số dọc. Dương thì giao báo sáng, âm thì giao chiều. Nhà An được 2 + 3 = 5, giao sáng.',
      engineer: 'z₀ là đầu ra của encoder cũ, w₀ = (1; 1) là bộ phân loại tuyến tính đã khoá. Đường xanh là ranh giới w₀ᵀz = 0.',
      expert: 'Trọng số chỉ có nghĩa so với hệ trục đã sinh ra nó. Xoay cả z lẫn w cùng một góc thì loss không đổi, nên huấn luyện không giữ hệ trục nào cố định.' } },
    { title: { beginner: 'Đổi bản đồ, giữ luật: sai hết', engineer: 'Cắm thẳng encoder mới', expert: 'Bất định trực giao' }, enter: () => use(true, 90, 1, 'plug', 'all', ['spin']), select: ['s', 1, 1], text: {
      beginner: 'Bản đồ mới vẽ đúng mọi ngôi nhà, chỉ nằm xoay ngang. Luật cũ đọc số mới nên cả An, Bình, Chi đều bị giao sai buổi. Tính cả xóm thì sai hơn một nửa.',
      engineer: `Khoảng cách giữa các mẫu còn nguyên, riêng tích w₀ᵀz₁ thì vô nghĩa. Đồng thuận ${n('plug', 90, 1)}, chẳng hơn tung đồng xu. Kéo góc về 0° để thấy nó hồi lại.`,
      expert: 'Encoder mới có thể tốt hơn hẳn mà vẫn cho kết quả ngẫu nhiên ở lớp cuối cũ. Điểm nội tại của encoder không nói gì về tương thích.' } },
    { title: { beginner: 'Cách một: xoay bản đồ về', engineer: 'Procrustes trực giao', expert: 'Phép biến đổi cứng: ít bậc tự do' }, enter: () => use(true, 90, 1, 'turn', 'all', ['spin', 'pull']), select: ['s', 1, 1], text: {
      beginner: 'Tìm góc xoay để các nhà trên hai bản đồ chồng khít lên nhau. Xong! Giờ kéo “Chiều ngang bị co giãn” xuống 0,5: xoay kiểu gì cũng không khít nữa, và nhà Bình lại sai.',
      engineer: `R* = UVᵀ với UΣVᵀ = X₁ᵀX₀. Phép này chỉ xoay hoặc lật, giữ nguyên độ dài và góc. Khi encoder mới co giãn các hướng khác nhau, nó hết khớp: ${n('turn', 90, 0.5)} ở hệ số 0,5.`,
      expert: 'Ràng buộc trực giao là một giả định mạnh về cách hai mô hình khác nhau. Nó giúp khi mốc nghèo nàn, và cản khi giả định sai.' } },
    { title: { beginner: 'Cách hai: viết lại luật', engineer: 'Hồi quy thẳng điểm cũ', expert: 'Chỉ khớp thứ cần giữ' }, enter: () => use(true, 90, 0.5, 'refit', 'all', ['spin', 'pull', 'way', 'seen']), select: ['s', 1, 1], text: {
      beginner: 'Đừng bẻ bản đồ. Hãy tìm hai hệ số mới sao cho mỗi nhà được đúng điểm cũ. Bản đồ méo vẫn khớp. Nhưng thử lấy mốc chỉ ở 4 nhà thẳng hàng xem: thiếu mốc thì luật mới hỏng.',
      engineer: `Hồi quy ridge s₀ theo z₁, không cần nhãn. Đủ mốc thì đúng ${n('refit', 90, 0.5)} dù bị co giãn. Mốc thẳng hàng chỉ xác định được một hướng: còn ${n('refit', 90, 0.5, 'street')}, và phép xoay cứng lại thắng.`,
      expert: 'Đánh đổi độ chệch và phương sai: nhiều cặp mẫu thì mô hình mềm hơn thắng, ít cặp hoặc cặp lệch thì ràng buộc cứng cứu được một phần.' } },
    { title: { beginner: 'Khi bản đồ mới bị ép dẹp', engineer: 'Điều kiện khôi phục', expert: 'Mất chiều nào mới là điều quan trọng' }, enter: () => use(true, 45, 0, 'refit', 'all', ['spin', 'pull', 'way']), select: ['s', 0, 1], text: {
      beginner: 'Mọi nhà bị dồn lên một đường thẳng, mất hẳn một chiều. Lạ chưa, luật vẫn đúng cả 40 nhà! Vì chiều bị mất không ảnh hưởng tới điểm. Kéo góc xoay tới 135° thì mất đúng chiều cần dùng.',
      engineer: `Khôi phục chính xác khi và chỉ khi điểm cũ không đổi dọc theo mọi hướng bị encoder mới xoá mất. Ở 45° hướng bị xoá vuông góc với w₀. Ở 135° nó trùng với w₀ và chỉ còn ${n('refit', 135, 0)}.`,
      expert: 'Câu hỏi đúng không phải là “hai không gian có giống nhau không” mà là “thứ bị mất có nằm trong phần bộ phân loại đang dùng không”. Mỗi bộ phân loại phải được kiểm riêng.' } },
  ]);
});
