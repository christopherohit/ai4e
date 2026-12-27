import { explorer, mode, num, pct, vn, word, type Cell } from '../../_shared/o-ly/kit';
import { bars } from '../../_shared/o-ly/parts';
import { KNOWN, OTHER, REAL, START, befores, count, nexts, pieces, score, steps, total, type Setup } from './model';

const kid = () => mode() === 'beginner';
const show = (p: number) => pct(p, p < 0.0005 ? 3 : p < 0.05 ? 2 : p < 0.1 ? 1 : 0);

explorer('minimal-pairs-explainer', (ex) => {
  const s: Setup = { wrong: 1, taught: true, cut: false };
  let fair = false, real = false;
  const say2 = ['em đọc quyển sách', 'em đọc con sách'];
  const line = (which: number) => steps(s, pieces(s)[which]);
  const points = (which: number) => { const x = score(s, pieces(s)[which]); return fair ? x.mean : x.sum; };
  const share = () => { const [a, b] = [0, 1].map((i) => Math.exp(points(i))); return a / (a + b); };
  const verdict = () => { const p = share(); return Math.abs(p - 0.5) < 1e-9 ? 0 : p > 0.5 ? 1 : -1; };
  const rowOf = (before: string): Cell[] => nexts(s).map((_, j) => [befores(s).indexOf(before), j] as const);

  const sentence = (id: 'a' | 'b', which: 0 | 1) => ({
    id, tone: 'q' as const, from: ['so'], hidden: () => real,
    title: which ? 'Em đọc <u>con</u> sách' : 'Em đọc <u>quyển</u> sách',
    note: { beginner: 'máy tin mấy phần?', engineer: 'P(mảnh | mảnh trước)' },
    rows: () => 1, cols: () => pieces(s)[which], value: (_: number, j: number) => line(which)[j].p, text: (_: number, __: number, v: number) => pct(v), shade: (v: number) => v,
    toneOf: (_: number, j: number) => (j < 2 ? 'q' as const : 'k' as const), where: (_: number, j: number) => `chữ “${line(which)[j].word}”`,
    trace: (_: number, j: number) => {
      const { before, word: next, p } = line(which)[j], c = count(s, before, next), n = total(s, before), same = j < 2, after = before === START ? 'đầu câu' : `“${before}”`;
      const why = same ? ' Hai câu giống nhau tới đây, nên ô này ở câu kia cũng y như vậy.' : j === 2 ? ' Từ ô này trở đi hai câu mới khác nhau.' : '';
      return { uses: s.taught ? [['so', rowOf(before)]] as [string, Cell[]][] : [], calc: s.taught ? {
        beginner: `Sau ${after}, sổ ghi ${n} lần, trong đó ${num('q', c)} lần là “${next}”: <span class="eq">${num('q', c)} ÷ ${n} = <mark>${pct(p)}</mark></span>.${why}`,
        engineer: `<span class="eq">P(${next} | ${before === START ? '&lt;s&gt;' : before}) = ${num('q', c)}/${n} = <mark>${vn(p, 3)}</mark></span>, ln p = ${vn(Math.log(p))}.${same ? ' Tiền tố giống nhau nên số hạng này triệt tiêu khi lấy hiệu hai câu.' : ''}`,
        expert: `<mark>${vn(p, 3)}</mark>. ${same ? 'Mô hình tự hồi quy buộc phải cho hai câu cùng con số ở đây, vì ngữ cảnh trái giống hệt nhau.' : 'Chữ sai còn làm hỏng cả chữ đứng sau nó: “sách” không đổi mà xác suất đổi theo ngữ cảnh.'}`,
      } : { beginner: `Máy chưa học gì. Nó biết ${KNOWN} mảnh chữ thì tin đều cả ${KNOWN}: <span class="eq">1 ÷ ${KNOWN} = <mark>${pct(p)}</mark></span>.`, engineer: `Phân phối đều trên ${KNOWN} mảnh: p = <mark>${vn(p)}</mark>, ln p = ${vn(Math.log(p))}.`, expert: `Mô hình mù ngữ pháp: mỗi mảnh đều tốn ${vn(-Math.log(p))} nat, nên điểm của câu chỉ còn là số mảnh.` } };
    },
  });

  const models = () => (kid()
    ? ['luôn chọn câu ngắn hơn', 'chỉ học sách chữ Latin', 'chỉ học sách chữ Kirin', 'TahrirchiBERT, học chữ Latin', 'mGPT, học nhiều thứ tiếng', 'Gemma 4 31B, rất lớn']
    : ['quy tắc: ít byte hơn', 'Goldfish Latin, 125M', 'Goldfish Kirin, 125M', 'TahrirchiBERT, 110M', 'mGPT, 1,3B', 'Gemma 4, 31B']);
  const cell = (i: number, j: number) => [REAL[i].latin, REAL[i].cyrillic, REAL[i].reform][j], scripts = ['chữ Latin', 'chữ Kirin', 'chữ Latin mới'];

  ex.graph([
    { id: 'so', tone: 'plain', hidden: () => real, title: { beginner: 'Sổ nghe lỏm cả nhà nói', engineer: 'Bảng đếm bigram' }, get note() { return s.taught ? { beginner: 'sau chữ bên trái, tới chữ nào mấy lần', engineer: 'hàng: chữ trước, cột: chữ sau' } : { beginner: 'sổ trắng, chưa nghe ai nói gì', engineer: 'chưa có dữ liệu: đoán đều' }; }, rows: () => befores(s), cols: () => nexts(s), value: (i, j) => count(s, befores(s)[i], nexts(s)[j]), text: (_, __, v) => (v ? vn(v) : '·'), shade: (v) => Math.min(1, v / 12), toneOf: (i, j) => (befores(s)[i] === 'con' || nexts(s)[j] === 'con' ? 'k' : 'q'),
      trace: (i, j) => { const b = befores(s)[i], n = nexts(s)[j], c = count(s, b, n), after = b === START ? 'Đầu câu' : `Sau “${b}”`; return { calc: { beginner: s.taught ? `${after}, sổ ghi <mark>${vn(c)}</mark> lần tới ${n === OTHER ? 'những chữ khác' : `chữ “${n}”`}, trên tổng số ${vn(total(s, b))} lần.` : 'Sổ trắng. Máy này chưa nghe ai nói câu nào.', engineer: `count(${b === START ? '&lt;s&gt;' : b}, ${n}) = <mark>${vn(c)}</mark>, tổng hàng ${vn(total(s, b))}.`, expert: `<mark>${vn(c)}</mark>. Không có luật nào về loại từ ở đây. Thứ trông như ngữ pháp chỉ là tần suất.` } }; } },
    sentence('a', 0), sentence('b', 1),
    { id: 'tot', tone: 'out', from: ['a', 'b'], hidden: () => real, get title() { return fair ? { beginner: 'Chia đều ra', engineer: 'Trung bình ln p' } : { beginner: 'Điểm cả câu', engineer: 'Tổng ln p' }; }, get note() { return fair ? { beginner: 'chia theo số mảnh', engineer: 'chia cho số mảnh' } : { beginner: 'nhân các ô lại', engineer: 'ln P(cả câu)' }; }, rows: () => ['đúng', 'sai'], cols: () => 1, where: (i) => `“${say2[i]}”`, value: points, text: (_, __, v) => { const t = kid() ? show(Math.exp(v)) : vn(v); return t.length > 5 ? `<span style="font-size:0.72rem">${t}</span>` : t; }, shade: (v) => Math.exp(v / 4) * 0.8,
      trace: (i) => { const x = line(i), y = score(s, pieces(s)[i]), id = i ? 'b' : 'a'; return { uses: [[id, x.map((_, j) => [0, j] as const)]], calc: {
        beginner: `<span class="eq">${x.map((t, j) => num(j < 2 ? 'q' : 'k', t.p * 100, 0) + '%').join(' × ')} = <mark>${show(Math.exp(y.sum))}</mark></span>${fair ? `. Câu có ${x.length} mảnh, tính ra trung bình mỗi mảnh <mark>${show(Math.exp(y.mean))}</mark>.` : `. ${s.taught ? 'Ô nào nhỏ thì kéo cả câu xuống.' : `Nhân ${x.length} lần. Càng nhiều mảnh thì càng nhỏ, bất kể câu đúng hay sai.`}`}`,
        engineer: `<span class="eq">${x.map((t, j) => num(j < 2 ? 'q' : 'k', Math.log(t.p))).join(' ')}, tổng <mark>${vn(y.sum)}</mark></span>${fair ? `, chia ${x.length} mảnh còn <mark>${vn(y.mean)}</mark>` : `. Đây là ln P(câu), và −tổng/${x.length} chính là cross-entropy.`}`,
        expert: `ln P = <mark>${vn(y.sum)}</mark>, trung bình ${vn(y.mean)} trên ${x.length} mảnh. ${fair ? 'Chia theo mảnh đổi câu hỏi: từ “câu nào dễ xảy ra hơn” sang “câu nào đều tay hơn”.' : 'Đây là xác suất thật của chuỗi, không phụ thuộc cách cắt nếu mô hình hoàn hảo.'}`,
      } }; } },
    { ...bars('lean', { beginner: 'Máy nghiêng về câu nào?', engineer: 'Phần của mỗi câu' }, () => [{ label: 'quyển sách', p: share(), tone: 'v', hit: verdict() > 0 }, { label: 'con sách', p: 1 - share(), tone: 'k', hit: verdict() < 0 }]), hidden: () => real, from: ['tot'] },

    { id: 'real', tone: 'q', from: [], hidden: () => !real, title: { beginner: 'Đúng mấy cặp trong 100?', engineer: 'Độ chính xác (%)' }, note: { beginner: 'chọn bừa được khoảng 50', engineer: '2.400 cặp, đoán mò được 50' }, rows: models, cols: () => ['chữ<br>Latin', 'chữ<br>Kirin', 'Latin<br>mới'], value: cell, text: (_, __, v) => (Number.isFinite(v) ? v.toFixed(1).replace('.', ',') : '–'), shade: (v) => (v < 55 ? (60 - v) / 30 : (v - 45) / 70), toneOf: (i, j) => (cell(i, j) < 55 ? 'k' : 'q'), where: (i, j) => `${models()[i]}, ${scripts[j]}`,
      trace: (i, j) => { const v = cell(i, j); return { calc: !Number.isFinite(v) ? 'Bài báo không chấm ô này, vì máy chưa biết những chữ cái mới.' : { beginner: `Chọn đúng <mark>${vn(v, 1)}</mark> trên 100 cặp. ${v < 55 ? 'Không hơn gì tung đồng xu.' : v > 95 ? 'Gần như không sai.' : 'Biết khá nhiều, nhưng còn nhầm.'}`, engineer: `Tỉ lệ cặp có điểm câu đúng <b>lớn hơn hẳn</b> điểm câu sai: <mark>${vn(v, 1)}%</mark>.`, expert: `<mark>${vn(v, 1)}%</mark>. ${i === 0 ? 'Một quy tắc không biết chữ nào đã lệch khỏi 50% xa như thế, nên phải lấy nó làm mốc so chứ không phải 50%.' : 'Đọc kèm điểm tách theo nhóm “câu sai dài hơn” và “câu sai ngắn hơn” mới biết máy dựa vào ngữ pháp hay độ dài.'}` } }; } },
    { id: 'drop', tone: 'out', from: ['real'], hidden: () => !real, title: { beginner: 'Đổi chữ thì lệch', engineer: '|Latin − Kirin|' }, note: { beginner: 'Latin so với Kirin', engineer: 'điểm phần trăm' }, rows: () => REAL.length, cols: () => 1, where: (i) => models()[i], value: (i) => Math.abs(REAL[i].latin - REAL[i].cyrillic), text: (_, __, v) => v.toFixed(1).replace('.', ','), shade: (v) => Math.min(1, v / 50),
      trace: (i) => { const a = Math.max(REAL[i].latin, REAL[i].cyrillic), b = Math.min(REAL[i].latin, REAL[i].cyrillic); return { uses: [['real', [[i, 0], [i, 1]]]], calc: { beginner: `<span class="eq">${num('q', a, 1)} − ${num('q', b, 1)} = <mark>${vn(a - b, 1)}</mark></span>. ${['Quy tắc này không đọc chữ nào cả.', 'Vẫn khá, vì nhiều chữ được đổi mà máy không nhận ra.', 'Giỏi chữ Kirin, mà gặp chữ Latin thì đoán bừa.', 'Cùng một câu, đổi bảng chữ là mất hơn 20 cặp trong 100.', 'Học cả hai bảng chữ nên gần như không lệch.', 'Đọc đủ nhiều thì đổi áo nào cũng nhận ra.'][i]}`, engineer: `<span class="eq">${num('q', a, 1)} − ${num('q', b, 1)} = <mark>${vn(a - b, 1)}</mark></span> điểm.${i === 3 ? ' Mỗi từ tốn 1,82 mảnh khi viết chữ Latin và 3,49 mảnh khi viết chữ Kirin.' : ''}`, expert: `<mark>${vn(a - b, 1)}</mark> điểm. ${i === 3 ? 'Trên chữ Kirin, nó đúng 88,6% khi câu sai nhiều mảnh hơn và 50,3% khi câu sai ít mảnh hơn: phần lớn điểm số là độ dài.' : 'Ngữ pháp là của tiếng Uzbek, còn điểm số là của bảng chữ.'}` } }; } },
  ], [['so'], [{ op: 'chia', hidden: () => real }], ['a', 'b'], [{ op: 'nhân', hidden: () => real }], ['tot'], ['lean'], ['real'], ['drop']]);

  const last = () => ex.controls.lastElementChild as HTMLElement;
  const wrong = ex.slider({ beginner: 'Sổ ghi “đọc con sách” mấy lần', engineer: 'Số lần “đọc con sách” trong dữ liệu' }, { min: 1, max: 20, step: 1, value: 1 }, (v) => { s.wrong = v; }); const wrongEl = last();
  const who = ex.choice<'y' | 'n'>('Máy', [['y', 'quen tai'], ['n', 'chưa học gì']], 'y', (v) => { s.taught = v === 'y'; }); const whoEl = last();
  const knife = ex.choice<'n' | 'y'>('Chữ “quyển”', [['n', 'để nguyên'], ['y', 'cắt đôi']], 'n', (v) => { s.cut = v === 'y'; }); const knifeEl = last();
  const rule = ex.choice<'n' | 'y'>({ beginner: 'Chấm điểm', engineer: 'Điểm' }, [['n', 'nhân hết'], ['y', 'chia đều']], 'n', (v) => { fair = v === 'y'; }); const ruleEl = last();
  const use = (next: { taught?: boolean; cut?: boolean; real?: boolean; tools?: 'none' | 'count' | 'cut' }) => {
    s.wrong = 1; s.taught = next.taught ?? true; s.cut = next.cut ?? false; fair = false; real = next.real ?? false;
    wrong.set(1); who.set(s.taught ? 'y' : 'n'); knife.set(s.cut ? 'y' : 'n'); rule.set('n');
    wrongEl.hidden = next.tools !== 'count'; whoEl.hidden = knifeEl.hidden = ruleEl.hidden = next.tools !== 'cut';
    ex.refresh();
  };
  ex.setSteps([
    { title: { beginner: 'Hai câu, khác đúng một chữ', engineer: 'Một cặp câu tối thiểu', expert: 'Cô lập đúng một hiện tượng' }, focus: ['a', 'b'], enter: () => use({ tools: 'count' }), select: ['a', 0, 2],
      text: { beginner: 'Nghe là biết câu nào sai: sách đâu phải con! Muốn thử một cái máy, ta cũng đưa cho nó đúng hai câu như thế. Mọi chữ khác giữ nguyên, nên máy không chọn mò nhờ chuyện khác được.', engineer: 'Hai chuỗi trùng nhau trừ một chỗ, một đúng ngữ pháp, một sai. Không cần câu hỏi, không cần lời dẫn, chỉ so xác suất.', expert: 'Hai câu cùng nghĩa, cùng chủ đề, cùng độ khó về kiến thức. Hiệu điểm số vì thế quy được về một hiện tượng, điều mà bài hỏi đáp không làm được.' } },
    { title: { beginner: 'Mỗi chữ, máy tin mấy phần?', engineer: 'Xác suất có điều kiện của từng mảnh', expert: 'Phần chung triệt tiêu, chỉ còn chỗ khác' }, focus: ['so', 'a', 'b'], enter: () => use({ tools: 'count' }), select: ['a', 0, 2], sweep: 'a',
      text: { beginner: 'Máy lật sổ: sau “đọc” có 10 lần, 6 lần là “quyển”, vậy là 60%. Còn “con sách” thì cả sổ chỉ có một lần, chắc là em út nói nhầm.', engineer: 'P(mảnh | mảnh trước) = số lần đi cùng nhau chia tổng hàng. Hai ô đầu của hai câu bắt buộc bằng nhau vì có cùng tiền tố.', expert: 'Trong log, hiệu hai câu chỉ gồm các vị trí từ chỗ khác nhau trở đi. Đuôi câu càng dài, nhiễu từ phần đuôi càng nhiều.' } },
    { title: { beginner: 'Nhân lại, câu nào lớn hơn?', engineer: 'So ln P của hai câu', expert: 'Quen tai không phải là biết luật' }, focus: ['a', 'b', 'tot', 'lean'], enter: () => use({ tools: 'count' }), select: ['tot', 0, 0],
      text: { beginner: 'Câu đúng được 12%, câu sai 0,25%: máy chọn đúng. Giờ kéo thanh cho cả nhà nói sai nhiều lên. Tới lần thứ 12 thì máy đổi ý, vì nó đâu biết luật, nó chỉ quen tai.', engineer: 'ln P là −2,12 và −5,99, hiệu 3,87 nat. Thêm câu sai vào dữ liệu: tới 12 lần thì dấu của hiệu đảo ngược.', expert: 'Phép thử đo “phân phối huấn luyện nghiêng về đâu”. Trùng với ngữ pháp khi văn bản nguồn viết đúng, lệch khi nguồn có thói quen sai.' } },
    { title: { beginner: 'Câu dài bị phạt oan', engineer: 'Thiên lệch độ dài', expert: 'Chia cho độ dài không phải thuốc chữa' }, focus: ['a', 'b', 'tot', 'lean'], enter: () => use({ taught: false, cut: true, tools: 'cut' }), select: ['tot', 0, 0],
      text: { beginner: 'Máy này chưa học gì, mảnh nào cũng tin 10%. Chữ “quyển” bị cắt đôi nên câu đúng phải nhân 5 lần, câu sai chỉ 4 lần. Thế là câu sai thắng! Bấm “chia đều” để thấy máy thật ra chẳng biết gì. Rồi thử với máy quen tai.', engineer: 'Mỗi mảnh tốn 2,3 nat, nên tổng chỉ còn đếm số mảnh. Với máy đã học, P(ển | quy) = 1: cắt đôi không đổi tổng, đúng theo quy tắc nhân.', expert: 'Trung bình theo mảnh chỉ biến thiên lệch thành hoà, không sinh ra kiến thức. Trên UzBLiMP, chia theo byte vẫn để lại lệch hơn 10 điểm ở 36 trong 46 lượt chạy có lệch.' } },
    { title: { beginner: 'Bài thi thật, ba bảng chữ', engineer: 'UzBLiMP: 2.400 cặp, 16 hiện tượng', expert: 'Đổi bảng chữ là đổi mô hình' }, enter: () => use({ real: true, tools: 'none' }), select: ['drop', 2, 0],
      text: { beginner: 'Tiếng Uzbek viết được bằng chữ Latin hoặc chữ Kirin, đọc lên y như nhau. Nhưng máy chỉ học sách một loại chữ thì gặp chữ kia là lúng túng. Để ý hàng đầu: chọn câu ngắn cũng được 38 điểm.', engineer: 'Mỗi cặp viết ở ba bảng chữ. Mô hình một bảng chữ mất 5,0 tới 47,8 điểm khi đổi chữ; mô hình lớn đa ngữ gần như không lệch giữa Latin và Kirin.', expert: 'Cùng ngữ pháp, cùng nghĩa, khác chuỗi byte. Ngay cả Gemma 4 31B cũng mất 6,8 điểm khi bốn chữ cái Latin được thay theo luật mới.' } },
  ]);
  ex.idle({ beginner: `Bấm vào một ô. Ô ${word('q', 'xanh')} là phần hai câu giống nhau, ô ${word('k', 'cam')} là phần khác nhau.`, engineer: 'Chọn một ô để xem phép tính.' });
});
