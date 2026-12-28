import { explorer, num, s, vn, type CustomBlock, type MatrixBlock, type Text, type Tone } from '../../_shared/o-ly/kit';
import { Plane } from '../../_shared/o-ly/parts';
import { B1, B2, loss, run, START, type Step } from './model';

explorer('adamw-explainer', (ex) => {
  let lr = 0.5, decay = 0, t = 1;
  const N = 60;
  const paths = () => ({ sgd: run('sgd', 0.07, 0, N), momentum: run('momentum', 0.02, 0, N), adamw: run('adamw', lr, decay, N) });
  let all = paths();
  const css = (name: string) => `var(--${name})`;
  const plane = new Plane(620, 360, [-9.5, 3.5], [-3.2, 3.2], { l: 34, r: 12, t: 14, b: 34 }, 'Bản đồ độ cao và đường đi của ba thuật toán');
  const look: [keyof typeof all, string, string][] = [['sgd', 'k', 'SGD'], ['momentum', 'v', 'SGD có đà'], ['adamw', 'pen', 'AdamW']];
  const map: CustomBlock = {
    id: 'map', el: plane.el as unknown as HTMLElement, wide: true, title: { beginner: 'Bản đồ thung lũng, đáy ở dấu ×', engineer: 'L = ½(x² + 25y²)', expert: 'L = ½(x² + 25y²), số điều kiện 25' },
    render: () => {
      plane.clear().axes([-8, -6, -4, -2, 0, 2], [-2, 0, 2], 'x', 'y');
      plane.frame(...[0.6, 3, 9, 20, 36, 60, 100].map((level) => s('ellipse', { cx: plane.x(0), cy: plane.y(0), rx: Math.abs(plane.x(Math.sqrt(2 * level)) - plane.x(0)), ry: Math.abs(plane.y(Math.sqrt(2 * level / 25)) - plane.y(0)), fill: 'none', stroke: css('color-border-strong'), 'stroke-width': 1.2 })));
      plane.text('×', 0, 0, { 'text-anchor': 'middle', dy: 6, class: 'strong', style: 'font-size:22px' });
      look.forEach(([key, color, name], i) => {
        const path = all[key].slice(0, t + 1).map((step) => step.p);
        plane.line(path, css(color), 2.6);
        path.forEach((p, j) => plane.dot(p[0], p[1], j === path.length - 1 ? 7 : 2.4, css(color)));
        const left = matchMedia('(max-width: 1000px)').matches ? 372 : 440; // chữ to hơn trên màn hẹp nên chú giải lùi vào
        plane.add(s('circle', { cx: left, cy: 28 + i * 24, r: 6, fill: css(color) }), s('text', { x: left + 14, y: 33 + i * 24, class: 'strong' }, `${name}: L = ${vn(loss(path.at(-1)!))}`));
      });
    },
  };
  const now = (): Step => all.adamw[t];
  const axis = ['x', 'y'], g = () => now();
  const from = { g: [], m: ['g'], v: ['g'], mh: ['m'], vh: ['v'], d: undefined };
  const col = (id: 'g' | 'm' | 'v' | 'mh' | 'vh' | 'd', tone: Tone, title: Text, note: Text, explain: (i: 0 | 1) => { uses?: [string, [number, number][]][]; calc: Text }): MatrixBlock => ({ id, tone, title, note, from: from[id], rows: () => (id === 'g' ? axis : 2), cols: () => 1, where: (i) => `trục ${axis[i]}`, value: (i) => g()[id][i as 0 | 1], text: (_, __, x) => (Math.abs(x) >= 100 ? vn(x, 0) : Math.abs(x) >= 10 ? vn(x, 1) : vn(x)), shade: (x) => (id === 'v' || id === 'vh' ? 0.3 : Math.min(1, Math.abs(x) / 12)), trace: (i) => explain(i as 0 | 1) });
  ex.graph([
    map,
    col('g', 'k', { beginner: 'Độ dốc', engineer: 'g', expert: 'g' }, { beginner: 'ngay dưới chân', engineer: 'gradient', expert: 'gradient' }, (i) => ({ calc: { beginner: `Theo trục ${axis[i]}, mặt đất đang nghiêng <mark>${vn(g().g[i])}</mark>. ${i ? 'Trục y dốc gấp 25 lần trục x.' : ''}`, engineer: `∂L/∂${axis[i]} = ${i ? '25y' : 'x'} = <mark>${vn(g().g[i])}</mark> tại điểm trước bước ${t}`, expert: 'Gradient tất định. Với mini-batch, đại lượng này có nhiễu và v đo cả phần nhiễu đó.' } })),
    col('m', 'v', { beginner: 'Hướng đi quen', engineer: 'm', expert: 'm' }, { beginner: 'trung bình các độ dốc gần đây', engineer: 'trung bình trượt của g', expert: 'moment bậc 1' }, (i) => ({ uses: [['g', [[i, 0]]]], calc: { beginner: `Giữ 90% hướng cũ, thêm 10% độ dốc mới: <mark>${vn(g().m[i])}</mark>. Nhờ vậy những cú lắc qua lại tự triệt tiêu.`, engineer: `<span class="eq">m = ${vn(B1, 1)}·m<sub>cũ</sub> + 0,1 × ${num('k', g().g[i])} = <mark>${vn(g().m[i], 3)}</mark></span>`, expert: 'Bộ lọc thông thấp trên gradient, hằng số thời gian khoảng 10 bước.' } })),
    col('v', 'w', { beginner: 'Độ gồ ghề', engineer: 'v', expert: 'v' }, { beginner: 'độ dốc bình phương, nhớ lâu', engineer: 'trung bình trượt của g²', expert: 'moment bậc 2 chưa trừ trung bình' }, (i) => ({ uses: [['g', [[i, 0]]]], calc: { beginner: `Ghi nhớ đường này gồ ghề cỡ nào: <mark>${vn(g().v[i], 3)}</mark>. Bình phương nên lên hay xuống đều tính là gồ ghề.`, engineer: `<span class="eq">v = ${vn(B2, 3)}·v<sub>cũ</sub> + 0,001 × ${num('k', g().g[i])}² = <mark>${vn(g().v[i], 4)}</mark></span>`, expert: 'Thường được gọi là xấp xỉ đường chéo Fisher. Căn bậc hai ở mẫu khiến nó không phải là phương pháp Newton.' } })),
    col('mh', 'v', 'm̂', { beginner: 'đã bù lúc mới xuất phát', engineer: 'm ÷ (1 − 0,9ᵗ)', expert: 'hiệu chỉnh độ chệch' }, (i) => ({ uses: [['m', [[i, 0]]]], calc: { beginner: `Mới đi vài bước thì trung bình còn quá nhỏ, vì bắt đầu từ 0. Phóng lên cho đúng cỡ: <mark>${vn(g().mh[i])}</mark>.`, engineer: `<span class="eq">${num('v', g().m[i], 3)} ÷ (1 − 0,9<sup>${t}</sup>) = <mark>${vn(g().mh[i], 3)}</mark></span>`, expert: 'Bỏ phần này đi thì những bước đầu lớn bất thường, vì v khởi động chậm hơn m rất nhiều.' } })),
    col('vh', 'w', 'v̂', { beginner: 'cũng được bù', engineer: 'v ÷ (1 − 0,999ᵗ)', expert: 'hiệu chỉnh độ chệch' }, (i) => ({ uses: [['v', [[i, 0]]]], calc: { beginner: `Phóng lên cho đúng cỡ: <mark>${vn(g().vh[i])}</mark>.`, engineer: `<span class="eq">${num('w', g().v[i], 4)} ÷ (1 − 0,999<sup>${t}</sup>) = <mark>${vn(g().vh[i], 3)}</mark></span>`, expert: 'Với β₂ = 0,999 phải cỡ nghìn bước thì hiệu chỉnh này mới hết tác dụng.' } })),
    col('d', 'out', { beginner: 'Bước đi', engineer: 'Δθ', expert: 'Δθ' }, { beginner: 'nhích bao nhiêu', engineer: '−η·(m̂/√v̂ + λθ)', expert: 'gần như chỉ còn dấu' }, (i) => {
      const before = all.adamw[t - 1].p[i], [dx, dy] = g().d.map(Math.abs), even = Math.min(dx, dy) > 0.8 * Math.max(dx, dy);
      return { uses: [['mh', [[i, 0]]], ['vh', [[i, 0]]]], calc: { beginner: `Lấy hướng đi chia cho độ gồ ghề, nhân độ dài sải chân: <mark>${vn(g().d[i], 3)}</mark>.${even ? ' Độ dốc hai trục chênh nhau nhiều lần mà bước đi gần bằng nhau!' : ''}`, engineer: `<span class="eq">−${vn(lr)} × (${num('v', g().mh[i])} ÷ √${num('w', g().vh[i])}${decay ? ` + ${vn(decay)} × ${vn(before)}` : ''}) = <mark>${vn(g().d[i], 3)}</mark></span>`, expert: `Ở bước 1, m̂/√v̂ = g/|g| = ±1: Adam đi theo <i>dấu</i> của gradient. Bước này là <mark>${vn(g().d[i], 3)}</mark>.` } };
    }),
  ], [['map'], ['g'], ['m', 'v'], ['mh', 'vh'], [{ op: 'm̂ ÷ √v̂' }], ['d']]);
  const step = ex.slider({ beginner: 'Đã đi', engineer: 'Bước t', expert: 'Bước t' }, { min: 1, max: N, step: 1, value: 1, format: (x) => `${x} bước` }, (x) => { t = x; });
  ex.slider({ beginner: 'Sải chân của AdamW', engineer: 'η của AdamW', expert: 'η của AdamW' }, { min: 0.05, max: 1, step: 0.05, value: lr }, (x) => { lr = x; all = paths(); });
  const wd = ex.slider({ beginner: 'Kéo về gần 0', engineer: 'Weight decay λ', expert: 'Weight decay λ' }, { min: 0, max: 0.3, step: 0.02, value: 0 }, (x) => { decay = x; all = paths(); });
  const at = (n: number, l = 0) => { t = n; decay = l; step.set(n); wd.set(l); all = paths(); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Thung lũng hẹp và dài', engineer: 'Mặt loss dẹt', expert: 'Số điều kiện 25' }, text: { beginner: 'Hai bên vách (đi lên, đi xuống trên hình) thì rất gắt, còn dọc lòng thung lũng (từ trái sang phải) thì thoai thoải. Người đi kiểu thường (màu cam) bị lắc lên lắc xuống.', engineer: 'SGD phải giữ η < 2/25 = 0,08 để không văng theo y, nên đi rất chậm theo x.', expert: 'Tốc độ của gradient descent bị chặn bởi tỉ số trị riêng lớn nhất trên nhỏ nhất. Đây là bài toán mà mọi optimizer thích nghi nhắm tới.' }, focus: ['map'], enter: () => at(8) },
    { title: { beginner: 'Nhớ hướng, và nhớ độ gồ ghề', engineer: 'Hai trung bình trượt', expert: 'Hai bộ nhớ với hai hằng số thời gian' }, text: { beginner: 'AdamW cầm hai cuốn sổ. Một cuốn ghi hướng đi quen, một cuốn ghi đường gồ ghề cỡ nào, riêng cho từng trục.', engineer: 'm nhớ khoảng 10 bước, v nhớ khoảng 1.000 bước. Mỗi tham số có m và v riêng, nên bộ nhớ của optimizer gấp đôi mô hình.', expert: 'Bộ nhớ gấp đôi là lý do có Adafactor, 8-bit Adam, và gần đây là các optimizer làm việc trên cả ma trận như Muon.' }, focus: ['g', 'm', 'v'], enter: () => at(1), select: ['m', 0, 0] },
    { title: { beginner: 'Trục nào cũng bước đều', engineer: 'Chia cho √v̂ để cân các trục', expert: 'Bước đầu tiên chỉ còn dấu' }, text: { beginner: 'Chia hướng đi cho độ gồ ghề. Trục có độ dốc 50 giờ cũng chỉ nhích đúng nửa đơn vị như trục có độ dốc 8.', engineer: 'Bước 1: g = (−8; 50) nhưng Δ = (0,5; −0,5). Thang đo của gradient biến mất.', expert: 'Bất biến với thang đo của loss: nhân loss với 100 không đổi đường đi. Vì thế cắt gradient trước Adam ít tác dụng hơn người ta tưởng.' }, focus: ['mh', 'vh', 'd'], enter: () => at(1), select: ['d', 0, 0] },
    { title: { beginner: 'Ai tới trước?', engineer: 'So ba đường đi', expert: 'Nhanh lúc đầu không phải là tốt nhất lúc cuối' }, text: { beginner: 'Sau 40 bước, cả ba đều gần đáy. AdamW đi thẳng nhất, nhưng tới gần đáy thì hay đi lố rồi vòng lại.', engineer: 'Bước của Adam cỡ η dù gradient đã nhỏ, nên nó dao động quanh đáy. Vì vậy cần lịch giảm learning rate.', expert: 'Trên bài toán lồi sạch thế này, SGD có đà tinh chỉnh tốt không thua. Lợi thế của Adam nằm ở thang gradient chênh lệch giữa các lớp, điều hình này chỉ minh hoạ bằng hai trục.' }, focus: ['map'], enter: () => at(40) },
    { title: { beginner: 'Chữ W: kéo nhẹ về 0', engineer: 'Weight decay tách riêng', expert: 'AdamW khác Adam + L2 ở đâu' }, text: { beginner: 'Mỗi bước, AdamW còn kéo mọi số về gần 0 một chút, để không số nào phình to. Phần kéo này không bị chia cho độ gồ ghề.', engineer: 'θ ← θ − η(m̂/√v̂ + λθ). Nếu nhét λθ vào gradient như L2 thông thường, nó sẽ bị chia cho √v̂ và tham số gồ ghề gần như không bị kéo.', expert: 'Tách rời khiến λ và η vẫn dính nhau qua tích ηλ: đổi lịch learning rate là đổi luôn độ mạnh của regularization.' }, focus: ['map', 'd'], enter: () => at(12, 0.1), select: ['d', 0, 0] },
  ]);
});
