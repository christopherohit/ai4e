import { END, NgramModel, PROVERBS } from '../../../blog/src/lib/ngram';
import { explorer, h, pct, s, vn, type CustomBlock } from '../../_shared/o-ly/kit';

const SENTENCES = ['ăn quả nhớ kẻ trồng cây', 'có công mài sắt có ngày nên kim', 'kiến tha lâu cũng đầy tổ'];
explorer('teacher-forcing-explainer', (ex) => {
  const model = new NgramModel(PROVERBS);
  let text = SENTENCES[0], context = 2, at = 1, lane: 'teacher' | 'free' = 'teacher', shown = 99;
  const show = (word: string) => (word === END ? '(hết)' : word);
  const seen = (words: string[]) => words.map((w) => `“${show(w)}”`).join(' ');
  const run = () => {
    const truth = text.split(' ');
    const teacher = truth.map((word, i) => { if (!i) return null; const { guesses, used } = model.next(truth.slice(0, i), context); return { guess: guesses[0].word, top: guesses[0].p, p: guesses.find((g) => g.word === word)?.p ?? 0, used, guesses }; });
    const free: (typeof teacher)[number][] = [null], wrote = [truth[0]];
    for (let i = 1; i < truth.length; i++) { const { guesses, used } = model.next(wrote, context); const word = wrote.includes(END) ? END : guesses[0].word; wrote.push(word); free.push({ guess: word, top: guesses[0].p, p: guesses.find((g) => g.word === truth[i])?.p ?? 0, used, guesses }); }
    return { truth, teacher, free, wrote };
  };
  const board = h('div', { class: 'ex-plug tf' }), wires = s('svg', { class: 'tf-wires', 'aria-hidden': 'true' });
  const block: CustomBlock = {
    id: 'board', el: board, wide: true,
    render: () => {
      const { truth, teacher, free } = run();
      const pick = (l: typeof lane, i: number) => () => { lane = l; at = i; ex.refresh(); };
      const row = (name: string, note: string, l: typeof lane, cells: typeof teacher) => h('div', { class: `tf-row tf-${l}` }, h('p', { class: 'tf-name' }, h('b', {}, name), h('span', {}, note)), ...truth.map((word, i) => i === 0 ? h('span', { class: 'tf-cell is-given' }, word) : h('button', { type: 'button', class: `tf-cell ${cells[i]!.guess === word ? 'is-right' : 'is-wrong'}${lane === l && at === i ? ' is-look' : ''}${i > shown ? ' is-wait' : ''}`, 'data-i': i, onclick: pick(l, i), onpointerenter: pick(l, i) }, show(cells[i]!.guess))));
      board.style.setProperty('--n', String(truth.length));
      board.replaceChildren(wires,
        row('Tự viết', 'chữ mình vừa viết là đầu vào', 'free', free),
        h('div', { class: 'tf-row tf-truth' }, h('p', { class: 'tf-name' }, h('b', {}, 'Câu mẫu'), h('span', {}, 'đáp án của thầy')), ...truth.map((word) => h('span', { class: 'tf-cell' }, word))),
        row('Cầm tay viết', 'thầy đưa chữ đúng làm đầu vào', 'teacher', teacher));
      requestAnimationFrame(draw);
    },
  };
  const draw = () => {
    const box = board.getBoundingClientRect(), cells = (name: string) => [...board.querySelectorAll<HTMLElement>(`.tf-${name} .tf-cell`)].map((el) => { const r = el.getBoundingClientRect(); return { l: r.left - box.left, r: r.right - box.left, t: r.top - box.top, b: r.bottom - box.top, cx: (r.left + r.right) / 2 - box.left, cy: (r.top + r.bottom) / 2 - box.top }; });
    if (!box.width) return;
    const truth = cells('truth'), teacher = cells('teacher'), free = cells('free'), nodes: Node[] = [s('defs', {}, s('marker', { id: 'tf-tip', viewBox: '0 0 8 8', refX: 6.5, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto' }, s('path', { d: 'M1 1L7 4L1 7' })))];
    for (let i = 1; i < truth.length; i++) {
      if (i > shown) continue;
      const a = truth[i - 1], b = teacher[i], c = free[i - 1], d = free[i];
      nodes.push(s('path', { class: `tf-wire${lane === 'teacher' && at === i ? ' is-on' : ''}`, 'marker-end': 'url(#tf-tip)', d: `M${a.cx} ${a.b + 3}C${a.cx} ${(a.b + b.t) / 2 + 8} ${b.cx} ${(a.b + b.t) / 2 - 8} ${b.cx} ${b.t - 3}` }));
      nodes.push(s('path', { class: `tf-wire${lane === 'free' && at === i ? ' is-on' : ''}`, 'marker-end': 'url(#tf-tip)', d: `M${c.cx} ${c.t - 3}C${c.cx} ${c.t - 34} ${d.cx} ${d.t - 34} ${d.cx} ${d.t - 4}` }));
    }
    wires.replaceChildren(...nodes);
  };
  new ResizeObserver(draw).observe(board);
  const score = h('div', { class: 'ex-plug tf-score' });
  ex.graph([block, { id: 'score', el: score, from: [], render: () => { const { truth, teacher, free, wrote } = run(); const ok = (cells: typeof teacher) => cells.filter((c, i) => c && c.guess === truth[i]).length; const loss = teacher.slice(1).reduce((sum, c) => sum - Math.log(c!.p), 0) / (truth.length - 1); score.replaceChildren(h('p', { html: `Cầm tay: đúng <b>${ok(teacher)}/${truth.length - 1}</b> chữ, điểm phạt trung bình ${vn(loss)}` }), h('p', { html: `Tự viết: đúng <b>${ok(free)}/${truth.length - 1}</b> chữ. Câu viết ra: <b>${wrote.filter((w) => w !== END).join(' ')}</b>` })); } }], [['board', 'score']]);
  const explain = () => {
    const { truth, teacher, free } = run(), cell = (lane === 'teacher' ? teacher : free)[at];
    if (!cell) return ex.idle('');
    const options = cell.guesses.slice(0, 4).map((g) => `${show(g.word)} ${pct(g.p)}`).join(', ') + (cell.guesses.length > 4 ? '…' : ''), right = cell.guess === truth[at];
    ex.idle({
      beginner: `${lane === 'teacher' ? 'Thầy đưa cho máy' : 'Máy nhìn lại chữ mình vừa viết'}: ${seen(cell.used)}. Trong 82 câu đã đọc, chữ hay đứng sau đó: ${options}. Máy chọn <mark>${show(cell.guess)}</mark>, đáp án là “${truth[at]}”: ${right ? 'đúng' : 'sai'}.${lane === 'teacher' && !right ? ' Nhưng không sao, bước sau thầy lại đưa chữ đúng.' : ''}${lane === 'free' && !right ? ' Từ đây máy phải đi tiếp từ chữ sai này.' : ''}`,
      engineer: `Ngữ cảnh ${lane === 'teacher' ? 'thật' : 'tự sinh'}: ${seen(cell.used)}. Phân phối: ${options}. argmax = <mark>${show(cell.guess)}</mark>, P(đáp án) = ${pct(cell.p)}${lane === 'teacher' ? `, loss = −ln ${vn(cell.p)} = ${vn(-Math.log(cell.p))}` : ''}.`,
      expert: lane === 'teacher' ? `Loss ở vị trí này chỉ phụ thuộc tiền tố thật, nên mọi vị trí tính song song được. P(đáp án) = <mark>${pct(cell.p)}</mark>.` : `Tiền tố tự sinh: ${seen(cell.used)}. ${right ? 'Vẫn trùng câu mẫu.' : 'Đã rời câu mẫu, nhưng câu viết ra vẫn hợp lệ. So từng vị trí với đáp án ở đây là phép đo sai.'}`,
    });
  };
  ex.onRefresh(explain);
  const which = ex.choice('Câu mẫu', SENTENCES.map((t) => [t, t.split(' ').slice(0, 3).join(' ') + ' …'] as [string, string]), text, (v) => { text = v; at = 1; shown = 99; });
  const window_ = ex.choice<'1' | '2'>({ beginner: 'Máy nhìn lại', engineer: 'Ngữ cảnh', expert: 'Ngữ cảnh' }, [['1', '1 chữ'], ['2', '2 chữ']], '2', (v) => { context = Number(v); });
  const use = (l: typeof lane, i: number, limit = 99, n = 2) => { text = SENTENCES[0]; which.set(text); context = n; window_.set(String(n) as '1' | '2'); lane = l; at = i; shown = limit; ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Thầy cầm tay viết', engineer: 'Teacher forcing: đầu vào là chữ thật', expert: 'Huấn luyện trên tiền tố thật' }, text: { beginner: 'Hàng dưới: máy đoán chữ thứ hai là “cây”, sai rồi, phải là “quả”. Nhưng bước sau thầy vẫn đưa chữ “quả” cho máy, nên máy đoán tiếp được.', engineer: 'Tại mỗi vị trí, đầu vào là token đúng đã dịch phải một ô, bất kể mô hình vừa đoán gì. Sai ở vị trí 2 không ảnh hưởng vị trí 3.', expert: 'Cực đại hoá log-likelihood phân rã thành tổng các điều kiện trên tiền tố thật. Nhờ đó một lần truyền xuôi cho T gradient.' }, enter: () => use('teacher', 1) },
    { title: { beginner: 'Điểm nhìn rất đẹp', engineer: 'Độ chính xác khi được cầm tay', expert: 'Con số dễ bị đọc nhầm' }, text: { beginner: 'Có thầy cầm tay, máy đúng 4 trong 5 chữ. Trông như gần thuộc bài.', engineer: '4/5 vị trí đúng theo argmax. Đây là con số bạn thấy trong log huấn luyện.', expert: 'Đây là độ chính xác có điều kiện trên tiền tố hoàn hảo, một phân phối không bao giờ xảy ra lúc sinh văn bản.' }, enter: () => use('teacher', 3) },
    { title: { beginner: 'Buông tay ra', engineer: 'Sinh tự hồi quy: đầu vào là chữ tự viết', expert: 'Phân phối tiền tố đổi khi triển khai' }, text: { beginner: 'Hàng trên: không ai đưa chữ đúng nữa. Máy viết “cây”, rồi phải nhìn “ăn cây” để viết tiếp. Chữ sau là “nào”.', engineer: 'Bước t nhận đầu ra của bước t − 1. Phải chạy tuần tự, và mỗi lựa chọn sai đổi ngữ cảnh của mọi bước sau.', expert: 'Hiện tượng này gọi là exposure bias. Mô hình chưa từng được huấn luyện trên những tiền tố do chính nó viết ra.' }, enter: () => use('free', 2, 2) },
    { title: { beginner: 'Sai một chữ, sang câu khác', engineer: 'Lỗi đầu tiên đổi cả quỹ đạo', expert: 'Khác đáp án chưa chắc là sai' }, text: { beginner: 'Máy viết ra “ăn cây nào rào cây nấy”. Lạ chưa, đó là một câu tục ngữ khác, đọc vẫn đúng! Máy không bị hỏng, nó chỉ rẽ sang đường khác.', engineer: 'Cầm tay 4/5, tự viết 0/5 trên cùng một mô hình. Vì vậy phải đánh giá bằng văn bản sinh ra, không chỉ bằng loss.', expert: 'Đo bằng trùng khớp từng vị trí thì đây là thất bại, đo bằng tính hợp lệ thì hoàn hảo. Chọn sai thước đo còn hại hơn exposure bias.' }, enter: () => use('free', 5) },
    { title: { beginner: 'Nhớ ngắn quá thì sao?', engineer: 'Ngữ cảnh 1 chữ', expert: 'Mô hình yếu thì trôi nhanh hơn' }, text: { beginner: 'Cho máy chỉ nhìn lại một chữ. Sau “cây”, nó nghĩ câu đã hết. Nhìn xa hơn giúp máy đỡ lạc.', engineer: 'Với ngữ cảnh 1, “cây” hay đứng cuối câu nên máy dừng ngay. Bản thân mô hình tốt lên là cách giảm trôi hiệu quả nhất.', expert: 'Kết quả lặp lại nhiều lần trong thực nghiệm: mô hình mạnh hơn làm lỗi ít hơn mỗi bước, nên tác hại của exposure bias giảm theo quy mô.' }, enter: () => use('free', 2, 99, 1) },
  ]);
});
