import { explorer, pct, rng, softmax, vn, type Mode } from '../../_shared/o-ly/kit';
import { bars } from '../../_shared/o-ly/parts';

const words = ['đẹp', 'nóng', 'lạnh', 'xanh', 'ngon', 'mèo'];
explorer('temperature-explainer', (ex) => {
  const start = [3, 2.4, 2, 1, 0, -1];
  let z = [...start];
  const state = { t: 1, k: 6, p: 1, draws: [] as number[], seed: 7 };
  let prob: number[], kept: boolean[], final: number[];
  const compute = () => {
    prob = softmax(z, state.t);
    const order = prob.map((_, i) => i).sort((a, b) => prob[b] - prob[a]);
    kept = prob.map(() => false);
    let sum = 0;
    order.forEach((i, rank) => { if (rank < state.k && sum < state.p - 1e-9) kept[i] = true; sum += prob[i]; });
    const total = prob.reduce((a, x, i) => a + (kept[i] ? x : 0), 0);
    final = prob.map((x, i) => (kept[i] ? x / total : 0));
  };
  const draw = () => {
    const r = rng(state.seed++);
    state.draws = words.map(() => 0);
    for (let n = 0; n < 100; n++) { let u = r(), i = 0; while (i < words.length - 1 && (u -= final[i]) > 0) i++; state.draws[i]++; }
  };
  const change = (patch: Partial<typeof state>) => { Object.assign(state, patch); compute(); draw(); };
  change({});
  const e = () => z.map((x) => Math.exp(x / state.t));
  ex.graph([
    {
      id: 'z', tone: 'q', title: { beginner: 'Điểm của từng từ', engineer: 'Logit z', expert: 'Logit z' }, note: { beginner: 'càng cao càng hợp câu', engineer: 'chưa phải xác suất', expert: 'chỉ hiệu số mới có nghĩa' },
      rows: () => words, cols: () => 1, value: (i) => z[i], shade: (v) => (v + 2) / 6, edit: (i, _, v) => { z[i] = v; compute(); draw(); },
      trace: (i) => ({ calc: { beginner: `Mô hình cho từ <b class="t-q">${words[i]}</b> ${vn(z[i])} điểm. Điểm có thể âm, và chưa cộng thành 100%.`, engineer: `z = ${vn(z[i])}, lấy từ lớp tuyến tính cuối cùng. Bấm hai lần để sửa.`, expert: 'Cộng cùng một hằng số vào mọi logit thì phân phối không đổi. Độ lớn tuyệt đối của logit vì thế không nói lên độ tự tin.' } }),
    },
    {
      id: 'zt', tone: 'plain', title: { beginner: 'Điểm sau khi chia', engineer: 'z / T', expert: 'z / T' }, note: { beginner: 'chia cho nhiệt độ', engineer: 'co giãn quanh 0', expert: 'co giãn quanh 0' },
      rows: () => words.length, cols: () => 1, where: (i) => words[i], value: (i) => z[i] / state.t, shade: () => 0,
      trace: (i) => ({ uses: [['z', [[i, 0]]]], calc: { beginner: `<span class="eq">${vn(z[i])} ÷ ${vn(state.t)} = <mark>${vn(z[i] / state.t)}</mark></span>. ${state.t < 1 ? 'Chia cho số nhỏ hơn 1 làm các điểm cách xa nhau ra.' : state.t > 1 ? 'Chia cho số lớn hơn 1 làm các điểm xích lại gần nhau.' : 'Nhiệt độ bằng 1 thì điểm giữ nguyên.'}`, engineer: `<span class="eq">${vn(z[i])} / ${vn(state.t)} = <mark>${vn(z[i] / state.t, 3)}</mark></span>`, expert: 'Chia logit cho T tương đương nâng mọi xác suất lên luỹ thừa 1/T rồi chuẩn hoá lại. Nó phóng đại cả tín hiệu lẫn sai lệch hiệu chỉnh của mô hình.' } }),
    },
    {
      id: 'p', tone: 'w', title: { beginner: 'Phần trăm', engineer: 'softmax(z / T)', expert: 'p' }, note: { beginner: 'cộng lại đủ 100%', engineer: 'tổng bằng 1', expert: 'trước khi cắt đuôi' },
      rows: () => words.length, cols: () => 1, where: (i) => words[i], value: (i) => prob[i], text: (_, __, v) => pct(v, v < 0.01 ? 1 : 0), shade: (v) => v * 1.4,
      trace: (i) => {
        const x = e(), sum = x.reduce((a, b) => a + b, 0);
        return { uses: [['zt', words.map((_, j) => [j, 0] as const)]], calc: { beginner: `Đổi điểm thành số dương rồi xem chiếm mấy phần: <span class="eq">${vn(x[i], 1)} ÷ ${vn(sum, 1)} = <mark>${pct(prob[i], 1)}</mark></span>`, engineer: `<span class="eq">e<sup>${vn(z[i] / state.t)}</sup> / Σ = ${vn(x[i])} / ${vn(sum)} = <mark>${vn(prob[i], 3)}</mark></span>`, expert: `Entropy hiện tại: <mark>${vn(-prob.reduce((a, q) => a + (q > 0 ? q * Math.log2(q) : 0), 0))} bit</mark>. Tức mô hình đang phân vân như giữa ${vn(2 ** -prob.reduce((a, q) => a + (q > 0 ? q * Math.log2(q) : 0), 0), 1)} từ ngang nhau.` } };
      },
    },
    bars('final', { beginner: 'Các từ được phép bốc', engineer: 'Sau top-k, top-p', expert: 'Phân phối thật sự dùng' }, () => words.map((label, i) => ({ label, p: final[i], cut: !kept[i], text: kept[i] ? pct(final[i]) : 'bị loại', tone: 'w' as const }))),
    bars('draws', { beginner: 'Bốc thăm 100 lần', engineer: 'Tần suất trên 100 mẫu', expert: '100 mẫu độc lập' }, () => words.map((label, i) => ({ label, p: state.draws[i] / 100, text: `${state.draws[i]} lần`, tone: 'out' as const }))),
  ], [['z'], [{ op: '÷ T' }], ['zt'], [{ op: 'softmax' }], ['p'], ['final', 'draws']]);
  const all: Mode[] = ['beginner', 'engineer', 'expert'];
  const t = ex.slider({ beginner: 'Nhiệt độ', engineer: 'Nhiệt độ T', expert: 'Nhiệt độ T' }, { min: 0.1, max: 2.5, step: 0.1, value: 1 }, (v) => change({ t: v }));
  const k = ex.slider({ beginner: 'Giữ mấy từ đầu bảng', engineer: 'top-k', expert: 'top-k' }, { min: 1, max: 6, step: 1, value: 6 }, (v) => change({ k: v }));
  const p = ex.slider({ beginner: 'Giữ đủ bao nhiêu phần trăm', engineer: 'top-p', expert: 'top-p' }, { min: 0.1, max: 1, step: 0.05, value: 1, format: (v) => pct(v), only: all }, (v) => change({ p: v }));
  ex.button('Bốc lại', () => draw());
  const set = (patch: { t: number; k: number; p: number }) => { t.set(patch.t); k.set(patch.k); p.set(patch.p); change(patch); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Mô hình chấm điểm từng từ', engineer: 'Logit chưa phải xác suất', expert: 'Đầu ra là một phân phối, không phải một từ' }, text: { beginner: '“Trời hôm nay rất …”. Từ nào hợp thì điểm cao. “Đẹp” 3 điểm, “mèo” âm 1 điểm.', engineer: 'Lớp cuối cho mỗi token một số thực. Softmax đổi chúng thành phân phối; bước chọn token diễn ra sau đó, ngoài mạng nơ-ron.', expert: 'Mọi tham số ở đây nằm ngoài mô hình. Đổi chúng không làm mô hình biết thêm điều gì, chỉ đổi cách ta đọc nó.' }, focus: ['z', 'p'], enter: () => set({ t: 1, k: 6, p: 1 }), select: ['z', 0, 0] },
    { title: { beginner: 'Nhiệt độ thấp: chắc chắn', engineer: 'T nhỏ làm phân phối nhọn', expert: 'T → 0 là tham lam' }, text: { beginner: 'Chia điểm cho 0,3 thì khoảng cách giữa các từ giãn ra. “Đẹp” gần như lần nào cũng thắng, câu nào cũng giống nhau.', engineer: 'T = 0,3 đưa “đẹp” từ 47% lên 85%. Hợp với việc cần đúng một đáp án: trích xuất, viết code, trả JSON.', expert: 'Tham lam không phải là chuỗi có xác suất cao nhất, chỉ là chuỗi tham từng bước. Nó còn dễ rơi vào vòng lặp.' }, focus: ['zt', 'p', 'final', 'draws'], enter: () => set({ t: 0.3, k: 6, p: 1 }), select: ['p', 0, 0] },
    { title: { beginner: 'Nhiệt độ cao: bay bổng', engineer: 'T lớn làm phân phối phẳng', expert: 'T → ∞ là đoán mò' }, text: { beginner: 'Chia cho 2 thì các điểm xích lại gần. Thỉnh thoảng máy viết “Trời hôm nay rất mèo”. Vui, nhưng sai.', engineer: 'T = 2 cho “mèo” 4% cơ hội. Mỗi bước chỉ 4%, nhưng qua 100 bước thì gần như chắc chắn dính ít nhất một lần.', expert: 'Đa dạng tăng, nhưng phần tăng thêm chủ yếu nằm ở đuôi, nơi mô hình ước lượng kém nhất.' }, focus: ['zt', 'p', 'final', 'draws'], enter: () => set({ t: 2, k: 6, p: 1 }), select: ['p', 5, 0] },
    { title: { beginner: 'Bỏ hẳn những từ lạ', engineer: 'top-k và top-p cắt đuôi', expert: 'Cắt đuôi là thừa nhận mô hình sai ở đuôi' }, text: { beginner: 'Giữ ba từ điểm cao nhất, hoặc giữ vừa đủ 90% phần bánh. Các từ còn lại không được bốc nữa, và phần bánh chia lại.', engineer: 'top-k giữ đúng k token. top-p giữ nhóm nhỏ nhất có tổng xác suất đạt p, nên số token giữ lại co giãn theo độ phân vân.', expert: 'Nếu mô hình hiệu chỉnh tốt thì không cần cắt. Việc ai cũng phải cắt cho thấy cross-entropy không phạt đủ mạnh phần đuôi.' }, focus: ['p', 'final', 'draws'], enter: () => set({ t: 1.2, k: 6, p: 0.9 }), select: ['p', 3, 0] },
  ]);
});
