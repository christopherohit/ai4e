import { explorer, h, num, pct, rng, vn, type CustomBlock } from '../../_shared/o-ly/kit';
import { bars } from '../../_shared/o-ly/parts';

const DRAFT = ['Hà', 'Nội', ',', 'một', 'thành', 'phố'], FIX = ['thủ', 'Tĩnh', '.', 'nơi', 'trung', 'cổ'];
/** q: trò tin chữ mình viết bao nhiêu. p: thầy tin chữ ấy bao nhiêu, với ba trò khác nhau. */
const Q = [0.9, 0.95, 0.6, 0.5, 0.7, 0.9];
const P: Record<string, number[]> = { gioi: [0.97, 0.99, 0.55, 0.42, 0.68, 0.96], vua: [0.95, 0.97, 0.4, 0.3, 0.42, 0.81], kem: [0.6, 0.55, 0.2, 0.12, 0.2, 0.3] };
const TEACHER = 10;
export const keep = (p: number, q: number) => Math.min(1, p / q);
/** Trung bình mỗi vòng được mấy chữ: các chữ giữ liên tiếp từ đầu, cộng một chữ của thầy. */
export const expected = (chance: number[]) => chance.reduce(({ sum, run }, a) => ({ sum: sum + run * a, run: run * a }), { sum: 1, run: 1 }).sum;

/** Ví dụ bốn chữ để kiểm tra: sau khi giữ, bỏ và bù, xác suất ra đúng bằng của thầy. */
const NEXT = ['một', 'nơi', 'trung tâm', 'là'], q4 = [0.5, 0.2, 0.2, 0.1], p4 = [0.3, 0.4, 0.2, 0.1];

explorer('speculative-steps', (ex) => {
  let view: 'round' | 'proof' = 'round', K = 5, level = 'vua', draw = [0.31, 0.64, 0.22, 0.78, 0.4, 0.55], seed = 3, stage = 4;
  const p = (j: number) => P[level][j], chance = (j: number) => keep(p(j), Q[j]), cols = () => DRAFT.slice(0, K);
  const stop = () => { const j = cols().findIndex((_, i) => draw[i] > chance(i)); return j < 0 ? K : j; };
  const line = h('div', { class: 'ex-plug sd-line' });
  const sentence: CustomBlock = {
    id: 'line', el: line, wide: true, hidden: () => view !== 'round', title: { beginner: 'Trên trang vở', engineer: 'Kết quả của vòng này' },
    render: () => {
      const cut = stop(), shown = stage >= 4;
      line.replaceChildren(h('span', {}, 'Thủ đô của Việt Nam là'), ...cols().map((w, j) => h(shown && j >= cut ? 'del' : 'b', { class: !shown ? 'draft' : j < cut ? 'ok' : j === cut ? 'bad' : 'skip' }, w)), ...(shown ? [h('em', {}, cut < K ? FIX[cut] : [...DRAFT, 'lớn'][K])] : []));
    },
  };
  const jars = h('div', { class: 'ex-plug sd-jars' });
  const fill: CustomBlock = {
    id: 'fill', el: jars, hidden: () => view !== 'proof', title: { beginner: 'Đổ cho đầy tới vạch của thầy', engineer: 'Lấp phần thiếu so với p' }, note: { beginner: 'xanh: chữ của trò được giữ. Tím: thầy bù. Sọc: trò viết thừa, bị gạch', engineer: 'vạch đen: p. Xanh: min(p, q). Tím: (p − q)⁺. Sọc: (q − p)⁺ bị từ chối' },
    render: () => jars.replaceChildren(...NEXT.map((w, i) => { const part = (kind: string, v: number) => (v > 1e-9 ? h('i', { class: kind, style: `width:${v * 180}%` }) : null); return h('p', {}, h('b', {}, w), h('span', { style: `--p:${p4[i] * 180}%` }, part('kept', Math.min(p4[i], q4[i])), part('more', p4[i] - q4[i]), part('over', q4[i] - p4[i])), h('em', {}, pct(p4[i]))); })),
  };
  const round = () => view !== 'round', proof = () => view !== 'proof';
  ex.graph([
    { id: 't', tone: 'plain', hidden: round, title: { beginner: 'Thầy chấm cả dòng', engineer: 'Chấp nhận từng token' }, note: { beginner: 'mỗi cột là một chữ trò viết', engineer: 'mỗi cột là một token đề xuất' },
      rows: () => (stage >= 4 ? ['trò tin', 'thầy tin', 'cơ hội giữ', 'lá thăm', 'kết quả'] : stage === 3 ? ['trò tin', 'thầy tin', 'cơ hội giữ'] : ['trò tin']), cols: () => cols(),
      value: (i, j) => [Q[j], p(j), chance(j), j <= stop() ? draw[j] : 0, j < stop() ? 1 : j === stop() ? 0.45 : 0][i], text: (i, j, v) => (i < 3 ? pct(v) : i === 3 ? (j <= stop() ? pct(v) : '') : j < stop() ? 'giữ' : j === stop() ? 'sửa' : 'bỏ'),
      toneOf: (i, j) => (i === 0 ? 'q' : i === 1 ? 'k' : i === 2 ? 'w' : i === 3 ? 'plain' : j < stop() ? 'v' : 'k'), shade: (v) => v * 0.8, where: (i, j) => `chữ “${DRAFT[j]}”`,
      trace: (i, j) => { const cut = stop(); return i === 0 ? { calc: { beginner: `Trò viết “${DRAFT[j]}” và tin <mark>${pct(Q[j])}</mark> là đúng.`, engineer: `q(“${DRAFT[j]}”) = <mark>${vn(Q[j])}</mark>` } } : i === 1 ? { calc: { beginner: `Nếu tự viết, thầy sẽ chọn “${DRAFT[j]}” với cơ hội <mark>${pct(p(j))}</mark>.`, engineer: `p(“${DRAFT[j]}”) = <mark>${vn(p(j))}</mark>, có được cho mọi vị trí trong cùng một lượt chạy` } }
        : i === 2 ? { uses: [['t', [[0, j], [1, j]]]], calc: { beginner: p(j) >= Q[j] ? `Thầy tin chữ này còn hơn cả trò, nên <mark>chắc chắn giữ</mark>.` : `Thầy tin ít hơn trò: ${num('k', p(j))} so với ${num('q', Q[j])}. Giữ với cơ hội <span class="eq">${vn(p(j))} : ${vn(Q[j])} = <mark>${pct(chance(j))}</mark></span>.`, engineer: `min(1, p/q) = min(1; ${vn(p(j))}/${vn(Q[j])}) = <mark>${vn(chance(j))}</mark>` } }
          : j > cut ? { calc: { beginner: 'Phía trước đã có chữ sai, nên chữ này <mark>bỏ luôn</mark>, không cần xét.', engineer: 'Tiền tố đã đổi, xác suất ở đây không còn dùng được.' } }
            : { uses: [['t', [[2, j], [3, j]]]], calc: { beginner: draw[j] <= chance(j) ? `Bốc được ${pct(draw[j])}, không quá ${pct(chance(j))}: <mark>giữ</mark>.` : `Bốc được ${pct(draw[j])}, vượt ${pct(chance(j))}: <mark>không giữ</mark>. Thầy viết chữ khác vào đây rồi dừng.`, engineer: `u = ${vn(draw[j])} ${draw[j] <= chance(j) ? '≤' : '>'} ${vn(chance(j))} → <mark>${draw[j] <= chance(j) ? 'chấp nhận' : 'từ chối'}</mark>${draw[j] <= chance(j) ? '' : ', lấy mẫu lại từ phần dư (p − q)⁺'}` } }; } },
    sentence,
    { ...bars('time', { beginner: 'Vòng này mất bao lâu?', engineer: 'Thời gian cho số token vừa có' }, () => { const n = stop() + 1; return [{ label: 'thầy viết một mình', p: 1, text: String(n * TEACHER), tone: 'k' as const }, { label: 'trò nháp, thầy chấm', p: Math.min(1, (K + TEACHER) / (n * TEACHER)), text: String(K + TEACHER), tone: 'v' as const, hit: true }]; }, { beginner: 'thầy viết một chữ mất 10 nhịp, trò mất 1 nhịp', engineer: 'một lượt target = 10, một lượt draft = 1' }), from: ['t'], hidden: () => view !== 'round' || stage < 4 },
    { ...bars('mean', { beginner: 'Tính trung bình nhiều vòng', engineer: 'Kỳ vọng dài hạn' }, () => { const n = expected(cols().map((_, j) => chance(j))); return [{ label: 'chữ mỗi vòng', p: n / 7, text: vn(n, 1), tone: 'out' }, { label: 'nhanh gấp', p: (n * TEACHER) / (K + TEACHER) / 5, text: `${vn((n * TEACHER) / (K + TEACHER), 1)} lần`, tone: 'v' }]; }), from: ['t'], hidden: () => view !== 'round' || stage < 4 },
    { id: 'c', tone: 'out', hidden: proof, title: { beginner: 'Cộng lại có đúng ý thầy không?', engineer: 'Phân phối ra bằng đúng p' }, note: { beginner: 'chữ thứ tư của câu', engineer: 'giữ min(p, q), bù phần dư' }, rows: () => NEXT, cols: () => ['trò', 'thầy', 'được<br>giữ', 'thầy<br>bù', 'cộng<br>lại'],
      value: (i, j) => { const kept = Math.min(p4[i], q4[i]), left = 1 - NEXT.reduce((sum, _, k) => sum + Math.min(p4[k], q4[k]), 0), more = Math.max(0, p4[i] - q4[i]) / NEXT.reduce((sum, _, k) => sum + Math.max(0, p4[k] - q4[k]), 0) * left; return [q4[i], p4[i], kept, more, kept + more][j]; }, text: (_, __, v) => pct(v), toneOf: (_, j) => (['q', 'k', 'v', 'w', 'out'] as const)[j], shade: (v) => v * 1.6, where: (i, j) => `“${NEXT[i]}”, ${['trò', 'thầy', 'được giữ', 'thầy bù', 'cộng lại'][j]}`,
      trace: (i, j) => ({ uses: j === 2 ? [['c', [[i, 0], [i, 1]]]] : j === 3 ? [['c', [[i, 0], [i, 1]]]] : j === 4 ? [['c', [[i, 2], [i, 3]]]] : [], calc: { beginner: j === 0 ? `Trò viết “${NEXT[i]}” với cơ hội ${pct(q4[i])}.` : j === 1 ? `Thầy muốn “${NEXT[i]}” xuất hiện <mark>${pct(p4[i])}</mark> số lần.` : j === 2 ? `Trò viết ${pct(q4[i])}, thầy muốn ${pct(p4[i])}. Phần chung nhỏ hơn: <mark>${pct(Math.min(p4[i], q4[i]))}</mark>.` : j === 3 ? (p4[i] > q4[i] ? `Trò viết chữ này <b>ít hơn</b> ý thầy ${pct(p4[i] - q4[i])}. Mỗi khi thầy gạch chữ của trò, thầy viết chữ này vào: thêm <mark>${pct(p4[i] - q4[i])}</mark>.` : `Trò đã viết đủ hoặc thừa chữ này, thầy <mark>không bù</mark> gì.`) : `Được giữ cộng với bù: <mark>${pct(p4[i])}</mark>. Đúng bằng cột của thầy!`, engineer: j < 2 ? `${j ? 'p' : 'q'} = <mark>${vn(j ? p4[i] : q4[i])}</mark>` : j === 2 ? `min(p, q) = <mark>${vn(Math.min(p4[i], q4[i]))}</mark>` : j === 3 ? `(p − q)⁺ = <mark>${vn(Math.max(0, p4[i] - q4[i]))}</mark>, khối lượng bị từ chối dồn hết vào đây` : `min(p, q) + (p − q)⁺ = p = <mark>${vn(p4[i])}</mark>` } }) },
    fill,
  ], [['line', 't'], ['time', 'mean'], ['c'], ['fill']]);
  const talent = ex.choice<string>({ beginner: 'Trò viết nháp', engineer: 'Mô hình nháp' }, [['gioi', 'giỏi'], ['vua', 'vừa'], ['kem', 'kém']], 'vua', (v) => { level = v; });
  const length = ex.slider({ beginner: 'Nháp mấy chữ', engineer: 'K' }, { min: 1, max: 6, step: 1, value: 5, format: (v) => String(v) }, (v) => { K = v; });
  ex.button('Bốc thăm lại', () => { const next = rng(++seed); draw = draw.map(() => Math.round(next() * 100) / 100); });
  const tools = [...ex.controls.children] as HTMLElement[];
  const show = (v: 'round' | 'proof', at: number) => () => { view = v; stage = at; tools.forEach((el) => { el.hidden = v === 'proof' || at < 4; }); talent.set(level); length.set(K); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Trò viết nháp trước', engineer: 'Mô hình nháp đề xuất K token', expert: 'Dùng phần tính toán đang bỏ phí' }, text: { beginner: 'Thầy viết rất hay nhưng rất chậm: mỗi chữ mất 10 nhịp. Trò viết nhanh gấp mười mà hay sai. Vậy cho trò viết nháp cả dòng trước.', engineer: 'Mô hình nhỏ sinh K token tuần tự. Mỗi token kèm xác suất q mà nó gán cho lựa chọn của mình.', expert: 'Decode một token mỗi lượt chỉ dùng khoảng 1 phép tính trên mỗi byte đọc ra. Chấm K token trong một lượt gần như không tốn thêm băng thông.' }, enter: show('round', 2), select: ['t', 0, 0] },
    { title: { beginner: 'Thầy chấm cả dòng cùng lúc', engineer: 'Một lượt target cho mọi vị trí', expert: 'Kiểm tra thì song song được, viết thì không' }, text: { beginner: 'Đọc một dòng có sẵn nhanh hơn nhiều so với tự nghĩ ra nó. Thầy nhìn một lượt là biết mình tin mỗi chữ bao nhiêu.', engineer: 'Vì các token nháp đã có sẵn, mô hình lớn tính p ở cả K vị trí trong một lượt, giống như prefill.', expert: 'Toàn bộ kỹ thuật nằm ở sự bất đối xứng này. Bài toán nào kiểm tra rẻ hơn sinh ra đều dùng được ý tưởng ấy.' }, enter: show('round', 3), select: ['t', 2, 2] },
    { title: { beginner: 'Sai ở đâu, dừng ở đó', engineer: 'Chấp nhận với xác suất min(1, p/q)', expert: 'Từ chối làm mất cả phần đuôi' }, text: { beginner: 'Chữ nào thầy tin ít hơn trò thì bốc thăm. Trượt thì thầy viết chữ khác vào, và bỏ hết phần sau. Bấm “Bốc thăm lại” vài lần.', engineer: 'Duyệt từ trái sang. Token đầu tiên bị từ chối được lấy mẫu lại từ phần dư, phần đuôi bỏ đi. Mỗi vòng luôn có ít nhất một token.', expert: 'Lợi ích giảm theo cấp số nhân với độ dài: chữ thứ K chỉ có ích nếu K − 1 chữ trước đều được giữ. Cây nháp của EAGLE-2 mở rộng ở chỗ dễ sai thay vì kéo dài mãi.' }, enter: show('round', 4), select: ['t', 4, 3] },
    { title: { beginner: 'Trò giỏi thì mới lời', engineer: 'Tỉ lệ chấp nhận quyết định tăng tốc', expert: 'Có thể chậm hơn' }, text: { beginner: 'Đổi sang trò kém và cho nháp sáu chữ: gần như viết gì bỏ nấy, chẳng nhanh hơn thầy viết một mình bao nhiêu.', engineer: 'Tăng tốc = số token kỳ vọng × chi phí target / (K × chi phí draft + chi phí target). K tối ưu phụ thuộc tỉ lệ chấp nhận.', expert: 'Khi máy chủ đã gom batch lớn, phần tính toán thừa không còn, và các lượt chấm bị bỏ đi trở thành chi phí thật. Hãy đo ở đúng mức tải của bạn.' }, enter: () => { level = 'kem'; K = 6; show('round', 4)(); }, select: ['t', 2, 2] },
    { title: { beginner: 'Vì sao không hề kém đi?', engineer: 'Không đổi phân phối', expert: 'Đúng về phân phối, không phải giống từng chữ' }, text: { beginner: 'Trò viết thừa chữ nào thì bị bỏ bớt chữ ấy. Trò viết thiếu chữ nào thì thầy bù chữ ấy. Cộng lại vừa khít với ý thầy.', engineer: 'min(p, q) + (p − q)⁺ = p. Kết quả có đúng phân phối của mô hình lớn, dù mô hình nháp tệ tới đâu.', expert: 'Cùng seed sẽ cho câu khác với cách chạy thường. Các bản nới lỏng điều kiện chấp nhận để nhanh hơn thì không còn bảo đảm này.' }, enter: () => { level = 'vua'; K = 5; show('proof', 5)(); }, select: ['c', 1, 4], sweep: 'c' },
  ]);
});
