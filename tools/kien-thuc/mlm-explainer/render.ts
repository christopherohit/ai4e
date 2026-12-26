import { explorer, h, pct, vn, type CustomBlock } from '../../_shared/o-ly/kit';
import { bars } from '../../_shared/o-ly/parts';
import { between, type Count } from './model';

const SENTENCES = ['gần mực thì đen gần đèn thì rạng', 'có công mài sắt có ngày nên kim', 'nhà sạch thì mát bát sạch ngon cơm'];
explorer('mlm-explainer', (ex) => {
  let words = SENTENCES[0].split(' '), hole = 3;
  const left = () => (hole ? words[hole - 1] : '^'), right = () => words[hole + 1] ?? '$';
  const L = () => between(left(), null), B = () => between(left(), right());
  const lanes = h('div', { class: 'ex-plug mk' });
  const lane = (name: string, note: string, both: boolean) => h('div', { class: 'mk-row' }, h('p', { class: 'tf-name' }, h('b', {}, name), h('span', {}, note)), ...words.map((word, i) => {
    const hidden = i === hole, blind = !both && i > hole;
    return h('button', { type: 'button', class: `mk-cell${hidden ? ' is-hole' : ''}${blind ? ' is-blind' : ''}${i === hole - 1 || (both && i === hole + 1) ? ' is-clue' : ''}`, 'aria-label': hidden ? `Chữ đang giấu, ở vị trí ${i + 1}` : `Giấu chữ ${word}`, onclick: () => { hole = i; ex.refresh(); } }, hidden ? '?' : word);
  }));
  const sentence: CustomBlock = { id: 'lanes', el: lanes, wide: true, render: () => { lanes.style.setProperty('--n', String(words.length)); lanes.replaceChildren(lane('Đoán chữ tiếp theo', 'như GPT: chỉ thấy bên trái', false), lane('Điền chỗ trống', 'như BERT: thấy cả hai bên', true)); } };
  const list = (counts: Count[]) => () => { const all = counts.length ? counts : []; return all; };
  const chart = (id: string, title: { beginner: string; engineer: string; expert: string }, get: () => Count[], clue: () => string): CustomBlock => {
    const block = bars(id, title, () => { const all = list(get())(), top = all.slice(0, 6), answer = all.find((x) => x.word === words[hole]); if (answer && !top.includes(answer)) top[5] = answer; return top.map((x) => ({ label: x.word, p: x.p, text: pct(x.p), tone: 'w' as const, hit: x.word === words[hole] })); });
    const render = block.render!;
    block.render = () => { block.note = clue(); render(); };
    return block;
  };
  const name = (w: string) => (w === '^' ? 'đầu câu' : w === '$' ? 'hết câu' : `“${w}”`);
  const exercises = h('div', { class: 'ex-plug mk-count' });
  ex.graph([
    sentence,
    chart('left', { beginner: 'Chỉ nhìn bên trái', engineer: 'P(từ | trái)', expert: 'P(từ | trái)' }, L, () => `biết chữ trước là ${name(left())}: ${L().length} khả năng`),
    chart('both', { beginner: 'Nhìn cả hai bên', engineer: 'P(từ | trái, phải)', expert: 'P(từ | trái, phải)' }, B, () => `giữa ${name(left())} và ${name(right())}: ${B().length} khả năng`),
    { id: 'count', el: exercises, title: { beginner: 'Mỗi lần đọc câu này, được mấy bài tập?', engineer: 'Số vị trí có loss mỗi lần truyền', expert: 'Mật độ tín hiệu học' }, from: [], render: () => {
      const n = words.length, masked = Math.max(1, Math.round(n * 0.15));
      const dots = (k: number) => h('span', { class: 'mk-dots' }, ...Array.from({ length: n }, (_, i) => h('i', { class: i < k ? 'on' : '' })));
      exercises.replaceChildren(h('p', {}, h('b', {}, 'Đoán chữ tiếp'), dots(n), h('span', {}, `${n} bài`)), h('p', {}, h('b', {}, 'Điền chỗ trống'), dots(masked), h('span', {}, `${masked} bài`)));
    } },
  ], [['lanes'], ['left'], ['both'], ['count']]);
  ex.stage.querySelector('.ex-flow')!.classList.add('mk-flow');
  const explain = () => {
    const l = L(), b = B(), p = (list: Count[]) => list.find((x) => x.word === words[hole])?.p ?? 0;
    ex.idle({
      beginner: `Chữ bị giấu là “${words[hole]}”. Chỉ biết ${name(left())} ở trước, máy tin <mark>${pct(p(l))}</mark>. Biết thêm ${name(right())} ở sau, máy tin <mark>${pct(p(b))}</mark>. ${p(b) > p(l) ? 'Nhìn được hai bên thì dễ hơn.' : 'Ở chỗ này nhìn thêm bên phải cũng không giúp gì.'}`,
      engineer: `−ln P: nhìn trái ${vn(-Math.log(p(l)))}, nhìn hai bên ${vn(-Math.log(p(b)))}. Chênh lệch là lượng thông tin mà bên phải cho biết về “${words[hole]}”.`,
      expert: `Hai con số này không so trực tiếp được như điểm của hai mô hình: chúng là hai bài toán có điều kiện khác nhau. Loss của MLM thấp hơn không có nghĩa mô hình tốt hơn.`,
    });
  };
  ex.onRefresh(explain); explain();
  const pick = ex.choice('Câu', SENTENCES.map((t) => [t, t.split(' ').slice(0, 3).join(' ') + ' …'] as [string, string]), SENTENCES[0], (v) => { words = v.split(' '); hole = 3; });
  const use = (i: number, text = SENTENCES[0]) => { words = text.split(' '); pick.set(text); hole = i; ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Hai trò chơi với cùng một câu', engineer: 'Hai mục tiêu huấn luyện', expert: 'Hai cách tách cùng một phân phối' }, text: { beginner: 'Trò một: che hết phần sau, đoán chữ kế tiếp. Trò hai: chỉ che một chữ ở giữa, rồi điền vào chỗ trống.', engineer: 'Next-token: dự đoán x_t từ x_1…x_{t−1}. MLM: che ngẫu nhiên khoảng 15% token rồi dự đoán chúng từ phần còn lại ở cả hai phía.', expert: 'Next-token cho phân rã chính xác của p(x). MLM chỉ cho các phân phối có điều kiện từng vị trí, không ghép lại thành một p(x) nhất quán.' }, focus: ['lanes'], enter: () => use(3) },
    { title: { beginner: 'Nhìn một bên thì khó', engineer: 'Chỉ có ngữ cảnh trái', expert: 'Entropy của tương lai là thật' }, text: { beginner: 'Sau chữ “thì” có thể là mưa, nắng, đen, rạng… Tận 15 chữ khác nhau. Máy chỉ tin “đen” 6%.', engineer: 'P(đen | thì) = 1/17 ≈ 0,06. Ngữ cảnh dài hơn sẽ giúp, nhưng phần bất định của tương lai không bao giờ hết.', expert: 'Mô hình một chiều buộc phải mã hoá mọi khả năng tiếp theo vào trạng thái ẩn. Áp lực đó có thể là lý do nó học biểu diễn giàu khi đủ lớn.' }, focus: ['lanes', 'left'], enter: () => use(3) },
    { title: { beginner: 'Nhìn hai bên thì dễ', engineer: 'Thêm ngữ cảnh phải', expert: 'Dễ hơn, nên học được ít hơn mỗi vị trí?' }, text: { beginner: 'Biết thêm chữ sau là “gần”, chỉ còn đúng một chữ hợp: “đen”. Thử bấm giấu chữ khác xem sao.', engineer: 'P(đen | thì, gần) = 1. Vì vậy encoder hai chiều hợp với việc hiểu câu cho sẵn: phân loại, gán nhãn, tìm kiếm.', expert: 'Che nhiều hơn thì bài khó lên và biểu diễn tốt hơn, tới một mức nào đó. Với ảnh, MAE che tới 75% vì các mảnh ảnh dư thừa hơn chữ.' }, focus: ['lanes', 'both'], enter: () => use(3) },
    { title: { beginner: 'Vậy sao máy viết văn lại chọn trò khó?', engineer: 'Số bài tập và khả năng sinh', expert: 'Vì sao next-token thắng thế' }, text: { beginner: 'Vì hai lẽ. Một: mỗi chữ trong câu đều thành bài tập, được 8 bài thay vì 1. Hai: lúc viết thì bên phải chưa có gì để nhìn cả!', engineer: 'Mỗi lần truyền, next-token có loss ở mọi vị trí còn MLM chỉ ở khoảng 15%. Và mô hình một chiều sinh văn bản trực tiếp được.', expert: 'Cộng thêm một lợi thế thực dụng: next-token cho KV cache. Các mô hình khuếch tán văn bản đang thử lấy lại ngữ cảnh hai chiều mà vẫn sinh được.' }, focus: ['lanes', 'count'], enter: () => use(3) },
  ]);
});
