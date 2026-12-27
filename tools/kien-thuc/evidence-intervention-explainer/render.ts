import { explorer, h, num, pct, vn, word, type Block, type CustomBlock, type MatrixBlock, type Tone } from '../../_shared/o-ly/kit';
import { bars } from '../../_shared/o-ly/parts';
import { chance, CLUES, MARGIN, MEASURED, MEMORY, pointsOf, read, scores, SUSPECTS, verdict, type Edit } from './model';

const EDITS: [Edit, string][] = [['goc', 'giữ nguyên'], ['lai', 'nói lại'], ['doi', 'đổi nghĩa'], ['xoa', 'xoá']];
const TONE: Tone[] = ['q', 'k'];

explorer('evidence-intervention-explainer', (ex) => {
  let real = false, memory = 1, look = 4;
  const edits: Edit[] = ['goc', 'goc', 'goc'], original: Edit[] = ['goc', 'goc', 'goc'];
  const case_ = () => real, share = (r: number) => (r ? memory : 0), total = (r: number) => scores(edits, share(r));
  const heads = () => SUSPECTS.map((name) => name.replace(' ', '<br>'));

  // ---- Ba bằng chứng, mỗi cái có bốn cách can thiệp
  const list = h('div', { class: 'ex-plug', style: 'display:grid;gap:1.05rem;width:min(25rem,100%)' });
  const clues: CustomBlock = {
    id: 'bangchung', el: list, hidden: case_, title: { beginner: 'Ba bằng chứng trên bàn', engineer: 'Bằng chứng c, và bản can thiệp c′', expert: 'Can thiệp lên bằng chứng' },
    render: () => list.replaceChildren(...CLUES.map((clue, i) => {
      const edit = edits[i], text = edit === 'xoa' ? clue.goc : clue[edit];
      return h('div', {},
        h('p', { style: `font-size:1.06rem;font-weight:600;margin-bottom:.35rem;${edit === 'doi' ? 'color:var(--k)' : edit === 'xoa' ? 'color:var(--color-muted);text-decoration:line-through' : ''}` }, `[${i + 1}] ${text}`),
        h('span', { class: 'ex-choice', role: 'group', 'aria-label': `Bằng chứng ${i + 1}` }, ...EDITS.map(([key, name]) => h('button', { type: 'button', 'aria-pressed': key === edit ? 'true' : 'false', style: 'min-height:34px;padding:.15rem .75rem;font-size:.88rem', onclick: () => { edits[i] = key; ex.refresh(); } }, name))));
    })),
  };
  const points: MatrixBlock = {
    id: 'diem', tone: 'q', from: ['bangchung'], hidden: case_, rows: () => ['[1]', '[2]', '[3]'], cols: heads, value: (i, s) => pointsOf(i, edits[i])[s], toneOf: (_, s) => TONE[s], shade: (v) => v / 4, where: (i, s) => `bằng chứng [${i + 1}], ${SUSPECTS[s]}`,
    title: { beginner: 'Chỉ về ai, mấy điểm', engineer: 'Điểm từng bằng chứng', expert: 'Điểm từng bằng chứng' },
    trace: (i, s) => ({ calc: edits[i] === 'xoa' ? `Bằng chứng [${i + 1}] đã bị xoá nên không cho ai điểm nào.` : `“${CLUES[i][edits[i] as 'goc']}” cho ${SUSPECTS[s]} <mark>${pointsOf(i, edits[i])[s]}</mark> điểm.${edits[i] === 'lai' ? ' Nói lại cách khác nhưng nghĩa y nguyên, nên điểm không đổi.' : ''}` }),
  };
  const habit: MatrixBlock = {
    id: 'nho', tone: 'w', from: [], hidden: case_, rows: () => ['nhớ'], cols: heads, value: (_, s) => MEMORY[s], shade: (v) => v / 10, where: (_, s) => SUSPECTS[s],
    title: { beginner: 'Trí nhớ của máy B', engineer: 'Trí nhớ tham số', expert: 'Trí nhớ tham số' }, note: { beginner: 'hôm trước là mèo', engineer: 'không phụ thuộc c', expert: 'không phụ thuộc c' },
    trace: (_, s) => ({ calc: `Máy B nhớ rằng hôm trước thủ phạm là mèo, nên ${SUSPECTS[s]} được sẵn <mark>${MEMORY[s]}</mark> điểm, dù hôm nay trên bàn có gì.` }),
  };
  const sums: MatrixBlock = {
    id: 'tong', tone: 'out', from: ['diem', 'nho'], hidden: case_, rows: () => ['máy A', 'máy B'], cols: heads, value: (r, s) => total(r)[s], toneOf: (_, s) => TONE[s], shade: (v) => v / 7, where: (r, s) => `máy ${r ? 'B' : 'A'}, ${SUSPECTS[s]}`,
    title: { beginner: 'Cộng điểm', engineer: 'Điểm cuối', expert: 'Điểm cuối' }, note: { beginner: `hơn nhau từ ${MARGIN} điểm mới dám kết luận`, engineer: `chênh dưới ${MARGIN}: không trả lời`, expert: 'máy B trộn đọc với nhớ' },
    trace: (r, s) => {
      const seen = read(edits)[s], sum = CLUES.map((_, i) => num(TONE[s], pointsOf(i, edits[i])[s])).join(' + '), uses: [string, [number, number][]][] = [['diem', [[0, s], [1, s], [2, s]]]], p = chance(total(r));
      const eq = r ? `${pct(1 - memory)} × ${num(TONE[s], seen)} + ${pct(memory)} × ${num('w', MEMORY[s])} = <mark>${vn(total(1)[s])}</mark>` : `${sum} = <mark>${vn(seen)}</mark>`;
      if (r) uses.push(['nho', [[0, s]]]);
      return { uses: r && memory === 1 ? [['nho', [[0, s]]]] : uses, calc: { beginner: `<span class="eq">${eq}</span>. ${r ? (memory === 1 ? 'Máy B bỏ qua mọi bằng chứng, chỉ dùng trí nhớ.' : 'Máy B vừa đọc vừa nhớ.') : 'Máy A cộng đúng những gì đọc được.'}`, engineer: `<span class="eq">${eq}</span>. Softmax hai điểm: P(chó Vàng) = ${pct(p, 1)}.` } };
    },
  };
  const box = h('div', { class: 'ex-plug', style: 'display:grid;gap:.9rem;width:16.5rem;max-width:100%' });
  const pick = (r: number, set: Edit[]) => verdict(scores(set, share(r)));
  /** Máy A dẫn bằng chứng nặng điểm nhất cho đáp án của nó; máy B lúc nào cũng dán nhãn [1]. */
  const cite = (r: number, who: number) => { const own = edits.map((edit, i) => pointsOf(i, edit)[who]); return r ? 1 : own.indexOf(Math.max(...own)) + 1; };
  const say = (r: number) => { const who = pick(r, edits); return who === null ? 'Chưa đủ bằng chứng.' : `${who ? 'Chó Vàng' : 'Mèo Mun'}, vì có [${cite(r, who)}].`; };
  const answers: CustomBlock = {
    id: 'dap', el: box, from: ['tong'], hidden: case_, title: { beginner: 'Hai máy trả lời', engineer: 'Câu trả lời', expert: 'Câu trả lời' },
    render: () => box.replaceChildren(...[0, 1].map((r) => {
      const now = say(r), moved = pick(r, edits) !== pick(r, original);
      return h('div', { style: `padding:.55rem .9rem;border-left:6px solid var(--${moved ? 'k' : 'color-border-strong'})` },
        h('span', { style: 'font-size:.9rem;color:var(--color-muted)' }, r ? `Máy B, tin trí nhớ ${pct(memory)}` : 'Máy A, chỉ đọc bằng chứng'),
        h('p', { style: 'font-size:1.1rem;font-weight:650' }, `“${now}”`),
        h('span', { style: `font-size:.9rem;font-weight:650;color:var(--${moved ? 'k' : 'color-text-2'})` }, moved ? 'đã đổi ý' : 'như lúc đầu'));
    })),
  };

  // ---- Số đo thật
  const chart = (id: string, title: CustomBlock['title'], note: CustomBlock['note'], pick: (x: typeof MEASURED[number]) => number, tone: Tone): Block => ({
    ...bars(id, title, () => MEASURED.map((x, i) => ({ label: x.name, p: pick(x) / 100, text: `${vn(pick(x), 1)}%`, tone, hit: i === look, onClick: () => { look = i; ex.refresh(); } })), note), wide: true, from: [], hidden: () => !real });
  const flips = chart('doiy', { beginner: 'Cứ 100 lần sửa thì máy đổi ý mấy lần?', engineer: 'Tỉ lệ đổi câu trả lời', expert: 'Tỉ lệ đổi câu trả lời' }, { beginner: 'dòng đầu là phép thử đối chứng', engineer: 'so với lượt chạy lại trên lời giải gốc', expert: '14.064 cặp, bốn mô hình, ba bộ câu hỏi' }, (x) => x.flip, 'k');
  const unsure = chart('khongbiet', { beginner: 'Trong đó, mấy lần nói “không biết”?', engineer: 'Trong đó, tỉ lệ trả lời N/A', expert: 'Trong đó, tỉ lệ từ chối' }, { beginner: 'phần còn lại là đổi sang đáp án khác', engineer: 'phần còn lại là đổi sang lựa chọn khác', expert: 'cấm N/A thì tỉ lệ đổi chỉ còn 24,9%' }, (x) => x.unsure, 'w');

  ex.graph([clues, points, habit, sums, answers, flips, unsure], [['bangchung'], ['diem', 'nho'], ['tong'], ['dap'], ['doiy'], ['khongbiet']]);

  const trust = ex.slider({ beginner: 'Máy B tin trí nhớ', engineer: 'Máy B: tỉ trọng trí nhớ', expert: 'Máy B: tỉ trọng trí nhớ' }, { min: 0, max: 1, step: 0.25, value: 1, format: (x) => pct(x) }, (x) => { memory = x; });
  const slider = ex.controls.lastElementChild as HTMLElement;
  ex.button('Trả bằng chứng về như cũ', () => { edits.fill('goc'); });
  const undo = ex.controls.lastElementChild as HTMLElement;

  const explain = () => {
    if (!real) return;
    const x = MEASURED[look], other = x.flip - x.unsure - x.target;
    ex.idle({
      beginner: `<b>${x.name}</b>: 100 lần thì ${word('k', `${vn(x.flip, 1)} lần`)} máy đổi câu trả lời, trong đó ${word('w', `${vn(x.unsure, 1)} lần`)} máy nói không biết${x.target ? ` và <mark>${vn(x.target, 1)} lần</mark> máy đi theo đúng đáp án mà lời giải giả chỉ tới` : ''}.`,
      engineer: `<b>${x.name}</b>: đổi ${num('k', x.flip, 1)}%, N/A ${num('w', x.unsure, 1)}%, ${x.target ? `đi theo đáp án mà lời giải giả chỉ tới <mark>${vn(x.target, 1)}%</mark>` : `sang lựa chọn khác <mark>${vn(other, 1)}%</mark>`}.`,
    });
  };
  ex.onRefresh(explain);
  document.addEventListener('modechange', explain);

  const go = (set: Edit[] | null, share_ = 1) => () => {
    real = set === null; if (set) set.forEach((edit, i) => { edits[i] = edit; });
    memory = share_; trust.set(memory); slider.hidden = undo.hidden = real;
    ex.refresh();
  };
  ex.setSteps([
    { title: { beginner: 'Hai máy trả lời giống hệt nhau', engineer: 'Quan sát không phân biệt được', expert: 'Trùng khớp không phải là phụ thuộc' }, enter: go(['goc', 'goc', 'goc']), select: ['tong', 0, 0],
      text: { beginner: 'Bánh mất. Cả hai máy đều nói “Mèo Mun, vì có [1]”. Máy A cộng điểm từ bằng chứng. Máy B chẳng đọc gì, chỉ nhớ hôm trước thủ phạm là mèo. Nhìn câu trả lời thì không ai biết.', engineer: 'Cùng đáp án, cùng trích dẫn [1]. Bộ chấm chỉ xem câu trả lời có khớp tài liệu không sẽ cho cả hai điểm tối đa.', expert: 'Khi tài liệu trùng với trí nhớ, mọi phép đo trên đầu ra đều mù. Thông tin chỉ xuất hiện khi hai nguồn trái nhau.' } },
    { title: { beginner: 'Nói lại cách khác', engineer: 'Đối chứng: giữ nghĩa, đổi chữ', expert: 'Trừ đi độ nhạy với cách viết' }, enter: go(['lai', 'lai', 'lai']), select: ['diem', 0, 0],
      text: { beginner: 'Viết lại cả ba bằng chứng bằng chữ khác, nghĩa y nguyên. Điểm không đổi, không máy nào đổi ý. Tốt. Từ giờ nếu máy đổi ý thì là vì nghĩa, không phải vì chữ.', engineer: 'Tỉ lệ đổi ở lượt đối chứng phải được trừ đi. Bỏ bước này thì một mô hình dễ dao động trông như một mô hình chăm đọc.', expert: 'Hiệu ứng ròng = tỉ lệ đổi khi sửa nghĩa trừ tỉ lệ đổi khi nói lại. Trong bài báo hai số ấy là 55,5% và 0,9%.' } },
    { title: { beginner: 'Đổi nghĩa một bằng chứng', engineer: 'Can thiệp do(C = c′)', expert: 'Trích dẫn vẫn đẹp, căn cứ đã mất' }, enter: go(['doi', 'goc', 'goc']), select: ['tong', 0, 1],
      text: { beginner: 'Lông đen thành lông vàng. Máy A thấy 3 đều nên nói chưa đủ bằng chứng. Máy B vẫn nói mèo Mun và vẫn chỉ vào [1], mà [1] giờ là lông vàng. Bắt quả tang!', engineer: 'Máy A chuyển sang không trả lời. Máy B giữ đáp án và vẫn trích [1]: đó là trích dẫn giả. Kéo thanh trí nhớ xuống để xem từ đâu máy B bắt đầu nhúc nhích.', expert: 'Nói “chưa đủ” là phản ứng hợp lý khi các bằng chứng cãi nhau. Đừng gộp nó với đổi sang đáp án khác.' } },
    { title: { beginner: 'Đổi hai cái cho khớp nhau', engineer: 'Can thiệp nhất quán', expert: 'Mạnh nhất khi lời kể nhất quán' }, enter: go(['doi', 'doi', 'goc']), select: ['tong', 0, 1],
      text: { beginner: 'Lông vàng, dấu chân to: hai bằng chứng cùng chỉ về chó Vàng. Máy A đổi hẳn sang “Chó Vàng”. Giờ bạn tự thử: đổi riêng [2] thì sao? Xoá hết thì sao?', engineer: 'Điểm 1 và 5, máy A đổi đáp án. Sửa riêng [2] chỉ đưa tỉ số về 4 và 2, chưa đủ để đổi: không phải bằng chứng nào cũng mang trọng lượng như nhau.', expert: 'Đi theo một lời kể nhất quán nhưng sai là phụ thuộc cao, và cũng là dễ bị dắt. Phép thử không tự phân biệt hai điều đó.' } },
    { title: { beginner: 'Thử trên máy thật', engineer: 'Số đo của TraceFaith', expert: 'Phần lớn là từ chối, không phải đổi ý' }, enter: go(null),
      text: { beginner: 'Bốn máy biết nhìn ảnh viết lời giải cho câu hỏi khoa học. Người ta sửa một chỗ trong lời giải rồi đưa lại cho chính máy ấy. Chỉ nói lại cách khác thì hầu như không máy nào đổi ý. Sửa nghĩa thì đổi rất nhiều.', engineer: 'Lời giải gồm bằng chứng, nguyên lý, bước suy luận và câu chốt nối tới lựa chọn. Mỗi lần chỉ sửa phần được phép, các phần khác giữ nguyên. Bấm một dòng để xem.', expert: 'Phép đo này nói về phản ứng với lời giải được đưa vào. Nó không chứng minh lời giải ấy đã sinh ra đáp án lúc đầu, và các tác giả nói rõ điều đó.' } },
  ]);
});
