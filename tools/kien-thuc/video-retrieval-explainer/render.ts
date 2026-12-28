import { explorer, h, num, pct, s, vn, type CustomBlock } from '../../_shared/o-ly/kit';
import { CLIPS, FILM, FRAMES, QUESTIONS, SCENE, SCENE_AT, WORDS, caught, luck, open, ranking, score, shock, shots, spacing } from './model';

const TONE: Record<string, string> = { '.': 'a', '#': 'b', '=': 'c', o: 'd' };
const photo = (text: string) => s('svg', { viewBox: '0 0 10 10', 'shape-rendering': 'crispEdges', 'aria-hidden': 'true' }, ...text.split('|').flatMap((row, y) => [...row].map((c, x) => s('rect', { x, y, width: 1.02, height: 1.02, class: `vr-${TONE[c]}` }))));
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;
const two = (word: string) => (word.includes(' ') ? word.replace(' ', '<br>') : word);

explorer('video-retrieval-explainer', (ex) => {
  let frames = 64, hide = SCENE_AT, q = QUESTIONS[0], k = 2, wide = false, strip = true;
  const thin = matchMedia('(max-width: 1000px)'), names = CLIPS.map((c) => c.name), lines = () => (thin.matches ? names : CLIPS.length), brief = ['xe', 'áo đỏ', 'tủ lạnh', 'sữa', 'mèo', 'chìa khoá', 'ra phố', 'cuối phim'];
  thin.addEventListener('change', () => ex.refresh());
  const chosen = () => open(q, k, wide), toy = () => strip;

  // Bước 1: dải phim. Bấm vào đâu là giấu cảnh ở đó.
  const W = thin.matches ? 520 : 1100, X = (t: number) => 10 + (t / FILM) * (W - 20), tape = s('svg', { viewBox: `0 0 ${W} 128`, role: 'img', 'aria-label': 'Dải phim 79 phút, vạch xanh là khung hình được xem' }) as SVGSVGElement;
  tape.addEventListener('click', (event) => { const box = tape.getBoundingClientRect(); hide = Math.max(0, Math.min(FILM - SCENE, ((event.clientX - box.left) / box.width * W - 10) / (W - 20) * FILM - SCENE / 2)); ex.refresh(); });
  const film: CustomBlock = {
    id: 'film', el: h('div', { class: 'vr-strip ex-plug' }, tape), wide: true, hidden: () => !strip, title: { beginner: 'Phim dài 79 phút', engineer: 'Lấy mẫu đều trên 79 phút' }, note: { beginner: 'vạch xanh là khung được xem, vệt cam là cảnh cần tìm. Bấm vào phim để giấu cảnh chỗ khác.', engineer: 'vệt cam: chứng cứ dài 26 giây, bấm để dời' },
    render: () => {
      const hit = (t: number) => t >= hide && t <= hide + SCENE;
      tape.replaceChildren(s('rect', { class: 'vr-film', x: 10, y: 34, width: W - 20, height: 58 }),
        ...shots(frames).map((t) => s('line', { class: `vr-shot${hit(t) ? ' is-hit' : ''}`, style: hit(t) ? '' : `stroke-width:${Math.min(2.2, W / frames / 2.2).toFixed(2)}`, x1: X(t), x2: X(t), y1: hit(t) ? 28 : 40, y2: hit(t) ? 98 : 86 })),
        s('rect', { class: 'vr-scene', x: X(hide) - 1.5, y: 28, width: (SCENE / FILM) * (W - 20) + 3, height: 70 }),
        s('text', { x: Math.min(W - 130, Math.max(130, X(hide))), y: 18, 'text-anchor': 'middle' }, `cảnh 26 giây, từ phút ${clock(hide)}`),
        ...[0, 20, 40, 60, 79].map((m) => s('text', { x: X(m * 60), y: 120, 'text-anchor': m === 0 ? 'start' : m === 79 ? 'end' : 'middle' }, `phút ${m}`)));
    },
  };

  const list = h('div', { class: 'vr-list ex-plug' }), rows = CLIPS.map((c) => { const row = h('div', { class: 'vr-clip' }, photo(c.picture), h('span', {}, c.name)); list.append(row); return row; });
  const clips: CustomBlock = { id: 'clips', el: list, hidden: toy, title: { beginner: 'Tám đoạn phim', engineer: 'Tám đoạn, mỗi đoạn 16 khung' }, note: { beginner: 'viền xanh lá là đoạn được mở lại', engineer: 'viền: đoạn được chọn' }, render: () => rows.forEach((row, i) => row.classList.toggle('is-open', chosen().includes(i))) };

  const reel = h('div', { class: 'vr-open ex-plug' });
  const answer: CustomBlock = {
    id: 'open', el: reel, hidden: toy, from: ['shock'], title: { beginner: 'Mở lại và trả lời', engineer: 'Khung gốc đưa vào mô hình' }, note: { beginner: 'mỗi ô là một khung hình thật', engineer: 'xếp theo thời gian' },
    render: () => {
      const list = chosen(), ok = list.includes(q.answer);
      reel.replaceChildren(h('div', { class: 'vr-reel' }, ...list.map((i) => h('div', {}, h('small', {}, CLIPS[i].name), h('span', {}, ...Array.from({ length: FRAMES }, () => h('i')))))),
        h('p', {}, `Đọc ${list.length * FRAMES}/${CLIPS.length * FRAMES} khung.`),
        h('p', { html: ok ? `<b class="ok">Trả lời được:</b> ${q.reply}` : `<b class="bad">Trả lời sai.</b> Cảnh cần xem nằm ở đoạn “${CLIPS[q.answer].name}”, không được mở.` }));
    },
  };

  ex.graph([
    film, clips,
    { id: 'memory', tone: 'q', hidden: toy, title: { beginner: 'Sổ nhớ: mỗi đoạn 16 điểm', engineer: 'Trí nhớ cục bộ (đồ chơi)' }, note: { beginner: 'thấy nhiều thì được nhiều điểm', engineer: 'p(từ | đoạn) = điểm / 16' }, rows: () => (thin.matches ? brief : CLIPS.length), cols: () => WORDS.map(two), value: (i, w) => CLIPS[i].memory[w], shade: (v) => v / 10, toneOf: (_, w) => (q.words.includes(w) ? 'w' : 'q'), where: (i, w) => `${names[i]}, ${WORDS[w]}`,
      trace: (i, w) => ({ calc: { beginner: `Trong đoạn “${names[i]}”, sổ dành <mark>${CLIPS[i].memory[w]}</mark> trên 16 điểm cho “${WORDS[w]}”. ${CLIPS[i].memory[w] === 1 ? 'Gần như không thấy.' : CLIPS[i].memory[w] >= 4 ? 'Thấy rõ.' : 'Có thoáng qua.'}`, engineer: `p(${WORDS[w]} | đoạn ${i + 1}) = ${CLIPS[i].memory[w]}/16 = <mark>${vn(CLIPS[i].memory[w] / 16, 3)}</mark>`, expert: 'Máy thật không có bảng đếm này. Mỗi đoạn được nén thành một trạng thái, rồi giải mã ra bản vá LoRA cho mô hình ngôn ngữ.' } }) },
    { id: 'shock', tone: 'k', hidden: toy, title: { beginner: 'Câu hỏi lạ tai cỡ nào?', engineer: '−log₂ p và trung bình' }, note: { beginner: 'càng nhỏ càng quen', engineer: 'NLL của câu hỏi, bit' }, rows: lines, cols: () => [...q.words.map((w) => two(WORDS[w])), 'trung<br>bình'], value: (i, c) => (c < q.words.length ? shock(i, q.words[c]) : score(i, q)), digits: 1, toneOf: (_, c) => (c < q.words.length ? 'k' : 'out'), shade: (v) => Math.max(0, (4.4 - v) / 4), where: (i, c) => `${names[i]}, ${c < q.words.length ? WORDS[q.words[c]] : 'trung bình'}`,
      trace: (i, c) => {
        if (c < q.words.length) { const w = q.words[c], m = CLIPS[i].memory[w], v = shock(i, w); return { uses: [['memory', [[i, w]]]], calc: { beginner: `“${WORDS[w]}” có ${num('w', m)} trên 16 điểm. Chia đôi 16 mấy lần thì còn ${m}? <mark>${vn(v)}</mark> lần. Đó là độ lạ.`, engineer: `−log₂(${m}/16) = <mark>${vn(v)}</mark> bit` } }; }
        const place = ranking(q).indexOf(i) + 1, parts = q.words.map((w) => num('k', shock(i, w))).join(' + ');
        return { uses: [['shock', q.words.map((_, j) => [i, j] as const)]], calc: { beginner: `<span class="eq">(${parts}) ÷ ${q.words.length} = <mark>${vn(score(i, q), 1)}</mark></span>. ${place === 1 ? 'Nhỏ nhất: vừa xem đoạn này xong thì câu hỏi nghe quen nhất.' : `Đứng thứ ${place} trong tám đoạn.`}`, engineer: `NLL trung bình <span class="eq">= <mark>${vn(score(i, q), 1)}</mark></span>, hạng ${place}/8`, expert: `Hạng ${place}/8. Điểm này đo câu hỏi, không đo câu trả lời: đoạn chứa đáp án mà không chứa từ của câu hỏi sẽ bị xếp cuối.` } };
      } },
    answer,
  ], [['film'], ['clips'], ['memory'], ['shock'], ['open']], 'end');

  const ask = h('p', { class: 'vr-ask' }); ex.stage.after(ask);
  const tell = () => {
    ask.innerHTML = strip ? `Xem <b class="t-q">${frames}</b> khung thì cứ <b>${vn(spacing(frames), 0)}</b> giây mới có một khung. Lần này ${caught(frames, hide) ? `<b class="t-v">trúng ${caught(frames, hide)} khung</b>` : '<b class="t-k">trượt</b>'}. Giấu cảnh ở 100 chỗ khác nhau thì trúng khoảng <b>${vn(luck(frames) * 100, 0)}</b> chỗ.` : `Câu hỏi: <b>${q.text}</b>`;
    if (strip) { ex.clear(); ex.idle({ beginner: `Cảnh dài ${SCENE} giây, hai khung cách nhau ${vn(spacing(frames), 0)} giây: <span class="eq">${SCENE} ÷ ${vn(spacing(frames), 0)} = <mark>${pct(luck(frames))}</mark></span>`, engineer: `P(trúng) = min(1, L·N/T) = <span class="eq">${SCENE} × ${frames} / ${vn(FILM)} = <mark>${pct(luck(frames), 1)}</mark></span>; ${frames} khung × 576 token = ${vn(frames * 576)} token`, expert: `Chi phí tăng thẳng theo số khung (${vn(frames * 576)} token), còn xác suất trúng chỉ là <mark>${pct(luck(frames), 1)}</mark>. Với chứng cứ ngắn, thêm khung là cách mua thông tin đắt nhất.` }); }
  };
  ex.onRefresh(tell); document.addEventListener('modechange', tell);
  const last = () => ex.controls.lastElementChild as HTMLElement;
  const many = ex.slider({ beginner: 'Số khung được xem', engineer: 'Số khung N' }, { min: 3, max: 8, step: 1, value: 6, format: (v) => String(2 ** v) }, (v) => { frames = 2 ** v; }), manyEl = last();
  const which = ex.choice('Hỏi', QUESTIONS.map((x) => [x.key, x.short] as [string, string]), q.key, (v) => { q = QUESTIONS.find((x) => x.key === v)!; ex.clear(); }), whichEl = last();
  const amount = ex.slider({ beginner: 'Mở lại', engineer: 'Số đoạn K' }, { min: 1, max: 4, step: 1, value: k, format: (v) => `${v} đoạn` }, (v) => { k = v; }), amountEl = last();
  const beside = ex.toggle({ beginner: 'Mở cả đoạn ngay trước và sau', engineer: 'Mở rộng ±1 đoạn' }, false, (on) => { wide = on; }), besideEl = last();
  const use = (onStrip: boolean, key = 'khoa', count = 2, near = false) => {
    strip = onStrip; q = QUESTIONS.find((x) => x.key === key)!; k = count; wide = near; frames = 64; hide = SCENE_AT;
    many.set(6); which.set(key); amount.set(count); beside.set(near); manyEl.hidden = !onStrip; whichEl.hidden = amountEl.hidden = besideEl.hidden = onStrip; ex.refresh();
  };
  ex.setSteps([
    { title: { beginner: 'Xem cách quãng thì dễ hụt', engineer: 'Lấy mẫu đều', expert: 'Trả tiền theo độ dài, không theo chứng cứ' }, enter: () => use(true),
      text: { beginner: 'Phim 79 phút, cảnh cần tìm dài 26 giây. Xem 64 khung thì may mà trúng một khung. Kéo lên 128 khung, tốn gấp đôi, lại trượt! Bấm vào phim để giấu cảnh chỗ khác.', engineer: 'Khoảng cách hai khung là T/N. Chứng cứ ngắn hơn khoảng ấy thì trúng hay trượt chỉ là chuyện pha của lưới lấy mẫu.', expert: 'Cùng một video, N = 64 trúng và N = 128 trượt. Điểm số của lấy mẫu đều trên câu hỏi hẹp vì thế rất nhiễu giữa các cấu hình.' } },
    { title: { beginner: 'Xem một lần, ghi sổ từng đoạn', engineer: 'Trí nhớ độc lập với câu hỏi', expert: 'Chỉ mục viết trước khi biết câu hỏi' }, focus: ['clips', 'memory'], enter: () => use(false), select: ['memory', 5, 6],
      text: { beginner: 'Chia phim thành từng đoạn 16 khung. Xem xong mỗi đoạn, máy ghi một dòng: thấy nhiều thứ gì thì cho thứ ấy nhiều điểm. Lúc này chưa ai hỏi gì cả.', engineer: 'FastLVU chạy một siêu mạng hồi quy qua các đoạn, mỗi đoạn một trạng thái cục bộ, thêm một trạng thái chung lấy từ bản xem lướt cả phim.', expert: 'Vì viết trước câu hỏi nên dùng lại được cho mọi câu hỏi. Cũng vì thế, điều gì bị bỏ qua lúc viết thì không câu hỏi nào cứu được.' } },
    { title: { beginner: 'Đọc câu hỏi, xem có lạ tai không', engineer: 'Xếp hạng bằng NLL của câu hỏi', expert: 'Dùng độ hợp lý thay cho cosine' }, focus: ['memory', 'shock'], enter: () => use(false), select: ['shock', 5, 2],
      text: { beginner: 'Vừa xem cảnh có chìa khoá, nghe ai hỏi “chìa khoá” thì thấy quen. Vừa xem cảnh đi bộ thì thấy lạ. Đoạn nào làm câu hỏi quen nhất là đoạn đáng mở lại.', engineer: 'Điểm của đoạn là trung bình −log p của các từ trong câu hỏi, khi mô hình đã mang trí nhớ của đoạn. Thấp là liên quan.', expert: 'Lúc chấm điểm, mô hình chỉ đọc chữ; thông tin hình nằm trong tham số vừa sinh ra. Nhờ vậy chấm trăm đoạn vẫn rẻ.' } },
    { title: { beginner: 'Chỉ mở lại vài đoạn', engineer: 'Lấy K đoạn, đưa khung gốc vào', expert: 'Nhớ thì mờ, xem lại thì nét' }, focus: ['clips', 'shock', 'open'], enter: () => use(false), select: ['shock', 5, 2],
      text: { beginner: 'Mở lại hai đoạn quen nhất và xem thật kỹ. Giờ đổi sang câu “con mèo đâu?”: sổ không phải viết lại, chỉ tính lại cột độ lạ.', engineer: 'FastLVU lấy 4 đoạn, tức 64 khung gốc, xếp theo thời gian rồi đưa cho mô hình ban đầu trả lời. Trí nhớ chỉ dùng để chọn.', expert: 'Tách bộ chọn khỏi bộ trả lời giúp mô hình gốc giữ nguyên năng lực. Giá phải trả: chọn trượt thì bộ trả lời không hề biết.' } },
    { title: { beginner: 'Câu hỏi bắc cầu', engineer: 'Truy hồi một bước thua câu hỏi hai bước', expert: 'Giống câu hỏi không có nghĩa là chứa câu trả lời' }, enter: () => use(false, 'cau', 2), select: ['shock', 3, 2],
      text: { beginner: 'Câu hỏi nhắc áo đỏ và tủ lạnh. Cảnh trả lời thì chỉ có hộp sữa trên bàn, nên bị xếp gần chót. Bật ô “Mở cả đoạn ngay trước và sau” để cứu.', engineer: 'Đoạn chứa đáp án có NLL 4,0, hạng 6/8. Tăng K tới 4 vẫn trượt. Mở rộng ±1 đoạn, hoặc truy hồi lần hai bằng từ “sữa”, thì trúng.', expert: 'Mở rộng lân cận chỉ cứu khi hai sự kiện ở gần nhau. Cách nhau nửa giờ thì phải truy hồi nhiều vòng, mỗi vòng viết lại câu hỏi.' } },
  ]);
});
