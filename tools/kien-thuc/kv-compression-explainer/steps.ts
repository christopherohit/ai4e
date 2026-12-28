import { explorer, num, vn, word, type Cell, type MatrixBlock } from '../../_shared/o-ly/kit';
import { bars } from '../../_shared/o-ly/parts';
import { aside, CARD, FRIENDS, KM, notebooks, rebuild, squeeze, toStore, UNITS } from './model';

const LEGS = ['chặng 1', 'chặng 2', 'chặng 3'];
const TRIPS = [3, 10, 100, 1000];

explorer('kv-healing-steps', (ex) => {
  let books = notebooks(), keep: 1 | 2 = 1, trip = 0, view: 'nen' | 'cong' = 'nen';
  const nen = () => view === 'nen', cong = () => view === 'cong';
  const row = (i: number): Cell[] => FRIENDS.map((_, j) => [i, j] as const);
  const col = (j: number): Cell[] => LEGS.map((_, i) => [i, j] as const);
  const kept = () => (keep === 1 ? ['km'] : ['km', 'nắng']);
  const shared = (i: number, k: number) => (k ? aside(books[i]) : squeeze(books[i]));
  const back = (i: number, j: number) => rebuild(books[i], keep)[j];
  const total = () => LEGS.reduce((sum, _, i) => sum + squeeze(books[i]), 0);
  const guess = (i: number) => books[i].map((x, j) => x / CARD[j]);
  const agree = (i: number) => guess(i).every((x) => Math.abs(x - guess(i)[0]) < 1e-9);

  const store: MatrixBlock = {
    id: 'z', tone: 'out', from: ['so'], rows: () => LEGS, cols: kept, value: shared, digits: 0, where: (i, k) => `${LEGS[i]}, ${k ? 'chuyện nắng' : 'số km'}`,
    title: { beginner: 'Thẻ chung', engineer: 'Bản nén z', expert: 'z, thứ duy nhất phải lưu' }, note: { beginner: 'chỉ cất chừng này', engineer: 'một hàng cho mỗi token', expert: 'lượng tử hoá còn 8 hoặc 4 bit' },
    trace: (i, k) => (k
      ? { uses: [['so', [[i, 3]]]], calc: { beginner: `Sổ của Dũng ghi ${num('q', books[i][3])}, trong khi ${squeeze(books[i])} km chỉ cần ${num('q', squeeze(books[i]) * CARD[3])}. Phần dư <mark>${vn(aside(books[i]))}</mark> được cất riêng.`, engineer: `Chiều thứ hai giữ phần nằm ngoài hướng chung: <span class="eq">${num('q', books[i][3])} − ${squeeze(books[i])} × ${num('w', CARD[3])} = <mark>${vn(aside(books[i]))}</mark></span>` } }
      : { uses: [['so', row(i)]], calc: agree(i)
        ? { beginner: `Đổi ngược về km: <span class="eq">${books[i].map((x, j) => `${num('q', x)} : ${num('w', CARD[j])}`).join(' = ')} = <mark>${squeeze(books[i])}</mark></span>. Bốn quyển cùng chỉ về một số.`, engineer: `z = làm tròn(x·d / d·d), với d là thẻ đổi: <span class="eq">${vn(books[i].reduce((s, x, j) => s + x * CARD[j], 0))} : ${vn(CARD.reduce((s, x) => s + x * x, 0))} = <mark>${squeeze(books[i])}</mark></span>` }
        : { beginner: `Đổi ngược về km thì mỗi quyển nói một kiểu: ${guess(i).map((x) => vn(x)).join('; ')}. Thẻ chung nghe theo số đông: <mark>${squeeze(books[i])}</mark>.`, engineer: `<span class="eq">${vn(books[i].reduce((s, x, j) => s + x * CARD[j], 0))} : ${vn(CARD.reduce((s, x) => s + x * x, 0))} = ${vn(books[i].reduce((s, x, j) => s + x * CARD[j], 0) / CARD.reduce((s, x) => s + x * x, 0), 3)}</span>, viết tròn thành <mark>${squeeze(books[i])}</mark>. Phần lệch khỏi hướng chung bị bỏ.` } }),
  };
  const line = (id: string, title: MatrixBlock['title'], note: MatrixBlock['note'], value: (j: number) => number, trace: MatrixBlock['trace'], from: string[]): MatrixBlock => ({ id, tone: 'q', title, note, from, hidden: () => !cong(), rows: () => 1, cols: () => FRIENDS, value: (_, j) => value(j), digits: 0, trace, where: (_, j) => `${FRIENDS[j]}, cả ba chặng` });

  ex.graph([
    { id: 'so', tone: 'q', hidden: () => !nen(), rows: () => LEGS, cols: () => FRIENDS, value: (i, j) => books[i][j], edit: (i, j, x) => { books[i][j] = x; }, where: (i, j) => `${FRIENDS[j]}, ${LEGS[i]}`,
      title: { beginner: 'Bốn quyển sổ', engineer: 'Key của bốn lớp', expert: 'Cache gốc, bốn lớp' }, note: { beginner: '12 số. Bấm hai lần để sửa', engineer: 'hàng: token, cột: lớp', expert: 'mỗi lớp một phép chiếu riêng' },
      trace: (i, j) => ({ calc: { beginner: `${LEGS[i][0].toUpperCase()}${LEGS[i].slice(1)} dài ${KM[i]} km. ${FRIENDS[j]} ghi <mark>${vn(books[i][j])}</mark> ${UNITS[j]}.`, engineer: `Lớp ${j + 1} ghi token ${i + 1} thành <mark>${vn(books[i][j])}</mark>. Mô hình thật ghi 1.024 số cho key và 1.024 số cho value ở mỗi lớp.` } }) },
    store,
    { id: 'the', tone: 'w', from: [], rows: () => (keep === 1 ? ['mỗi km'] : ['mỗi km', 'thêm']), cols: () => FRIENDS, value: (k, j) => (k ? Number(j === 3) : CARD[j]), digits: 0, where: (_, j) => FRIENDS[j],
      title: { beginner: 'Thẻ đổi', engineer: 'Bộ giải mã D', expert: 'D, tham số cố định' }, note: { beginner: 'một tấm dùng cho mọi chặng', engineer: 'dùng chung cho mọi token', expert: 'tất cả các bảng: 268 MB với Llama 3.1 8B' },
      trace: (k, j) => ({ calc: k ? { beginner: `Số thứ hai trên thẻ chung chỉ dành cho sổ của Dũng.`, engineer: `Hàng thứ hai của D: chỉ lớp 4 dùng tới.` } : { beginner: `Đi mỗi km, ${FRIENDS[j]} ghi thêm <mark>${CARD[j]}</mark> ${UNITS[j]}. Chuyến đi dài một nghìn chặng cũng vẫn chỉ cần tấm thẻ này.`, engineer: `Cột ${j + 1} của D là phần riêng của lớp ${j + 1}. Nó nằm trong tham số, không nằm trong cache.`, expert: 'Khởi tạo bằng SVD trên 30 văn bản, rồi chỉnh 2.000 bước theo đầu ra của mô hình.' } }) },
    { id: 'lai', tone: 'q', from: ['z', 'the'], rows: () => LEGS, cols: () => FRIENDS, value: back, digits: 0, where: (i, j) => `${FRIENDS[j]}, ${LEGS[i]}`,
      title: { beginner: 'Sổ dựng lại', engineer: 'k̂ = z·D', expert: 'Cache dựng lại' }, note: { beginner: 'dùng xong thì lau đi', engineer: 'tạm thời, không lưu', expert: 'key phải dựng lại ở mỗi bước' },
      trace: (i, j) => { const off = back(i, j) - books[i][j]; return { uses: [['z', kept().map((_, k) => [i, k] as const)], ['the', kept().map((_, k) => [k, j] as const)]], calc: { beginner: `<span class="eq">${num('out', squeeze(books[i]))} × ${num('w', CARD[j])}${keep === 2 && j === 3 ? ` + ${num('out', aside(books[i]))} × ${num('w', 1)}` : ''} = <mark>${vn(back(i, j))}</mark></span> ${UNITS[j]}. ${Math.abs(off) < 1e-9 ? 'Đúng như trong sổ.' : `Sổ thật ghi ${num('q', books[i][j])}, lệch ${vn(Math.abs(off))}.`}`, engineer: `<span class="eq">${num('out', squeeze(books[i]))} × ${num('w', CARD[j])}${keep === 2 && j === 3 ? ` + ${num('out', aside(books[i]))} × ${num('w', 1)}` : ''} = <mark>${vn(back(i, j))}</mark></span>, gốc là ${vn(books[i][j])}.` } }; } },
    { id: 'lech', tone: 'div', small: true, from: ['lai'], hidden: () => !nen(), rows: () => 3, cols: () => 4, value: (i, j) => back(i, j) - books[i][j], text: (_, __, x) => (Math.abs(x) < 1e-9 ? '0' : vn(x)), where: (i, j) => `${FRIENDS[j]}, ${LEGS[i]}`,
      title: { beginner: 'Lệch bao nhiêu', engineer: 'Sai số', expert: 'Phần bị bỏ' }, trace: (i, j) => ({ uses: [['lai', [[i, j]]], ['so', [[i, j]]]], calc: `<span class="eq">${num('q', back(i, j))} − ${num('q', books[i][j])} = <mark>${vn(back(i, j) - books[i][j])}</mark></span>` }) },
    { ...bars('cat', { beginner: 'Phải cất mấy số', engineer: 'Số phải lưu' }, () => { const n = toStore(TRIPS[trip], keep); return [{ label: 'bốn quyển', tone: 'q' as const, p: 1, text: vn(n.all) }, { label: 'thẻ chung', tone: 'out' as const, p: n.shared / n.all, text: vn(n.shared), hit: true }, { label: 'thẻ đổi', tone: 'w' as const, p: n.card / n.all, text: vn(n.card) }]; }, { beginner: 'kéo cho chuyến đi dài ra', engineer: 'thẻ đổi không dài theo chuỗi' }), hidden: () => !nen() },
    { id: 'tong', tone: 'out', from: ['z'], hidden: () => !cong(), rows: () => 1, cols: () => 1, value: total, digits: 0, title: { beginner: 'Cộng trên thẻ chung', engineer: 'Σ aₜzₜ' }, note: { beginner: 'cả ba chặng', engineer: 'ở đây mọi aₜ = 1' },
      trace: () => ({ uses: [['z', col(0)]], calc: `<span class="eq">${LEGS.map((_, i) => num('out', squeeze(books[i]))).join(' + ')} = <mark>${total()}</mark></span> km` }) },
    line('mot', { beginner: 'Cộng trước, đổi một lần', engineer: '(Σ aₜzₜ)·D' }, { beginner: 'cách làm với quyển nội dung', engineer: 'value: 4 phép nhân' }, (j) => total() * CARD[j], (_, j) => ({ uses: [['tong', [[0, 0]]], ['the', [[0, j]]]], calc: { beginner: `<span class="eq">${num('out', total())} × ${num('w', CARD[j])} = <mark>${vn(total() * CARD[j])}</mark></span> ${UNITS[j]}. Chỉ một phép nhân.`, engineer: `<span class="eq">${num('out', total())} × ${num('w', CARD[j])} = <mark>${vn(total() * CARD[j])}</mark></span>. D là phép tuyến tính nên đưa ra ngoài tổng được.` } }), ['tong', 'the']),
    line('ba', { beginner: 'Đổi từng chặng rồi cộng', engineer: 'Σ aₜ(zₜ·D)' }, { beginner: 'cách làm với quyển mục lục', engineer: 'key: 12 phép nhân' }, (j) => LEGS.reduce((s, _, i) => s + squeeze(books[i]) * CARD[j], 0), (_, j) => ({ uses: [['lai', col(j)]], calc: { beginner: `<span class="eq">${LEGS.map((_, i) => num('q', squeeze(books[i]) * CARD[j])).join(' + ')} = <mark>${vn(total() * CARD[j])}</mark></span> ${UNITS[j]}. Kết quả y hệt, nhưng phải nhân ba lần.`, engineer: `<span class="eq">${LEGS.map((_, i) => num('q', squeeze(books[i]) * CARD[j])).join(' + ')} = <mark>${vn(total() * CARD[j])}</mark></span>. Chi phí tăng theo số token.` } }), ['lai']),
  ], [['so'], ['z', 'the'], ['lai', 'tong'], ['lech', 'ba', 'mot'], ['cat']]);

  const sun = ex.slider({ beginner: 'Dũng uống thêm', engineer: 'Phần riêng của lớp 4' }, { min: 0, max: 10, step: 1, value: 0, format: (v) => `${v} ngụm` }, (v) => { books[2][3] = KM[2] * CARD[3] + v; });
  const size = ex.choice<'1' | '2'>({ beginner: 'Mỗi chặng cất', engineer: 'Số chiều của z' }, [['1', '1 số'], ['2', '2 số']], '1', (v) => { keep = Number(v) as 1 | 2; });
  const far = ex.slider({ beginner: 'Chuyến đi dài', engineer: 'Độ dài chuỗi' }, { min: 0, max: TRIPS.length - 1, step: 1, value: 0, format: (i) => `${vn(TRIPS[i])} chặng` }, (i) => { trip = i; });
  const tools = [...ex.controls.children] as HTMLElement[];
  const go = (next: typeof view, ngum = 0, numbers: 1 | 2 = 1, legs = 0) => () => {
    view = next; keep = numbers; trip = legs; books = notebooks(ngum);
    sun.set(ngum); size.set(String(numbers) as '1' | '2'); far.set(legs); tools.forEach((el) => { el.hidden = next === 'cong'; }); ex.refresh();
  };
  ex.setSteps([
    { title: { beginner: 'Bốn bạn, bốn kiểu ghi', engineer: 'Bốn lớp, cùng ba token', expert: 'Hai lớp cạnh nhau không giống nhau' }, enter: go('nen'), focus: ['so'], select: ['so', 0, 0],
      text: { beginner: 'Ba chặng đường, bốn quyển sổ, mười hai con số. Nhìn ngang một hàng, chẳng số nào giống số nào.', engineer: 'Mỗi lớp có ma trận chiếu riêng, nên cùng một token mà bốn lớp ghi ra bốn thứ khác hẳn. Trong mô hình thật, đặt key của hai lớp cạnh nhau thì cosin gần bằng 0.', expert: 'Vì vậy trộn thẳng hai lớp kề nhau (MiniCache) sớm đụng trần. Muốn đi xa phải tìm phần chung sau một phép biến đổi tuyến tính.' } },
    { title: { beginner: 'Cả bốn cùng kể một chuyện', engineer: 'Chiếu lên hướng chung', expert: 'Chung không gian con' }, enter: go('nen', 0, 1, 0), focus: ['so', 'z', 'the', 'cat'], select: ['z', 0, 0], sweep: 'z',
      text: { beginner: 'Đổi ngược về km thì bốn quyển ra cùng một số. Vậy chỉ cần cất số km của mỗi chặng, và một tấm thẻ đổi dùng cho cả chuyến.', engineer: 'Bộ mã hoá E ép vector ghép của cả khối xuống ít chiều. Bài báo khởi tạo E bằng các hướng mạnh nhất của SVD và đặt D = Eᵀ.', expert: 'Các lớp kề nhau đọc gần như cùng một trạng thái ẩn. Khối 16 lớp chỉ cần chừng 9 tới 10% số hướng của key so với khi để riêng từng lớp.' } },
    { title: { beginner: 'Cần sổ nào, dựng lại sổ ấy', engineer: 'Giải mã theo từng lớp', expert: 'Dựng lại trước, quay RoPE sau' }, enter: go('nen'), focus: ['z', 'the', 'lai', 'lech'], select: ['lai', 0, 0], sweep: 'lai',
      text: { beginner: 'Lấy số trên thẻ chung nhân với thẻ đổi của bạn ấy. Bấm vào một ô trong sổ dựng lại để xem phép nhân.', engineer: 'k̂ = z·D, mỗi lớp lấy phần cột của mình. Chạy tới lớp nào thì dựng lớp ấy, dùng xong bỏ đi.', expert: 'Key được nén trước khi quay RoPE. Quay rồi mới nén thì cần số hướng gấp 3 tới 4 lần.' } },
    { title: { beginner: 'Chuyện riêng thì mất', engineer: 'Phần nằm ngoài không gian chung', expert: 'Cái gì bị bỏ, và nó có quan trọng không' }, enter: go('nen', 5), focus: ['so', 'z', 'the', 'lai', 'lech'], select: ['lai', 2, 3],
      text: { beginner: 'Chặng 3 trời nắng, Dũng uống thêm 5 ngụm. Thẻ chung chỉ nhớ số km, nên 13 dựng lại thành 8. Bấm “2 số” để cất thêm chuyện nắng.', engineer: 'Muốn giữ phần riêng thì phải thêm chiều. Value nhiều phần riêng hơn: khối 16 lớp cần 17 tới 26% số hướng, còn key chỉ cần 9 tới 10%.', expert: 'Dựng lại sát từng số chưa chắc trả lời đúng, và ngược lại. Vì thế bài báo chỉnh E, D theo câu trả lời của mô hình chứ không theo sai số dựng lại.' } },
    { title: { beginner: 'Cộng trước, đổi sau', engineer: 'Value không cần dựng lại, key thì có', expert: 'Chỗ sinh ra độ chậm' }, enter: go('cong'), select: ['mot', 0, 0],
      text: { beginner: 'Cả ba chặng An đi mấy phút? Cộng 3 + 2 + 4 = 9 km rồi nhân 15 một lần là xong. Quyển nội dung dùng được mẹo này. Quyển mục lục thì không: mỗi dòng phải xoay một góc riêng trước khi so, nên cứ viết một chữ là phải đổi lại từng dòng.', engineer: 'Σ aₜ(zₜD) = (Σ aₜzₜ)D nên value chỉ nhân D một lần mỗi bước. Key phải quay RoPE theo khoảng cách của từng token, nên mọi key được dựng lại ở mỗi bước sinh.', expert: 'Mỗi lớp tốn cỡ T·R·C phép nhân cho mỗi token mới. MLA tránh được vì tách vị trí sang một khoá riêng ngay từ lúc huấn luyện, còn ở đây mô hình gốc bị đóng băng.' } },
  ]);
  ex.idle(`Bấm vào một ô để xem nó được tính từ đâu. ${word('out', 'Vàng đất')} là thứ phải cất, ${word('w', 'tím')} là thẻ đổi.`);
});
