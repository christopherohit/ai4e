import { explorer, h, num, reduced, vn, type Cell, type Text } from '../../_shared/o-ly/kit';
import { GROUPS, PICTURES, SIZE, STEPS, draw, guess, landed, mix, sandSheet, type Frame } from './model';

const hundred = (v: number) => vn(v * 100, 0);
const ink = (v: number) => Math.min(1, Math.max(0, (v + 1) / 2));

/** Vẽ một bức 10 × 10 chấm bằng màu mực và màu giấy đang dùng. */
function paint(canvas: HTMLCanvasElement, grid: number[]) {
  canvas.width = canvas.height = SIZE;
  const style = getComputedStyle(canvas), probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const rgb = (name: string) => { probe.fillStyle = style.getPropertyValue(name).trim(); probe.fillRect(0, 0, 1, 1); return probe.getImageData(0, 0, 1, 1).data; };
  const dark = rgb('--color-text'), light = rgb('--color-surface'), ctx = canvas.getContext('2d')!, image = ctx.createImageData(SIZE, SIZE);
  grid.forEach((v, i) => { const k = ink(v); for (let c = 0; c < 3; c++) image.data[i * 4 + c] = light[c] + (dark[c] - light[c]) * k; image.data[i * 4 + 3] = 255; });
  ctx.putImageData(image, 0, 0);
}

explorer('diffusion-steps-explainer', (ex) => {
  let drawing = false, picture = 0, n = 21, seed = 1, told = '', push = 1, timer = 0;
  let film: { key: string; frames: Frame[] } | undefined;
  const frames = () => { const key = `${seed}|${told}|${push}`; if (film?.key !== key) film = { key, frames: draw(seed, told || undefined, push) }; return film.frames; };
  const at = (i: number, j: number) => i * SIZE + j;
  const real = () => PICTURES[picture].grid, sand = () => sandSheet(seed);
  const seen = () => (drawing ? frames()[n].x : real().map((v, i) => mix(n).keep * v + mix(n).sand * sand()[i]));
  let memo: { x: number[]; g: ReturnType<typeof guess> } | undefined;
  const now = () => { if (drawing) return frames()[n].guess; const x = seen(); if (!memo || memo.x.some((v, i) => v !== x[i])) memo = { x, g: guess(x, n) }; return memo.g; };
  const where = (i: number, j: number) => `hàng ${i + 1}, cột ${j + 1}`;
  const grid = { rows: () => SIZE, cols: () => SIZE, text: () => '', shade: ink, where, pixel: true } as const;

  const facesEl = h('div', { class: 'df-list ex-plug' });
  const faces = PICTURES.map((p) => { const canvas = h('canvas', { class: 'df-face', 'aria-hidden': 'true' }), bar = h('i'), text = h('span'); const row = h('div', { class: 'df-item' }, canvas, h('b', {}, p.name), bar, text); facesEl.append(row); return { p, canvas, bar, text, row }; });
  const drawFaces = () => now().weights.forEach((w, k) => {
    const f = faces[k];
    paint(f.canvas, f.p.grid);
    f.bar.style.setProperty('--p', `${Math.min(1, Math.max(0, w)) * 100}%`);
    f.text.textContent = `${vn(w * 100, 0)}%`;
    f.row.classList.toggle('is-over', w > 1.005); f.row.classList.toggle('is-off', Math.abs(w) < 0.005);
  });

  ex.graph([
    { ...grid, id: 'pic', tone: 'div', title: { beginner: 'Tranh thầy dán', engineer: 'Ảnh sạch x₀' }, hidden: () => drawing, value: (i, j) => real()[at(i, j)], toneOf: () => 'plain',
      trace: (i, j) => ({ calc: { beginner: real()[at(i, j)] > 0 ? 'Chấm này tô mực, ghi là <mark>100</mark>.' : 'Chấm này để trắng, ghi là <mark>−100</mark>.', engineer: `x₀ = <mark>${hundred(real()[at(i, j)])}</mark> (mực 100, giấy −100)` } }) },
    { ...grid, id: 'sand', tone: 'out', from: [], title: { beginner: 'Cát rắc vào', engineer: 'Nhiễu ε ~ N(0, 1)' }, hidden: () => drawing, value: (i, j) => sand()[at(i, j)], shade: (v) => ink(v / 1.6),
      trace: (i, j) => ({ calc: { beginner: `Hạt cát này có giá trị <mark>${hundred(sand()[at(i, j)])}</mark>, bốc ngẫu nhiên.`, engineer: `ε = <mark>${vn(sand()[at(i, j)])}</mark>, nhân 100 để cùng thang với ảnh` } }) },
    { ...grid, id: 'x', tone: 'plain', get title(): Text { return { beginner: drawing ? (n === STEPS ? 'Tờ giấy toàn cát' : n ? `Còn ${n} nắm cát` : 'Tranh máy vẽ ra') : 'Tranh đã phủ cát', engineer: `x tại bước ${n}`, }; }, get note(): Text { const m = mix(n); return { beginner: `tranh ${vn(m.keep, 1)} phần, cát ${vn(m.sand, 1)} phần`, engineer: `√ᾱ = ${vn(m.keep)}, √(1−ᾱ) = ${vn(m.sand)}` }; },
      value: (i, j) => seen()[at(i, j)],
      trace: (i, j) => {
        const k = at(i, j), m = mix(n);
        if (!drawing) return { uses: [['pic', [[i, j]]], ['sand', [[i, j]]]] as [string, Cell[]][], calc: { beginner: `<span class="eq">${vn(m.keep)} × ${num('plain', real()[k] * 100, 0)} + ${vn(m.sand)} × ${num('out', sand()[k] * 100, 0)} = <mark>${hundred(seen()[k])}</mark></span>. Máy chỉ được nhìn thấy số ${hundred(seen()[k])}.`, engineer: `x = √ᾱ·x₀ + √(1−ᾱ)·ε = <span class="eq">${vn(m.keep)} × ${num('plain', real()[k] * 100, 0)} + ${vn(m.sand)} × ${num('out', sand()[k] * 100, 0)} = <mark>${hundred(seen()[k])}</mark></span>` } };
        if (n === STEPS) return { calc: { beginner: `Số <mark>${hundred(seen()[k])}</mark> này bốc ngẫu nhiên. Không có tranh nào bên dưới cả.`, engineer: `x<sub>T</sub> = <mark>${hundred(seen()[k])}</mark>, lấy từ N(0, 1), nhân 100` } };
        const before = frames()[n + 1];
        return { calc: { beginner: `Lần trước máy đoán chấm này là ${hundred(before.guess.clean[k])}, còn cát là ${hundred(before.sand[k])}. Trộn lại, bớt một nắm cát: <span class="eq">${vn(m.keep)} × ${num('w', before.guess.clean[k] * 100, 0)} + ${vn(m.sand)} × ${num('out', before.sand[k] * 100, 0)} = <mark>${hundred(seen()[k])}</mark></span>`, engineer: `DDIM: √ᾱ·x̂₀ + √(1−ᾱ)·ε̂ = <span class="eq">${vn(m.keep)} × ${num('w', before.guess.clean[k] * 100, 0)} + ${vn(m.sand)} × ${num('out', before.sand[k] * 100, 0)} = <mark>${hundred(seen()[k])}</mark></span>, dùng x̂₀ và ε̂ của bước ${n + 1}` } };
      } },
    { ...grid, id: 'clean', tone: 'w', title: { beginner: 'Máy đoán tranh bên dưới', engineer: 'Ảnh sạch đoán được x̂₀' }, get note(): Text { return { beginner: Math.max(...now().weights) < 0.6 ? 'còn phân vân nên mờ' : 'đã khá chắc', engineer: told ? `guidance s = ${vn(push, 1)}` : 'kỳ vọng hậu nghiệm E[x₀ | x]' }; }, value: (i, j) => now().clean[at(i, j)], toneOf: () => 'plain',
      trace: (i, j) => {
        const k = at(i, j), g = now(), uses = [['x', [[i, j]]]] as [string, Cell[]][];
        if (drawing && told) return { uses, calc: { beginner: `Không ai dặn, máy đoán ${hundred(g.free[k])}. Có dặn “${told}”, máy đoán ${hundred(g.told[k])}. Nghe lời dặn ${vn(push, 1)} lần: <span class="eq">${hundred(g.free[k])} + ${vn(push, 1)} × (${hundred(g.told[k])} − ${hundred(g.free[k])}) = <mark>${hundred(g.clean[k])}</mark></span>${Math.abs(g.clean[k]) > 1.05 ? '. Quá 100 rồi, tức là đẩy quá tay.' : ''}`, engineer: `x̂<sub>∅</sub> + s·(x̂<sub>c</sub> − x̂<sub>∅</sub>) = <span class="eq">${hundred(g.free[k])} + ${vn(push, 1)} × (${hundred(g.told[k])} − ${hundred(g.free[k])}) = <mark>${hundred(g.clean[k])}</mark></span>` } };
        const yes = PICTURES.reduce((sum, p, q) => sum + (p.grid[k] > 0 ? g.weights[q] : 0), 0);
        return { uses, calc: { beginner: `Những bức có tô mực ở chấm này chiếm ${vn(yes * 100, 0)}% niềm tin, những bức để trắng chiếm ${vn((1 - yes) * 100, 0)}%. Máy đoán lưng chừng: <mark>${hundred(g.clean[k])}</mark>.`, engineer: `x̂₀ = Σ p(tranh | x)·x₀ = <span class="eq">${vn(yes)} × 100 + ${vn(1 - yes)} × (−100) = <mark>${hundred(g.clean[k])}</mark></span>` } };
      } },
    { id: 'which', title: { beginner: 'Máy đang nghĩ tới bức nào?', engineer: 'Hậu nghiệm trên tám ảnh đã học' }, get note(): Text { return told && drawing ? { beginner: 'quá 100% là đẩy quá tay', engineer: 'trọng số hiệu dụng, có thể âm hoặc vượt 100%' } : { beginner: 'cộng lại đủ 100%', engineer: 'softmax(−‖x − √ᾱ·x₀‖² / 2(1−ᾱ))' }; }, el: facesEl, render: drawFaces },
  ], [['pic'], [{ op: '+', hidden: () => drawing }], ['sand'], [{ op: 'trộn', hidden: () => drawing }], ['x'], [{ op: 'đoán' }], ['clean'], ['which']]);

  // Dải phim: 11 mốc trên đường từ toàn cát tới tranh.
  const marks = Array.from({ length: 11 }, (_, i) => STEPS - i * 5);
  const row = (label: string) => { const line = h('div', { class: 'df-row' }); const cells = marks.map((m) => { const canvas = h('canvas'), button = h('button', { type: 'button', 'aria-label': `Xem lúc còn ${m} nắm cát`, onclick: () => { halt(); n = m; ex.refresh(); } }, canvas, String(m)); line.append(button); return { m, canvas, button }; }); return { label: h('b', {}, label), line, cells }; };
  const top = row('Đang thấy'), low = row('Máy đoán'), strip = h('div', { class: 'df-strip' }, top.label, top.line, low.label, low.line);
  ex.stage.after(strip);
  const drawStrip = () => {
    strip.hidden = !drawing;
    if (!drawing) return;
    for (const { cells, of } of [{ cells: top.cells, of: (f: Frame) => f.x }, { cells: low.cells, of: (f: Frame) => f.guess.clean }]) for (const { m, canvas, button } of cells) { paint(canvas, of(frames()[m])); button.classList.toggle('is-now', Math.abs(m - n) < 2.5); }
  };

  const halt = () => { if (timer) { clearInterval(timer); timer = 0; } };
  const run = () => {
    halt();
    if (reduced()) { n = 0; ex.refresh(); return; }
    n = STEPS; ex.refresh();
    timer = window.setInterval(() => { if (n <= 0) { halt(); return; } n--; ex.refresh(); }, 90);
  };
  const last = () => ex.controls.lastElementChild as HTMLElement;
  const act = ex.choice<'hoc' | 've'>('', [['hoc', 'rắc cát lên tranh'], ['ve', 'gạt cát để vẽ']], 'hoc', (v) => { halt(); drawing = v === 've'; if (drawing) n = STEPS; else n = 21; });
  const pick = ex.choice('Tranh', GROUPS.map((g) => [g, g] as [string, string]), 'mèo', (v) => { picture = PICTURES.findIndex((p) => p.group === v); }); const pickEl = last();
  const ask = ex.choice('Dặn vẽ', [['', 'không dặn'], ...GROUPS.map((g) => [g, g] as [string, string])], '', (v) => { halt(); told = v; if (!v) push = 1; heed.set(push); }); const askEl = last();
  const amount = ex.slider({ beginner: 'Số nắm cát', engineer: 'Bước t' }, { min: 0, max: STEPS, step: 1, value: n, format: (v) => vn(v) }, (v) => { halt(); n = v; });
  const heed = ex.slider({ beginner: 'Nghe lời dặn mấy lần', engineer: 'Guidance s' }, { min: 0, max: 8, step: 0.5, value: 1, format: (v) => vn(v, 1) }, (v) => { halt(); push = v; }); const heedEl = last();
  ex.button('Tờ cát khác', () => { halt(); seed = seed % 24 + 1; });
  ex.button('Gạt hết một lượt', () => run()); const runEl = last();
  ex.onRefresh(() => {
    amount.set(n);
    pickEl.hidden = drawing; askEl.hidden = runEl.hidden = !drawing; heedEl.hidden = !drawing || !told;
    drawStrip();
  });
  document.addEventListener('themechange', drawStrip);

  const show = (next: { drawing: boolean; n: number; seed: number; picture?: number; told?: string; push?: number }) => {
    halt();
    ({ drawing, n, seed } = next); picture = next.picture ?? picture; told = next.told ?? ''; push = next.push ?? 1;
    act.set(drawing ? 've' : 'hoc'); pick.set(PICTURES[picture].group); ask.set(told); heed.set(push);
    ex.refresh();
  };
  ex.setSteps([
    { title: { beginner: 'Rắc cát lên tranh', engineer: 'Quá trình thuận: trộn ảnh với nhiễu', expert: 'Tự làm ra bài tập có đáp án' }, focus: ['pic', 'sand', 'x'], enter: () => show({ drawing: false, n: 21, seed: 1, picture: 0 }), select: ['x', 0, 1],
      text: { beginner: 'Mỗi chấm trên tờ bên phải là tám phần tranh trộn với sáu phần cát. Kéo “Số nắm cát” để rắc thêm hoặc bớt.', engineer: 'x = √ᾱ·x₀ + √(1−ᾱ)·ε. Đi thẳng tới bước bất kỳ, không cần rắc lần lượt.', expert: 'Mỗi ảnh sinh ra vô hạn cặp (ảnh nhiễu, nhiễu đã thêm). Không cần nhãn, và loss là hồi quy bình phương nên trơn tru.' } },
    { title: { beginner: 'Nhìn cát, đoán tranh', engineer: 'Khử nhiễu tối ưu', expert: 'Lời giải tối ưu viết ra được bằng công thức' }, focus: ['x', 'clean', 'which'], enter: () => show({ drawing: false, n: 21, seed: 1, picture: 0 }), select: ['clean', 4, 2],
      text: { beginner: 'Máy đã học tám bức. Nó so đám cát với từng bức xem giống bức nào. Cát còn ít thì đoán trúng ngay.', engineer: 'Với tập dữ liệu hữu hạn, bộ khử nhiễu tối ưu là trung bình các ảnh huấn luyện, nặng nhẹ theo xác suất hậu nghiệm.', expert: 'Bộ khử nhiễu tối ưu này chỉ biết nhả lại tám ảnh đã học. Mạng thật vẽ được ảnh mới chính nhờ nó đoán không hoàn hảo.' } },
    { title: { beginner: 'Cát dày quá thì chỉ thấy mờ mờ', engineer: 'Nhiễu lớn: x̂₀ là trung bình của nhiều ảnh', expert: 'Vì sao một bước cho ra ảnh mờ' }, focus: ['x', 'clean', 'which'], enter: () => show({ drawing: false, n: 48, seed: 16, picture: 0 }), select: ['clean', 3, 4],
      text: { beginner: 'Rắc 48 nắm thì mèo, cá, nhà, hoa đều có thể nằm dưới. Máy đoán lưng chừng giữa tất cả, nên ra một bức mờ. Vì thế không thể gạt một lần cho xong.', engineer: 'Hậu nghiệm gần như đều, nên kỳ vọng là ảnh trung bình. Tối thiểu hoá sai số bình phương luôn cho kết quả mờ khi thông tin ít.', expert: 'Mờ không phải lỗi của mạng mà là đáp án đúng của bài hồi quy. Muốn một bước mà nét thì phải đổi mục tiêu, như chưng cất hoặc consistency.' } },
    { title: { beginner: 'Bắt đầu từ toàn cát, gạt từng nắm', engineer: 'Lấy mẫu DDIM 50 bước', expert: 'Hình dáng quyết trước, chi tiết quyết sau' }, focus: ['x', 'clean', 'which'], enter: () => { show({ drawing: true, n: STEPS, seed: 16 }); run(); }, select: ['x', 3, 4],
      text: { beginner: 'Lần này không có tranh nào bên dưới. Máy đoán, gạt một nắm, nhìn lại rồi đoán tiếp. Nó chọn “cái nhà” từ rất sớm, còn cửa đóng hay mở thì mãi sau mới quyết.', engineer: 'Mỗi bước: đoán x̂₀, suy ra ε̂, trộn lại với ít nhiễu hơn. Bấm vào dải phim để xem từng mốc.', expert: 'Nhóm hình được chốt ở khoảng bước 44 tới 40, chi tiết ở khoảng bước 36 tới 30. Mọi can thiệp vào bố cục phải nằm ở đoạn đầu.' } },
    { title: { beginner: 'Dặn máy vẽ con mèo', engineer: 'Classifier-free guidance', expert: 'Guidance đẩy ra ngoài vùng có dữ liệu' }, focus: ['x', 'clean', 'which'], enter: () => show({ drawing: true, n: 47, seed: 16, told: 'mèo', push: 7 }), select: ['clean', 4, 0],
      text: { beginner: 'Cùng tờ cát ấy, không dặn thì ra cái nhà. Dặn “mèo” thì ra mèo. Kéo “Nghe lời dặn mấy lần” về 0 xem máy có còn nghe không, rồi kéo lên 8.', engineer: 'x̂ = x̂∅ + s·(x̂c − x̂∅). s = 0 bỏ qua câu dặn, s = 1 là phân phối có điều kiện, s lớn thì ngoại suy.', expert: 'Trọng số vượt 100% và âm: điểm này không còn là trung bình của bất kỳ ảnh nào. Ở mô hình thật, đó là màu cháy và mất đa dạng.' } },
  ]);
  ex.idle({ beginner: 'Chỉ vào một chấm để xem con số của nó ở đâu ra.', engineer: 'Chọn một chấm để xem phép tính.' });
  ex.root.dataset.landed = landed(draw(16)).name;
});
