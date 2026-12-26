import { explorer, num, pct, vn, word, type Cell } from '../../_shared/o-ly/kit';
import { crossAttention, FEATURES, hiddenCell, K, type Mask, PAD, padded, Q, SOURCE, TARGET, V } from './model';

explorer('cross-attention-explainer', (ex) => {
  const q = Q.map((row) => [...row]), k = K.map((row) => [...row]), v = V.map((row) => [...row]);
  let written = 2, mask: Mask = 'open', r = crossAttention(q.slice(0, 2), k, v, mask);
  const compute = () => {
    r = crossAttention(q.slice(0, written), k, v, mask);
    // Dấu phép tính đứng ngang giữa các hàng của vở, dù vở có một hay ba hàng.
    ex.root.style.setProperty('--lift', `calc(var(--o) * ${written / 2} - 23px)`);
  };
  compute();
  const target = () => TARGET.slice(0, written), source = () => (padded(mask) ? [...SOURCE, PAD] : SOURCE);
  const all = () => source().map((_, j) => j), pair = (i: number, j: number) => `${TARGET[i]} → ${source()[j]}`;
  const size = () => `${written} × ${source().length}`;
  const order = ['nhất', 'hai', 'ba'];

  ex.graph([
    {
      id: 'q', tone: 'q', title: { beginner: 'Thẻ hỏi', engineer: 'Q từ decoder', expert: 'Q từ đích' }, note: { beginner: 'của chữ đang dịch', engineer: `${written} × 2`, expert: 'mỗi token thêm một hàng' },
      rows: target, cols: () => FEATURES.map((name) => name.replace(' ', '<br>')), value: (i, d) => q[i][d], where: (i, d) => `${TARGET[i]}, ${FEATURES[d]}`, edit: (i, d, x) => { q[i][d] = x; compute(); },
      trace: (i, d) => ({ calc: {
        beginner: `Thẻ hỏi của chữ ${word('q', TARGET[i])}, dòng “${FEATURES[d]}”, ghi số ${num('q', q[i][d])}. ${q[i][d] > 0 ? 'Số càng lớn, chữ này càng muốn tìm điều đó.' : q[i][d] < 0 ? 'Số âm nghĩa là: đừng đưa cho tôi thứ này.' : 'Số 0 nghĩa là không quan tâm.'}`,
        engineer: 'Q = X<sub>đích</sub>·W<sub>Q</sub>: chỉ nhánh đang viết mới sinh ra query. Bấm hai lần vào ô để sửa.',
        expert: 'Query đã đi qua self-attention của decoder nên mang ngữ cảnh của phần đã viết, không chỉ của một token. Bấm hai lần để sửa.',
      } }),
    },
    {
      id: 'k', tone: 'k', from: [], title: { beginner: 'Thẻ đáp', engineer: 'Kᵀ từ encoder', expert: 'Kᵀ từ nguồn' }, note: { beginner: 'của trang tiếng Anh', engineer: 'tính một lần rồi cất', expert: 'không phụ thuộc câu hỏi' },
      rows: () => FEATURES, cols: source, value: (d, j) => r.keys[j][d], where: (d, j) => `${source()[j]}, ${FEATURES[d]}`, edit: (d, j, x) => { if (k[j]) k[j][d] = x; compute(); },
      trace: (d, j) => ({ calc: {
        beginner: j < 3 ? `Thẻ đáp dán trên chữ ${word('k', SOURCE[j])}, dòng “${FEATURES[d]}”, ghi số ${num('k', k[j][d])}. Trang sách không đổi nên thẻ này chỉ viết một lần.` : 'Ô độn thêm cho đủ độ dài. Chẳng có chữ nào ở đây nên thẻ toàn số 0.',
        engineer: 'K = X<sub>nguồn</sub>·W<sub>K</sub>, với W<sub>K</sub> có kích thước d<sub>enc</sub> × d<sub>k</sub>. Nguồn không đổi trong suốt lúc sinh nên K cũng không đổi.',
        expert: 'Key được mã hoá khi chưa ai hỏi gì. Đó là lý do cất được, và cũng là lý do nguồn không thể đọc lại theo câu hỏi.',
      } }),
    },
    {
      id: 's', tone: 'plain', from: ['q'], title: { beginner: 'Bảng điểm', engineer: 'S = Q·Kᵀ', expert: 'S = Q·Kᵀ' }, note: { beginner: 'hàng hỏi, cột đáp', engineer: size(), expert: 'T đích × T nguồn' },
      rows: () => written, cols: () => source().length, where: pair, value: (i, j) => r.score[i][j], text: (_, __, x) => (Number.isFinite(x) ? vn(x) : '−∞'), shade: (x) => (Number.isFinite(x) ? 0.3 * Math.max(0, x) / 4 : 0),
      trace: (i, j) => {
        const sum = `<span class="eq">${q[i].map((x, d) => `${num('q', x)} × ${num('k', r.keys[j][d])}`).join(' + ')} = <mark>${vn(r.score[i][j])}</mark></span>`;
        if (hiddenCell(mask, i, j)) return { calc: mask === 'causal' ? {
          beginner: `${word('q', TARGET[i])} là chữ thứ ${order[i]}, nên tờ giấy chỉ để lộ ${i + 1} chữ đầu của trang tiếng Anh. ${word('k', SOURCE[j])} bị che mất, dù nó đã in sẵn ở đó.`,
          engineer: `j &gt; i nên ô này thành −∞. Nhưng i và j đếm trên hai câu khác nhau: so thứ tự của chúng không có nghĩa gì.`,
          expert: 'Mặt nạ này giả định hai trục cùng một dòng thời gian. Nguồn không nằm trên dòng thời gian của đích.',
        } : { beginner: 'Ô độn đã bị che: điểm âm vô cùng, nên lát nữa nó được đúng 0%.', engineer: 'Mặt nạ đệm chặn cả cột, kích thước [B, 1, 1, T<sub>nguồn</sub>], như nhau với mọi hàng.', expert: 'Che theo cột, trước softmax. Kết quả trùng khít với khi không độn.' } };
        return { uses: [['q', [[i, 0], [i, 1]]], ['k', [[0, j], [1, j]]]], calc: {
          beginner: `${word('q', TARGET[i])} hỏi, ${word('k', source()[j])} đáp. Nhân hai số cùng dòng rồi cộng lại: ${sum} điểm.`,
          engineer: `q<sub>${TARGET[i]}</sub> · k<sub>${source()[j]}</sub> = ${sum}`,
          expert: `${sum}. Tổng cộng ${written * source().length} ô. Nối hai câu thành một chuỗi rồi tự nhìn nhau thì phải tính ${(written + source().length) ** 2} ô.`,
        } };
      },
    },
    {
      id: 'w', tone: 'w', title: { beginner: 'Phần trăm chú ý', engineer: 'Trọng số W', expert: 'Trọng số W' }, note: { beginner: 'mỗi hàng đủ 100%', engineer: `${size()}, mỗi hàng tổng 1`, expert: 'hàng tổng 1, cột thì không' },
      rows: target, cols: source, where: pair, value: (i, j) => r.weight[i][j], text: (_, __, x) => pct(x), shade: (x) => x,
      trace: (i, j) => {
        const short = (x: number) => vn(x, x < 10 ? 2 : 1), s = r.score[i], e = s.map((x) => (Number.isFinite(x) ? Math.exp(x / Math.SQRT2) : 0)), sum = e.reduce((a, b) => a + b, 0), column = r.weight.reduce((a, row) => a + row[j], 0);
        return { uses: [['s', s.flatMap((x, c) => (Number.isFinite(x) ? [[i, c] as const] : []))]], calc: Number.isFinite(s[j]) ? {
          beginner: `<p>Làm điểm bớt gắt rồi đổi thành số dương: điểm ${vn(s[j])} biến thành <b>${short(e[j])}</b>. Cả hàng cộng lại được ${short(sum)}.</p><p class="eq">${short(e[j])} ÷ ${short(sum)} = <mark>${pct(r.weight[i][j])}</mark></p>`,
          engineer: `<p>${vn(s[j])} ÷ √2 = ${vn(s[j] / Math.SQRT2)}, rồi e<sup>${vn(s[j] / Math.SQRT2)}</sup> = ${vn(e[j])}</p><p class="eq">${vn(e[j])} ÷ (${e.map((x) => vn(x)).join(' + ')}) = <mark>${vn(r.weight[i][j], 3)}</mark></p>`,
          expert: `<p class="eq"><mark>${vn(r.weight[i][j], 3)}</mark></p><p>Cả cột “${source()[j]}” mới nhận tổng cộng ${vn(column)}. Softmax ép mỗi hàng đủ 1, nhưng không ép cột nào phải được hỏi tới.</p>`,
        } : { beginner: 'Bị che nên được đúng 0%. Phần của nó chia lại cho những chữ còn thấy.', engineer: 'e<sup>−∞</sup> = 0, trọng số bằng 0.', expert: mask === 'causal' ? 'Khối lượng của ô đúng dồn sang ô sai, và mô hình không có cách nào biết mình bị che.' : 'Ô độn không còn nhận khối lượng nào.' } };
      },
    },
    {
      id: 'v', tone: 'v', from: [], title: { beginner: 'Thẻ ý', engineer: 'V từ encoder', expert: 'V từ nguồn' }, note: { beginner: 'của trang tiếng Anh', engineer: 'tính một lần rồi cất', expert: 'cất cùng K' },
      rows: source, cols: () => FEATURES.map((name) => name.replace(' ', '<br>')), where: (j, d) => `${source()[j]}, ${FEATURES[d]}`, value: (j, d) => r.values[j][d], edit: (j, d, x) => { if (v[j]) v[j][d] = x; compute(); },
      trace: (j, d) => ({ calc: {
        beginner: j < 3 ? `Thẻ ý dán trên chữ ${word('v', SOURCE[j])}, dòng “${FEATURES[d]}”, ghi số ${num('v', v[j][d])}. Ai chú ý tới chữ này thì lấy được ý ấy mang về.` : 'Ô độn thì chẳng có ý gì để cho.',
        engineer: 'V = X<sub>nguồn</sub>·W<sub>V</sub>. Đi cùng K trong kho tính sẵn của encoder.', expert: 'Đầu ra tuyến tính theo V: thông tin nào không nằm trong value thì cross-attention không lấy ra được.',
      } }),
    },
    {
      id: 'o', tone: 'out', title: { beginner: 'Ý mang về vở', engineer: 'Đầu ra W·V', expert: 'Đầu ra W·V' }, note: { beginner: 'mỗi chữ một hàng', engineer: `${written} × 2, dài bằng Q`, expert: 'cộng vào dòng của đích' },
      rows: target, cols: () => 2, where: (i, d) => `${TARGET[i]}, ${FEATURES[d]}`, value: (i, d) => r.out[i][d],
      trace: (i, d) => ({ uses: [['w', all().map((j) => [i, j] as Cell)], ['v', all().map((j) => [j, d] as Cell)]], calc: {
        beginner: `<p>${word('out', TARGET[i])} lấy ý “${FEATURES[d]}” của từng chữ theo phần trăm:</p><p class="eq">${all().filter((j) => r.weight[i][j] >= 0.005).map((j) => `${num('w', r.weight[i][j] * 100, 0)}% của ${num('v', r.values[j][d])} <small>(${source()[j]})</small>`).join(' + ')} = <mark>${vn(r.out[i][d])}</mark></p>`,
        engineer: `<p class="eq">${all().map((j) => `${num('w', r.weight[i][j])} × ${num('v', r.values[j][d])}`).join(' + ')} = <mark>${vn(r.out[i][d], 3)}</mark></p>`,
        expert: `<p class="eq">Σ<sub>j</sub> w<sub>ij</sub>·v<sub>j</sub> = <mark>${vn(r.out[i][d], 3)}</mark></p><p>Đích hỏi bao nhiêu token thì nhận về bấy nhiêu vector, dù nguồn dài ba chữ hay một nghìn rưỡi khung âm thanh.</p>`,
      } }),
    },
  ], [['q'], ['k', 's'], [{ op: 'softmax' }], ['w'], [{ op: '×' }], ['v', 'o']], 'end');

  const count = ex.choice<'1' | '2' | '3'>({ beginner: 'Đã dịch tới', engineer: 'Token đích', expert: 'Token đích' }, [['1', 'Con'], ['2', 'Con mèo'], ['3', 'Con mèo đen']], '2', (value) => { written = Number(value); compute(); });
  const cover = ex.choice<Mask>({ beginner: 'Thử che', engineer: 'Mặt nạ', expert: 'Mặt nạ' }, [['open', 'không che'], ['causal', 'che chữ phía sau'], ['pad', 'độn ô trống'], ['padmask', 'độn rồi che']], 'open', (value) => { mask = value; compute(); });
  const set = (words: 1 | 2 | 3, next: Mask) => { written = words; mask = next; count.set(String(words) as '1' | '2' | '3'); cover.set(next); compute(); ex.refresh(); };

  ex.setSteps([
    {
      title: { beginner: 'Vở bên này hỏi, sách bên kia đáp', engineer: 'Q từ đích, K và V từ nguồn', expert: 'Giao kèo một chiều' },
      text: {
        beginner: 'Hàng dưới là vở tiếng Việt: mỗi chữ cầm một thẻ hỏi. Hàng trên là trang tiếng Anh: mỗi chữ dán sẵn thẻ đáp và thẻ ý.',
        engineer: 'Vẫn là công thức attention, chỉ khác nơi lấy dữ liệu. Mọi bảng ở hàng trên đến từ encoder, mọi bảng ở hàng dưới thuộc về decoder.',
        expert: 'Nguồn được đọc nhưng không biết ai đang hỏi. Nhờ vậy K và V cất được; cũng vì vậy nguồn không bao giờ được hiểu lại theo câu hỏi.',
      },
      focus: ['q', 'k', 'v'], enter: () => set(2, 'open'), select: ['q', 1, 1],
    },
    {
      title: { beginner: 'Bảng điểm hình chữ nhật', engineer: 'S = Q·Kᵀ có kích thước 2 × 3', expert: 'Trả tiền cho T đích × T nguồn' },
      text: {
        beginner: 'Hai chữ hỏi, ba chữ đáp, nên bảng có 2 hàng và 3 cột. “mèo” đứng thứ hai mà hợp nhất với “cat” đứng thứ ba.',
        engineer: 'Hàng theo token đích, cột theo token nguồn. Hai câu dài ngắn khác nhau, trật tự từ khác nhau, nên điểm cao không cần nằm trên đường chéo.',
        expert: 'So với ghép hai câu làm một rồi self-attention, ta bỏ hai phần: nguồn nhìn đích, và nguồn nhìn lại chính mình khi đã biết câu hỏi.',
      },
      focus: ['q', 'k', 's'], enter: () => set(2, 'open'), select: ['s', 1, 2], sweep: 's',
    },
    {
      title: { beginner: 'Chia phần rồi mang ý về', engineer: 'Softmax theo hàng, rồi W·V', expert: 'Hàng bị ràng buộc, cột thì không' },
      text: {
        beginner: '“mèo” dành 77% cho “cat”, 19% cho “black”. Nó lấy ý theo đúng phần ấy và mang về 1,63 điểm con vật.',
        engineer: '(2 × 3) nhân (3 × 2) ra 2 × 2. Đích đưa vào bao nhiêu token thì nhận về bấy nhiêu vector, không phụ thuộc độ dài nguồn.',
        expert: 'Cột “black” mới nhận tổng 0,23. Không điều gì trong công thức bảo đảm chữ nào của nguồn cũng được hỏi tới: dịch sót bắt đầu từ đây.',
      },
      focus: ['w', 'v', 'o'], enter: () => set(2, 'open'), select: ['o', 1, 1], sweep: 'o',
    },
    {
      title: { beginner: 'Sách in xong rồi, che làm gì?', engineer: 'Không mặt nạ nhân quả, chỉ mặt nạ đệm', expert: 'Hai trục không cùng dòng thời gian' },
      text: {
        beginner: 'Úp giấy che như lúc tự viết thì “mèo” mất luôn “cat” và nhìn nhầm “black” 80%. Chỉ ô trống mới cần che: bấm hai nút bên phải để so.',
        engineer: 'Mặt nạ tam giác xoá đúng ô quan trọng nhất (mèo, cat). Mặt nạ cần có là mặt nạ đệm theo cột; quên nó thì ô trống lấy mất 4% mỗi hàng.',
        expert: 'PyTorch nhận is_causal=True cho cả bảng chữ nhật mà không báo lỗi. Sai lầm này chỉ lộ ra ở chất lượng dịch, nhất là khi trật tự từ đảo.',
      },
      focus: ['s', 'w', 'o'], enter: () => set(2, 'causal'), select: ['w', 1, 2],
    },
    {
      title: { beginner: 'Viết thêm chữ, thẻ bên sách giữ nguyên', engineer: 'KV của encoder tính một lần', expert: 'Kho tĩnh: rẻ để tính, không rẻ để đọc' },
      text: {
        beginner: 'Viết thêm “đen” thì hàng dưới mọc thêm đúng một hàng. Thẻ đáp và thẻ ý ở hàng trên không phải làm lại. “đen” nhìn “black” 66%.',
        engineer: 'K và V chỉ phụ thuộc nguồn nên chiếu một lần, dùng cho mọi bước sinh. Cache này không dài ra, khác hẳn cache của self-attention.',
        expert: 'Whisper large-v3 giữ 1.500 vị trí × 1.280 chiều × 32 lớp cho cả K lẫn V: 246 MB ở fp16, gấp 3,3 lần cache self-attention lúc đã đầy 448 token.',
      },
      enter: () => set(3, 'open'), select: ['w', 2, 1],
    },
  ]);
});
