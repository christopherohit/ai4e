import { explorer, h, mode, num, pct, vn, word, type Cell, type MatrixBlock } from '../../_shared/o-ly/kit';
import { bars, type Bar } from '../../_shared/o-ly/parts';
import { FIELDS, JEV, LETTERS, MUTUAL, PIECES, SCORES, answerTokens, share, sheetScore, invalidReason, type Doc } from './model';

const ASK: Record<string, string> = { risk_level: 'Nguy hiểm cỡ nào?', requires_review: 'Cần người xem lại?', action_tier: 'Xử lý mức nào?' };
const SAY: Record<string, string> = { HIGH: 'cao', MEDIUM: 'vừa', LOW: 'thấp', NONE: 'không', true: 'có', false: 'không', TIER_1: 'mức 1', TIER_2: 'mức 2', TIER_3: 'mức 3' };
const THINGS = ['máy in', 'đèn', 'quạt'], WHO = ['thợ máy in', 'thợ điện'];
type Scene = 'viet' | 'phieu' | 'cham' | 'manh' | 'dinh';

explorer('jev-steps', (ex) => {
  let scene: Scene = 'viet', at = 1, only = true, pieces = 2, chain = false;
  const scores = [...SCORES];
  const on = (...names: Scene[]) => names.includes(scene);
  const doc = (): Doc => JEV.docs[at];
  const plain = () => mode() === 'beginner';
  const seconds = (v: number) => `${vn(v, 2)} giây`;

  // ---- Viết từng mảnh, và hai lượt ----
  const strip = h('div', { class: 'ex-plug bpe-chips', style: 'max-width:42rem;justify-content:center' });
  const written = {
    id: 'viet', el: strip, hidden: () => !on('viet'), title: { beginner: 'Tờ phiếu máy tự viết ra', engineer: 'Chuỗi token sinh tuần tự', expert: 'Chuỗi token thật của Qwen2.5-1.5B' }, note: { beginner: 'mỗi ô là một lượt chạy qua cả bộ não. Ô tím là câu trả lời', engineer: 'mỗi token một lượt forward. Tím: token mang giá trị', expert: 'tím: token mang giá trị, còn lại là cú pháp' },
    render: () => { const answer = answerTokens(doc()); strip.replaceChildren(...doc().autoregressive.tokens.map((token, i) => h('span', { class: `bpe-chip${answer[i] ? ' is-long' : ''}`, title: `lượt ${i + 1}` }, token.replace(/ /g, '␣')))); },
  };
  const passes = { ...bars('luot', { beginner: 'Chạy qua bộ não mấy lượt', engineer: 'Số lượt forward' }, () => { const { autoregressive: a, parallel: p } = doc(); return [{ label: 'tự viết', tone: 'k', p: 1, text: `${a.forwardPasses} lượt`, hit: on('viet') }, { label: 'chấm phiếu', tone: 'v', p: p.forwardPasses / a.forwardPasses, text: `${p.forwardPasses} lượt`, hit: on('phieu') }] as Bar[]; }), hidden: () => !on('viet', 'phieu') };
  const clock = { ...bars('giay', { beginner: 'Mất bao lâu', engineer: 'Thời gian trên GPU L4' }, () => { const { autoregressive: a, parallel: p } = doc(); return [{ label: 'tự viết', tone: 'k', p: 1, text: seconds(a.seconds) }, { label: 'chấm phiếu', tone: 'v', p: p.seconds / a.seconds, text: seconds(p.seconds), hit: true }] as Bar[]; }), hidden: () => !on('phieu') };
  const sheet = FIELDS.map((field) => ({ ...bars(field, { beginner: ASK[field], engineer: field }, () => doc().parallel.fields[field].candidates.map((c) => ({ label: plain() ? SAY[c.value] : c.value, tone: 'w' as const, p: c.p, text: pct(c.p, c.p < 0.01 ? 2 : 0), hit: c.value === doc().parallel.fields[field].answer }))), hidden: () => !on('phieu'), from: ['luot'] }));

  // ---- Chấm một câu ----
  const col = (id: string, tone: MatrixBlock['tone'], where: Scene[], names: () => string[], title: MatrixBlock['title'], note: MatrixBlock['note'], value: (i: number) => number, trace: MatrixBlock['trace'], extra: Partial<MatrixBlock> = {}): MatrixBlock => ({ id, tone, title, note, rows: names, cols: () => 1, value, trace, hidden: () => !on(...where), ...extra });
  const allowed = () => LETTERS.map((_, i) => !only || i < 4);
  const result = () => sheetScore(scores, only);
  const total = () => result().grown.reduce((a, b) => a + b, 0);

  // ---- Đáp án nhiều mảnh ----
  const levels = ['mức 1', 'mức 2', 'mức 3'];
  const whole = (i: number) => PIECES[i].slice(0, pieces).reduce((a, b) => a * b, 1);
  const portion = (i: number) => whole(i) / levels.reduce((sum, _, k) => sum + whole(k), 0);

  // ---- Hai câu dính nhau ----
  const picked = () => share(chain);

  ex.graph([
    written, passes, clock, ...sheet,
    col('diem', 'q', ['cham'], () => LETTERS, { beginner: 'Điểm của từng chữ', engineer: 'Logit z', expert: 'z = W<sub>lm</sub>h' }, { beginner: 'bấm hai lần để sửa', engineer: 'từ vựng thật có 151.936 dòng', expert: '151.936 dòng, chỉ cần vài dòng' }, (i) => scores[i], (i) => ({ calc: { beginner: `Máy cho chữ “${LETTERS[i]}” <mark>${vn(scores[i])}</mark> điểm. ${i < 4 ? 'Chữ này có trên phiếu.' : 'Chữ này không có trên phiếu.'}`, engineer: `z(${LETTERS[i]}) = <mark>${vn(scores[i])}</mark>. ${i < 4 ? 'Nằm trong tập hợp lệ.' : 'Ngoài tập hợp lệ, bị bỏ qua.'}` } }), { from: [], edit: (i, _, x) => { scores[i] = x; }, shade: (x) => Math.max(0, x) / 5 }),
    col('duong', 'plain', ['cham'], () => LETTERS.map(() => ''), { beginner: 'Đổi ra số dương', engineer: 'exp(z)' }, { beginner: 'hơn 1 điểm là gấp 2,7 lần', engineer: 'chỉ trên tập hợp lệ' }, (i) => (allowed()[i] ? result().grown[i] : NaN), (i) => ({ uses: [['diem', [[i, 0]]]], calc: allowed()[i] ? `<span class="eq">2,718<sup>${vn(scores[i])}</sup> = <mark>${vn(result().grown[i], 2)}</mark></span>` : { beginner: 'Không có trên phiếu nên <mark>gạch đi</mark>, điểm cao mấy cũng không tính.', engineer: 'Bị loại trước softmax, tương đương cộng −∞ vào logit.' } }), { from: ['diem'], text: (_, __, x) => (Number.isFinite(x) ? vn(x, 1) : '') }),
    col('phan', 'w', ['cham'], () => LETTERS.map(() => ''), { beginner: 'Phần trăm', engineer: 'softmax' }, { beginner: 'cộng lại đủ 100%', engineer: 'p(c) trên tập hợp lệ' }, (i) => result().part[i], (i) => ({ uses: [['duong', allowed().flatMap((ok, k): Cell[] => (ok ? [[k, 0]] : []))]], calc: { beginner: allowed()[i] ? `<span class="eq">${vn(result().grown[i], 1)} : ${vn(total(), 1)} = <mark>${pct(result().part[i])}</mark></span>` : 'Chữ này không được tính.', engineer: allowed()[i] ? `<span class="eq">${vn(result().grown[i], 2)} / ${vn(total(), 2)} = <mark>${pct(result().part[i], 1)}</mark></span>` : 'Không thuộc tập hợp lệ.' } }), { from: ['duong'], text: (_, __, x) => pct(x), shade: (x) => x }),
    { id: 'khuc', tone: 'q', hidden: () => !on('manh'), from: [], rows: () => levels, cols: () => ['mức', 'số'], value: (i, j) => PIECES[i][j], title: { beginner: 'Khả năng của từng mảnh', engineer: 'p của từng token', expert: 'p(t<sub>j</sub> | phần trước)' }, note: { beginner: 'mảnh đầu giống hệt nhau', engineer: 'TIER_x thật: T · IER · _ · x' }, shade: (x) => x,
      trace: (i, j) => ({ calc: { beginner: j ? `Đã viết “mức” rồi thì khả năng viết tiếp số ${i + 1} là <mark>${vn(PIECES[i][1])}</mark>.` : `Khả năng viết chữ “mức” là <mark>0,9</mark>, dù đáp án là mức mấy.`, engineer: j ? `p(${i + 1} | mức) = <mark>${vn(PIECES[i][1])}</mark>` : 'Tiền tố chung, không phân biệt được ứng viên nào.' } }) },
    col('tich', 'plain', ['manh'], () => levels.map(() => ''), { beginner: 'Nhân lại', engineer: 'exp(Σ log p)' }, { beginner: 'mảnh trước × mảnh sau', engineer: 'nhân xác suất = cộng log' }, whole, (i) => ({ uses: [['khuc', PIECES[i].slice(0, pieces).map((_, j) => [i, j] as const)]], calc: pieces === 1 ? { beginner: 'Mới nhìn mảnh đầu: ai cũng được <mark>0,9</mark>. Hoà cả ba.', engineer: 'Chỉ dùng token đầu: ba ứng viên bằng nhau.' } : `<span class="eq">${PIECES[i].map((x) => num('q', x)).join(' × ')} = <mark>${vn(whole(i))}</mark></span>` }), { from: ['khuc'], shade: (x) => x }),
    col('chia', 'w', ['manh'], () => levels.map(() => ''), { beginner: 'Phần trăm', engineer: 'p(c)' }, { beginner: 'chia cho tổng', engineer: 'chuẩn hoá trên tập đáp án' }, portion, (i) => ({ uses: [['tich', levels.map((_, k) => [k, 0] as const)]], calc: `<span class="eq">${vn(whole(i))} : ${vn(levels.reduce((sum, _, k) => sum + whole(k), 0))} = <mark>${pct(portion(i))}</mark></span>` }), { from: ['tich'], text: (_, __, x) => pct(x), shade: (x) => x }),
    { id: 'cap', tone: 'q', hidden: () => !on('dinh'), from: [], rows: () => THINGS, cols: () => ['thợ<br>máy in', 'thợ<br>điện'], value: (i, j) => MUTUAL[i][j], text: (_, __, x) => pct(x), shade: (x) => x, where: (i, j) => `hỏng ${THINGS[i]}, gọi ${WHO[j]}`, title: { beginner: 'Khả năng của từng cặp', engineer: 'Phân phối chung p(a, b)' }, note: { beginner: 'cái gì hỏng, gọi ai', engineer: 'hai trường phụ thuộc nhau' },
      trace: (i, j) => ({ calc: { beginner: `Hỏng ${THINGS[i]} mà gọi ${WHO[j]}: <mark>${pct(MUTUAL[i][j])}</mark>.`, engineer: `p(${THINGS[i]}, ${WHO[j]}) = <mark>${pct(MUTUAL[i][j])}</mark>` } }) },
    col('cau1', 'w', ['dinh'], () => THINGS, { beginner: 'Câu 1: cái gì hỏng?', engineer: 'p(a)' }, { beginner: 'cộng ngang từng hàng', engineer: 'biên theo hàng' }, (i) => picked().first[i], (i) => ({ uses: [['cap', [[i, 0], [i, 1]]]], calc: `<span class="eq">${pct(MUTUAL[i][0])} + ${pct(MUTUAL[i][1])} = <mark>${pct(picked().first[i])}</mark></span>` }), { from: ['cap'], text: (_, __, x) => pct(x), shade: (x) => x }),
    col('cau2', 'w', ['dinh'], () => WHO, { beginner: 'Câu 2: gọi ai?', engineer: 'p(b) hoặc p(b | a)' }, { beginner: 'tuỳ cách chấm', engineer: 'tuỳ cách chấm' }, (j) => picked().second[j], (j) => ({ uses: [['cap', chain ? [[0, j]] : THINGS.map((_, i) => [i, j] as const)]], calc: chain ? { beginner: `Câu 1 đã điền “máy in”, chỉ còn nhìn hàng ấy: <mark>${pct(picked().second[j])}</mark>.`, engineer: `p(${WHO[j]} | máy in) = <span class="eq">${pct(MUTUAL[0][j])} / ${pct(picked().first[0])} = <mark>${pct(picked().second[j])}</mark></span>` } : { beginner: `Không biết câu 1 ra gì, nên cộng dọc cả cột: <span class="eq">${THINGS.map((_, i) => pct(MUTUAL[i][j])).join(' + ')} = <mark>${pct(picked().second[j])}</mark></span>`, engineer: `<span class="eq">${THINGS.map((_, i) => pct(MUTUAL[i][j])).join(' + ')} = <mark>${pct(picked().second[j])}</mark></span>` } }), { from: ['cap'], text: (_, __, x) => pct(x), shade: (x) => x }),
    { ...bars('ghep', { beginner: 'Tờ phiếu cuối cùng', engineer: 'Cặp được chọn' }, () => { const { a, b, together } = picked(); return [{ label: `hỏng ${THINGS[a]}, gọi ${WHO[b]}`, tone: together > 0 ? 'v' : 'k', p: together, text: pct(together), hit: true }] as Bar[]; }, { beginner: 'cặp này xảy ra thật mấy phần trăm', engineer: 'p(a, b) của cặp ghép được' }), hidden: () => !on('dinh'), from: ['cau1', 'cau2'] },
  ], [['viet', 'diem', 'khuc', 'cap'], ['luot', 'giay', 'duong', 'tich', 'cau1', 'cau2'], [...FIELDS, 'phan', 'chia', 'ghep']]);

  const letter = ex.choice({ beginner: 'Lá thư', engineer: 'Tài liệu' }, JEV.docs.map((d, i) => [String(i), d.title] as [string, string]), '1', (v) => { at = Number(v); });
  const strict = ex.toggle({ beginner: 'Chỉ tính chữ có trên phiếu', engineer: 'Chỉ softmax trên tập hợp lệ' }, true, (v) => { only = v; });
  const deep = ex.choice<'1' | '2'>({ beginner: 'Chấm', engineer: 'Dùng' }, [['1', 'mảnh đầu'], ['2', 'mọi mảnh']], '2', (v) => { pieces = Number(v); });
  const order = ex.choice<'rieng' | 'noi'>({ beginner: 'Cách chấm', engineer: 'Cách chấm' }, [['rieng', 'từng câu riêng'], ['noi', 'xong câu 1 mới tới câu 2']], 'rieng', (v) => { chain = v === 'noi'; });
  const tools = [...ex.controls.children] as HTMLElement[];
  const go = (next: Scene, shown: number, set: () => void = () => {}) => () => { scene = next; set(); letter.set(String(at)); strict.set(only); deep.set(String(pieces) as '1' | '2'); order.set(chain ? 'noi' : 'rieng'); tools.forEach((el, i) => { el.hidden = i !== shown; }); ex.refresh(); };

  const line = () => { const d = doc(), answers = answerTokens(d).filter(Boolean).length, all = d.autoregressive.tokens.length;
    if (scene === 'viet') return { beginner: `Viết ${all} mảnh, chỉ <mark>${answers} mảnh</mark> là câu trả lời. ${d.autoregressive.valid ? 'Lần này tờ phiếu đọc được.' : `Tờ phiếu <b>hỏng</b>: thiếu dấu ngoặc kép quanh câu trả lời đầu tiên, máy tính không đọc được.`}`, engineer: `${all} token, <mark>${answers}</mark> token mang giá trị. ${d.autoregressive.valid ? 'JSON hợp lệ.' : `Không parse được: ${invalidReason(d)}.`}` };
    if (scene === 'phieu') return { beginner: `Một lượt đọc thư, một lượt chấm cả chín lựa chọn. Nhanh hơn <mark>${vn(d.autoregressive.seconds / d.parallel.seconds, 1)} lần</mark>, và khung phiếu do máy tính tự ghép nên không bao giờ sai dấu.`, engineer: `Prefill ${d.parallel.promptTokens} token mất ${vn(d.parallel.prefillSeconds * 1000, 0)} ms, chấm lô ${d.parallel.rows} hàng mất ${vn(d.parallel.scoreSeconds * 1000, 0)} ms. Nhanh hơn <mark>${vn(d.autoregressive.seconds / d.parallel.seconds, 1)} lần</mark>.` };
    return { beginner: `Bấm vào một ô để xem nó được tính từ đâu. ${word('q', 'Xanh dương')} là điểm máy cho, ${word('w', 'tím')} là phần trăm.`, engineer: 'Chọn một ô để xem phép tính.' }; };
  ex.onRefresh(() => ex.idle(line()));
  ex.setSteps([
    { title: { beginner: 'Tự viết cả tờ phiếu', engineer: 'Sinh JSON tuần tự', expert: 'Phần lớn lượt chạy dành cho cú pháp' }, enter: go('viet', 0, () => { at = 1; }),
      text: { beginner: 'Không có phiếu in sẵn, máy phải viết từng mảnh: dấu ngoặc, tên câu hỏi, dấu hai chấm, rồi mới tới câu trả lời. Đổi lá thư để xem hai tờ kia.', engineer: 'Mỗi token là một lượt forward qua 28 lớp, lượt sau chờ lượt trước. Tên trường và dấu câu chiếm hơn hai phần ba số lượt.', expert: 'Đối thủ công bằng hơn là bộ sinh có ràng buộc biết nhảy cóc qua đoạn cú pháp chỉ có một cách viết. Phiếu này khi ấy chỉ cần khoảng ba lượt.' } },
    { title: { beginner: 'In sẵn phiếu, đọc một lần, chấm một lần', engineer: 'Prefill một lần, chấm một lô', expert: 'Hai lượt, bất kể mấy câu hỏi' }, enter: go('phieu', 0),
      text: { beginner: 'Máy đọc thư một lượt và ghi nhớ. Rồi cả chín lựa chọn được chấm cùng lúc trong lượt thứ hai. Dòng vàng là lựa chọn thắng.', engineer: 'KV cache của đề được nhân bản cho 9 hàng: tên trường cộng một giá trị. Một lượt forward cho ra log xác suất của mọi ứng viên.', expert: 'Số lượt không đổi khi thêm trường, chỉ có lô to ra. Lợi thế lớn dần theo số trường, không theo độ dài đề.' } },
    { title: { beginner: 'Chỉ nhìn những chữ có trên phiếu', engineer: 'Softmax trên tập hợp lệ', expert: 'Ràng buộc bằng cách bỏ qua phần còn lại' }, enter: go('cham', 1, () => { only = true; SCORES.forEach((x, i) => { scores[i] = x; }); }), select: ['phan', 2, 0],
      text: { beginner: 'Máy chấm điểm mọi chữ nó biết. “Xin chào” được điểm cao nhất, nhưng phiếu không có ô ấy. Bỏ dấu chọn ở trên xem chuyện gì xảy ra.', engineer: 'Lấy đúng bốn logit của các giá trị hợp lệ rồi softmax trên bốn số ấy. Không thể ra giá trị nằm ngoài lược đồ.', expert: 'Phần xác suất nằm ngoài tập hợp lệ bị vứt đi trong im lặng. Khi phần ấy lớn, mô hình đang muốn nói “không câu nào đúng”.' } },
    { title: { beginner: 'Đáp án có nhiều mảnh', engineer: 'Giá trị nhiều token', expert: 'Tiền tố chung không phân biệt được gì' }, enter: go('manh', 2, () => { pieces = 2; }), select: ['chia', 0, 0],
      text: { beginner: 'Ba đáp án cùng bắt đầu bằng chữ “mức”. Chỉ chấm mảnh đầu thì hoà cả ba. Phải nhân tiếp với mảnh sau mới biết ai thắng.', engineer: 'TIER_1, TIER_2, TIER_3 thật có 4 token và chung nhau 3 token đầu. Điểm của ứng viên là tổng log xác suất trên mọi token.', expert: 'Cộng log xác suất làm đáp án dài chịu thiệt. Ở đây các ứng viên dài bằng nhau nên không sao; đặt tên giá trị lệch nhau thì phải cẩn thận.' } },
    { title: { beginner: 'Hai câu dính nhau', engineer: 'Trường phụ thuộc nhau', expert: 'Cái giá của việc chấm độc lập' }, enter: go('dinh', 3, () => { chain = false; }), select: ['cau2', 1, 0],
      text: { beginner: 'Chấm riêng từng câu: máy in hay hỏng nhất, thợ điện hay được gọi nhất. Ghép lại thành “gọi thợ điện sửa máy in”. Đổi cách chấm xem sao.', engineer: 'argmax của từng phân phối biên không phải argmax của phân phối chung. Chấm nối tiếp sửa được, đổi lấy thêm một lượt forward ngắn.', expert: 'Trong số đo thật, lá thư “Đăng nhập lạ” cho TIER_2 khi sinh tuần tự và TIER_1 khi chấm song song. Hãy khai báo trường nào phụ thuộc trường nào.' } },
  ]);
});
