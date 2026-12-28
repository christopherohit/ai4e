import { explorer, h, num, pct, say, vn } from '../../_shared/o-ly/kit';
import { Plane } from '../../_shared/o-ly/parts';

const words = ['mực', 'thì', 'đen', '(hết)'];
const PRESETS = { mixed: [0.2, 0.6, 0.9, 0.5], good: [0.8, 0.9, 0.95, 0.9], dice: [1 / 6, 1 / 6, 1 / 6, 1 / 6], wrong: [0.6, 0.9, 0.01, 0.9] };
explorer('cross-entropy-explainer', (ex) => {
  let p = [...PRESETS.mixed];
  const nll = () => p.map((x) => -Math.log(x));
  const mean = () => nll().reduce((a, b) => a + b, 0) / p.length;
  const css = (name: string) => `var(--${name})`;
  const thin = matchMedia('(max-width: 1000px)').matches;
  const plane = new Plane(thin ? 470 : 820, thin ? 300 : 270, [0, 1], [0, 5], undefined, 'Đường cong phạt theo xác suất đặt vào đáp án đúng');
  // Đường cong nằm ở hàng riêng bên dưới, đủ rộng để đọc được.
  const title = h('figcaption'), sheet = h('figure', { class: 'ce-curve' }, title, plane.el);
  const drawCurve = () => {
    title.innerHTML = say({ beginner: 'Càng ít tin vào đáp án đúng, càng bị phạt nặng', engineer: 'Đường −ln p', expert: '−ln p: không có chặn trên' });
    plane.clear().axes([0, 0.25, 0.5, 0.75, 1], [0, 1, 2, 3, 4, 5], 'xác suất cho đáp án đúng', 'điểm phạt', (v) => pct(v));
    plane.curve((x) => -Math.log(Math.max(x, 1e-6)), css('pen'));
    p.forEach((x) => plane.dot(x, Math.min(5, -Math.log(x)), 7, css('k')));
    // Những chữ cùng xác suất đứng chung một điểm, nên chung một nhãn; có điểm sát bên phải thì nhãn lùi xuống bên trái.
    [...new Set(p)].forEach((x) => {
      const y = Math.min(5, -Math.log(x)), crowded = p.some((other) => other > x && other - x < 0.13), end = x > 0.8 || crowded;
      plane.text(words.filter((_, i) => p[i] === x).join(', '), x, y, { dx: end ? -10 : 12, dy: y > 4.2 ? 16 : crowded ? 18 : -9, class: 'strong', 'text-anchor': end ? 'end' : 'start' });
    });
  };
  ex.graph([
    {
      id: 'p', tone: 'q', title: { beginner: 'Tin đáp án đúng mấy phần?', engineer: 'p(token đúng)', expert: 'p(token đúng)' }, note: { beginner: 'các chữ khác không cần xem', engineer: 'chỉ lấy một phần tử của softmax', expert: 'mọi token khác chỉ góp qua mẫu số' },
      rows: () => words, cols: () => 1, value: (i) => p[i], text: (_, __, v) => pct(v), shade: (v) => v, edit: (i, _, v) => { p[i] = Math.min(1, Math.max(0.005, v > 1 ? v / 100 : v)); },
      trace: (i) => ({ calc: { beginner: `Đáp án đúng ở đây là “${words[i]}”. Máy đặt vào đó <mark>${pct(p[i])}</mark> niềm tin. Phần còn lại nó chia cho các chữ sai.`, engineer: `p = <mark>${vn(p[i], 3)}</mark>. Bấm hai lần để sửa, ví dụ gõ 0,9 hoặc 90.`, expert: 'Loss chỉ nhìn đúng một số trong cả từ điển. Hai mô hình phân phối phần sai rất khác nhau vẫn có loss y hệt.' } }),
    },
    {
      id: 'l', tone: 'k', title: { beginner: 'Điểm phạt', engineer: '−ln p', expert: '−ln p (nat)' }, note: { beginner: '0 là hoàn hảo', engineer: 'loss của từng vị trí', expert: 'chia ln 2 để ra bit' },
      rows: () => words.length, cols: () => 1, where: (i) => words[i], value: (i) => nll()[i], shade: (v) => v / 4,
      trace: (i) => ({ uses: [['p', [[i, 0]]]], calc: { beginner: `Tin ${pct(p[i])} thì bị phạt <mark>${vn(nll()[i])}</mark> điểm. ${p[i] >= 0.8 ? 'Tin gần hết nên phạt rất nhẹ.' : p[i] <= 0.05 ? 'Gần như không tin vào đáp án đúng, nên phạt rất nặng.' : 'Tin càng nhiều, phạt càng nhẹ.'}`, engineer: `<span class="eq">−ln(${num('q', p[i], 3)}) = <mark>${vn(nll()[i], 3)}</mark></span>`, expert: `Đạo hàm theo logit của đáp án đúng là p − 1 = <mark>${vn(p[i] - 1, 3)}</mark>. Token đã đoán tốt gần như không còn đóng góp gradient.` } }),
    },
    {
      id: 'm', tone: 'plain', title: { beginner: 'Điểm phạt trung bình', engineer: 'Cross-entropy', expert: 'Cross-entropy' }, note: { beginner: 'của cả câu', engineer: 'trung bình trên token', expert: 'phụ thuộc cách cắt token' },
      rows: () => 1, cols: () => 1, value: mean, shade: () => 0,
      trace: () => ({ uses: [['l', words.map((_, i) => [i, 0] as const)]], calc: `<span class="eq">(${nll().map((x) => num('k', x)).join(' + ')}) ÷ ${p.length} = <mark>${vn(mean(), 3)}</mark></span>` }),
    },
    {
      id: 'pp', tone: 'out', title: { beginner: 'Phân vân giữa mấy chữ?', engineer: 'Perplexity', expert: 'Perplexity' }, note: { beginner: 'như thể đang chọn mò', engineer: 'e mũ cross-entropy', expert: 'số lựa chọn ngang nhau tương đương' },
      rows: () => 1, cols: () => 1, value: () => Math.exp(mean()), shade: () => 0.5,
      trace: () => ({ uses: [['m', [[0, 0]]]], calc: { beginner: `Kết quả <mark>${vn(Math.exp(mean()), 1)}</mark> nghĩa là: mỗi lần đoán, máy phân vân như người phải chọn mò giữa khoảng ${vn(Math.exp(mean()), 1)} chữ.`, engineer: `<span class="eq">e<sup>${vn(mean(), 3)}</sup> = <mark>${vn(Math.exp(mean()), 3)}</mark></span>, bằng nghịch đảo trung bình nhân của các xác suất.`, expert: 'Trung bình nhân nên một token xác suất gần 0 đủ kéo cả câu xuống. Muốn so hai mô hình, chúng phải dùng cùng tokenizer hoặc quy về bit trên mỗi ký tự.' } }),
    },
  ], [['p'], [{ op: '−ln' }], ['l'], [{ op: 'trung bình' }], ['m'], [{ op: 'e mũ' }], ['pp']]);
  ex.stage.after(sheet); ex.onRefresh(drawCurve); document.addEventListener('modechange', drawCurve); drawCurve();
  const pick = ex.choice<keyof typeof PRESETS>({ beginner: 'Máy đoán', engineer: 'Kịch bản', expert: 'Kịch bản' }, [['mixed', 'lúc giỏi lúc dở'], ['good', 'giỏi'], ['dice', 'mò giữa 6 chữ'], ['wrong', 'tự tin mà sai một chữ']], 'mixed', (key) => { p = [...PRESETS[key]]; });
  const use = (key: keyof typeof PRESETS) => { p = [...PRESETS[key]]; pick.set(key); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Chỉ hỏi một điều', engineer: 'Chỉ cần xác suất của token đúng', expert: 'Loss nhìn qua một lỗ khoá' }, text: { beginner: 'Mỗi lần đoán, ta chỉ hỏi: máy tin vào đáp án đúng mấy phần? Tin 90% thì tốt, tin 20% thì chưa.', engineer: 'Với nhãn one-hot, cross-entropy −Σ y·ln p rút gọn còn đúng một số hạng: −ln p của token đúng.', expert: 'Nhãn one-hot coi mọi câu trả lời khác đều sai như nhau: “cũng được” và “vô nghĩa” bị phạt bằng nhau.' }, focus: ['p'], enter: () => use('mixed'), select: ['p', 2, 0] },
    { title: { beginner: 'Phạt theo mức thiếu tin', engineer: 'Lấy −ln', expert: 'Vì sao là logarit' }, text: { beginner: 'Tin 100% thì phạt 0 điểm. Tin càng ít, điểm phạt tăng càng nhanh, và không có mức trần.', engineer: 'Logarit biến tích xác suất của cả câu thành tổng, nên cực tiểu hoá loss chính là cực đại hoá xác suất của dữ liệu.', expert: 'Log là luật chấm điểm trung thực duy nhất chỉ phụ thuộc xác suất của kết quả xảy ra: nói đúng niềm tin của mình là cách tối ưu.' }, focus: ['p', 'l', 'curve'], enter: () => use('mixed'), select: ['l', 0, 0], sweep: 'l' },
    { title: { beginner: 'Tự tin mà sai thì đau nhất', engineer: 'Một token hỏng kéo cả câu', expert: 'Nhạy với ngoại lệ' }, text: { beginner: 'Ba chữ đoán rất tốt, một chữ chỉ tin 1%. Riêng chữ ấy bị phạt 4,6 điểm, nặng hơn cả ba chữ kia cộng lại.', engineer: 'p = 0,01 cho loss 4,61. Dữ liệu gán nhãn sai hay ký tự rác cũng tạo ra những cú phạt như vậy và chiếm hết gradient.', expert: 'Vì thế người ta cắt gradient, làm mềm nhãn, hoặc lọc các mẫu có loss cao bất thường trước khi đổ thêm dữ liệu.' }, focus: ['p', 'l', 'curve'], enter: () => use('wrong'), select: ['l', 2, 0] },
    { title: { beginner: 'Phân vân giữa mấy chữ?', engineer: 'Perplexity = e mũ loss', expert: 'Một con số dễ bị đọc sai' }, text: { beginner: 'Nếu máy đoán mò như tung xúc xắc 6 mặt, perplexity ra đúng 6. Số càng nhỏ, máy càng bớt phân vân.', engineer: 'Mọi p = 1/6 thì loss = ln 6 = 1,79 và perplexity = 6. Đây là phép thử nhanh để biết code tính đúng.', expert: 'Perplexity thấp nghĩa là nén tốt văn bản cùng loại với tập đo. Nó không nói mô hình trả lời đúng, an toàn hay hữu ích.' }, focus: ['l', 'm', 'pp'], enter: () => use('dice'), select: ['pp', 0, 0] },
  ]);
});
