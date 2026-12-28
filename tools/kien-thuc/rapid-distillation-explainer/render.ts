import { explorer, h, num, pct, reduced, rng, s, vn, type Cell, type CustomBlock, type Text } from '../../_shared/o-ly/kit';
import { bars, Plane } from '../../_shared/o-ly/parts';
import { BIRDS, OPEN, PHOTOS, TEACHER, TRAITS, alike, focus, lesson, notebook, spans, workload } from './model';

/** Con chim trên cành, vẽ trong khung 224 × 224; ảnh nhỏ hơn thì cùng hình ấy nhưng ít điểm ảnh hơn. */
function bird(ctx: CanvasRenderingContext2D, side: number, ink: string, paper: string) {
  const k = side / 224, fill = (alpha: number, draw: () => void, color = ink) => { ctx.globalAlpha = alpha; ctx.fillStyle = ctx.strokeStyle = color; ctx.beginPath(); draw(); };
  ctx.save(); ctx.scale(k, k); ctx.lineCap = 'round';
  fill(1, () => ctx.rect(0, 0, 224, 224), paper); ctx.fill();
  fill(0.1, () => ctx.rect(0, 0, 224, 224)); ctx.fill();
  for (const [x, y, r, a] of [[182, 42, 16, 0.4], [206, 62, 14, -0.3], [28, 196, 17, 0.5], [54, 208, 15, -0.2], [196, 196, 15, 0.7]] as const) { fill(0.34, () => ctx.ellipse(x, y, r, r * 0.46, a, 0, 7)); ctx.fill(); }
  fill(0.62, () => { ctx.moveTo(-6, 184); ctx.quadraticCurveTo(110, 176, 230, 158); }); ctx.lineWidth = 11; ctx.stroke();
  fill(0.62, () => { ctx.moveTo(168, 166); ctx.quadraticCurveTo(190, 120, 196, 66); }); ctx.lineWidth = 4; ctx.stroke();
  fill(0.8, () => { ctx.moveTo(70, 118); ctx.lineTo(14, 160); ctx.lineTo(26, 172); ctx.lineTo(80, 144); ctx.closePath(); }); ctx.fill();
  fill(1, () => ctx.ellipse(106, 122, 54, 39, -0.35, 0, 7), paper); ctx.fill();
  fill(0.42, () => ctx.ellipse(106, 122, 54, 39, -0.35, 0, 7)); ctx.fill();
  fill(1, () => ctx.arc(146, 82, 28, 0, 7), paper); ctx.fill();
  fill(0.66, () => ctx.arc(146, 82, 28, 0, 7)); ctx.fill();
  fill(0.92, () => { ctx.moveTo(170, 72); ctx.lineTo(202, 84); ctx.lineTo(171, 94); ctx.closePath(); }); ctx.fill();
  fill(0.9, () => ctx.ellipse(94, 124, 38, 21, -0.28, 0, 7)); ctx.fill();
  for (let i = 0; i < 4; i++) { fill(0.85, () => ctx.arc(78 + i * 13, 122 - i * 3, 13, 0.5, 2.3), paper); ctx.lineWidth = 2; ctx.stroke(); }
  fill(1, () => ctx.arc(153, 76, 6, 0, 7), paper); ctx.fill(); fill(1, () => ctx.arc(154.5, 76, 3, 0, 7)); ctx.fill();
  for (const x of [104, 121]) { fill(0.85, () => { ctx.moveTo(x, 156); ctx.lineTo(x + 2, 175); }); ctx.lineWidth = 3.4; ctx.stroke(); }
  ctx.restore();
}

explorer('rapid-distillation-explainer', (ex) => {
  const notes = TEACHER.map((row) => [...row]);
  let onlyBirds = false, lines = 2, clock = false, p = 0.35, timer = 0;
  const how = { grow: true, hide: true };
  let book = notebook(notes, onlyBirds, lines);
  const write = () => { book = notebook(notes, onlyBirds, lines); };
  const line = (k: number) => `dòng ${k + 1}`, all = Array.from({ length: 4 }, (_, i) => i);
  const score = () => Array.from({ length: BIRDS }, (_, i) => i).filter((i) => book.like[i] > 0 && !book.twins(i).length).length;

  const paper = h('div', { class: 'rd-exam ex-plug' });
  const exam: CustomBlock = {
    id: 'exam', el: paper, title: { beginner: 'Bài thi ở vườn chim', engineer: 'Còn phân biệt được?', expert: 'Còn phân biệt được?' }, get note(): Text { return `đúng ${score()}/${BIRDS} con`; }, hidden: () => clock,
    render: () => paper.replaceChildren(...PHOTOS.map((_, i) => {
      const who = h('b', {}, PHOTOS[i]);
      if (i >= BIRDS) return h('p', { class: 'mute' }, who, 'không ai hỏi');
      const twins = book.twins(i);
      return book.like[i] <= 0 ? h('p', { class: 'bad' }, who, 'trang trắng') : twins.length ? h('p', { class: 'bad' }, who, `lẫn với ${twins.map((j) => PHOTOS[j]).join(', ')}`) : h('p', { class: 'ok' }, who, 'nhận ra');
    })),
  };

  const canvas = h('canvas', { role: 'img', 'aria-label': 'Ảnh con chim, cắt thành mảnh vuông' }), frame = h('div', { class: 'rd-photo ex-plug' }, canvas);
  const photo: CustomBlock = {
    id: 'photo', el: frame, hidden: () => !clock, title: { beginner: 'Ảnh đang xem', engineer: 'Đầu vào lúc này', expert: 'Đầu vào lúc này' },
    get note(): Text { const now = lesson(p, how), side = Math.sqrt(now.patches); return { beginner: `${side} × ${side} = ${now.patches} mảnh${now.seen < now.patches ? `, bịt còn ${now.seen}` : ''}`, engineer: `${now.side} px, ${now.seen} token${now.seen < now.patches ? ` trên ${now.patches}` : ''}` }; },
    render: () => {
      const dots = 544, { side, patches, seen } = lesson(p, how), css = getComputedStyle(frame), color = (name: string) => css.getPropertyValue(name).trim();
      canvas.width = canvas.height = dots;
      const ctx = canvas.getContext('2d')!, small = h('canvas'), size = side / 224 * dots, from = (dots - size) / 2, n = side / 14, cell = size / n;
      small.width = small.height = side; bird(small.getContext('2d')!, side, color('--color-text'), color('--color-surface'));
      ctx.imageSmoothingEnabled = true; ctx.drawImage(small, from, from, size, size);
      if (seen < patches) {
        const r = rng(31 + Math.round(p * 100)), order = Array.from({ length: patches }, (_, i) => [r(), i] as const).sort((a, b) => a[0] - b[0]).slice(0, patches - seen);
        for (const [, i] of order) {
          const x = from + (i % n) * cell, y = from + Math.floor(i / n) * cell;
          ctx.fillStyle = color('--color-surface'); ctx.fillRect(x, y, cell, cell);
          ctx.strokeStyle = color('--ke-dam'); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 5, y + cell - 5); ctx.lineTo(x + cell - 5, y + 5); ctx.stroke();
        }
      }
      ctx.strokeStyle = color('--color-surface'); ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i <= n; i++) { ctx.moveTo(from + i * cell, from); ctx.lineTo(from + i * cell, from + size); ctx.moveTo(from, from + i * cell); ctx.lineTo(from + size, from + i * cell); }
      ctx.stroke();
    },
  };

  const plane = new Plane(560, 330, [0, 100], [0, 290], { l: 46, r: 12, t: 10, b: 36 }, 'Số mảnh phải đọc cho mỗi ảnh, theo tiến trình học');
  const plan: CustomBlock = {
    id: 'plan', el: plane.el as unknown as HTMLElement, wide: true, hidden: () => !clock, title: { beginner: 'Mỗi ảnh phải đọc bao nhiêu mảnh?', engineer: 'Token mỗi ảnh theo tiến trình', expert: 'Token mỗi ảnh theo tiến trình' },
    get note(): Text { const mean = workload(how); return { beginner: `phần tô là công sức: 100 ảnh hết ${vn(mean * 100, 0)} mảnh, bằng ${pct(mean / 256)} cách thường`, engineer: `trung bình ${vn(mean, 1)} token, bằng ${pct(mean / 256)} của 256` }; },
    render: () => {
      const steps = spans(how), pts = steps.flatMap(([a, b, n]) => [[a * 100, n], [b * 100, n]] as [number, number][]);
      const path = (list: [number, number][]) => list.map(([x, y], i) => `${i ? 'L' : 'M'}${plane.x(x).toFixed(1)} ${plane.y(y).toFixed(1)}`).join('');
      plane.clear().axes([0, 25, 50, 75, 100], [0, 64, 128, 256], '', '', (v) => `${v}%`);
      plane.add(s('path', { class: 'rd-full', d: `${path([[0, 0], [0, 256], [100, 256], [100, 0]])}Z` }), s('path', { class: 'rd-area', d: `${path([[0, 0], ...pts, [100, 0]])}Z` }));
      plane.add(s('text', { x: plane.x(1.5), y: plane.y(262), class: 'strong' }, 'cách thường: lúc nào cũng 256'));
      const x = plane.x(p * 100);
      let last = 0;
      for (const [a, b, n] of steps) {
        // Số đứng giữa bậc; vạch đang xem đi ngang qua thì nhường chỗ sang bên còn rộng.
        const mid = plane.x((a + b) * 50), near = Math.abs(mid - x) < 20, at = near ? x + (x - plane.x(a * 100) > plane.x(b * 100) - x && b - a > 0.1 ? -24 : 24) : mid;
        if (n !== last && b - a > 0.05) plane.add(s('text', { x: at, y: plane.y(n) - (n === 256 ? -20 : 7), 'text-anchor': 'middle', class: 'strong' }, String(n)));
        last = n;
      }
      plane.add(s('line', { class: 'rd-now', x1: x, x2: x, y1: plane.y(lesson(p, how).seen), y2: plane.y(0) }), s('circle', { cx: x, cy: plane.y(lesson(p, how).seen), r: 6.5, fill: 'var(--da-quang)', stroke: 'var(--color-text)', 'stroke-width': 2.4 }));
    },
  };
  const look = bars('look', { beginner: 'Trò chép bài nào của thầy?', engineer: 'Trọng số λ từng lớp', expert: 'Trọng số λ từng lớp' }, () => focus(p).map((w, i) => ({ label: mode3(['nháp đầu', 'nháp giữa', 'bài cuối'], ['lớp 5', 'lớp 8', 'lớp 11'])[i], p: w, tone: 'k' as const })), { beginner: 'thầy nghĩ qua 12 bước', engineer: 'đánh số từ 0, tổng 12 lớp' });
  look.hidden = () => !clock;
  function mode3(easy: string[], pro: string[]) { return (document.documentElement.dataset.mode ?? 'beginner') === 'beginner' ? easy : pro; }

  const hidden = () => clock;
  /** Xếp dọc thì mỗi bảng đứng riêng, nên bảng nào cũng cần tên hàng. */
  const names = () => (matchMedia('(max-width: 1000px)').matches ? PHOTOS : PHOTOS.length);
  ex.graph([
    { id: 't', tone: 'k', hidden, title: { beginner: 'Bác Tư cho điểm', engineer: 'Đặc trưng của thầy', expert: 'Đặc trưng của thầy' }, note: { beginner: 'mỗi ảnh bốn điểm', engineer: '5 ảnh × 4 chiều', expert: 'không có nhãn nào ở đây' }, rows: () => PHOTOS, cols: () => TRAITS.map((x) => x.replace(' ', '<br>')), where: (i, c) => `${PHOTOS[i]}, ${TRAITS[c]}`, value: (i, c) => notes[i][c], shade: (v) => Math.abs(v) / 8, edit: (i, c, v) => { notes[i][c] = v; write(); },
      trace: (i, c) => ({ calc: { beginner: `Ảnh ${PHOTOS[i]}, mục “${TRAITS[c]}”: bác Tư cho ${num('k', notes[i][c])}. ${notes[i][c] > 0 ? 'Số dương là có, càng to càng rõ.' : notes[i][c] < 0 ? 'Số âm là ngược lại, ở đây là lông xỉn màu.' : 'Số 0 là không có gì để nói.'}`, engineer: `b = <mark>${vn(notes[i][c])}</mark>. Mục tiêu là đặc trưng, không phải nhãn hay logit. Bấm hai lần để sửa.`, expert: `<mark>${vn(notes[i][c])}</mark>. Ảnh thô trong miền là đủ, không cần ai ghi nhãn. Bấm hai lần để sửa.` } }) },
    { id: 's', tone: 'q', hidden, title: { beginner: 'Sổ của An', engineer: 'Đặc trưng của trò', expert: 'Đặc trưng của trò' }, note: { beginner: 'mỗi ảnh chỉ vài dòng', engineer: 'số chiều nhỏ hơn thầy', expert: 'tài nguyên khan hiếm' }, rows: names, cols: () => Array.from({ length: lines }, (_, k) => `dòng<br>${k + 1}`), where: (i, k) => `${PHOTOS[i]}, ${line(k)}`, value: (i, k) => book.pages[i][k], shade: (v) => Math.abs(v) / 8,
      trace: (i, k) => { const on = all.filter((c) => Math.abs(book.legend[k][c]) > 1e-6 && Math.abs(notes[i][c]) > 1e-6), sum = on.length ? on.map((c) => `${num('k', notes[i][c])} × ${num('w', book.legend[k][c])}`).join(' + ') : '0'; return { uses: [['t', all.map((c) => [i, c] as const)], ['P', all.map((c) => [k, c] as const)]] as [string, Cell[]][], calc: { beginner: `Dòng ${k + 1} của trang ${PHOTOS[i]}: An ghi <mark>${vn(book.pages[i][k])}</mark>. ${on.length ? 'Tờ chú giải bên cạnh cho biết dòng này nói về điều gì.' : 'Ảnh này chẳng có gì để ghi vào dòng ấy.'}`, engineer: `<span class="eq">${sum} = <mark>${vn(book.pages[i][k])}</mark></span>: chiếu đặc trưng của thầy lên hướng thứ ${k + 1}, lời giải tốt nhất mà một trò ${lines} chiều có thể đạt.`, expert: `<span class="eq"><mark>${vn(book.pages[i][k])}</mark></span>. Trò thật học bằng gradient nên chỉ tiến gần tới lời giải này, không bao giờ vượt qua nó trên tập học.` } }; } },
    { id: 'P', tone: 'w', hidden, title: { beginner: 'Tờ chú giải', engineer: 'Đầu chiếu h', expert: 'Đầu chiếu h' }, note: { beginner: 'học xong thì bỏ đi', engineer: 'chỉ có lúc học', expert: 'hạng tối đa bằng số chiều của trò' }, rows: () => Array.from({ length: lines }, (_, k) => line(k)), cols: () => TRAITS.map((x) => x.replace(' ', '<br>')), where: (k, c) => `${line(k)}, ${TRAITS[c]}`, value: (k, c) => book.legend[k][c], shade: (v) => Math.abs(v) * 0.8,
      trace: (k, c) => ({ calc: { beginner: Math.abs(book.legend[k][c]) > 1e-6 ? `Dòng ${k + 1} trong sổ nói về “${TRAITS[c]}”.` : book.legend[k].some(Boolean) ? `Dòng ${k + 1} không nói gì về “${TRAITS[c]}”.` : `Dòng ${k + 1} bỏ trống: ảnh đem học không còn điều gì để ghi thêm.`, engineer: `h[${k}, ${c}] = <mark>${vn(book.legend[k][c], 3)}</mark>, vector riêng thứ ${k + 1} của BᵀB trên các ảnh được học.`, expert: `<mark>${vn(book.legend[k][c], 3)}</mark>. Hướng nào mạnh trên tập học thì được giữ. Đổi tập học là đổi luôn thứ trò cho là quan trọng.` } }) },
    { id: 'r', tone: 'q', hidden, title: { beginner: 'An đọc lại từ sổ', engineer: 'h(trò)', expert: 'h(trò)' }, note: { beginner: 'dòng trong sổ × tờ chú giải', engineer: 'đem so với thầy', expert: 'xấp xỉ hạng thấp' }, rows: names, cols: () => 4, where: (i, c) => `${PHOTOS[i]}, ${TRAITS[c]}`, value: (i, c) => book.read[i][c], shade: (v) => Math.abs(v) / 8,
      trace: (i, c) => { const sum = book.pages[i].map((x, k) => `${num('q', x)} × ${num('w', book.legend[k][c])}`).join(' + '), lost = Math.abs(book.read[i][c] - notes[i][c]) > 0.005; return { uses: [['s', book.pages[i].map((_, k) => [i, k] as const)], ['P', book.pages[i].map((_, k) => [k, c] as const)]] as [string, Cell[]][], calc: { beginner: `<span class="eq">${sum} = <mark>${vn(book.read[i][c])}</mark></span>. Bác Tư nói ${num('k', notes[i][c])}. ${lost ? 'Chỗ này sổ đã bỏ mất.' : 'Khớp.'}`, engineer: `<span class="eq">${sum} = <mark>${vn(book.read[i][c])}</mark></span>, thầy: ${num('k', notes[i][c])}`, expert: `<span class="eq"><mark>${vn(book.read[i][c])}</mark></span> so với ${num('k', notes[i][c])}. ${lost ? 'Phần mất không ngẫu nhiên: luôn là hướng yếu nhất trên tập học.' : 'Hướng này được giữ trọn.'}` } }; } },
    { id: 'd', tone: 'out', hidden, title: { beginner: 'Giống bác Tư', engineer: 'cos(h(trò), thầy)', expert: '1 − loss' }, note: { beginner: '100% là giống hệt', engineer: 'loss = 1 − cos', expert: 'loss = 1 − cos' }, rows: names, cols: () => 1, where: (i) => PHOTOS[i], value: (i) => book.like[i], text: (_, __, v) => pct(v), shade: (v) => v * 0.8,
      trace: (i) => { const a = book.read[i], b = notes[i], len = (x: number[]) => Math.sqrt(x.reduce((q, y) => q + y * y, 0)), top = a.reduce((q, x, c) => q + x * b[c], 0), twins = i < BIRDS ? book.twins(i) : []; return { uses: [['r', all.map((c) => [i, c] as const)], ['t', all.map((c) => [i, c] as const)]] as [string, Cell[]][], calc: len(a) < 1e-6 ? { beginner: `Trang ${PHOTOS[i]} trắng trơn, nên giống bác Tư <mark>0%</mark>.`, engineer: 'h(trò) = 0 nên coi như không khớp chút nào.', expert: 'Ngoài miền đã học. Mạng thật không ghi 0 mà ghi bừa một con số, nên còn khó phát hiện hơn.' } : { beginner: `Hai hàng số giống nhau <mark>${pct(alike(a, b))}</mark>. ${twins.length ? `Nghe thì cao, mà vẫn lẫn với ${twins.map((j) => PHOTOS[j]).join(' và ')}: phần thiếu lại đúng là phần cần.` : 'Không lẫn với con nào khác.'}`, engineer: `<span class="eq">${vn(top)} ÷ (${vn(len(a))} × ${vn(len(b))}) = <mark>${vn(alike(a, b), 3)}</mark></span>, loss = ${vn(1 - alike(a, b), 3)}`, expert: `cos = <mark>${vn(alike(a, b), 3)}</mark>. ${twins.length ? 'Loss trung bình trông ổn trong khi khả năng phân biệt đã mất: đừng dừng ở loss.' : 'Loss và khả năng phân biệt lần này đi cùng nhau.'}` } }; } },
    exam, photo, plan, look,
  ], [['t'], [{ op: 'chép', hidden }], ['s'], ['P', 'r'], ['d'], ['exam'], ['photo'], ['plan'], ['look']], 'end');

  const flow = ex.stage.querySelector('.ex-flow')!, last = () => ex.controls.lastElementChild as HTMLElement, halt = () => { if (timer) { clearInterval(timer); timer = 0; } };
  const pick = ex.choice<'all' | 'bird'>({ beginner: 'Đem ra chép', engineer: 'Tập học', expert: 'Tập học' }, [['all', 'đủ loại ảnh'], ['bird', 'chỉ ảnh chim']], 'all', (v) => { onlyBirds = v === 'bird'; write(); }); const notesOnly = [last()];
  const thick = ex.slider({ beginner: 'Sổ có mấy dòng', engineer: 'Số chiều của trò', expert: 'Số chiều của trò' }, { min: 1, max: 4, step: 1, value: lines, format: (v) => vn(v) }, (v) => { lines = v; write(); }); notesOnly.push(last());
  const time = ex.slider({ beginner: 'Đã học', engineer: 'Tiến trình', expert: 'Tiến trình' }, { min: 0, max: 1, step: 0.01, value: p, format: (v) => pct(v) }, (v) => { halt(); p = v; }); const clockOnly = [last()];
  const grow = ex.toggle({ beginner: 'Ảnh nhỏ trước, to sau', engineer: 'Tăng dần độ phân giải', expert: 'Tăng dần độ phân giải' }, true, (on) => { how.grow = on; }); clockOnly.push(last());
  const hide = ex.toggle({ beginner: 'Bịt một nửa số mảnh', engineer: 'Bỏ 50% token', expert: 'Bỏ 50% token' }, true, (on) => { how.hide = on; }); clockOnly.push(last());
  ex.button('Chạy cả buổi học', () => {
    halt();
    if (reduced()) { p = 1; return; }
    p = 0; timer = window.setInterval(() => { p = Math.min(1, p + 0.01); if (p >= 1) halt(); ex.refresh(); }, 70);
  }); clockOnly.push(last());
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) halt(); }).observe(ex.root);
  ex.onRefresh(() => {
    flow.classList.toggle('align-end', !clock);
    notesOnly.forEach((el) => { el.hidden = clock; }); clockOnly.forEach((el) => { el.hidden = !clock; });
    if (!clock) return;
    time.set(p);
    const now = lesson(p, how), [a, , c] = focus(p);
    const text: Text = {
      beginner: `Học tới ${pct(p)}: ảnh cắt thành ${now.patches} mảnh, ${now.seen < now.patches ? `bịt một nửa, thầy trò cùng đọc <mark>${now.seen}</mark> mảnh còn lại` : `mở hết, đọc cả <mark>${now.seen}</mark> mảnh`}. ${c < 1 ? `Trò chép bài cuối ${pct(c)}, hai bài nháp mỗi bài ${pct(a)}.` : 'Giờ trò chỉ chép bài cuối.'}`,
      engineer: `p = ${pct(p)}: ${now.side} px, <mark>${now.seen}</mark> token cho cả thầy lẫn trò, λ = (${vn(a)}; ${vn(a)}; ${vn(c)}). ${p < OPEN ? 'Mặt nạ bốc lại ở mỗi ảnh.' : 'Từ 87% ngừng bỏ token để khớp với lúc dùng thật.'}`,
    };
    ex.idle(text);
  });
  const show = (next: { clock?: boolean; onlyBirds?: boolean; lines?: number; p?: number }) => {
    halt(); clock = next.clock ?? false; onlyBirds = next.onlyBirds ?? false; lines = next.lines ?? 2; p = next.p ?? p; how.grow = how.hide = true;
    pick.set(onlyBirds ? 'bird' : 'all'); thick.set(lines); time.set(p); grow.set(true); hide.set(true); write(); if (clock) ex.clear(); ex.refresh();
  };
  ex.setSteps([
    { title: { beginner: 'Bác Tư cho bốn điểm mỗi ảnh', engineer: 'Mục tiêu là đặc trưng, không phải nhãn', expert: 'Không nhãn, nên ảnh thô nào cũng dùng được' }, focus: ['t'], enter: () => show({}), select: ['t', 0, 1],
      text: { beginner: 'Sẻ và vẹt đều có mỏ. Hai con chỉ khác bộ lông: sẻ xỉn màu nên âm 2, vẹt rực rỡ nên được 2.', engineer: 'Mỗi hàng là vector đặc trưng thầy đưa ra cho một ảnh. RAPID khớp thẳng vector này, không dùng lớp phân loại, logit hay nhiệt độ.', expert: 'Bỏ nhãn thì rẻ và dùng được mọi ảnh trong miền. Đổi lại, không có tín hiệu nào nói cho trò biết đặc trưng nào quyết định bài toán.' } },
    { title: { beginner: 'Chép đủ thứ vào hai dòng', engineer: 'Hai chiều cho mọi miền', expert: 'Hướng mạnh thắng, chi tiết thua' }, focus: ['s', 'P', 'r', 'd', 'exam'], enter: () => show({}), select: ['d', 0, 0],
      text: { beginner: 'Sổ chỉ đủ hai điều nổi nhất: có mỏ và cánh hoa. Ba con chim trong sổ thành y hệt nhau. Thử kéo lên ba dòng: vẫn lẫn.', engineer: 'Đầu chiếu tuyến tính nên h(trò) có hạng không quá số chiều của trò. Giữ được r hướng mạnh nhất; hướng “lông” yếu nhất nên rụng đầu tiên.', expert: 'cos trung bình vẫn cao trong khi bài toán đã hỏng. Đây là kiểu hỏng khó thấy nhất của một mô hình nhỏ “đa năng”.' } },
    { title: { beginner: 'Chỉ chép chuyện chim', engineer: 'Thu hẹp miền', expert: 'Đổi độ rộng lấy độ phân giải' }, focus: ['s', 'P', 'r', 'd', 'exam'], enter: () => show({ onlyBirds: true }), select: ['r', 0, 1],
      text: { beginner: 'Vẫn hai dòng, nhưng cả hai dành cho chim. Đúng cả ba con. Trang máy bay trắng trơn, mà ở vườn chim có ai hỏi máy bay đâu.', engineer: 'Trong một miền, đặc trưng của thầy trải trên ít hướng hơn, nên cùng số chiều giữ được nhiều hơn. Bài báo đo điều này bằng PCA trên đặc trưng DINOv2.', expert: 'Cùng ngân sách chiều, 0/3 thành 3/3. Cái giá nằm ở hai hàng dưới: ra khỏi miền là mất trắng.' } },
    { title: { beginner: 'Ảnh nhỏ trước, và bịt một nửa', engineer: 'Tăng dần độ phân giải, bỏ 50% token', expert: 'Chi phí nằm ở số token' }, focus: ['photo', 'plan'], enter: () => show({ clock: true, p: 0.62 }),
      text: { beginner: 'Ảnh nhỏ thì ít mảnh, xem rất nhanh. Bỏ dấu tích ở từng mẹo để thấy phần tô phình ra. Dùng cả hai mẹo thì chỉ phải đọc chưa tới một phần ba.', engineer: '84, 112, 140, 168 rồi 224 px; bỏ ngẫu nhiên nửa số token tới 87% tiến trình. Mã vị trí được nội suy theo từng cỡ ảnh.', expert: 'Nhiều bước rẻ ở độ phân giải thấp rồi vài bước đắt để chỉnh lại. Điều kiện là ViT không phân tầng: CNN không bỏ mảnh tuỳ ý được.' } },
    { title: { beginner: 'Chép cả bài nháp của thầy', engineer: 'Giám sát nhiều lớp, dồn dần về lớp cuối', expert: 'Giàn giáo, dựng rồi dỡ' }, focus: ['look', 'plan'], enter: () => show({ clock: true, p: 0.1 }),
      text: { beginner: 'Lúc đầu trò được xem cả hai bài nháp, như nhìn thầy nghĩ từng bước. Càng về sau càng chỉ chép bài cuối. Bấm “Chạy cả buổi học” để xem.', engineer: 'λ = (0,25; 0,25; 0,5) cho lớp 5, 8, 11, giữ tới 23,3% rồi giảm thẳng về (0; 0; 1) ở 69,8% tiến trình.', expert: 'Lớp giữa giúp trò bắt nhịp nhanh khi ngân sách nhỏ. Bài báo thấy lợi ích của từng mẹo co lại khi ngân sách lớn dần.' } },
  ]);
});
