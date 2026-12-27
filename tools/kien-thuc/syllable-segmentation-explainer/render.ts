import { explorer, h, num, pct, s, say, vn, type Cell, type Text } from '../../_shared/o-ly/kit';
import { Plane, bars } from '../../_shared/o-ly/parts';
import { CHANGE, FRAME, LOUD, PAPER, SIM, START, T, TONES, TRUTH, WORDS, change, cutAt, grade, wordAt } from './model';

const css = (name: string) => `var(--${name})`;
type View = 'tay' | 'may' | 'diem' | 'ma' | 'that';
explorer('syllable-segmentation-explainer', (ex) => {
  let cuts: number[] = [5, 12], line = 0.45, view: View = 'tay', answer = false, tone = false;
  const thin = matchMedia('(max-width: 1000px)'), sec = (t: number) => vn(t * FRAME);
  const marks = () => grade(cuts), wave = s('svg', { class: 'sy-wave ex-plug', role: 'img', 'aria-label': 'Làn sóng của câu Má tôi đi chợ mua cá, chia thành 30 mẩu' }) as SVGSVGElement;

  /** Một làn sóng, các nhát dao, và bên dưới là độ đổi khác ở từng chỗ nối. */
  const drawWave = () => {
    const unit = thin.matches ? 12.4 : 21.4, W = unit * T, mid = 82, tall = 62, base = view === 'tay' || view === 'ma' ? 168 : 258, H = base + 12, { hit } = marks();
    const g: SVGElement[] = [], bounds = [0, ...cuts, T];
    bounds.slice(0, -1).forEach((from, k) => g.push(s('rect', { class: `sy-piece${k % 2 ? ' odd' : ''}`, x: from * unit, y: 14, width: (bounds[k + 1] - from) * unit, height: 136 })));
    LOUD.forEach((v, t) => { for (let k = 0; k < 4; k++) { const x = (t + (k + 0.5) / 4) * unit, tallness = tall * v * [0.72, 1, 0.58, 0.88][(k + t) % 4]; g.push(s('line', { class: 'sy-sound', x1: x, x2: x, y1: mid - tallness, y2: mid + tallness })); } });
    if (answer) { WORDS.forEach((w, i) => g.push(s('text', { class: 'sy-word', x: (START[i] + w.phones.length / 2) * unit, y: 164, 'text-anchor': 'middle' }, w.word))); TRUTH.forEach((t) => g.push(s('line', { class: 'sy-truth', x1: t * unit, x2: t * unit, y1: 150, y2: 170 }))); }
    cuts.forEach((c) => { const kind = !answer ? ' free' : hit.includes(c) ? '' : ' bad'; g.push(s('line', { class: `sy-cut${kind}`, x1: c * unit, x2: c * unit, y1: 6, y2: 150 }), s('path', { class: `sy-knife${kind}`, d: `M${c * unit - 7} 0h14l-7 11z` })); });
    if (base > 170) {
      const y = (v: number) => base - v * 80;
      CHANGE.forEach((v, t) => { if (t && t < T) g.push(s('rect', { class: `sy-change${cuts.includes(t) ? ' on' : ''}`, x: t * unit - unit * 0.3, y: y(Math.max(v, 0.01)), width: unit * 0.6, height: base - y(Math.max(v, 0.01)) })); });
      g.push(s('line', { class: 'sy-line', x1: 0, x2: W, y1: y(line), y2: y(line) }), s('text', { class: 'sy-word', x: W, y: y(line) - 5, 'text-anchor': 'end' }, `vạch ${vn(line)}`));
    }
    wave.setAttribute('viewBox', `-8 0 ${W + 16} ${H}`); wave.style.maxWidth = `${W + 16}px`;
    wave.replaceChildren(...g);
  };
  wave.addEventListener('click', (event) => {
    const box = wave.getBoundingClientRect(), view0 = wave.viewBox.baseVal, unit = (view0.width - 16) / T;
    const t = Math.round(((event.clientX - box.left) / box.width * view0.width - 8) / unit);
    if (t < 1 || t >= T) return;
    const near = cuts.find((c) => Math.abs(c - t) < 1);
    cuts = near !== undefined ? cuts.filter((c) => c !== near) : [...cuts, t].sort((a, b) => a - b);
    ex.clear(); ex.refresh();
  });

  const curve = (pitch: number[]) => { const p = pitch.map((v, i) => [6 + i * 88 / (pitch.length - 1), 40 - (v - 1) * 9] as const); return s('svg', { viewBox: '0 0 100 46', 'aria-hidden': 'true' }, s('path', { d: p.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('') })); };
  const tones = h('div', { class: 'sy-tones ex-plug' });
  const drawTones = () => tones.replaceChildren(h('b', {}, 'tiếng'), h('b', {}, 'giọng lên xuống'), h('b', {}, 'số hiệu'), ...TONES.flatMap((t, i) => [h('span', { html: `<strong>${t.word}</strong><small>${t.gloss}</small>` }), h('span', {}, curve(t.pitch)), h('span', { class: `sy-id${tone ? ` id-${i}` : ''}` }, tone ? `17, thanh ${i + 1}` : '17')]));

  const chart = new Plane(thin.matches ? 470 : 900, 350, [70, 104], [49, 72], { l: 62, r: thin.matches ? 14 : 200, t: 34, b: 58 }, 'Đúng chỗ cắt và điểm hiểu của ba cách cắt');
  const TESTS = [{ name: { beginner: 'nhận ra từ có thật', engineer: 'sWUGGY' }, tone: 'q' }, { name: { beginner: 'chọn câu đúng ngữ pháp', engineer: 'sBLIMP' }, tone: 'w' }, { name: { beginner: 'chọn đoạn kết hợp lý', engineer: 'tSC' }, tone: 'v' }] as const;
  const drawChart = () => {
    chart.clear().axes([], [50, 55, 60, 65, 70], '', '', undefined, (v) => `${v}%`).add(s('text', { class: 'strong', x: 8, y: 16 }, 'trả lời đúng'));
    PAPER.forEach((p) => chart.add(s('line', { class: 'rule', x1: chart.x(p.f1), x2: chart.x(p.f1), y1: 34, y2: 292 }), s('text', { x: chart.x(p.f1) + (thin.matches && p.f1 === 100 ? 8 : 0), y: 312, 'text-anchor': p.f1 === 100 && thin.matches ? 'end' : 'middle' }, thin.matches ? say(p.name).replace('theo ', '') : say(p.name)), s('text', { class: 'strong', x: chart.x(p.f1), y: 330, 'text-anchor': p.f1 === 100 && thin.matches ? 'end' : 'middle' }, `${p.f1}%`)));
    chart.line([[70, 50], [104, 50]], css('color-text'), 1.8, { 'stroke-dasharray': '6 6' }); chart.text('đoán mò', 70, 50, { dx: 6, dy: -7 });
    TESTS.forEach((t, k) => {
      chart.line(PAPER.map((p) => [p.f1, p.scores[k]] as const), css(t.tone), 3);
      PAPER.forEach((p) => chart.dot(p.f1, p.scores[k], 6, css(t.tone)));
      if (!thin.matches) chart.text(say(t.name), 100, PAPER[2].scores[k], { dx: 20, dy: 5, style: `fill:${css(t.tone)};font-weight:700` });
      else chart.text(say(t.name), 75, PAPER[0].scores[k], { dy: k === 2 ? -12 : k === 0 ? 24 : -12, style: `fill:${css(t.tone)};font-weight:700` });
    });
  };

  const sees = (...v: View[]) => () => !v.includes(view);
  ex.graph([
    { id: 'wave', el: wave as unknown as HTMLElement, wide: true, hidden: sees('tay', 'may', 'diem'), get title(): Text { return view === 'tay' ? { beginner: 'Làn sóng của một câu nói', engineer: 'Biên độ theo thời gian', expert: 'Biên độ theo thời gian' } : { beginner: 'Làn sóng, và bên dưới là chỗ âm thanh đổi khác', engineer: 'Biên độ và độ đổi khác tại từng chỗ nối', expert: 'Biên độ và novelty trên đường chéo' }; },
      note: { beginner: 'dài 1,2 giây, chia thành 30 mẩu; bấm để đặt hoặc nhấc dao', engineer: '30 khung, mỗi khung 40 ms; bấm để thêm hoặc bỏ ranh giới' }, render: drawWave },
    { id: 'sim', tone: 'w', pixel: true, hidden: sees('may'), title: { beginner: 'Hai mẩu giống nhau bao nhiêu?', engineer: 'Ma trận tự tương đồng', expert: 'Ma trận tự tương đồng' }, note: { beginner: 'càng đậm càng giống', engineer: 'cosine giữa khung i và khung j' }, rows: () => T, cols: () => T, value: (i, j) => SIM[i][j], shade: (v) => v, text: () => '',
      where: (i, j) => `mẩu ${i + 1} và mẩu ${j + 1}`,
      trace: (i, j) => { const a = WORDS[wordAt(i)].word, b = WORDS[wordAt(j)].word; return { calc: { beginner: `Mẩu ${i + 1} nằm trong tiếng “${a}”, mẩu ${j + 1} nằm trong tiếng “${b}”: giống nhau <mark>${pct(SIM[i][j])}</mark>.`, engineer: `cos(h${i + 1}, h${j + 1}) = <mark>${vn(SIM[i][j])}</mark>, trong “${a}” và “${b}”.` } }; } },
    { ...bars('score', { beginner: 'Cắt có khéo không?', engineer: 'Điểm ranh giới', expert: 'Điểm ranh giới' }, () => { const g = marks(); return [{ label: 'F1', p: g.f1, text: pct(g.f1), tone: 'q' as const }, { label: 'R-value', p: Math.max(0, g.rval), text: pct(g.rval), tone: 'k' as const }]; }, { beginner: 'lệch dưới 0,05 giây vẫn tính là trúng', engineer: 'dung sai 40 ms' }), hidden: sees('tay', 'diem') },
    { id: 'tone', el: tones, hidden: sees('ma'), title: { beginner: 'Sáu tiếng, mấy số hiệu?', engineer: 'Cùng âm đoạn, khác thanh điệu', expert: 'Cùng âm đoạn, khác thanh điệu' }, note: { beginner: 'mỗi đoạn cắt ra được thay bằng một số hiệu', engineer: 'trung bình cả đoạn rồi gán về tâm cụm gần nhất' }, render: drawTones },
    { id: 'real', el: chart.el as unknown as HTMLElement, wide: true, hidden: sees('that'), title: { beginner: 'Cắt càng đúng, máy có càng hiểu?', engineer: 'F1 của ranh giới và điểm của mô hình tiếng nói', expert: 'F1 của ranh giới và điểm của mô hình tiếng nói' }, note: { beginner: 'sang phải là cắt đúng hơn; lên cao là hiểu tốt hơn', engineer: 'sWUGGY, sBLIMP, tSC; trung bình ba lần chạy' }, render: drawChart },
  ], [['wave'], ['sim', 'score', 'tone', 'real']]);
  thin.addEventListener('change', () => ex.refresh()); document.addEventListener('themechange', () => ex.refresh());

  const bar = ex.slider({ beginner: 'Vạch để cắt', engineer: 'Ngưỡng', expert: 'Ngưỡng' }, { min: 0.1, max: 0.85, step: 0.05, value: line, format: (v) => vn(v) }, (v) => { line = v; cuts = cutAt(line); ex.clear(); });
  const key = ex.toggle({ beginner: 'Hiện đáp án', engineer: 'Hiện ranh giới chuẩn', expert: 'Hiện ranh giới chuẩn' }, false, (on) => { answer = on; });
  const pitch = ex.toggle({ beginner: 'Ghi thêm giọng lên xuống', engineer: 'Thêm kênh cao độ', expert: 'Thêm kênh cao độ' }, false, (on) => { tone = on; ex.clear(); });
  const [barEl, keyEl, pitchEl] = [...ex.controls.children] as HTMLElement[];
  ex.onRefresh(() => {
    barEl.hidden = view !== 'may' && view !== 'diem'; keyEl.hidden = view !== 'tay' && view !== 'diem' && view !== 'may'; pitchEl.hidden = view !== 'ma';
    const g = marks(), extra = cuts.length - g.hit.length, miss = TRUTH.length - g.hit.length;
    if (view === 'that') return ex.idle({ beginner: `Đúng chỗ cắt tăng từ 74% lên 100%. Vậy mà điểm “nhận ra từ có thật” lại giảm, từ 66,6% xuống <mark>63,9%</mark>. Chọn câu đúng ngữ pháp thì khá lên, từ 58,9% lên <mark>61,5%</mark>.`, engineer: `sWUGGY 66,6 → 64,8 → 63,9; sBLIMP 58,9 → 59,2 → 61,5; tSC 67,0 → 67,1 → 69,5. Độ lệch chuẩn giữa ba lần chạy: 0,3 tới 2 điểm.` });
    if (view === 'ma') return ex.idle(tone ? { beginner: 'Sáu tiếng, sáu nhãn khác nhau. Máy phân biệt được “má” với “ma”.', engineer: 'Thêm vài mức cao độ là đủ tách sáu thanh, đổi lại từ điển to gấp mấy lần hoặc phải có hai luồng.' } : { beginner: 'Cả sáu tiếng đều thành số <mark>17</mark>. Nhát dao nào cũng đúng chỗ, mà “Má tôi đi chợ” với “Ma tôi đi chợ” giờ giống hệt nhau!', engineer: 'F1 của ranh giới vẫn 100% trong khi thông tin phân biệt nghĩa đã mất ở khâu gán số hiệu.' });
    if (view === 'may') { const near = CHANGE.indexOf(Math.max(...CHANGE)), c = change(near); return ex.idle({ beginner: `Chỗ nối ở ${sec(near)} giây: trong mỗi bên giống nhau ${num('w', c.inside)}, giữa hai bên giống nhau ${num('w', c.across)}. Đổi khác ${vn(c.inside)} − ${vn(c.across)} = <mark>${vn(c.score)}</mark>, cao hơn vạch nên cắt.`, engineer: `t = ${near}: trong ${num('w', c.inside)}, chéo ${num('w', c.across)}, novelty = <mark>${vn(c.score)}</mark>.` }); }
    if (!cuts.length) return ex.idle({ beginner: 'Chưa có nhát dao nào.', engineer: 'Chưa có ranh giới nào.' });
    ex.idle({ beginner: `Cắt ${cuts.length} nhát: trúng <b>${g.hit.length}</b>, thừa <b>${extra}</b>, sót <b>${miss}</b>. Trúng ${g.hit.length} trên ${cuts.length} nhát, và ${g.hit.length} trên ${TRUTH.length} chỗ phải cắt. <span class="eq">F1 = 2 × ${g.hit.length} ÷ (${cuts.length} + ${TRUTH.length}) = <mark>${pct(g.f1)}</mark></span>`, engineer: `P = ${vn(g.p)}, R = ${vn(g.r)}, OS = R/P − 1 = ${vn(g.over)}. F1 = <mark>${vn(g.f1)}</mark>, R-value = <mark>${vn(g.rval)}</mark>.` });
  });
  const show = (next: { view: View; cuts?: number[]; line?: number; answer?: boolean; tone?: boolean }) => { view = next.view; line = next.line ?? 0.45; cuts = next.cuts ?? cutAt(line); answer = next.answer ?? true; tone = next.tone ?? false; bar.set(line); key.set(answer); pitch.set(tone); ex.clear(); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Cắt câu nói thành từng tiếng', engineer: 'Đặt ranh giới bằng tay', expert: 'Đặt ranh giới bằng tay' }, enter: () => show({ view: 'tay', cuts: [5, 12], answer: false }),
      text: { beginner: 'Đây là câu “Má tôi đi chợ mua cá”. Nói thì liền một mạch, không có dấu cách. Bấm lên làn sóng để đặt đủ năm nhát dao, rồi bật đáp án.', engineer: 'Âm lượng thấp không trùng với chỗ nối: trong “tôi” và “chợ” cũng có đoạn nhỏ tiếng. Cần đặc trưng tốt hơn biên độ.', expert: 'Biên độ là manh mối yếu. Các bộ cắt không cần nhãn đều dựa vào đặc trưng của mô hình tự học.' } },
    { title: { beginner: 'Máy so từng mẩu với nhau', engineer: 'Khối trên đường chéo là âm tiết', expert: 'Cấu trúc khối xuất hiện mà không cần nhãn' }, enter: () => show({ view: 'may' }),
      text: { beginner: 'Các mẩu trong cùng một tiếng thì giống nhau, nên mỗi tiếng hiện thành một khối vuông đậm. Chỗ hai khối chạm góc là chỗ cắt.', engineer: 'Trượt một nhân bàn cờ dọc đường chéo: trong khối trừ ngoài khối. Đỉnh nào vượt ngưỡng thì thành ranh giới.', expert: 'Cách này chỉ thấy chỗ đổi khác cục bộ. Quy hoạch động trên cả câu cho đường cắt tốt hơn khi có nhiễu.' } },
    { title: { beginner: 'Hạ vạch xuống thì cắt vụn', engineer: 'F1 nương tay với cắt thừa', expert: 'F1 nương tay với cắt thừa' }, enter: () => show({ view: 'diem', line: 0.2 }),
      text: { beginner: 'Vạch thấp nên máy cắt cả giữa tiếng: “m” rời khỏi “á”. Năm chỗ đúng vẫn trúng đủ, nên F1 còn khá cao. R-value thì tụt hẳn vì nó ghét cắt thừa. Kéo vạch lên 0,7 xem sót chỗ nào.', engineer: 'Recall bằng 1 kéo F1 lên dù thừa 80% ranh giới. R-value phạt thẳng độ cắt dư OS.', expert: 'Báo F1 một mình thì có thể ăn gian bằng cách cắt nhiều. Nên kèm OS và R-value.' } },
    { title: { beginner: 'Mỗi đoạn chỉ còn một số hiệu', engineer: 'Lượng tử hoá làm mất thanh điệu', expert: 'Nút thắt nằm sau khâu cắt' }, enter: () => show({ view: 'ma' }),
      text: { beginner: 'Cắt xong, máy thay mỗi đoạn bằng một số hiệu, như dán nhãn lên lọ gia vị. Nếu máy chỉ nghe âm mà không nghe giọng lên xuống thì sáu tiếng này dán chung một nhãn.', engineer: 'Vector liên tục của mô hình tự học vẫn còn thông tin thanh điệu. K-means gộp các vector ấy lại thì mất phần lớn.', expert: 'Đo trên tiếng Quan Thoại: tăng số cụm từ 1.000 lên 5.000 chỉ kéo F1 thanh điệu từ 0,80 lên 0,87.' } },
    { title: { beginner: 'Đo thật: cắt đúng hơn chưa chắc hiểu hơn', engineer: 'Bảng I và III của bài báo', expert: 'Ranh giới không phải nút thắt' }, enter: () => show({ view: 'that' }),
      text: { beginner: 'Ba cách cắt: tự mò, được người ta dạy, và cắt theo đáp án. Mỗi cách dạy ra một mô hình nghe. Rồi cả ba cùng làm ba bài kiểm tra.', engineer: 'Cùng đặc trưng WavLM tầng 22, cùng 10.000 cụm, cùng mô hình OPT-125M, chỉ khác chỗ cắt.', expert: 'Ranh giới lấy từ đáp án mà sWUGGY thấp nhất trong nhóm. Phần trần có lẽ do biểu diễn gộp, bộ lượng tử hoá hoặc mô hình.' } },
  ]);
});
