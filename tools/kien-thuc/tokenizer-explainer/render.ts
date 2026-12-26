import { explorer, h, type CustomBlock } from '../../_shared/o-ly/kit';
import { bars } from '../../_shared/o-ly/parts';
import { CORPUS, encode, pairs, tokenCount, vocabulary, type Merge } from './model';

explorer('tokenizer-explainer', (ex) => {
  let merges: Merge[] = [], typed = 'canh';
  const known = () => new Set(vocabulary(merges));
  const chips = (pieces: string[]) => h('span', { class: 'bpe-chips' }, ...pieces.map((piece) => h('span', { class: `bpe-chip${piece.length > 1 ? ' is-long' : ''}${known().has(piece) ? '' : ' is-new'}` }, piece)));
  const merge = () => { const top = pairs(merges)[0]; if (top && top.count > 1) merges.push(top.pair); };
  const words = h('div', { class: 'ex-plug bpe-words' }), test = h('div', { class: 'ex-plug bpe-test' }), vocab = h('div', { class: 'ex-plug bpe-vocab' });
  const input = h('input', { class: 'input', value: typed, maxlength: 14, 'aria-label': 'Gõ một từ để cắt', autocomplete: 'off', spellcheck: 'false' });
  const result = h('div', {});
  test.append(input, result);
  input.addEventListener('input', () => { typed = input.value.trim().toLowerCase(); ex.refresh(); });
  const blocks: CustomBlock[] = [
    { id: 'words', el: words, title: { beginner: 'Các từ đã đọc', engineer: 'Kho chữ', expert: 'Kho chữ' }, note: { beginner: 'số bên phải là số lần gặp', engineer: 'từ và tần suất', expert: 'ranh giới từ đã cắt trước' }, render: () => words.replaceChildren(...CORPUS.map(([word, times]) => h('p', {}, chips(encode(word, merges)), h('b', {}, `× ${times}`))), h('p', { class: 'bpe-sum' }, `Tổng cộng ${tokenCount(merges)} mảnh`)) },
    bars('pairs', { beginner: 'Cặp nào hay đứng cạnh nhau?', engineer: 'Đếm cặp kề nhau', expert: 'Đếm cặp kề nhau' }, () => { const all = pairs(merges), top = all[0]?.count ?? 1; return all.slice(0, 7).map(({ pair, count }, i) => ({ label: `${pair[0]} + ${pair[1]}`, p: count / Math.max(20, top), text: `${count} lần`, tone: 'k' as const, hit: i === 0 && count > 1 })); }, { beginner: 'cặp trên cùng sẽ được gộp', engineer: 'đã nhân với tần suất của từ', expert: 'hoà nhau thì lấy cặp gặp trước' }),
    { id: 'vocab', el: vocab, title: { beginner: 'Từ điển của máy', engineer: 'Từ vựng', expert: 'Từ vựng' }, note: { beginner: 'mỗi mảnh có một số', engineer: 'ký tự gốc, rồi tới các lần gộp', expert: 'thứ tự gộp là một phần của mô hình' }, render: () => vocab.replaceChildren(...vocabulary(merges).map((piece, id) => h('span', { class: `bpe-entry${piece.length > 1 ? ' is-long' : ''}` }, h('b', {}, piece), h('i', {}, String(id))))) },
    { id: 'test', el: test, title: { beginner: 'Thử một từ mới', engineer: 'Mã hoá một từ mới', expert: 'Mã hoá từ ngoài kho' }, note: { beginner: 'gõ từ bạn thích', engineer: 'áp dụng các lần gộp theo đúng thứ tự', expert: 'tham lam theo thứ tự gộp' }, render: () => { const pieces = encode(typed, merges), missing = pieces.filter((piece) => !known().has(piece)); result.replaceChildren(chips(pieces), h('p', {}, `${pieces.length} mảnh${missing.length ? `. Chưa có trong từ điển: ${missing.join(', ')}` : ''}`)); } },
  ];
  ex.graph(blocks, [['words'], [{ op: 'đếm' }], ['pairs'], [{ op: 'gộp' }], ['vocab'], ['test']]);
  ex.idle({ beginner: 'Mỗi lần gộp, từ điển thêm một mảnh mới và các từ được viết ngắn hơn.', engineer: 'Mỗi lần gộp thêm đúng một mục vào từ vựng. Cỡ từ vựng = số ký tự gốc + số lần gộp.', expert: 'Cỡ từ vựng là núm chỉnh duy nhất: chuỗi ngắn hơn đổi lấy bảng embedding to hơn và nhiều token hiếm hơn.' });
  ex.button('Gộp cặp nhiều nhất', merge);
  ex.button('Làm lại từ đầu', () => { merges = []; });
  const to = (n: number, text?: string) => { merges = []; for (let i = 0; i < n; i++) merge(); if (text) { typed = text; input.value = text; } ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Lúc đầu, mỗi chữ cái một mảnh', engineer: 'Khởi đầu từ ký tự', expert: 'Khởi đầu từ byte hay ký tự?' }, text: { beginner: 'Máy chưa biết gì cả. Từ “nhanh” với nó là năm chữ cái rời: n, h, a, n, h.', engineer: '19 lần xuất hiện của sáu từ thành 66 mảnh. Từ vựng ban đầu là tập các ký tự xuất hiện trong kho.', expert: 'Bắt đầu từ 256 byte thì không bao giờ có ký tự lạ, nhưng một chữ tiếng Việt có dấu tốn 2 đến 3 byte trước khi được gộp.' }, focus: ['words'], enter: () => to(0, 'canh') },
    { title: { beginner: 'Đếm các cặp đứng cạnh nhau', engineer: 'Cặp n + h dẫn đầu', expert: 'Chỉ tần suất, không có nghĩa' }, text: { beginner: '“n” rồi “h” gặp tới 20 lần, nhiều hơn mọi cặp khác. Vậy dán “n” với “h” thành một mảnh “nh”.', engineer: 'nhanh góp 2 × 5, nhà 3, anh 4, xanh 3: tổng 20. Đếm phải nhân với tần suất của từ.', expert: 'Thuật toán không biết “nh” là phụ âm của tiếng Việt. Nó tìm thấy vì phụ âm ghép vốn hay đi cùng nhau.' }, focus: ['words', 'pairs'], enter: () => to(0) },
    { title: { beginner: 'Gộp rồi đếm lại', engineer: 'Lần gộp thứ hai: a + nh', expert: 'Vần nổi lên từ thống kê' }, text: { beginner: 'Giờ cặp “a” và “nh” dẫn đầu với 12 lần. Dán tiếp thành “anh”. Máy vừa tự tìm ra vần “anh”, không ai dạy!', engineer: 'Sau “nh”, cặp a + nh có 5 + 4 + 3 = 12 lần. Hai lần gộp đưa 66 mảnh xuống còn 34.', expert: 'Trùng với vần thật là may mắn của dữ liệu. Với kho lệch chủ đề, BPE vui vẻ gộp những mảnh vô nghĩa nhưng phổ biến.' }, focus: ['words', 'pairs', 'vocab'], enter: () => to(2) },
    { title: { beginner: 'Cắt một từ chưa từng gặp', engineer: 'Mã hoá theo thứ tự gộp', expert: 'Tổng quát hoá nhờ mảnh nhỏ' }, text: { beginner: 'Từ “canh” chưa có trong kho. Nhưng máy đã biết “c” và “anh”, nên cắt thành hai mảnh là đọc được.', engineer: 'canh → c a nh → c anh. Phải áp dụng đúng thứ tự đã học; đổi thứ tự gộp là đổi kết quả.', expert: 'Thử gõ “khanh”: k chưa có trong từ vựng. BPE theo ký tự cần token “lạ”, BPE theo byte thì không.' }, focus: ['vocab', 'test'], enter: () => to(2, 'canh') },
    { title: { beginner: 'Gộp nhiều quá thì sao?', engineer: 'Từ vựng lớn hay chuỗi dài?', expert: 'Cỡ từ vựng là một đánh đổi' }, text: { beginner: 'Gộp thêm nữa thì cả từ “nhanh” thành một mảnh. Viết ngắn hơn, nhưng từ điển dày hơn và có những mảnh hiếm khi dùng.', engineer: 'Từ vựng lớn làm chuỗi ngắn, attention rẻ hơn; đổi lại bảng embedding và softmax đầu ra to hơn.', expert: 'Mảnh hiếm được học rất ít, có mảnh gần như không được học: “glitch token” sinh ra từ chỗ tokenizer và mô hình học trên hai kho khác nhau.' }, enter: () => to(5, 'nhanh') },
  ]);
});
