import { explorer, num, pct, vn, word, type Block, type Cell, type MatrixBlock } from '../../_shared/o-ly/kit';
import { bars } from '../../_shared/o-ly/parts';
import { absorb, gigabytes, HEADS, NOTES, stored, ticket, unpack, withPlace, work, type Head } from './model';

const PAGES = ['trang 1', 'trang 2', 'trang 3'];
const STORES = [3, 10, 100, 1000, 10_000, 100_000];
type Scene = 'kho' | 'tinh' | 'dem' | 've';

explorer('mla-explainer', (ex) => {
  let scene: Scene = 'kho', head: Head = 'an', route: 'kho' | 'hoi' = 'kho', store = 0;
  const q = { an: [...HEADS.an.q], binh: [...HEADS.binh.q] };
  const on = (...names: Scene[]) => names.includes(scene);
  const both = [0, 1], pair = (i: number): Cell[] => both.map((j) => [i, j] as const);
  const scores = () => (route === 'kho' ? unpack(head, q[head]) : absorb(head, q[head])).scores;
  const sum = (a: readonly number[], b: readonly number[], ta: 'q' | 'k' | 'v' | 'w', tb: 'q' | 'k' | 'v' | 'w') => a.map((x, i) => `${num(ta, x)} × ${num(tb, b[i])}`).join(' + ');
  const who = () => HEADS[head].name;

  const cabinet = [['Mỗi bạn một bộ', stored.mha, 'k'], ['Chung theo nhóm', stored.gqa, 'w'], ['Một tờ chung', stored.mla, 'v']] as const;
  const perToken: Block = { ...bars('so', { beginner: 'Mỗi chữ chiếm mấy con số', engineer: 'Số phải lưu mỗi token, mỗi lớp', expert: 'Phần tử cache mỗi token, mỗi lớp' },
    () => cabinet.map(([label, n, tone]) => ({ label, tone, p: n / stored.mha, text: vn(n), hit: n === stored.mla })), { beginner: '128 bạn cùng nghe truyện', engineer: 'MHA 128 head, GQA 8 nhóm, MLA 512 + 64', expert: 'cấu hình DeepSeek-V3' }), hidden: () => !on('kho') };
  const total: Block = { ...bars('gb', { beginner: 'Cả cái kho nặng bao nhiêu', engineer: 'Tổng bộ nhớ cho 8 yêu cầu', expert: 'GB cache cho 8 yêu cầu' },
    () => cabinet.map(([label, n, tone]) => { const gb = gigabytes(n, 8, 131_072); return { label, tone, p: n / stored.mha, text: `${vn(gb, gb < 100 ? 1 : 0)} GB`, hit: n === stored.mla }; }), { beginner: '8 người, mỗi người 131.072 chữ', engineer: '131.072 token mỗi yêu cầu, 61 lớp, 2 byte mỗi số', expert: '131.072 token, 61 lớp, 2 byte' }), hidden: () => !on('kho') };

  // Thứ phải đeo kính đứng ở cột đầu, thứ để nguyên đứng ở cột sau: nhìn chỗ đứng là thấy hai cách khác nhau ở đâu.
  const longWay = () => on('tinh', 'dem') && route === 'kho', shortWay = () => on('tinh', 'dem') && route === 'hoi';
  const notes = (id: string, shown: () => boolean): MatrixBlock => ({
    id, tone: 'v', from: [], hidden: () => !shown(), rows: () => PAGES, cols: () => 2, value: (i, j) => NOTES[i][j],
    title: { beginner: 'Tờ tóm tắt chung', engineer: 'Bản nén c', expert: 'c, thứ duy nhất được lưu' }, note: { beginner: 'cả lớp dùng chung', engineer: '3 trang × 2 số', expert: 'DeepSeek-V3: 512 số' },
    trace: (i) => ({ calc: { beginner: `Trang ${i + 1} chỉ được ghi lại bằng hai số: ${num('v', NOTES[i][0])} và ${num('v', NOTES[i][1])}. Ai cũng nhìn cùng tờ này.`, engineer: `c<sub>${i + 1}</sub> = (${vn(NOTES[i][0])}; ${vn(NOTES[i][1])}). DeepSeek-V3 dùng 512 số cho mỗi token.`, expert: 'Bản nén được học sao cho mọi head dựng lại được khoá và giá trị của mình. Nén quá tay thì các head tranh nhau 512 số này.' } }),
  });
  const glasses: MatrixBlock = {
    id: 'w', tone: 'w', from: [], hidden: () => !on('tinh', 'dem'), rows: () => 2, cols: () => 2, value: (i, j) => HEADS[head].W[i][j],
    title: { beginner: 'Cặp kính riêng', engineer: 'W<sup>UK</sup> của head', expert: 'W<sup>UK</sup>' }, note: { beginner: 'mỗi bạn một cặp', engineer: '2 × 2, tham số đã học', expert: 'giữ góc nhìn riêng của head' },
    trace: () => ({ calc: { beginner: `Kính của ${who()}: đeo vào thì hai số trên tờ giấy biến thành hai số khác. Đổi sang bạn khác, kính cũng khác.`, engineer: 'Ma trận nâng chiều riêng của từng head, nằm trong trọng số chứ không nằm trong cache.', expert: 'Vì W<sup>UK</sup> riêng cho từng head nên MLA không ép các head chung khoá như GQA.' } }),
  };
  const question = (id: string, shown: () => boolean): MatrixBlock => ({
    id, tone: 'q', from: [], hidden: () => !shown(), rows: () => 1, cols: () => 2, value: (_, j) => q[head][j], edit: (_, j, x) => { q[head][j] = x; },
    title: { beginner: 'Câu hỏi', engineer: 'Query q', expert: 'q của token mới' }, note: { beginner: 'bấm hai lần để sửa', engineer: 'bấm hai lần để sửa', expert: 'một hàng duy nhất' },
    trace: () => ({ calc: { beginner: `${who()} đang tìm một điều. Điều ấy cũng được viết bằng hai con số.`, engineer: 'Khi sinh từng chữ, mỗi bước chỉ có một query mới cho mỗi head.', expert: 'Một query gặp hàng nghìn bản nén: sự bất cân xứng này làm nên cả mẹo.' } }),
  });
  const keys: MatrixBlock = {
    id: 'k', tone: 'k', from: ['c', 'w'], hidden: () => !longWay(), rows: () => PAGES, cols: () => 2, value: (i, j) => unpack(head).keys[i][j],
    title: { beginner: 'Cả kho đã dịch', engineer: 'k = W<sup>UK</sup>c', expert: 'Giải nén cả kho' }, note: { beginner: 'mỗi trang phải đeo kính một lần', engineer: 'tính lại ở mỗi bước', expert: 'mất hết lợi ích của việc nén' },
    trace: (i, j) => ({ uses: [['c', pair(i)], ['w', pair(j)]], calc: { beginner: `Nhìn trang ${i + 1} qua cặp kính: <span class="eq">${sum(HEADS[head].W[j], NOTES[i], 'w', 'v')} = <mark>${vn(unpack(head).keys[i][j])}</mark></span>`, engineer: `<span class="eq">${sum(HEADS[head].W[j], NOTES[i], 'w', 'v')} = <mark>${vn(unpack(head).keys[i][j])}</mark></span>, lặp lại cho mọi token trong cache.`, expert: `<span class="eq"><mark>${vn(unpack(head).keys[i][j])}</mark></span>. Đi đường này thì băng thông tiết kiệm được lại mất vào phép tính.` } }),
  };
  const asked: MatrixBlock = {
    id: 'a', tone: 'q', from: ['q', 'w'], hidden: () => !shortWay(), rows: () => 1, cols: () => 2, value: (_, j) => absorb(head, q[head]).asked[j],
    title: { beginner: 'Câu hỏi đã dịch', engineer: 'q̃ = (W<sup>UK</sup>)ᵀq', expert: 'q̃, tính một lần' }, note: { beginner: 'chỉ dịch một lần', engineer: 'một lần mỗi bước', expert: 'dời dấu ngoặc trong qᵀ(Wc)' },
    trace: (_, j) => ({ uses: [['q', pair(0)], ['w', both.map((i) => [i, j] as const)]], calc: { beginner: `Dịch câu hỏi sang ngôn ngữ của tờ giấy: <span class="eq">${sum(q[head], both.map((i) => HEADS[head].W[i][j]), 'q', 'w')} = <mark>${vn(absorb(head, q[head]).asked[j])}</mark></span>`, engineer: `<span class="eq">${sum(q[head], both.map((i) => HEADS[head].W[i][j]), 'q', 'w')} = <mark>${vn(absorb(head, q[head]).asked[j])}</mark></span>. Dùng lại cho mọi token cũ.`, expert: 'qᵀ(Wc) = (Wᵀq)ᵀc. Phép nhân ma trận kết hợp được, nên kết quả bằng nhau từng con số.' } }),
  };
  const result: MatrixBlock = {
    id: 's', tone: 'out', hidden: () => !on('tinh', 'dem'), rows: () => PAGES, cols: () => 1, value: (i) => scores()[i],
    title: { beginner: 'Điểm hợp nhau', engineer: 'Điểm chú ý', expert: 'Điểm, hai đường như nhau' }, note: { beginner: 'cao là đúng trang cần tìm', engineer: 'chưa chia căn, chưa softmax', expert: 'không xấp xỉ' },
    trace: (i) => (route === 'kho'
      ? { uses: [['k', pair(i)], ['q2', pair(0)]], calc: `<span class="eq">${sum(q[head], unpack(head).keys[i], 'q', 'k')} = <mark>${vn(scores()[i])}</mark></span>` }
      : { uses: [['a', pair(0)], ['c2', pair(i)]], calc: { beginner: `Hỏi thẳng tờ giấy, không cần đeo kính: <span class="eq">${sum(absorb(head, q[head]).asked, NOTES[i], 'q', 'v')} = <mark>${vn(scores()[i])}</mark></span>`, engineer: `<span class="eq">${sum(absorb(head, q[head]).asked, NOTES[i], 'q', 'v')} = <mark>${vn(scores()[i])}</mark></span>, đúng bằng cách dài.` } }),
  };
  const effort: Block = { ...bars('viec', { beginner: 'Phải nhân bao nhiêu lần', engineer: 'Số phép nhân cho một lần hỏi', expert: 'Phép nhân mỗi bước' },
    () => { const n = work(STORES[store]); return ([['Dịch cả kho', n.unpack, 'k', 'kho'], ['Dịch câu hỏi', n.absorb, 'q', 'hoi']] as const).map(([label, x, tone, id]) => ({ label, tone, p: x / n.unpack, text: vn(x), hit: id === route })); },
    { beginner: 'thử kéo cho kho dài ra', engineer: 'kho dài thì số hạng dịch câu hỏi không đáng kể', expert: 'với cỡ thật của DeepSeek-V3, chênh 128 lần' }), hidden: () => !on('dem') };

  const place = () => withPlace(head, q[head]);
  const column = (id: string, tone: MatrixBlock['tone'], title: MatrixBlock['title'], note: MatrixBlock['note'], value: (i: number) => number, trace: MatrixBlock['trace'], extra: Partial<MatrixBlock> = {}): MatrixBlock => ({ id, tone, title, note, rows: () => PAGES, cols: () => 1, value, trace, hidden: () => !on('ve'), ...extra });
  const tickets: MatrixBlock = {
    id: 'v', tone: 'k', from: [], hidden: () => !on('ve'), rows: () => PAGES, cols: () => 2, value: (i, j) => ticket(i + 1)[j],
    title: { beginner: 'Tấm vé số trang', engineer: 'Khoá vị trí k<sup>R</sup>', expert: 'k<sup>R</sup>, dùng chung mọi head' }, note: { beginner: 'mỗi trang quay kim thêm một nấc', engineer: 'có RoPE, 64 số ở DeepSeek-V3', expert: 'nhánh duy nhất có RoPE' },
    trace: (i) => ({ calc: { beginner: `Vé của trang ${i + 1}: kim quay ${30 * (i + 1)} độ. Nhìn góc kim là biết trang nào.`, engineer: `RoPE quay ${30 * (i + 1)}°. Đây là ví dụ hai chiều; DeepSeek-V3 dùng 64 chiều, 32 tốc độ quay.`, expert: 'Nếu quay luôn cả c thì mỗi token có một phép quay riêng kẹt giữa q và W<sup>UK</sup>, và không dời dấu ngoặc được nữa.' } }),
  };

  ex.graph([
    perToken, total, notes('c', () => longWay() || on('ve')), question('q', shortWay), glasses, keys, asked, question('q2', longWay), notes('c2', shortWay), result, effort, tickets,
    column('cs', 'q', { beginner: 'Điểm nội dung', engineer: 'q̃ · c', expert: 'q̃ᵀc' }, { beginner: 'hỏi trên tờ tóm tắt', engineer: 'nhánh không có RoPE', expert: 'hấp thụ được' }, (i) => place().content[i], (i) => ({ uses: [['c', pair(i)]], calc: `<span class="eq">${sum(absorb(head, q[head]).asked, NOTES[i], 'q', 'v')} = <mark>${vn(place().content[i])}</mark></span>` }), { from: ['c'] }),
    column('ps', 'k', { beginner: 'Điểm vị trí', engineer: 'q<sup>R</sup> · k<sup>R</sup>', expert: '(q<sup>R</sup>)ᵀk<sup>R</sup>' }, { beginner: 'hỏi trên tấm vé', engineer: 'trang càng gần, điểm càng cao', expert: 'nhánh riêng, rất nhỏ' }, (i) => place().place[i], (i) => ({ uses: [['v', pair(i)]], calc: { beginner: `Chữ đang viết nằm ngay sau trang 3. Kim của trang ${i + 1} lệch ${30 * (3 - i)} độ so với nó, nên được <mark>${vn(place().place[i])}</mark> điểm.`, engineer: `<span class="eq">4 × cos ${30 * (3 - i)}° = <mark>${vn(place().place[i])}</mark></span>` } }), { from: ['v'] }),
    column('tong', 'out', { beginner: 'Cộng hai điểm', engineer: 'Tổng chia √(2 + 2)', expert: 'Tổng chia √(d<sub>h</sub> + d<sub>R</sub>)' }, { beginner: 'rồi chia 2 cho gọn', engineer: 'chia căn của tổng số chiều', expert: 'hai nhánh cộng nhau' }, (i) => place().total[i], (i) => ({ uses: [['cs', [[i, 0]]], ['ps', [[i, 0]]]], calc: `<span class="eq">(${num('q', place().content[i])} + ${num('k', place().place[i])}) : 2 = <mark>${vn(place().total[i])}</mark></span>` }), { from: ['cs', 'ps'] }),
    column('p', 'w', { beginner: 'Chia phần chú ý', engineer: 'softmax', expert: 'softmax' }, { beginner: 'cộng lại đủ 100%', engineer: 'trọng số chú ý', expert: 'trọng số' }, (i) => place().weights[i], (i) => ({ uses: [['tong', [[0, 0], [1, 0], [2, 0]]]], calc: { beginner: `Trang 1 và trang 3 có nội dung hợp như nhau. Nhờ tấm vé, trang ${i + 1} nhận <mark>${pct(place().weights[i])}</mark>.`, engineer: `softmax(${place().total.map((x) => vn(x)).join('; ')}) = <mark>${pct(place().weights[i])}</mark> cho ${PAGES[i]}.` } }), { from: ['tong'], text: (_, __, x) => pct(x), shade: (x) => x }),
  ], [['so', 'c', 'q', 'w', 'v'], ['gb', 'k', 'a', 'q2', 'c2'], ['s', 'cs', 'ps'], ['viec', 'tong'], ['p']]);

  const pick = ex.choice({ beginner: 'Cách hỏi', engineer: 'Đường tính', expert: 'Đường tính' }, [['kho', 'Dịch cả kho'], ['hoi', 'Dịch câu hỏi']], 'kho', (x) => { route = x as typeof route; });
  ex.choice({ beginner: 'Ai đang hỏi', engineer: 'Head', expert: 'Head' }, [['an', 'An'], ['binh', 'Bình']], 'an', (x) => { head = x as Head; });
  const size = ex.slider({ beginner: 'Kho có mấy trang', engineer: 'Số token trong cache', expert: 'Số token trong cache' }, { min: 0, max: STORES.length - 1, step: 1, value: 0, format: (i) => vn(STORES[i]) }, (i) => { store = i; });
  const go = (next: Scene, by: typeof route = route, pages = store) => () => { scene = next; route = by; store = pages; pick.set(by); size.set(pages); ex.refresh(); };

  ex.setSteps([
    { title: { beginner: 'Ba cách cất sổ', engineer: 'MHA, GQA và MLA lưu gì?', expert: 'Cache là chi phí chính của ngữ cảnh dài' }, enter: go('kho'),
      text: { beginner: 'Mỗi bạn giữ sổ riêng thì tủ đầy ắp. Chung sổ theo nhóm thì nhẹ hơn, nhưng cả nhóm nhìn giống nhau. Một tờ chung là nhẹ nhất, mà ai cũng còn cặp kính riêng.', engineer: 'MHA lưu 2 × 128 × 128 số cho mỗi token ở mỗi lớp. GQA 8 nhóm lưu 2 × 8 × 128. MLA lưu 512 số nội dung và 64 số vị trí, ít hơn MHA 57 lần.', expert: 'So với GQA 8 nhóm, MLA nhỏ hơn 3,6 lần. Con số 93,3% trong bài báo DeepSeek-V2 là so với mô hình đời trước, không phải so với MHA cùng cỡ.' } },
    { title: { beginner: 'Cách dài: dịch cả kho', engineer: 'Giải nén rồi mới tính điểm', expert: 'Giải nén: mất hết phần tiết kiệm' }, enter: go('tinh', 'kho'), focus: ['c', 'w', 'q2', 'k', 's'], select: ['s', 0, 0], sweep: 's',
      text: { beginner: 'Cả kho đi qua cặp kính. An nhìn từng trang, chép ra bản dịch, rồi mới đem câu hỏi ra so. Ba trang thì ba lần đeo kính.', engineer: 'k = W<sup>UK</sup>c cho mọi token, rồi q · k. Điểm ra 10; 5; 10.', expert: 'Lúc huấn luyện và đọc đề thì đây lại là đường rẻ hơn, vì số query cũng nhiều như số token.' } },
    { title: { beginner: 'Cách ngắn: dịch câu hỏi', engineer: 'Hấp thụ W vào query', expert: 'Dời dấu ngoặc' }, enter: go('tinh', 'hoi'), focus: ['c2', 'w', 'q', 'a', 's'], select: ['s', 0, 0], sweep: 's',
      text: { beginner: 'Đổi chỗ: câu hỏi đi qua cặp kính, đúng một lần, còn kho để nguyên. Rồi hỏi thẳng từng trang. Điểm vẫn là 10; 5; 10.', engineer: 'q̃ = (W<sup>UK</sup>)ᵀq rồi q̃ · c. Kết quả bằng nhau từng con số, vì phép nhân ma trận kết hợp được.', expert: 'Với value cũng vậy: cộng có trọng số trên c trước, nhân W<sup>UV</sup> một lần sau cùng. Cache không bao giờ phải nở ra.' } },
    { title: { beginner: 'Kho càng dài, lợi càng nhiều', engineer: 'Đếm phép nhân', expert: 'Khi nào hấp thụ mới có lợi' }, enter: go('dem', 'hoi', 3), focus: ['s', 'viec'], select: ['s', 0, 0],
      text: { beginner: 'Kéo cho kho dài 1.000 trang. Dịch cả kho phải nhân 6.000 lần. Dịch câu hỏi chỉ 2.004 lần.', engineer: 'Ở ví dụ này mỗi trang chỉ có hai số nên chênh ba lần. Với 128 chiều và bản nén 512 của DeepSeek-V3, chênh 128 lần.', expert: 'Đọc đề 32K token thì ngược lại: tính thẳng trên bản nén 512 chiều đắt gấp 4 so với khoá 128 chiều. Hệ thống thật giữ cả hai đường.' } },
    { title: { beginner: 'Số trang đi đường riêng', engineer: 'Tách riêng nhánh có RoPE', expert: 'Cái giá của mẹo dời dấu ngoặc' }, enter: go('ve', 'hoi'), select: ['p', 2, 0],
      text: { beginner: 'Trang 1 và trang 3 cùng được 10 điểm nội dung. Muốn biết trang nào gần hơn, máy hỏi thêm tấm vé số trang rồi cộng vào.', engineer: 'RoPE chen một phép quay phụ thuộc vị trí vào giữa q và W<sup>UK</sup>, làm hỏng việc dời dấu ngoặc. Nên vị trí có khoá riêng, cộng ở cuối.', expert: '64 số vị trí dùng chung cho 128 head. Head nào sống nhờ định vị chính xác thì phải chia nhau tấm vé này.' } },
  ]);
  ex.idle(`Bấm vào một ô để xem nó được tính từ đâu. ${word('v', 'Xanh lá')} là thứ nằm trong kho, ${word('q', 'xanh dương')} là câu hỏi.`);
});
