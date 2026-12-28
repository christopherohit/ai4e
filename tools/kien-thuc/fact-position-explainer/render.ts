import { explorer, num, pct, vn, type Block, type Cell, type MatrixBlock } from '../../_shared/o-ly/kit';
import { bars } from '../../_shared/o-ly/parts';
import { BY_PLACE, MOVED, SENTENCES, TAUGHT, covered, hookDays, hooks, mean, order, stick, total, type Way } from './model';

const THINGS = ['tên cô Lan', '1 nghề', '2 quê', '3 mèo', '4 leo núi'], FACTS = THINGS.slice(1);
const TALK = ['cái tên', 'câu 1 (nghề)', 'câu 2 (quê)', 'câu 3 (mèo)', 'câu 4 (leo núi)'];
const quote = (i: number) => (i ? `“${SENTENCES[i - 1]}”` : 'cái tên “cô Lan”');

explorer('fact-position-explainer', (ex) => {
  let way: Way = 'fixed', days = 8, real = false;
  const table = () => hooks(way, days), hiding = () => way === 'hide';
  const dayNames = () => Array.from({ length: days }, (_, d) => `ngày ${d + 1}`);
  const list = (ds: number[]) => ds.map((d) => d + 1).join(', ');
  const half = (n: number) => (n === 0 ? '0' : n <= 4 ? `1 − ${Array.from({ length: n }, () => '½').join(' × ')}` : `1 − ½<sup>${n}</sup>`);

  const read: MatrixBlock = {
    id: 'read', tone: 'q', small: true, hidden: () => real || hiding(), rows: dayNames, cols: () => ['đầu', '', '', 'cuối'], value: (d, p) => order(way, d)[p], text: (_, __, v) => String(v), shade: () => 0.12,
    toneOf: (_, p) => (p ? 'plain' : 'q'),
    title: { beginner: 'Mỗi ngày đọc theo thứ tự nào', engineer: 'Thứ tự câu ở từng epoch', expert: 'Thứ tự câu theo epoch' }, note: { beginner: 'số là câu thứ mấy', engineer: 'tên luôn đứng trước câu đầu', expert: 'tên đứng trước câu đầu' },
    where: (d, p) => `ngày ${d + 1}, chỗ thứ ${p + 1}`,
    trace: (d, p) => { const line = order(way, d); return { uses: p ? [['read', [[d, p - 1]]]] : [], calc: { beginner: `Ngày ${d + 1}, câu ${line[p]} đứng ${p ? `ngay sau câu ${line[p - 1]}` : 'đầu, ngay sau cái tên'}: ${quote(line[p])} Vậy có thêm một cái móc từ <b>${p ? `câu ${line[p - 1]}` : 'tên'}</b> sang <b>câu ${line[p]}</b>.`, engineer: `Epoch ${d + 1}: ${p ? `câu ${line[p - 1]}` : 'tên chủ thể'} là ngữ cảnh ngay trước câu ${line[p]}, nên lượt này tập cho liên kết ấy.` } }; },
  };
  const hide: MatrixBlock = {
    id: 'hide', tone: 'k', small: true, hidden: () => real || !hiding(), rows: dayNames, cols: () => ['tên', '1', '2', '3', '4'], value: (d, j) => (covered(d) === j ? 1 : 0), text: (_, __, v) => (v ? '?' : '·'),
    title: { beginner: 'Mỗi ngày che một món', engineer: 'Món bị che ở từng epoch', expert: 'Che trọn câu' }, note: { beginner: 'dấu ? là món phải điền lại', engineer: 'phần còn lại là ngữ cảnh', expert: 'phần còn lại là ngữ cảnh' },
    where: (d, j) => `ngày ${d + 1}, ${THINGS[j]}`,
    trace: (d, j) => ({ calc: covered(d) === j ? `Ngày ${d + 1} phải điền lại <b>${THINGS[j]}</b> từ bốn món còn thấy. Vậy cả bốn món cùng móc sang nó.` : `Ngày ${d + 1} món này để hở, dùng làm gợi ý để điền <b>${THINGS[covered(d)]}</b>.` }),
  };
  const sources = (i: number, j: number): [string, Cell[]][] => {
    const ds = hookDays(way, days, i, j);
    return hiding() ? [['hide', ds.map((d) => [d, j] as const)]] : [['read', ds.flatMap((d) => { const p = order(way, d).indexOf(j); return p ? [[d, p - 1], [d, p]] as Cell[] : [[d, 0]] as Cell[]; })]];
  };
  const hook: MatrixBlock = {
    id: 'hook', tone: 'w', hidden: () => real, rows: () => THINGS, cols: () => ['tên', '1', '2', '3', '4'], value: (i, j) => table()[i][j],
    title: { beginner: 'Đếm móc: từ hàng sang cột', engineer: 'Số lần i đứng ngay trước j', expert: 'Đếm liên kết i sang j' }, note: { beginner: 'nghĩ tới hàng thì nhớ ra cột', engineer: 'mỗi epoch thêm một', expert: 'cột nào cũng cộng lại như nhau' },
    where: (i, j) => `từ ${TALK[i]} sang ${TALK[j]}`,
    trace: (i, j) => { const ds = hookDays(way, days, i, j); return { uses: sources(i, j), calc: ds.length ? `${hiding() ? `Ngày ${list(ds)} phải điền <b>${TALK[j]}</b>, lúc ấy <b>${TALK[i]}</b> đang để hở.` : `Ngày ${list(ds)}: <b>${TALK[j]}</b> đứng ngay sau <b>${TALK[i]}</b>.`} Đếm được <mark>${ds.length}</mark> lần.` : i === j ? 'Không món nào cần tự móc vào chính nó.' : j === 0 && !hiding() ? 'Cái tên luôn đứng trước tiên, không câu nào từng dẫn tới nó. Cả cột này trống, nên hỏi ngược là tịt.' : `Chưa ngày nào <b>${TALK[j]}</b> đứng ngay sau <b>${TALK[i]}</b>, nên không có móc.` }; },
  };
  const answer = (id: string, tone: MatrixBlock['tone'], title: MatrixBlock['title'], note: MatrixBlock['note'], count: (i: number) => number, uses: (i: number) => Cell[], how: (i: number, n: number) => string): MatrixBlock => ({
    id, tone, title, note, from: ['hook'], hidden: () => real, rows: () => FACTS, cols: () => 1, value: (i) => stick(count(i)), text: (_, __, v) => pct(v), shade: (v) => v,
    trace: (i) => { const n = count(i); return { uses: [['hook', uses(i)]], calc: `${how(i, n)} <span class="eq">${half(n)}${n ? ` = <mark>${pct(stick(n), n > 5 ? 1 : 0)}</mark>` : ''}</span>` }; },
  });
  const ask = answer('ask', 'out', { beginner: 'Hỏi thẳng: cô Lan…?', engineer: 'Hỏi xuôi, chỉ cho tên', expert: 'Truy hồi từ tên' }, { beginner: 'chỉ có cái tên để nhớ', engineer: '1 − ½ mũ số móc', expert: 'gợi ý là chủ thể' }, (i) => table()[0][i + 1], (i) => [[0, i + 1]],
    (i, n) => (n ? `Có ${num('w', n)} cái móc đi thẳng từ tên sang câu ${i + 1}. Cơ hội nhớ ra:` : `Không có móc nào đi thẳng từ tên sang câu ${i + 1}. Cơ hội nhớ ra:`));
  const all = answer('all', 'v', { beginner: 'Được cả bài nhắc', engineer: 'Có các câu khác làm ngữ cảnh', expert: 'Truy hồi khi có ngữ cảnh' }, { beginner: 'nhìn cả bài, chỉ trống câu này', engineer: 'cộng cả cột', expert: 'kiến thức vẫn còn đủ' }, (i) => total(table(), i + 1), (i) => [0, 1, 2, 3, 4].filter((k) => table()[k][i + 1]).map((k) => [k, i + 1] as const),
    (i, n) => `Cộng mọi móc dẫn tới câu ${i + 1}: ${num('w', n)}. Học theo cách nào thì tổng này cũng thế, chỉ khác là móc nằm ở đâu.`);
  const back = answer('back', 'k', { beginner: 'Hỏi ngược: ai…?', engineer: 'Hỏi ngược, chỉ cho dữ kiện', expert: 'Chiều ngược' }, { beginner: 'từ câu, nhớ lại cái tên', engineer: 'cột “tên” của bảng đếm', expert: 'reversal curse' }, (i) => table()[i + 1][0], (i) => [[i + 1, 0]],
    (i, n) => (n ? `Từ câu ${i + 1} có ${num('w', n)} cái móc dẫn về tên.` : `Không cái móc nào dẫn từ câu ${i + 1} về tên.`));

  const shown = (block: Block): Block => ({ ...block, from: [], hidden: () => !real });
  const place = shown(bars('place', { beginner: 'Đáp án ở câu đầu, và ở các câu sau', engineer: 'Hỏi xuôi theo chỗ của đáp án', expert: 'Bảng 1, demasking' }, () => BY_PLACE.flatMap(([name, first, later]) => [
    { label: name, p: first / 100, text: `${vn(first)}%`, tone: 'q' as const }, { label: 'câu sau', p: later / 100, text: `${vn(later)}%`, tone: 'k' as const }]), { beginner: 'bốn mô hình, dạy bằng cách điền chữ bị che', engineer: 'demasking, bộ Wiki', expert: 'bộ Wiki' }));
  const moved = shown(bars('moved', { beginner: 'Xáo câu đúng một lần', engineer: 'Xáo một lần rồi giữ nguyên', expert: 'Hình 4' }, () => [
    { label: 'Câu sau, để yên', p: MOVED.up[0] / 100, tone: 'k' }, { label: 'dời lên đầu', p: MOVED.up[1] / 100, tone: 'q' }, { label: 'Câu đầu, để yên', p: MOVED.down[0] / 100, tone: 'q' }, { label: 'dời ra sau', p: MOVED.down[1] / 100, tone: 'k' }], { beginner: 'chỗ đứng đi đâu, trí nhớ theo đó', engineer: 'nhớ theo vị trí, không theo nội dung', expert: 'can thiệp nhân quả lên vị trí' }));
  const taught = shown(bars('taught', { beginner: 'Ba cách dạy', engineer: 'Trung bình bốn mô hình', expert: 'Bảng 2, trung bình bốn mô hình' }, () => [
    { label: 'Đọc từ trái sang', p: mean(TAUGHT.plain) / 100, text: `${vn(mean(TAUGHT.plain), 1)}%`, tone: 'k' }, { label: 'Điền chữ bị che', p: mean(TAUGHT.demask) / 100, text: `${vn(mean(TAUGHT.demask), 1)}%`, tone: 'out' }, { label: 'Xáo và che cả câu', p: mean(TAUGHT.anywhere) / 100, text: `${vn(mean(TAUGHT.anywhere), 0)}%`, tone: 'v', hit: true }], { beginner: 'trả lời đúng mấy phần câu hỏi', engineer: 'fine-tuning thường, demasking, ANYWHERE', expert: 'dòng đầu là số của nhóm khác công bố' }));

  ex.graph([read, hide, hook, ask, all, back, place, moved, taught], [['read', 'hide', 'place'], ['hook', 'moved'], ['ask', 'taught'], ['all'], ['back']]);
  const pick = ex.choice({ beginner: 'Cách học', engineer: 'Cách tạo mẫu', expert: 'Cách tạo mẫu' }, [['fixed', 'Đúng thứ tự'], ['once', 'Xáo một lần'], ['daily', 'Xáo mỗi ngày'], ['hide', 'Che rồi điền']], 'fixed', (x) => { way = x as Way; real = false; });
  const long = ex.slider({ beginner: 'Học mấy ngày', engineer: 'Số epoch', expert: 'Số epoch' }, { min: 4, max: 12, step: 1, value: 8 }, (v) => { days = v; real = false; });
  const hint = () => ex.idle(real
    ? { beginner: 'Mỗi thanh là phần trăm câu hỏi được trả lời đúng. Bấm “Cách học” ở trên để quay lại bảng đếm.', engineer: 'Mỗi thanh là tỉ lệ trả lời đúng, chấm bằng một LLM. Bấm “Cách tạo mẫu” để quay lại bảng đếm.' }
    : { beginner: 'Bấm vào một ô để xem nó được đếm từ đâu.', engineer: 'Chọn một ô để xem các epoch đã tạo ra nó.' });
  const go = (next: Way, n: number, measured = false) => () => { way = next; days = n; real = measured; pick.set(next); long.set(n); hint(); ex.refresh(); };

  ex.setSteps([
    { title: { beginner: 'Tám ngày, ngày nào cũng đọc y như nhau', engineer: 'Mỗi epoch cùng một thứ tự', expert: 'Dữ liệu cố định, liên kết cố định' }, enter: go('fixed', 8), focus: ['read', 'hook'], select: ['hook', 0, 1],
      text: { beginner: 'Tí học bốn câu về cô Lan. Đọc xong câu này thì tới câu kia, như móc toa tàu. Đếm lại: tên móc sang câu 1 tám lần, câu 1 sang câu 2 tám lần. Tên chưa từng móc thẳng sang câu 4.', engineer: 'Mục tiêu đoán token kế tiếp luyện liên kết từ ngữ cảnh ngay trước sang câu đang đọc. Thứ tự cố định thì chỉ có bốn liên kết được luyện.', expert: 'Mô hình đếm này bỏ qua mọi thứ trừ kề cận, vừa đủ để thấy vì sao vị trí quyết định gợi ý nào dùng được.' } },
    { title: { beginner: 'Hỏi thẳng thì tịt, được nhắc thì nhớ', engineer: 'Còn đó, mà không gọi ra được', expert: 'Hỏng ở truy cập, không ở lưu trữ' }, enter: go('fixed', 8), focus: ['hook', 'ask', 'all'], select: ['ask', 3, 0],
      text: { beginner: '“Cô Lan làm nghề gì?” Nhớ ngay. “Cô Lan thích gì?” Tịt! Nhưng đưa cho xem ba câu kia thì Tí đọc tiếp được liền. Tí không quên, chỉ là không biết gọi từ đâu.', engineer: 'Trong bài báo, mô hình nói đúng dữ kiện ở câu sau 96% số lần khi có các câu đứng trước, còn 60% khi chỉ có phần đầu của chính câu ấy.', expert: 'Tổng mỗi cột luôn bằng số epoch. Tín hiệu học không thiếu; nó bị gắn vào ngữ cảnh mà câu hỏi không cung cấp.' } },
    { title: { beginner: 'Mỗi ngày xáo một kiểu', engineer: 'Xáo lại thứ tự câu ở mỗi epoch', expert: 'Trải liên kết đều hơn, trả giá bằng epoch' }, enter: go('daily', 8), focus: ['read', 'hook', 'ask'], select: ['ask', 3, 0],
      text: { beginner: 'Xáo câu mỗi ngày thì câu nào cũng có hai ngày đứng đầu, ngay sau cái tên. Hai lần móc, mỗi lần một nửa cơ hội dính: nhớ được 75%. Thử “Xáo một lần” xem: câu nào lên đầu thì chỉ câu ấy được nhớ.', engineer: 'Hàng “tên” từ 8, 0, 0, 0 thành 2, 2, 2, 2. Xáo một lần rồi giữ nguyên chỉ đổi câu nào được ưu ái.', expert: 'Câu đầu tụt từ gần 100% xuống 75%. Muốn mọi câu cùng chắc thì phải học lâu hơn: kéo lên 12 epoch được 88%.' } },
    { title: { beginner: 'Hỏi ngược thì sao?', engineer: 'Che trọn câu để có chiều ngược', expert: 'Đảo chiều cần gợi ý từ mọi phía' }, enter: go('hide', 10), focus: ['hide', 'hook', 'back'], select: ['back', 3, 0],
      text: { beginner: '“Ai thích leo núi?” Đọc xáo mấy cũng tịt, vì cái tên luôn đứng trước. Cách chữa: mỗi ngày che một món rồi điền lại từ những món còn thấy. Có hôm che đúng cái tên, thế là có móc đi ngược.', engineer: 'Che trọn một câu, dùng phần còn lại làm ngữ cảnh. Cột “tên” từ toàn số 0 thành 2.', expert: 'Che vài token trong câu chỉ chữa được chiều ngược bên trong một câu. Qua ranh giới câu thì phải che cả câu.' } },
    { title: { beginner: 'Đo thật trên mô hình thật', engineer: 'Số đo trong bài báo', expert: 'Bằng chứng, và chỗ nó dừng lại' }, enter: go('daily', 8, true),
      text: { beginner: 'Bốn mô hình đều nhớ câu đầu tốt hơn hẳn. Dời một câu lên đầu thì nhớ tăng, dời câu đầu ra sau thì nhớ giảm. Dạy kiểu xáo và che cả câu thì đúng nhiều nhất.', engineer: 'Câu đầu 91 tới 100%, câu sau 53 tới 77%. ANYWHERE trung bình 87%, demasking 75%, đoán token kế tiếp 40,1%.', expert: 'Chỉ hai bộ dữ liệu nhỏ (94 và 100 tài liệu), chấm bằng một LLM. Dòng đọc thường là số nhóm khác công bố, không được huấn luyện lại.' } },
  ]);
});
