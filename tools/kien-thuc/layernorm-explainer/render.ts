import { explorer, h, mode, num, vn, type Cell, type Text } from '../../_shared/o-ly/kit';
import { BASE, type Kind, normalize, versions } from './model';

explorer('layernorm-explainer', (ex) => {
  let base = [...BASE], hum = 10, gain = 10, kind: Kind = 'rms', X = versions(base, hum, gain), r = normalize(X, kind);
  const compute = () => { X = versions(base, hum, gain); r = normalize(X, kind); };
  const kid = () => mode() === 'beginner', byColumn = () => kind === 'bn', plain = () => kind === 'rms';
  const songs = () => (kid() ? ['bài gốc', 'có tiếng ù', 'vặn to'] : ['x', `x + ${vn(hum)}`, `${vn(gain)}·x`]);
  const parts = () => (kid() ? ['sáo', 'đàn', 'kèn', 'trống'] : ['x₁', 'x₂', 'x₃', 'x₄']);
  const four = [0, 1, 2, 3], three = [0, 1, 2];
  /** Các ô cùng nhóm trong bảng gốc: cả hàng, hoặc cả cột. */
  const group = (g: number): Cell[] => (byColumn() ? three.map((i) => [i, g] as const) : four.map((j) => [g, j] as const));
  const values = (table: number[][], g: number) => group(g).map(([i, j]) => table[i][j]);
  /** Bảng một số cho mỗi nhóm: cột đứng khi chỉnh theo hàng, hàng ngang khi chỉnh theo cột. */
  const perGroup = { rows: () => (byColumn() ? 1 : 3), cols: () => (byColumn() ? 4 : ['&nbsp;']), where: (i: number, j: number) => (byColumn() ? parts()[j] : songs()[i]) };
  const cellOf = (i: number, j: number): Cell => (byColumn() ? [0, j] : [i, 0]);
  const who = (g: number) => (byColumn() ? `tiếng ${parts()[g]} ở ba bài` : `${songs()[g] === 'vặn to' ? 'bài vặn to' : songs()[g] === 'có tiếng ù' ? 'bài có tiếng ù' : 'bài gốc'}`);
  const same = (i: number) => r.out[i].every((v, j) => Math.abs(v - r.out[0][j]) < 1e-6);
  const verdict = h('div', { class: 'ex-answer ex-plug', style: 'padding-top:1.4rem' });

  ex.graph([
    { id: 'x', tone: 'q', title: { beginner: 'Độ to đo được', engineer: 'Đầu vào', expert: 'Đầu vào' }, note: { beginner: 'mỗi hàng một bản thu', engineer: 'hàng: mẫu, cột: chiều', expert: 'ba mẫu, bốn chiều' }, rows: songs, cols: parts, value: (i, j) => X[i][j],
      edit: (i, j, v) => { base[j] = i === 1 ? v - hum : i === 2 ? v / gain : v; compute(); },
      trace: (i, j) => ({ calc: { beginner: i === 0 ? `Ở bài gốc, tiếng ${parts()[j]} to ${num('q', X[0][j])}. Bấm hai lần để sửa.` : i === 1 ? `Tiếng ${parts()[j]} to ${vn(base[j])}, cộng thêm tiếng ù ${vn(hum)} thành ${num('q', X[1][j])}.` : `Tiếng ${parts()[j]} to ${vn(base[j])}, vặn to gấp ${vn(gain)} thành ${num('q', X[2][j])}.`, engineer: `<mark>${vn(X[i][j])}</mark>. Hàng 2 là hàng 1 cộng ${vn(hum)}, hàng 3 là hàng 1 nhân ${vn(gain)}. Bấm hai lần để sửa.`, expert: i === 1 ? 'Dịch theo hướng (1, …, 1).' : i === 2 ? 'Kéo dài vector, giữ nguyên hướng.' : 'Vector mốc.' } }) },
    { id: 'mu', tone: 'k', hidden: plain, title: { beginner: 'Trung bình', engineer: 'μ', expert: 'μ' }, get note(): Text { return byColumn() ? 'của mỗi cột' : 'của mỗi hàng'; }, ...perGroup, value: (i, j) => r.mean[byColumn() ? j : i],
      trace: (i, j) => { const g = byColumn() ? j : i, xs = values(X, g); return { uses: [['x', group(g)]], calc: { beginner: `Trung bình của ${who(g)}: <span class="eq">(${xs.map((v) => num('q', v)).join(' + ')}) ÷ ${xs.length} = <mark>${vn(r.mean[g])}</mark></span>`, engineer: `<span class="eq">μ = (${xs.map((v) => num('q', v)).join(' + ')}) ÷ ${xs.length} = <mark>${vn(r.mean[g], 3)}</mark></span>`, expert: byColumn() ? 'Thống kê của lô: đổi một mẫu là đổi con số này của mọi mẫu.' : `Độ dài hình chiếu lên hướng (1, …, 1), chia cho √d: <mark>${vn(r.mean[g], 3)}</mark>.` } }; } },
    { id: 'c', tone: 'plain', hidden: plain, title: { beginner: 'Sau khi trừ', engineer: 'x − μ', expert: 'x − μ' }, note: { beginner: 'hết tiếng ù', engineer: 'dời tâm về 0', expert: 'mất một bậc tự do' }, rows: () => 3, cols: parts, where: (i, j) => `${songs()[i]}, ${parts()[j]}`, value: (i, j) => r.centred[i][j], digits: 1, shade: () => 0,
      trace: (i, j) => ({ uses: [['x', [[i, j]]], ['mu', [cellOf(i, j)]]], calc: `<span class="eq">${num('q', X[i][j])} − ${num('k', r.mean[r.group(i, j)])} = <mark>${vn(r.centred[i][j])}</mark></span>` }) },
    { id: 's', tone: 'w', get title(): Text { return { beginner: 'Cỡ chung', engineer: plain() ? 'RMS(x)' : 'σ', expert: plain() ? 'RMS(x)' : 'σ' }; }, get note(): Text { return byColumn() ? 'của mỗi cột' : 'của mỗi hàng'; }, ...perGroup, value: (i, j) => r.size[byColumn() ? j : i],
      trace: (i, j) => {
        const g = byColumn() ? j : i, xs = values(plain() ? X : r.centred, g), sum = xs.reduce((a, v) => a + v * v, 0), tone = plain() ? 'q' : 'plain';
        const squares = `${xs.map((v) => `${num(tone, v)}²`).join(' + ')} = ${vn(sum)}`;
        return { uses: [[plain() ? 'x' : 'c', group(g)]], calc: { beginner: `<p>Bình phương ${plain() ? '' : 'các số đã trừ của '}${who(g)} rồi cộng lại: ${squares}. Chia ${xs.length} được ${vn(sum / xs.length)}.</p><p class="eq">Căn bậc hai của ${vn(sum / xs.length)} là <mark>${vn(r.size[g])}</mark></p>`, engineer: `<span class="eq">√((${squares}) ÷ ${xs.length}) = √${vn(sum / xs.length)} = <mark>${vn(r.size[g], 3)}</mark></span>`, expert: `<span class="eq"><mark>${vn(r.size[g], 3)}</mark></span>. Gradient đi ngược qua đây bị chia cho đúng số này, và mất thành phần dọc theo đầu ra.` } };
      } },
    { id: 'y', tone: 'out', title: { beginner: 'Sau khi chỉnh', engineer: 'Đầu ra', expert: 'Đầu ra' }, note: { beginner: 'đưa cho tầng sau', engineer: 'trước khi nhân γ', expert: 'trước khi nhân γ' }, rows: () => 3, cols: parts, where: (i, j) => `${songs()[i]}, ${parts()[j]}`, value: (i, j) => r.out[i][j], shade: (v) => Math.min(1, Math.abs(v) / 2),
      trace: (i, j) => {
        const g = r.group(i, j), top = plain() ? num('q', X[i][j]) : num('plain', r.centred[i][j]), eq = `<span class="eq">${top} ÷ ${num('w', r.size[g])} = <mark>${vn(r.out[i][j])}</mark></span>`;
        // Chỉnh theo cột thì tô cả cột ở bảng ngay cạnh, để dây không chạy ngang qua cả hình.
        return { uses: [...(byColumn() ? [['c', group(g)] as [string, Cell[]]] : [['x', group(g)] as [string, Cell[]], ...(plain() ? [] : [['c', [[i, j]]] as [string, Cell[]]])]), ['s', [cellOf(i, j)]]], calc: { beginner: byColumn() ? `Tiếng ${parts()[j]} của bài này được so với tiếng ${parts()[j]} của cả ba bài: ${eq}` : `${plain() ? 'Lấy độ to' : 'Lấy số đã trừ'} chia cho cỡ chung của cả bài: ${eq}`, engineer: byColumn() ? `${eq}. Mẫu số lấy từ cả cột: đổi hàng khác thì ô này đổi theo.` : `${eq}. Chỉ dùng các số trong cùng một hàng.`, expert: byColumn() ? `${eq}. Lúc suy luận, μ và σ phải lấy từ trung bình động lưu khi huấn luyện.` : `${eq}. Cả hàng có chuẩn L2 bằng √${X[i].length} = ${vn(Math.sqrt(X[i].length))}.` } };
      } },
    { id: 'same', el: verdict, title: { beginner: 'Giống bài gốc?', engineer: 'Trùng hàng 1?', expert: 'Bất biến?' }, note: 'so từng số với hàng 1', from: ['y'], render: () => verdict.replaceChildren(...three.map((i) => h('p', { class: i ? (same(i) ? 'ok' : 'bad') : '' }, h('span', {}, i ? (same(i) ? 'giống hệt' : 'khác') : 'mốc để so')))) },
  ], [['x'], ['mu'], ['c'], ['s'], ['y'], ['same']]);

  const pick = ex.choice<Kind>({ beginner: 'Cách chỉnh', engineer: 'Phép chuẩn hoá', expert: 'Phép chuẩn hoá' }, [['rms', 'RMSNorm'], ['ln', 'LayerNorm'], ['bn', 'BatchNorm']], 'rms', (v) => { kind = v; compute(); });
  const noise = ex.slider({ beginner: 'Tiếng ù thêm', engineer: 'Cộng đều c', expert: 'Cộng đều c' }, { min: 0, max: 20, step: 1, value: hum }, (v) => { hum = v; compute(); });
  const volume = ex.slider({ beginner: 'Vặn to gấp', engineer: 'Nhân đều k', expert: 'Nhân đều k' }, { min: 1, max: 20, step: 1, value: gain }, (v) => { gain = v; compute(); });
  const use = (next: Kind, loud = 7) => { kind = next; base = [1, 3, 5, loud]; hum = 10; gain = 10; pick.set(next); noise.set(10); volume.set(10); compute(); ex.refresh(); };

  ex.setSteps([
    { title: { beginner: 'Một bài nhạc, ba lần thu', engineer: 'Một vector, ba phiên bản', expert: 'Hai loại nhiễu: cộng đều và nhân đều' },
      text: { beginner: 'Bài gốc có bốn nhạc cụ to 1, 3, 5, 7. Lần thu thứ hai có quạt kêu ù, cộng thêm 10 vào tất cả. Lần thứ ba ai đó vặn to gấp 10. Tai ta biết đó vẫn là một bài.', engineer: 'x = (1; 3; 5; 7), x + 10 và 10·x. Phép chuẩn hoá quyết định những phiên bản nào được coi là một.', expert: 'Cộng đều là dịch theo hướng (1, …, 1), nhân đều là đổi độ dài. LayerNorm xoá cả hai bậc tự do, RMSNorm chỉ xoá độ dài.' },
      focus: ['x'], enter: () => use('rms'), select: ['x', 1, 0] },
    { title: { beginner: 'Chia cho cỡ chung', engineer: 'RMSNorm: bất biến với phép nhân', expert: 'Chỉ còn hướng' },
      text: { beginner: 'Bình phương, lấy trung bình, rồi lấy căn: bài gốc có cỡ chung 4,58. Chia cả bài cho số ấy. Bài vặn to ra y hệt bài gốc. Bài có tiếng ù thì chưa.', engineer: 'RMS(x) = √21 = 4,583. Nhân x với k thì RMS cũng nhân k nên thương không đổi. Cộng c thì không có tính chất ấy.', expert: 'Đầu ra luôn có chuẩn √d, hướng giữ nguyên. Lớp đứng sau chỉ đọc được hướng của dòng trạng thái, không đọc được độ dài.' },
      focus: ['x', 's', 'y', 'same'], enter: () => use('rms'), select: ['s', 0, 0], sweep: 's' },
    { title: { beginner: 'Trừ tiếng ù rồi mới chia', engineer: 'LayerNorm: thêm bước dời tâm', expert: 'Xoá luôn hướng (1, …, 1)' },
      text: { beginner: 'Tính trung bình rồi trừ đi thì tiếng ù biến mất. Sau đó mới chia cho cỡ chung. Giờ cả ba bài giống hệt nhau, đổi lại phải làm thêm hai chặng.', engineer: 'μ = 4 và σ = √5 = 2,236, cho (−1,342; −0,447; 0,447; 1,342) ở cả ba hàng. Hai số vốn dương đã đổi dấu.', expert: 'Thông tin nằm dọc hướng (1, …, 1) mất hẳn: x = (2; 2; 2; 2) qua LayerNorm thành 0. RMSNorm giữ nó lại thành (1; 1; 1; 1).' },
      enter: () => use('ln'), select: ['y', 1, 0], sweep: 'mu' },
    { title: { beginner: 'Đừng so với bài của người khác', engineer: 'BatchNorm: chuẩn hoá theo cột', expert: 'Mẫu này phụ thuộc mẫu kia' },
      text: { beginner: 'BatchNorm so tiếng sáo bài này với tiếng sáo hai bài kia. Kéo thanh “Vặn to gấp” thử: bài gốc không đổi gì mà kết quả của nó vẫn đổi.', engineer: 'Thống kê lấy theo cột, tức theo lô. Lúc suy luận phải thay bằng trung bình động đã lưu, nên lúc học và lúc dùng là hai phép tính khác nhau.', expert: 'Với câu dài ngắn khác nhau và lô nhỏ, thống kê cột dao động mạnh. Hợp với ảnh, không hợp với chữ sinh từng token.' },
      enter: () => use('bn'), select: ['y', 0, 0] },
    { title: { beginner: 'Một tiếng trống quá to', engineer: 'Một phần tử ngoại lai', expert: 'Một chiều làm núm giảm âm cho cả hàng' },
      text: { beginner: 'Trống đánh to thành 70. Cỡ chung vọt lên 35, nên sáo, đàn, kèn bị chia nhỏ tới mức gần như tắt tiếng.', engineer: 'RMS = 35,1 gần như do một phần tử quyết định. Ba phần tử kia còn 0,03; 0,09; 0,14. Đổi sang LayerNorm: chúng dồn sát vào nhau.', expert: 'Mô hình ngôn ngữ thật có vài chiều luôn mang giá trị rất lớn. Qua phép chia, chúng quyết định các chiều còn lại được nghe to bao nhiêu.' },
      focus: ['x', 's', 'y'], enter: () => use('rms', 70), select: ['y', 0, 0] },
  ]);
});
