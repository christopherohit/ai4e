import { explorer, h, num, pct, s, say, vn, type Cell, type Text } from '../../_shared/o-ly/kit';
import { Plane, bars } from '../../_shared/o-ly/parts';
import { LEARNED, MEAN, byHeart, exam, flips, lines, sensitivity, truth, walk, type Rule } from './model';

const css = (name: string) => `var(--${name})`, N = 10, LONG = 12;
const INFO: Record<Rule, { name: string; ask: Text; state: (v: number) => string; yes: string; no: string; keep: string }> = {
  lamp: { name: 'đèn đang sáng', ask: { beginner: 'Giật một cái thì đèn đổi sáng thành tắt, tắt thành sáng. Cuối cùng đèn sáng hay tắt?', engineer: 'Parity: số lượng số 1 có lẻ không?' }, state: (v) => (v ? 'sáng' : 'tắt'), yes: 'đèn sáng', no: 'đèn tắt', keep: 'đèn đang sáng hay tắt' },
  last: { name: 'phút cuối có giật', ask: { beginner: 'Phút cuối cùng có giật dây không?', engineer: 'Ký hiệu cuối cùng có là 1 không?' }, state: (v) => (v ? 'có' : 'không'), yes: 'có giật', no: 'không giật', keep: 'phút vừa rồi có giật không' },
  any: { name: 'đã từng giật', ask: { beginner: 'Từ đầu tới giờ đã có ai giật dây lần nào chưa?', engineer: 'Dãy có chứa số 1 nào không?' }, state: (v) => (v ? 'rồi' : 'chưa'), yes: 'giật rồi', no: 'chưa giật', keep: 'đã thấy số 1 nào chưa' },
  box: { name: 'hộp đóng đủ', ask: { beginner: '1 là mở thêm một chiếc hộp bên trong, 0 là đóng chiếc trong cùng. Cuối cùng đã đóng đủ chưa?', engineer: 'Dyck-1: 1 mở ngoặc, 0 đóng ngoặc. Dãy có cân bằng không?' }, state: (v) => (v < 0 ? 'hỏng' : String(v)), yes: 'đóng đủ', no: 'chưa đủ', keep: 'đang có mấy hộp mở' },
};
const ORDER: Rule[] = ['any', 'last', 'box', 'lamp'];
const CLASSES: Text[] = [{ beginner: 'một đi<br>không về', engineer: 'R-trivial' }, { beginner: 'nhớ<br>chỗ gần', engineer: 'star-free' }, { beginner: 'đếm<br>vòng', engineer: 'chính quy' }, { beginner: 'hộp<br>lồng nhau', engineer: 'phi ngữ<br>cảnh' }];
const MODELS: Text[] = [{ beginner: 'Transformer', engineer: 'Transformer, sin' }, { beginner: 'Transformer, bỏ số thứ tự', engineer: 'Transformer, không vị trí' }, { beginner: 'RNN, đọc từng số một', engineer: 'RNN đơn giản' }, { beginner: 'LSTM, có sổ tay riêng', engineer: 'LSTM' }];

explorer('sequence-rule-explainer', (ex) => {
  let rule: Rule = 'lamp', bits = [1, 0, 1, 1, 0, 0, 1, 0, 1, 1], known = 4, view: 'dem' | 'luat' | 'that' = 'dem', showMinh = true, showHa = true;
  const info = () => INFO[rule], state = () => walk(rule, bits), answer = (yes: boolean) => (yes ? info().yes : info().no);
  const minutes = () => bits.map((_, i) => String(i + 1)), first = () => N - known;
  const flip = (i: number) => { bits = bits.map((b, j) => (j === i ? 1 - b : b)); ex.clear(); ex.refresh(); };

  const who = h('div', { class: 'sq-who ex-plug' });
  const drawWho = () => {
    const real = truth(rule, bits), minh = byHeart(rule, bits, known);
    const row = (name: string, tone: string, says: boolean, why: string) => h('p', { class: `t-${tone}` }, h('b', {}, name), h('span', { html: `“${answer(says)}”` }), h('i', { class: says === real ? 'ok' : 'no' }, says === real ? 'đúng' : 'sai'), h('small', {}, why));
    who.replaceChildren(...(showHa ? [row('Hà', 'v', real, 'chạy theo luật')] : []), ...(showMinh ? [row('Minh', 'k', minh, known >= N ? 'dãy có trong sổ' : `chỉ nhìn ${known} số cuối`)] : []));
  };

  const plane = new Plane(470, 320, [1, LONG], [0.4, 1.02], { l: 56, r: 16, t: 34, b: 44 }, 'Phần trăm trả lời đúng theo độ dài dãy số');
  const drawExam = () => {
    plane.clear().axes([1, 2, 4, 6, 8, 10, 12], [0.5, 0.75, 1], 'dãy dài mấy số', '', undefined, (v) => pct(v)).add(s('text', { class: 'strong', x: 6, y: 16 }, 'trả lời đúng'));
    plane.add(s('rect', { class: 'sq-book', x: plane.x(1), y: 34, width: plane.x(known) - plane.x(1), height: 320 - 34 - 44 }));
    plane.text(known > 2 ? 'có trong sổ' : '', 1, 0.42, { dx: 6 });
    plane.line([[1, 0.5], [LONG, 0.5]], css('color-text'), 1.6, { 'stroke-dasharray': '6 6' }); plane.text('đoán mò', LONG, 0.5, { dy: 18, 'text-anchor': 'end' });
    if (showHa) { plane.line([[1, 1], [LONG, 1]], css('v'), 4); plane.text('Hà', LONG, 1, { dy: -8, 'text-anchor': 'end', style: `fill:${css('v')};font-weight:700` }); }
    const run = Array.from({ length: LONG }, (_, i) => { const e = exam(rule, i + 1, known); return [i + 1, e.right / e.total] as const; });
    plane.line(run, css('k'), 3); run.forEach(([x, y]) => plane.dot(x, y, 5, css('k')));
    const end = run[LONG - 1][1]; plane.text('Minh', LONG, end, { dy: end > 0.9 ? 24 : -12, 'text-anchor': 'end', style: `fill:${css('k')};font-weight:700` });
  };
  const inLab = () => view !== 'that';
  ex.graph([
    { id: 'bits', tone: 'q', hidden: () => !inLab(), title: { beginner: 'Dãy số của hôm nay', engineer: 'Dãy đầu vào', expert: 'Dãy đầu vào' }, note: { beginner: 'bấm vào một số để đổi nó', engineer: 'bấm để lật một bit' }, rows: () => 1, cols: minutes, value: (_, i) => bits[i], text: (_, i) => String(bits[i]), shade: (v) => v * 0.8, where: (_, i) => `số thứ ${i + 1}`,
      trace: (_, i) => { const yes = flips(rule, bits, i); return { calc: { beginner: `Số thứ ${i + 1} là <b>${bits[i]}</b>. Nếu đổi riêng số này, câu trả lời ${yes ? '<mark>đổi theo</mark>' : 'vẫn y như cũ'}.`, engineer: `Lật bit ${i + 1}: nhãn ${yes ? '<mark>đổi</mark>' : 'không đổi'}.` } }; } },
    { id: 'state', tone: 'v', hidden: () => !inLab() || !showHa, title: { beginner: 'Hà nhớ một điều', engineer: 'Trạng thái sau từng bước', expert: 'Trạng thái sau từng bước' }, get note(): Text { return info().keep; }, rows: () => 1, cols: () => N, value: (_, i) => state()[i], text: (_, i, v) => info().state(v), shade: (v) => (rule === 'box' ? Math.min(1, Math.max(0, v) / 4) : v * 0.85), where: (_, i) => `sau số thứ ${i + 1}`, small: false,
      trace: (_, i) => { const now = state(), before = i ? info().state(now[i - 1]) : info().state(0); return { uses: [['bits', [[0, i]]], ...(i ? [['state', [[0, i - 1]]] as [string, Cell[]]] : [])] as [string, Cell[]][], calc: { beginner: `Trước đó: <b>${before}</b>. Số mới là ${num('q', bits[i])}. Bây giờ: <mark>${info().state(now[i])}</mark>. Hà không cần nhớ các số đã qua.`, engineer: `s${i + 1} = δ(${before}, ${bits[i]}) = <mark>${info().state(now[i])}</mark>` } }; } },
    { id: 'seen', tone: 'k', hidden: () => !inLab() || !showMinh, title: { beginner: 'Minh lật sổ', engineer: 'Phần dãy mà Minh thuộc', expert: 'Phần dãy mà Minh thuộc' }, get note(): Text { return { beginner: `sổ có mọi dãy dài tới ${known}: ${vn(lines(known), 0)} dòng`, engineer: `bảng tra 2^${known + 1} − 2 = ${vn(lines(known), 0)} mục` }; }, rows: () => 1, cols: () => N, value: (_, i) => (i >= first() ? bits[i] : NaN), text: (_, i) => (i >= first() ? String(bits[i]) : ''), shade: (v) => v * 0.8, where: (_, i) => `số thứ ${i + 1}`,
      trace: (_, i) => ({ uses: [['bits', [[0, i]]]] as [string, Cell[]][], calc: { beginner: i >= first() ? `Minh so ${known} số cuối với sổ, thấy đáp án là <mark>${answer(byHeart(rule, bits, known))}</mark>.` : 'Dãy dài hơn mọi dãy trong sổ, nên Minh bỏ qua số này.', engineer: i >= first() ? `Tra hậu tố dài ${known}: <mark>${answer(byHeart(rule, bits, known))}</mark>.` : 'Nằm ngoài cửa sổ của bảng tra.' } }) },
    { id: 'who', el: who, hidden: () => !inLab(), get title(): Text { return { beginner: 'Ai trả lời đúng?', engineer: 'Dự đoán', expert: 'Dự đoán' }; }, get note(): Text { return info().ask; }, render: drawWho },
    { id: 'exam', from: [], el: plane.el as unknown as HTMLElement, hidden: () => !inLab() || !showMinh, title: { beginner: 'Hỏi hết mọi dãy số', engineer: 'Độ đúng trên mọi dãy cùng độ dài', expert: 'Độ đúng trên mọi dãy cùng độ dài' }, note: { beginner: 'đếm thật, không phải ước lượng', engineer: 'đếm đủ 2ⁿ dãy' }, render: drawExam },
    { ...bars('sens', { beginner: 'Đổi một số, đáp án có đổi không?', engineer: 'Độ nhạy ở n = 10', expert: 'Độ nhạy ở n = 10' }, () => ORDER.map((r) => ({ label: INFO[r].name, p: sensitivity(r, N), text: pct(sensitivity(r, N), sensitivity(r, N) < 0.01 ? 1 : 0), tone: 'w' as const, hit: r === rule, onClick: () => { rule = r; law.set(r); ex.clear(); ex.refresh(); } })), { beginner: 'trung bình trên mọi dãy dài 10 số', engineer: 'xác suất lật một bit làm đổi nhãn' }), hidden: () => view !== 'luat', from: [] },
    { id: 'real', tone: 'out', hidden: () => inLab(), title: { beginner: 'Học đúng hoàn toàn mấy luật trên 30?', engineer: 'Số ngôn ngữ học đúng 100%, trên 30', expert: 'Số ngôn ngữ học đúng 100%, trên 30' }, note: { beginner: 'tập trên dãy dài tới 40, thi trên dãy dài tới 500', engineer: 'huấn luyện n ≤ 40, kiểm tra n ≤ 500' }, rows: () => MODELS.map(say), cols: () => CLASSES.map(say), value: (r, c) => LEARNED[r][c], text: (_, __, v) => String(v), shade: (v) => v / 30,
      trace: (r, c) => ({ calc: { beginner: `${say(MODELS[r])}: học trọn <mark>${LEARNED[r][c]}</mark> trên 30 luật loại “${say(CLASSES[c]).replace('<br>', ' ')}”. Tính trung bình thì trả lời đúng ${pct(MEAN[r][c], 1)} số câu.`, engineer: `<mark>${LEARNED[r][c]}/30</mark> ngôn ngữ đúng tuyệt đối; độ đúng trung bình ${pct(MEAN[r][c], 1)}.` } }) },
  ], [['bits', 'state', 'seen', 'who'], ['exam', 'sens', 'real']]);
  ex.stage.querySelector('[data-block="bits"]')!.addEventListener('click', (event) => { const cell = (event.target as HTMLElement).closest<HTMLElement>('.ex-cell'); if (cell) flip(Number(cell.dataset.c)); });

  const law = ex.choice<Rule>({ beginner: 'Hỏi về', engineer: 'Luật', expert: 'Luật' }, [['lamp', INFO.lamp.name], ['last', INFO.last.name], ['any', INFO.any.name], ['box', INFO.box.name]], rule, (r) => { rule = r; ex.clear(); });
  const book = ex.slider({ beginner: 'Sổ của Minh có dãy dài tới', engineer: 'Độ dài lớn nhất đã học', expert: 'Độ dài lớn nhất đã học' }, { min: 1, max: 9, step: 1, value: known, format: (v) => String(v) }, (v) => { known = v; ex.clear(); });
  const [lawEl, bookEl] = [...ex.controls.children] as HTMLElement[];
  ex.onRefresh(() => {
    lawEl.hidden = view !== 'luat'; bookEl.hidden = !inLab() || !showMinh;
    if (!inLab()) return ex.idle({ beginner: 'Cột “đếm vòng” là loại luật của chiếc đèn giật dây. Transformer học trọn <mark>0</mark> trên 30 luật. LSTM đọc từng số một và có sổ tay riêng nên học được 24.', engineer: 'Mỗi ô là mô hình tốt nhất trong 10 lần huấn luyện với siêu tham số ngẫu nhiên. Bấm một ô để xem độ đúng trung bình.' });
    if (!showMinh) return ex.idle({ beginner: 'Bấm vào một chữ “sáng” hay “tắt” để xem Hà tính nó từ đâu.', engineer: 'Chọn một trạng thái để xem hàm chuyển.' });
    const e = exam(rule, LONG, known);
    ex.idle({ beginner: `Có ${vn(e.total, 0)} dãy dài ${LONG} số. Minh trả lời đúng ${vn(e.right, 0)} dãy, tức <mark>${pct(e.right / e.total)}</mark>. Hà đúng hết.`, engineer: `n = ${LONG}: ${vn(e.right, 0)}/${vn(e.total, 0)} = <mark>${pct(e.right / e.total, 1)}</mark>; độ nhạy ${pct(sensitivity(rule, N), 1)}.` });
  });
  const show = (next: { view: 'dem' | 'luat' | 'that'; rule?: Rule; known?: number; minh?: boolean; ha?: boolean }) => { view = next.view; rule = next.rule ?? 'lamp'; known = next.known ?? 4; showMinh = next.minh ?? true; showHa = next.ha ?? true; bits = [1, 0, 1, 1, 0, 0, 1, 0, 1, 1]; law.set(rule); book.set(known); ex.clear(); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Chiếc đèn giật dây', engineer: 'Parity là một máy hai trạng thái', expert: 'Parity là một máy hai trạng thái' }, enter: () => show({ view: 'dem', minh: false }), sweep: 'state',
      text: { beginner: '1 là có giật dây, 0 là không. Hà chỉ nhớ đúng một điều: đèn đang sáng hay tắt. Bấm đổi thử một số bất kỳ, xem đèn cuối cùng ra sao.', engineer: 'Dãy dài bao nhiêu cũng chỉ cần nhớ một bit. Lật bất kỳ bit nào của đầu vào thì nhãn cũng lật.', expert: 'Luật nhỏ nhất mà vẫn khó: một bit trạng thái, nhưng mọi vị trí đều quan trọng như nhau.' } },
    { title: { beginner: 'Minh học thuộc lòng', engineer: 'Bảng tra đúng tuyệt đối trong vùng đã học', expert: 'Điểm trong phân phối không nói gì về luật' }, enter: () => show({ view: 'dem', ha: false }),
      text: { beginner: 'Minh chép mọi dãy ngắn vào sổ. Đề ra dãy ngắn thì Minh đúng 100%. Đề ra dãy dài hơn, Minh chỉ so được mấy số cuối, và đúng bằng tung đồng xu.', engineer: 'Với parity, hậu tố không cho biết gì về phần đầu, nên độ đúng rơi thẳng về 50%.', expert: 'Hai hệ hoàn toàn khác nhau bên trong có thể trùng khít nhau trên mọi phép đo lấy trong vùng đã học.' } },
    { title: { beginner: 'Mua thêm sổ có ăn thua không?', engineer: 'Bảng tra tăng theo luỹ thừa, trạng thái thì không', expert: 'Kích thước mô tả tách hai lời giải' }, enter: () => show({ view: 'dem', known: 7 }),
      text: { beginner: 'Kéo cho sổ dày thêm. Mỗi lần thêm một số, sổ dày gấp đôi, mà Minh vẫn thua ngay khi đề dài hơn. Hà thì vẫn chỉ nhớ một điều.', engineer: `Thuộc tới độ dài 7 cần 254 mục, tới 9 cần 1.022. Máy trạng thái của Hà không đổi.`, expert: 'Suy giảm trọng số và các dạng ép gọn có lợi ở đây: lời giải theo luật ngắn hơn hẳn.' } },
    { title: { beginner: 'Có luật dễ, có luật khó', engineer: 'Độ nhạy quyết định bảng tra sống được bao lâu', expert: 'Độ nhạy là thước đo độ khó' }, enter: () => show({ view: 'luat', rule: 'any' }),
      text: { beginner: 'Đổi câu hỏi. “Đã từng giật chưa?” thì Minh gần như đúng hết, vì đổi một số hiếm khi làm đổi đáp án. Với chiếc đèn, đổi số nào đáp án cũng đổi.', engineer: 'Độ nhạy là xác suất nhãn đổi khi lật một bit ngẫu nhiên. Parity có độ nhạy bằng 1, cao nhất có thể.', expert: 'Trong SoL, độ đúng của Transformer đi ngược với độ nhạy, có ý nghĩa thống kê khi so với RNN.' } },
    { title: { beginner: 'Đo thật với 120 luật', engineer: 'SoL, Bảng 1', expert: 'Kiến trúc nào học được loại luật nào' }, enter: () => show({ view: 'that' }), select: ['real', 0, 2],
      text: { beginner: 'Các nhà nghiên cứu bốc thăm 30 luật cho mỗi loại, rồi bắt bốn loại máy học. Muốn được tính là “học trọn” thì phải đúng cả 5.010 câu trong đề thi.', engineer: 'Mỗi ngôn ngữ có 10.000 dãy huấn luyện. Mô hình cỡ 10 nghìn tới 100 nghìn tham số.', expert: 'Kết quả khớp với cận trên star-free của lý thuyết: không Transformer nào học trọn một ngôn ngữ chính quy cần đếm vòng.' } },
  ]);
});
