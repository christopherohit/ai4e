import { explorer, h, num, pct, s, vn, type Block, type Cell, type MatrixBlock, type Text } from '../../_shared/o-ly/kit';
import { bars, type Bar } from '../../_shared/o-ly/parts';
import { AHEAD, CONTEXT, GATES, GOAL, MEMORY_PUZZLE_DELTA, PUZZLES, SIZE, START, TOKENS, WALLS, after, attend, solve, totalTrajectoryTokens } from './model';

type View = 'dem' | 'thay' | 'che' | 'do' | 'cua' | 'phu';
explorer('latent-agent-explainer', (ex) => {
  let view: View = 'dem', moves = 20, masked = false, walls = new Set(WALLS), raw = [10, 2];
  const on = (...v: View[]) => () => !v.includes(view), road = () => solve(walls);

  // ---------- Bước 1: mỗi chấm là một chữ máy viết ra trong một nước đi ----------
  const dots = (n: number, tone: string, across: number, size: number) => s('svg', { class: 'la-dots', viewBox: `0 0 ${across * size} ${Math.ceil(n / across) * size}`, style: `width:${across * size}px`, 'aria-hidden': 'true' }, ...Array.from({ length: n }, (_, i) => s('rect', { x: (i % across) * size + 1.5, y: Math.floor(i / across) * size + 1.5, width: size - 3, height: size - 3, fill: `var(--${tone})` })));
  const pile = h('div', { class: 'la-pile ex-plug' },
    h('div', {}, h('b', { class: 't-k' }, 'Nói ra: 486 chữ'), dots(TOKENS.text, 'k', 27, 13)),
    h('div', {}, h('b', { class: 't-v' }, 'Nghĩ thầm: 10 ý'), dots(TOKENS.latent, 'v', 10, 13)));

  // ---------- Bước 2: năm bàn cờ, từ bây giờ tới bốn nước nữa ----------
  const board = (j: number): MatrixBlock => ({
    id: `ban${j}`, tone: 'plain', pixel: true, hidden: on('thay'), from: j ? [`ban${j - 1}`] : [], title: { beginner: j ? `Sau ${j} nước` : 'Bây giờ', engineer: j ? `t + ${j}` : 't' },
    rows: () => SIZE, cols: () => SIZE, value: (r, c) => (walls.has(r * SIZE + c) ? 1 : 0), shade: (v) => v * 0.8, where: (r, c) => `hàng ${r + 1}, cột ${c + 1}`,
    text: (r, c) => { const at = r * SIZE + c, path = road(), step = path ? path.indexOf(at) : -1; return at === after(path, j) ? '<i class="la-me"></i>' : at === GOAL ? '<i class="la-goal"></i>' : step > j ? '<i class="la-path"></i>' : ''; },
    trace: (r, c) => { const at = r * SIZE + c, path = road(); return { calc: { beginner: walls.has(at) ? 'Đây là tường. Bấm để phá đi.' : at === after(path, j) ? (j ? `Trò phải đoán trước rằng sau ${j} nước mình đứng ở đây.` : 'Trò đang đứng ở đây.') : at === GOAL ? 'Đây là đích.' : 'Ô trống. Bấm để xây tường.', engineer: walls.has(at) ? 'Ô tường.' : at === after(path, j) ? `Nhãn cho nhóm vector thứ ${j + 1}: trạng thái ở t + ${j}.` : 'Ô trống.' } }; },
  });
  // ---------- Bước 3: chữ và số thầm tranh nhau được nhìn ----------
  const two = ['chữ đã viết', 'mười ý thầm'], share = () => attend(raw, masked);
  const thin = matchMedia('(max-width: 1000px)'); thin.addEventListener('change', () => ex.refresh());
  const col = (id: string, tone: MatrixBlock['tone'], title: Text, note: Text, value: (i: number) => number, extra: Partial<MatrixBlock> = {}): MatrixBlock => ({ id, tone, title, note, rows: () => (id === 'diem' || thin.matches ? two : two.map(() => '')), cols: () => 1, value, hidden: on('che'), where: (i) => two[i], ...extra });
  // ---------- Bước 5: ba cửa ----------
  const vec = (id: string, tone: MatrixBlock['tone'], title: Text, note: Text, rows: string[], data: number[][], extra: Partial<MatrixBlock> = {}): MatrixBlock => ({ id, tone, title, note, rows: () => rows, cols: () => 2, value: (r, c) => data[r][c], hidden: on('cua'), from: [], shade: (v) => Math.min(1, Math.abs(v) / 12), ...extra });
  const mixed = (r: number) => (r ? 'q' as const : 'k' as const);
  const chart = (id: string, v: View, title: Text, note: Text, items: () => Bar[]): Block => ({ ...bars(id, title, items, note), hidden: on(v), from: [] });

  ex.graph([
    { id: 'pile', el: pile, wide: true, hidden: on('dem'), title: { beginner: 'Một nước đi, máy phải viết bao nhiêu?', engineer: 'Đơn vị sinh ra cho mỗi nước', expert: 'Đơn vị sinh ra cho mỗi nước' }, note: { beginner: 'mỗi ô vuông là một chữ, hoặc một ý thầm', engineer: '486 token chữ, hoặc 10 vector' } },
    { ...bars('tong', { beginner: 'Cả ván thì sao?', engineer: 'Cả ván', expert: 'Cả ván' }, () => [{ label: 'nói ra', p: totalTrajectoryTokens(moves, TOKENS.text) / (40 * TOKENS.text), text: vn(totalTrajectoryTokens(moves, TOKENS.text), 0), tone: 'k' }, { label: 'nghĩ thầm', p: totalTrajectoryTokens(moves, TOKENS.latent) / (40 * TOKENS.text), text: vn(totalTrajectoryTokens(moves, TOKENS.latent), 0), tone: 'v', hit: true }]), hidden: on('dem') },
    chart('duoc', 'dem', { beginner: 'Giải được mấy phần trăm số đề?', engineer: 'Tỉ lệ giải được, bộ đề khó' }, { beginner: 'cùng một mô hình', engineer: 'Qwen3-VL-4B' }, () => [{ label: 'nói ra', p: PUZZLES.text / 100, text: pct(PUZZLES.text / 100, 1), tone: 'k' }, { label: 'nghĩ thầm', p: PUZZLES.plar / 100, text: pct(PUZZLES.plar / 100, 1), tone: 'v', hit: true }]),
    ...Array.from({ length: AHEAD + 1 }, (_, j) => board(j)),
    col('diem', 'q', { beginner: 'Điểm hấp dẫn', engineer: 'Điểm chú ý thô' }, { beginner: 'bấm hai lần để sửa', engineer: 'bấm hai lần để sửa' }, (i) => raw[i], { from: [], edit: (i, _, v) => { raw[i] = v; }, shade: (v) => Math.min(1, Math.abs(v) / 14), trace: (i) => ({ calc: { beginner: `Lúc ra tay, máy thấy phần “${two[i]}” hấp dẫn <mark>${vn(raw[i])}</mark> điểm.`, engineer: `s = <mark>${vn(raw[i])}</mark>` } }) }),
    col('nap', 'plain', { beginner: 'Che lại?', engineer: 'Mặt nạ' }, { beginner: 'che thì điểm thành âm vô cùng', engineer: 'cộng vào điểm thô' }, (i) => (masked && !i ? NaN : 0), { from: ['diem'], text: (i) => (masked && !i ? '−∞' : '0') }),
    col('nhin', 'out', { beginner: 'Nhìn vào đâu', engineer: 'Trọng số sau softmax' }, { beginner: 'cộng lại đủ 100%', engineer: 'Σ = 1' }, (i) => share()[i], { from: ['nap'], text: (_, __, v) => pct(v, v > 0 && (v < 0.01 || v > 0.99) && v < 1 ? 2 : 0), shade: (v) => v,
      trace: (i) => { const [a, b] = raw, e = (x: number) => vn(Math.exp(x), Math.exp(x) > 100 ? 0 : 2), top = e(raw[i]); return { uses: [['diem', [[0, 0], [1, 0]]], ['nap', [[0, 0], [1, 0]]]] as [string, Cell[]][], calc: masked ? { beginner: i ? 'Phần chữ đã bị che, nên máy buộc phải nhìn cả <mark>100%</mark> vào mười ý thầm.' : 'Bị che rồi: <mark>0%</mark>. Có viết hay đến đâu cũng không được nhìn.', engineer: `e<sup>−∞</sup> = 0, nên trọng số còn <mark>${pct(share()[i])}</mark>.` } : { beginner: `<span class="eq">${num('q', a)} điểm thành ${e(a)}, ${num('q', b)} điểm thành ${e(b)}</span>. Phần này được ${top} ÷ (${e(a)} + ${e(b)}) = <mark>${pct(share()[i], 2)}</mark>.`, engineer: `<span class="eq">e<sup>${vn(raw[i])}</sup> ÷ (e<sup>${vn(a)}</sup> + e<sup>${vn(b)}</sup>) = <mark>${pct(share()[i], 2)}</mark></span>` } }; } }),
    chart('neck', 'che', { beginner: 'Che hay không che?', engineer: 'Có và không có nút cổ chai' }, { beginner: 'phần trăm đề giải được, đo thật', engineer: 'bộ đề khó, Qwen3-VL-4B' }, () => [{ label: 'không che', p: PUZZLES.noNeck / 100, text: pct(PUZZLES.noNeck / 100, 1), tone: 'k', hit: !masked }, { label: 'có che', p: PUZZLES.plar / 100, text: pct(PUZZLES.plar / 100, 1), tone: 'v', hit: masked }]),
    chart('bang1', 'do', { beginner: 'Giải được bao nhiêu đề khó?', engineer: 'Bảng 1, trung bình bộ đề khó' }, { beginner: 'cùng một mô hình, khác cách nghĩ', engineer: 'Qwen3-VL-4B, bảy loại câu đố' }, () => ([['nói ra bằng chữ', PUZZLES.text, 'k'], ['không nghĩ, đi luôn', PUZZLES.action, 'q'], ['nghĩ thầm, không thầy (Coconut)', PUZZLES.coconut, 'q'], ['nghĩ thầm, có thầy (PLAR)', PUZZLES.plar, 'v'], ['PLAR, tự luyện thêm', PUZZLES.rl, 'v']] as const).map(([label, v, tone], i) => ({ label, p: v / 80, text: pct(v / 100, 1), tone, hit: i > 2 }))),
    chart('bo', 'do', { beginner: 'Bỏ bớt một thứ thì sao?', engineer: 'Thí nghiệm loại trừ' }, { beginner: 'đủ cả thì được 59,6%', engineer: 'bản đầy đủ: 59,6' }, () => ([['bỏ người thầy', PUZZLES.noTeacher], ['bỏ tấm che', PUZZLES.noNeck], ['chỉ nhìn bàn cờ hiện tại', PUZZLES.noAhead]] as const).map(([label, v]) => ({ label, p: v / 80, text: pct(v / 100, 1), tone: 'k' as const }))),
    chart('nho', 'do', { beginner: 'Đề bắt phải nhớ', engineer: 'Đề che thông tin, Bảng 2' }, { beginner: 'thẻ bài lật lên rồi úp xuống', engineer: 'mê cung nhớ, lật thẻ nhớ' }, () => [{ label: 'quên sau mỗi nước', p: MEMORY_PUZZLE_DELTA.baseline / 80, text: pct(MEMORY_PUZZLE_DELTA.baseline / 100, 1), tone: 'k' }, { label: 'mang theo ý thầm', p: MEMORY_PUZZLE_DELTA.withMemoryLatents / 80, text: pct(MEMORY_PUZZLE_DELTA.withMemoryLatents / 100, 1), tone: 'v', hit: true }]),
    vec('cua1', 'k', { beginner: 'Cửa đầu vào', engineer: 'Embedding' }, { beginner: 'xếp trước câu hỏi', engineer: 'nối vào trước X₀' }, ['tin nhắn', 'câu hỏi'], [GATES.note, GATES.question], { toneOf: mixed, trace: (r) => ({ calc: { beginner: r ? 'Câu hỏi của người dùng, giữ nguyên.' : 'Cả tập tài liệu 100 chữ gói thành <mark>một</mark> hàng số này. Máy đọc 2 hàng thay vì 101.', engineer: r ? 'X₀ của câu hỏi.' : '100 token tài liệu nén còn 1 vị trí: dãy dài 2 thay vì 101.' } }) }),
    vec('dong', 'q', { beginner: 'Dòng suy nghĩ', engineer: 'H ở một tầng' }, { beginner: 'đang chảy qua máy', engineer: 'trạng thái ẩn' }, [''], [GATES.stream]),
    vec('day', 'k', { beginner: 'cộng tin nhắn', engineer: 'phần dư bơm vào' }, { beginner: 'từng số một', engineer: 'cộng từng phần tử' }, [''], [GATES.push], { from: [] }),
    vec('cua2', 'out', { beginner: 'Cửa giữa chừng', engineer: 'H′ = H + phần dư' }, { beginner: 'không dài thêm hàng nào', engineer: 'không thêm vị trí' }, [''], [GATES.stream.map((v, i) => v + GATES.push[i])], { from: ['dong', 'day'], trace: (_, c) => ({ uses: [['dong', [[0, c]]], ['day', [[0, c]]]], calc: `<span class="eq">${num('q', GATES.stream[c])} + ${GATES.push[c] < 0 ? `(${num('k', GATES.push[c])})` : num('k', GATES.push[c])} = <mark>${vn(GATES.stream[c] + GATES.push[c])}</mark></span>` }) }),
    vec('khoa', 'k', { beginner: 'Cửa trí nhớ: nhãn', engineer: 'K trong bộ nhớ đệm' }, { beginner: 'để tìm', engineer: 'khoá' }, ['tin nhắn', 'câu hỏi'], GATES.keys, { toneOf: mixed, shade: (v) => v * 0.6 }),
    vec('gia', 'k', { beginner: 'Cửa trí nhớ: nội dung', engineer: 'V trong bộ nhớ đệm' }, { beginner: 'để lấy ra', engineer: 'giá trị' }, ['tin nhắn', 'câu hỏi'], GATES.values, { toneOf: mixed, shade: (v) => Math.min(1, v / 22), trace: (r) => ({ calc: { beginner: r ? 'Trí nhớ về câu hỏi.' : 'Viết thẳng vào trí nhớ. Máy không phải đọc lại tài liệu, cứ thế trả lời.', engineer: r ? 'K, V của câu hỏi.' : 'Ghi thẳng cặp K, V vào mọi tầng: không cần chạy pha đọc đề cho tài liệu.' } }) }),
    chart('hoi', 'phu', { beginner: 'Trả lời đúng bao nhiêu câu hỏi?', engineer: 'HotpotQA, lấy 100 đoạn' }, { beginner: 'tra 100 đoạn tài liệu', engineer: 'Qwen3.5-9B đóng băng' }, () => [{ label: 'đọc bằng chữ', p: CONTEXT.hotpot.text.right / 100, text: `${vn(CONTEXT.hotpot.text.right)}%, ${vn(CONTEXT.hotpot.text.tokens, 0)} token`, tone: 'k' }, { label: 'bạn gói lại giúp', p: CONTEXT.hotpot.ac.right / 100, text: `${vn(CONTEXT.hotpot.ac.right)}%, ${vn(CONTEXT.hotpot.ac.tokens, 0)} token`, tone: 'v', hit: true }]),
    chart('gon', 'phu', { beginner: 'Tóm tắt việc đang làm dở', engineer: 'Nén hành trình làm việc' }, { beginner: 'mất mấy giây (ngắn là tốt)', engineer: 'giây, Long Code Arena' }, () => [{ label: 'viết bản tóm tắt', p: 1, text: `${vn(CONTEXT.compact.text)} giây`, tone: 'k' }, { label: 'gói thành số', p: CONTEXT.compact.ac / CONTEXT.compact.text, text: `${vn(CONTEXT.compact.ac)} giây`, tone: 'v', hit: true }]),
    chart('chon', 'phu', { beginner: 'Chọn lời giải đúng trong nhiều lời giải', engineer: 'Chọn lời giải đúng, DeepMath-103K' }, { beginner: 'đúng bao nhiêu, mất mấy giây', engineer: 'nhóm bài có cả lời giải đúng lẫn sai' }, () => [{ label: 'đọc hết bằng chữ', p: CONTEXT.judge.text.right / 100, text: `${vn(CONTEXT.judge.text.right)}%, ${vn(CONTEXT.judge.text.seconds)} giây`, tone: 'k' }, { label: 'gói thành số', p: CONTEXT.judge.ac.right / 100, text: `${vn(CONTEXT.judge.ac.right)}%, ${vn(CONTEXT.judge.ac.seconds)} giây`, tone: 'v', hit: true }]),
  ], [['pile', 'bang1', 'hoi'], ['ban0', 'diem', 'cua1'], ['ban1', 'nap', 'dong', 'day'], ['ban2', 'nhin', 'cua2'], ['ban3', 'khoa', 'gia'], ['ban4', 'tong', 'duoc', 'neck', 'bo', 'nho', 'gon', 'chon']]);

  ex.stage.addEventListener('click', (event) => {
    if (view !== 'thay') return;
    const cell = (event.target as HTMLElement).closest<HTMLElement>('.ex-cell');
    if (!cell) return;
    const at = Number(cell.dataset.r) * SIZE + Number(cell.dataset.c);
    if (at === START || at === GOAL) return;
    if (!walls.delete(at)) walls.add(at);
    ex.clear(); ex.refresh();
  });

  const count = ex.slider({ beginner: 'Ván dài mấy nước', engineer: 'Số nước đi', expert: 'Số nước đi' }, { min: 5, max: 40, step: 5, value: moves, format: (v) => `${v} nước` }, (v) => { moves = v; });
  const hide = ex.toggle({ beginner: 'Che phần chữ lại', engineer: 'Bật mặt nạ', expert: 'Bật mặt nạ' }, false, (v) => { masked = v; ex.clear(); });
  const [countEl, hideEl] = [...ex.controls.children] as HTMLElement[];
  ex.onRefresh(() => {
    countEl.hidden = view !== 'dem'; hideEl.hidden = view !== 'che';
    const path = road();
    if (view === 'dem') ex.idle({ beginner: `Ván ${moves} nước, nói ra hết thì phải viết ${moves} × 486 = <mark>${vn(moves * 486, 0)}</mark> chữ. Nghĩ thầm chỉ cần ${moves} × 10 = <mark>${vn(moves * 10, 0)}</mark> ý.`, engineer: `${moves} × 486 = ${vn(moves * 486, 0)} token, ${moves} × 10 = ${vn(moves * 10, 0)} vector: ít hơn <mark>48,6 lần</mark>.` });
    else if (view === 'thay') ex.idle(path ? { beginner: `Thầy tìm ra đường ngắn nhất: <mark>${path.length - 1} nước</mark>. Trò phải đoán được mình sẽ đứng ở đâu sau 1, 2, 3 và 4 nước.`, engineer: `Lời giải tối ưu dài <mark>${path.length - 1}</mark>. Nhóm vector thứ j học giải mã ra bàn cờ ở t + j, cùng nước đi và số nước còn lại.` } : { beginner: 'Bí rồi! Không còn đường nào tới đích. Trò cũng phải học cách nhận ra lúc <mark>bí</mark>.', engineer: 'Không có lời giải: nhãn “ngõ cụt” bằng 1.' });
    else if (view === 'che') ex.idle({ beginner: masked ? 'Phần chữ bị che. Muốn ra tay, máy buộc phải nhìn vào mười ý thầm, nên mười ý ấy phải chứa kế hoạch thật.' : 'Chữ dễ đọc hơn nên máy nhìn gần hết vào đó. Mười ý thầm chỉ để làm cảnh.', engineer: masked ? 'Mọi thông tin từ quan sát tới hành động phải đi qua 10 vector.' : 'Không có mặt nạ thì các vector bị bỏ qua; thêm vector cũng không ích gì.' });
    else if (view === 'do') ex.idle({ beginner: `Nghĩ thầm mà không có thầy thì chỉ hơn đi bừa một chút. Có thầy dạy nhìn trước, từ ${vn(PUZZLES.coconut)}% lên <mark>${vn(PUZZLES.plar)}%</mark>.`, engineer: `Bỏ nhãn từ bộ giải thì còn ${vn(PUZZLES.noTeacher)}, thấp hơn cả bản không nghĩ gì (${vn(PUZZLES.action)}).` });
    else if (view === 'cua') ex.idle({ beginner: 'Bấm vào từng bảng để xem tin nhắn (màu đỏ cam) chui vào máy ở chỗ nào.', engineer: 'Mô hình đọc được giữ nguyên trọng số; chỉ bộ mã hoá sinh ra các vector đỏ cam là được học.' });
    else ex.idle({ beginner: `Tra 100 đoạn tài liệu: từ 12.100 chữ còn <mark>1.300</mark>, mà trả lời đúng nhiều hơn một chút.`, engineer: 'AC với k = 100 ngang với văn bản ở k = 200, ít hơn khoảng 19 lần token.' });
  });
  const show = (next: View, set: { masked?: boolean } = {}) => () => { view = next; masked = set.masked ?? false; raw = [10, 2]; walls = new Set(WALLS); hide.set(masked); count.set(moves); ex.clear(); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Nói ra thành lời thì tốn', engineer: 'Chi phí của suy luận bằng chữ', expert: 'Chi phí của suy luận bằng chữ' }, enter: show('dem'),
      text: { beginner: 'Máy chơi giải đố. Trước mỗi nước, nó viết ra điều mình nghĩ: 486 chữ. Cách khác: nghĩ thầm bằng 10 ý, mỗi ý là một dãy số dài. Kéo cho ván dài thêm.', engineer: 'Mô hình thế giới bằng chữ mô tả bàn cờ sau mỗi nước rồi mới chọn. PLAR thay đoạn ấy bằng 10 vector liên tục.', expert: 'Điều đáng chú ý không phải là rẻ hơn, mà là rẻ hơn và đúng hơn cùng lúc.' } },
    { title: { beginner: 'Thầy giải sẵn, trò đoán trước', engineer: 'Nhãn từ bộ giải: trạng thái ở t + j', expert: 'Giám sát bằng thông tin chỉ có lúc huấn luyện' }, enter: show('thay'),
      text: { beginner: 'Thầy biết đường ngắn nhất. Trò phải nghĩ thầm sao cho từ mười ý ấy đọc ra được bàn cờ sau 1, 2, 3, 4 nước. Bấm vào ô để xây hoặc phá tường.', engineer: 'Năm nhóm, mỗi nhóm hai vector. Các đầu giải mã chỉ dùng khi huấn luyện rồi bỏ đi.', expert: 'Đây là mô hình thế giới học trong không gian ẩn, với bộ giải làm người thầy. Không có bộ giải thì không có nhãn.' } },
    { title: { beginner: 'Che đường tắt lại', engineer: 'Nút cổ chai bằng mặt nạ chú ý', expert: 'Không có cổ chai thì vector bị bỏ qua' }, enter: show('che'), select: ['nhin', 1, 0],
      text: { beginner: 'Nếu vẫn được nhìn thẳng vào chữ và ảnh, máy sẽ lười, chẳng thèm dùng mười ý thầm. Bật tấm che lên xem.', engineer: 'Token hành động chỉ được chú ý vào các vector ẩn, không được nhìn ảnh hay chữ.', expert: 'Cùng một bài học với bộ tự mã hoá: biểu diễn chỉ có ý nghĩa khi thông tin buộc phải đi qua nó.' } },
    { title: { beginner: 'Đo thật trên câu đố', engineer: 'PLAR, Bảng 1 và 2', expert: 'Phần nào tạo ra lợi ích' }, enter: show('do'),
      text: { beginner: 'Bảy loại câu đố: đẩy thùng, xếp số, tháp Hà Nội, mê cung, lật thẻ… So các cách nghĩ khác nhau.', engineer: 'Thêm nhãn nhìn trước đem lại 5 tới 9 điểm trên đề khó. Gấp đôi số vector mỗi nước chỉ thêm chưa tới một điểm.', expert: 'Bỏ người thầy thì còn kém hơn không nghĩ. Không gian ẩn tự nó không sinh ra suy luận.' } },
    { title: { beginner: 'Nhờ bạn đọc hộ', engineer: 'Activation Context: ba cửa ghi vào mô hình', expert: 'Ba cửa, ba mức quyền' }, enter: show('cua'), select: ['cua2', 0, 0],
      text: { beginner: 'Lan đang bận giải đố. Tú đọc hộ quyển luật dày rồi chuyền tin vào đầu Lan, qua một trong ba cửa: trước câu hỏi, giữa dòng suy nghĩ, hoặc thẳng vào trí nhớ.', engineer: 'Mô hình chính đóng băng. Bộ mã hoá nhỏ học cách ghi embedding, phần dư, hoặc K và V.', expert: 'Ghi K, V vào mọi tầng mạnh nhất nhưng đòi mô hình thuần attention và quyền ghi vào bộ nhớ đệm.' } },
    { title: { beginner: 'Đọc hộ giúp được bao nhiêu?', engineer: 'Ba tác vụ, mô hình đọc đóng băng', expert: 'Lợi nhất ở việc đọc nhiều, trả lời ngắn' }, enter: show('phu'),
      text: { beginner: 'Ba việc đo thật: tra tài liệu, tóm tắt việc dở dang, và chọn lời giải đúng.', engineer: 'Bộ mã hoá là Qwen3.5-2B, mô hình đọc là Qwen3.5-9B giữ nguyên trọng số.', expert: 'Với việc chọn lời giải, một bản tinh chỉnh LoRA vẫn nhỉnh hơn: 88,3% so với 86,6%.' } },
  ]);
});
