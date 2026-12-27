import { explorer, num, pct, s, vn, type CustomBlock } from '../../_shared/o-ly/kit';
import { forward, START, step } from './model';

const names = ['mèo', 'xe', 'cây', 'nhà'], all = [0, 1, 2, 3];
explorer('contrastive-explainer', (ex) => {
  let pairs = START(), tau = 0.5, learned = 0;
  const now = () => forward(pairs, tau);
  const W = 380, C = W / 2, R = 138, svg = s('svg', { class: 'ex-plot ex-plug', viewBox: `0 0 ${W} ${W}`, style: 'width:320px;max-width:100%', role: 'img', 'aria-label': 'Vòng tròn: ảnh là chấm tròn, chú thích là ô vuông' }) as SVGSVGElement;
  let drag: { kind: 'a' | 'b'; i: number } | null = null;
  svg.addEventListener('pointermove', (event) => { if (!drag) return; const box = svg.getBoundingClientRect(); pairs[drag.kind][drag.i] = Math.atan2(-((event.clientY - box.top) / box.height * W - C), (event.clientX - box.left) / box.width * W - C); ex.refresh(); });
  const drop = () => { drag = null; }; svg.addEventListener('pointerup', drop); svg.addEventListener('pointercancel', drop); svg.style.touchAction = 'none';
  const at = (angle: number, r = R): [number, number] => [C + r * Math.cos(angle), C - r * Math.sin(angle)];
  const circle: CustomBlock = {
    id: 'map', el: svg as unknown as HTMLElement, title: { beginner: 'Bản đồ nghĩa', engineer: 'Embedding đã chuẩn hoá', expert: 'Embedding trên mặt cầu đơn vị' }, note: { beginner: '● ảnh, ■ chú thích. Kéo được.', engineer: '● ảnh, ■ văn bản', expert: 'cosine chỉ còn phụ thuộc góc' },
    render: () => {
      svg.replaceChildren(s('circle', { cx: C, cy: C, r: R, fill: 'none', stroke: 'var(--color-border-strong)', 'stroke-width': 1.6 }));
      all.forEach((i) => { const [x1, y1] = at(pairs.a[i]), [x2, y2] = at(pairs.b[i]); svg.append(s('path', { d: `M${x1} ${y1}Q${C} ${C} ${x2} ${y2}`, fill: 'none', stroke: 'var(--color-text)', 'stroke-width': 1.8, 'stroke-dasharray': '3 5' })); });
      (['a', 'b'] as const).forEach((kind) => all.forEach((i) => {
        const [x, y] = at(pairs[kind][i]), color = kind === 'a' ? 'var(--q)' : 'var(--k)';
        const grab = (event: Event) => { drag = { kind, i }; svg.setPointerCapture((event as PointerEvent).pointerId); event.preventDefault(); };
        svg.append(kind === 'a' ? s('circle', { class: 'handle', cx: x, cy: y, r: 11, fill: color, onpointerdown: grab }) : s('rect', { class: 'handle', x: x - 10, y: y - 10, width: 20, height: 20, fill: color, onpointerdown: grab }));
      }));
      // Tên ảnh ở ngoài vòng, tên chú thích ở trong vòng; những tên đứng quá sát nhau thì gộp thành một nhãn.
      (['a', 'b'] as const).forEach((kind) => {
        const groups: number[][] = [];
        for (const i of all) { const near = groups.find((g) => Math.cos(pairs[kind][g[0]] - pairs[kind][i]) > 0.982); if (near) near.push(i); else groups.push([i]); }
        for (const g of groups) { const text = g.map((i) => names[i]).join(', '), half = text.length * 4 + 4, [x, y] = at(pairs[kind][g[0]], kind === 'a' ? R + 31 : R - 32); svg.append(s('text', { x: Math.min(W - half, Math.max(half, x)), y: y + 5, 'text-anchor': 'middle', class: 'strong', style: `fill:var(--${kind === 'a' ? 'q' : 'k'});paint-order:stroke;stroke:var(--color-surface);stroke-width:5;stroke-linejoin:round` }, text)); }
      });
    },
  };
  ex.graph([
    circle,
    { id: 's', tone: 'plain', title: { beginner: 'Hướng giống nhau cỡ nào?', engineer: 'S = cos(ảnh, văn bản)', expert: 'S = cos(ảnh, văn bản)' }, note: { beginner: '1 là cùng hướng, −1 là ngược hướng', engineer: 'hàng: ảnh, cột: chú thích', expert: 'B × B cặp từ B mẫu' }, rows: () => names, cols: () => names, value: (i, j) => now().S[i][j], toneOf: (i, j) => (i === j ? 'v' : 'plain'), shade: (v) => Math.max(0, v) * 0.8,
      trace: (i, j) => ({ calc: { beginner: `Ảnh ${names[i]} và chữ “${names[j]}” ${i === j ? '<b>là một cặp</b>' : 'không phải một cặp'}. Độ giống: <mark>${vn(now().S[i][j])}</mark>. ${i === j ? 'Ta muốn số này lớn.' : 'Ta muốn số này nhỏ.'}`, engineer: `cos(${vn(pairs.a[i])} − ${vn(pairs.b[j])}) = <mark>${vn(now().S[i][j], 3)}</mark>. ${i === j ? 'Cặp dương.' : 'Cặp âm, lấy miễn phí từ chính batch.'}`, expert: `<mark>${vn(now().S[i][j], 3)}</mark>. ${i === j ? 'Cặp dương.' : 'Cặp âm giả là rủi ro thật: hai ảnh mèo trong cùng batch bị đẩy ra xa nhau dù cùng nghĩa.'}` } }) },
    { id: 'p', tone: 'w', title: { beginner: 'Ảnh này hợp với chữ nào?', engineer: 'softmax(S/τ) theo hàng', expert: 'softmax(S/τ) theo hàng' }, note: { beginner: 'mỗi hàng cộng lại đủ 100%', engineer: 'nhãn đúng nằm trên đường chéo', expert: 'bài phân loại B lớp' }, rows: () => names, cols: () => names, value: (i, j) => now().rows[i][j], text: (_, __, v) => pct(v), toneOf: (i, j) => (i === j ? 'v' : 'w'), shade: (v) => v,
      trace: (i, j) => { const row = now().S[i], e = row.map((x) => Math.exp(x / tau)), sum = e.reduce((a, b) => a + b, 0); return { uses: [['s', all.map((c) => [i, c] as const)]], calc: { beginner: `Trong bốn chú thích, máy tin <mark>${pct(now().rows[i][j])}</mark> rằng ảnh ${names[i]} đi với chữ “${names[j]}”.${i === j ? ' Đây là câu trả lời đúng, ta muốn nó lên 100%.' : ''}`, engineer: `<span class="eq">e<sup>${vn(row[j])}/${vn(tau)}</sup> ÷ Σ = ${vn(e[j])} ÷ ${vn(sum)} = <mark>${vn(now().rows[i][j], 3)}</mark></span>`, expert: `Gradient của cặp âm tỉ lệ với chính xác suất này: τ nhỏ thì chỉ vài cặp âm khó nhất còn đẩy. <mark>${vn(now().rows[i][j], 3)}</mark>` } }; } },
    { id: 'l', tone: 'out', title: { beginner: 'Điểm phạt', engineer: 'Loss', expert: 'InfoNCE hai chiều' }, note: { beginner: 'càng nhỏ càng tốt', engineer: 'trung bình hai chiều', expert: 'chặn dưới ln B − I' }, rows: () => 1, cols: () => 1, where: () => '', value: () => now().loss, shade: (v) => Math.min(1, v / 2),
      trace: () => { const r = now(); return { uses: [['p', all.map((i) => [i, i] as const)]], calc: { beginner: `Nhìn bốn ô trên đường chéo: tin càng ít vào đáp án đúng thì phạt càng nặng. Đang là <mark>${vn(r.loss)}</mark>. Ghép đúng ${r.right}/4 ảnh, sau ${learned} bước học.`, engineer: `Trung bình của −ln(đường chéo) theo hàng và theo cột: <mark>${vn(r.loss, 3)}</mark>. Đoán mò giữa 4 chú thích: ln 4 = 1,39.`, expert: `<mark>${vn(r.loss, 3)}</mark>. Con số này đổi theo B và τ, nên không so được giữa hai cấu hình khác batch.` } }; } },
  ], [['map'], [{ op: 'cos' }], ['s'], [{ op: '÷ τ, softmax' }], ['p'], [{ op: '−ln' }], ['l']]);
  const learn = (n: number) => { for (let k = 0; k < n; k++) { pairs = step(pairs, tau, 0.6); learned++; } };
  const heat = ex.slider({ beginner: 'Độ khắt khe (nhỏ là khắt khe)', engineer: 'Nhiệt độ τ', expert: 'Nhiệt độ τ' }, { min: 0.1, max: 1, step: 0.05, value: tau }, (v) => { tau = v; });
  ex.button('Học 1 bước', () => learn(1)); ex.button('Học 10 bước', () => learn(10)); ex.button('Xếp lại như đầu', () => { pairs = START(); learned = 0; });
  const use = (t: number, n: number, same = false) => { tau = t; heat.set(t); pairs = same ? { a: [1, 1, 1, 1], b: [1, 1, 1, 1] } : START(); learned = 0; learn(n); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Ảnh và chữ chưa quen nhau', engineer: 'Bốn cặp, mười sáu tổ hợp', expert: 'Nhãn lấy từ việc đi cùng nhau' }, text: { beginner: 'Mỗi bức ảnh có một chú thích đi kèm. Lúc đầu, ảnh mèo lại đứng gần chữ “xe”. Máy đang ghép lung tung.', engineer: 'Một batch 4 cặp cho 4 cặp dương trên đường chéo và 12 cặp âm miễn phí. Không cần ai gán nhãn lớp.', expert: 'Giám sát yếu: chú thích trên mạng vừa nhiễu vừa thiếu. Quy mô che được nhiễu ngẫu nhiên, không che được thiên lệch có hệ thống.' }, focus: ['map', 's'], enter: () => use(0.5, 0), select: ['s', 0, 1] },
    { title: { beginner: 'Hỏi: ảnh này đi với chữ nào?', engineer: 'Softmax trên mỗi hàng', expert: 'Biến ghép cặp thành phân loại' }, text: { beginner: 'Mỗi hàng là một câu trắc nghiệm bốn lựa chọn. Đáp án đúng luôn nằm trên đường chéo.', engineer: 'Mỗi ảnh phân loại giữa B chú thích, và mỗi chú thích phân loại giữa B ảnh. Loss là trung bình hai chiều.', expert: 'Mẫu số trải trên cả batch nên các GPU phải trao đổi embedding. SigLIP thay softmax bằng sigmoid từng cặp để bỏ sự ràng buộc này.' }, focus: ['s', 'p', 'l'], enter: () => use(0.5, 0), select: ['p', 0, 0] },
    { title: { beginner: 'Kéo và đẩy', engineer: 'Một bước gradient', expert: 'Alignment và uniformity' }, text: { beginner: 'Mỗi bước học, chấm tròn và ô vuông cùng tên bị kéo lại gần, khác tên bị đẩy ra. Bấm “Học 1 bước” vài lần nhé.', engineer: 'Sau 10 bước, cả bốn ảnh ghép đúng và loss giảm rõ. Trên vòng tròn chỉ có hai chiều nên các cặp khác nhau vẫn phải ở khá gần nhau.', expert: 'Loss tách thành hai lực: các cặp dương trùng nhau, và toàn bộ điểm trải đều trên mặt cầu.' }, focus: ['map', 'p', 'l'], enter: () => use(0.5, 10), select: ['l', 0, 0] },
    { title: { beginner: 'Nếu chỉ kéo mà không đẩy?', engineer: 'Sụp về một điểm', expert: 'Collapse là nghiệm tối ưu tầm thường' }, text: { beginner: 'Dồn tất cả vào một chỗ: mọi cặp đều “giống nhau 100%”, nhưng máy chẳng phân biệt được gì. Vì thế phải có lực đẩy.', engineer: 'Mọi embedding trùng nhau thì softmax đều 25%, loss đúng bằng ln 4. Cặp âm là thứ ngăn chuyện này.', expert: 'Các phương pháp không cần cặp âm (BYOL, DINO) chống sụp bằng cách khác: mạng thầy cập nhật chậm, dừng gradient, căn giữa.' }, enter: () => use(0.5, 0, true), select: ['p', 0, 0] },
    { title: { beginner: 'Khắt khe hơn', engineer: 'τ nhỏ làm softmax gắt', expert: 'τ quyết định cặp âm nào đáng học' }, text: { beginner: 'Giảm độ khắt khe xuống 0,1: chỉ cần hơn một chút là gần như chắc chắn. Máy tập trung vào những cặp dễ nhầm nhất.', engineer: 'CLIP học luôn τ, khởi đầu 0,07. τ nhỏ làm gradient dồn vào cặp âm khó.', expert: 'τ quá nhỏ phạt nặng các cặp âm giả và phá cấu trúc ngữ nghĩa. Vì τ đổi thang loss, phải chặn dưới nó khi huấn luyện dài.' }, enter: () => use(0.1, 25), select: ['p', 0, 0] },
  ]);
});
