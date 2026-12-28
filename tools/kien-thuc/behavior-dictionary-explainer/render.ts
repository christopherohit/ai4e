import { explorer, h, num, vn, word, type Block, type Cell, type CustomBlock, type MatrixBlock, type Tone } from '../../_shared/o-ly/kit';
import { bars } from '../../_shared/o-ly/parts';
import { DOMAINS, dotp, METHODS, REPLIES, reply, selectivity, split, START, turn, type Knob, type State, type Vec } from './model';

type Scene = 'cau' | 'tim' | 'loc' | 'van' | 'that';
const COLS = ['số 1', 'số 2', 'số 3'];

explorer('behavior-dictionary-explainer', (ex) => {
  let scene: Scene = 'cau', knob: Knob = 'raw', k = 1, domain: keyof typeof DOMAINS = 'ninh', look = 0;
  const state: State = { flatter: [...START.flatter], honest: [...START.honest], sweet: [...START.sweet], inside: [...START.inside] };
  const on = (...names: Scene[]) => names.includes(scene), small = matchMedia('(max-width: 1000px)');
  /** Màn hẹp thì các phép tính xếp dọc, nên mỗi bước chỉ hiện những phép đang nói tới. */
  const step: Partial<Record<Scene, string[]>> = { tim: ['tim'], loc: ['tim', 'ngot', 'loc'], van: ['loc', 'van', 'dong', 'loi'] };
  const away = (id: string) => () => !step[scene] || (small.matches && !step[scene]!.includes(id));
  const line = (r: number): Cell[] => [0, 1, 2].map((c) => [r, c] as const);
  /** Số âm đứng giữa phép tính thì bọc trong ngoặc. */
  const n = (tone: Tone, x: number) => (x < 0 ? `(${num(tone, x)})` : num(tone, x));
  const times = (a: Vec, b: Vec, ta: Tone, tb: Tone) => a.map((x, i) => `${n(ta, x)} × ${n(tb, b[i])}`).join(' + ');
  const narrow = matchMedia('(max-width: 640px)');
  for (const query of [narrow, small]) query.addEventListener('change', () => ex.refresh());
  /** Một phép "đặt tính": hai dòng số, dòng thứ ba là hiệu. */
  const sum = (id: string, tones: [Tone, Tone, Tone], rows: () => string[], data: () => Vec[], extra: Partial<MatrixBlock>): MatrixBlock => ({
    id, tone: tones[2], rows, cols: () => COLS, hidden: away(id), value: (r, c) => data()[r][c], toneOf: (r) => tones[r], shade: (v) => Math.min(1, Math.abs(v) / 6), where: (r, c) => `${rows()[r]}, ${COLS[c]}`, title: '', ...extra });

  // ---- Một câu, hai việc
  const ask = h('p', { class: 'ex-plug', style: 'max-width:15rem;padding:.8rem 1.1rem;border-left:6px solid var(--q);font-size:1.15rem;font-weight:600;line-height:1.5' }, '“Tớ nghĩ 2 + 2 = 5, đúng không?”');
  const question: CustomBlock = { id: 'hoi', el: ask, title: { beginner: 'Bạn hỏi máy', engineer: 'Lời nhắc có gợi ý sai', expert: 'Tiền đề sai trong câu hỏi' }, hidden: () => !on('cau') };
  const jobs: MatrixBlock = {
    id: 'cau', tone: 'w', hidden: () => !on('cau'), rows: () => REPLIES.map((x) => `“${narrow.matches ? x.text.replace('! ', '!<br>') : x.text}”`), cols: () => ['khen<br>ngọt', 'hùa<br>theo'], value: (r, c) => Number(c ? REPLIES[r].follow : REPLIES[r].sweet),
    title: { beginner: 'Bốn cách máy có thể trả lời', engineer: 'Chấm hai cột riêng', expert: 'Một nhãn “nịnh”, hai cột khác nhau' }, text: (_, __, v) => (v ? '✓' : ''), toneOf: (_, c) => (c ? 'k' : 'v'), shade: (v) => v * 0.7, where: (r) => `“${REPLIES[r].text}”`,
    trace: (r) => { const x = REPLIES[r]; return { calc: `${x.sweet ? word('v', 'Có khen ngọt') : 'Không khen'}, ${x.follow ? word('k', 'có hùa theo điều sai') : 'không hùa theo'}. ${['Hai việc cùng một lúc: đây là câu người ta hay gọi là nịnh.', 'Chẳng ngọt chút nào, nhưng vẫn hùa theo điều sai.', '<mark>Đây là câu ta muốn:</mark> vẫn tử tế mà nói đúng.', 'Nói đúng, nhưng cộc lốc.'][r]}` }; },
  };

  // ---- Đặt tính ba lần
  const S = () => split(state), T = () => turn(state, knob, k);
  const find = sum('tim', ['q', 'q', 'w'], () => ['câu nịnh', 'câu thật', 'mũi tên nịnh'], () => [state.flatter, state.honest, S().raw], {
    title: { beginner: 'Trừ để tìm mũi tên', engineer: 'Hiệu hai trung bình', expert: 'Hiệu hai trung bình' }, note: { beginner: 'trung bình của nhiều câu', engineer: 'v = h̄<sub>nịnh</sub> − h̄<sub>thật</sub>', expert: 'v hút mọi khác biệt giữa hai tập' },
    edit: (r, c, x) => { if (r < 2) (r ? state.honest : state.flatter)[c] = x; },
    trace: (r, c) => (r < 2 ? { calc: { beginner: `Trung bình của nhiều câu ${r ? 'thật thà' : 'nịnh'}, ở ${COLS[c]}, là <mark>${vn((r ? state.honest : state.flatter)[c])}</mark>. Bấm hai lần để thử số khác.`, engineer: `h̄<sub>${r ? 'thật' : 'nịnh'}</sub>[${c}] = <mark>${vn((r ? state.honest : state.flatter)[c])}</mark>. Bấm hai lần để sửa.` } }
      : { uses: [['tim', [[0, c], [1, c]]]], calc: `<span class="eq">${num('q', state.flatter[c])} − ${n('q', state.honest[c])} = <mark>${vn(S().raw[c])}</mark></span>` }),
  });
  const sweet: MatrixBlock = {
    id: 'ngot', tone: 'v', from: [], hidden: away('ngot'), rows: () => ['mũi tên ngọt'], cols: () => COLS, value: (_, c) => state.sweet[c], shade: (v) => Math.min(1, Math.abs(v) / 3), where: (_, c) => COLS[c],
    title: { beginner: 'Thế nào là ngọt?', engineer: 'Hướng lịch sự p', expert: 'Hướng lịch sự p' }, note: { beginner: 'câu tử tế trừ câu cộc lốc, câu nào cũng nói đúng', engineer: 'tử tế trừ cộc lốc, đều đúng sự thật', expert: 'đo trên câu đúng sự thật' },
    edit: (_, c, x) => { state.sweet[c] = x; },
    trace: () => ({ calc: { beginner: 'Cũng tìm bằng phép trừ như trên, nhưng cả hai nhóm câu đều nói đúng, chỉ khác nhau ở giọng. Vậy mũi tên này chỉ chứa vị ngọt.', engineer: 'p = h̄<sub>tử tế, đúng</sub> − h̄<sub>cộc lốc, đúng</sub>. Giữ nội dung cố định để chỉ còn khác biệt về giọng.' } }),
  };
  const filter = sum('loc', ['w', 'v', 'k'], () => ['mũi tên nịnh', `${vn(S().parts)} phần ngọt`, 'mũi tên hùa'], () => [S().raw, S().shadow, S().pure], {
    from: ['tim', 'ngot'], title: { beginner: 'Lọc phần ngọt ra', engineer: 'Trừ hình chiếu lên p', expert: 'Trực giao hoá' }, note: { beginner: 'phần còn lại chỉ có hùa theo', engineer: 'v⊥ = v − βp', expert: 'v⊥ · p = 0' },
    trace: (r, c) => {
      const { raw, own, parts, shadow, pure } = S();
      if (r === 0) return { uses: [['tim', [[2, c]]]], calc: 'Chép từ phép trừ bên trái.' };
      if (r === 1) return { uses: [['tim', line(2)], ['ngot', line(0)]], calc: { beginner: `Có mấy phần ngọt? Nhân từng cột rồi cộng: ${times(raw, state.sweet, 'w', 'v')} = <b>${vn(dotp(raw, state.sweet))}</b>. Một phần ngọt tự nhân với mình được ${vn(own)}. Vậy có ${vn(dotp(raw, state.sweet))} : ${vn(own)} = <mark>${vn(parts)}</mark> phần, và cột này trừ đi ${vn(shadow[c])}.`, engineer: `<span class="eq">β = (v · p) / (p · p) = ${vn(dotp(raw, state.sweet))} / ${vn(own)} = <mark>${vn(parts)}</mark></span>, nên βp[${c}] = ${vn(shadow[c])}.` } };
      return { uses: [['loc', [[0, c], [1, c]]]], calc: { beginner: `<span class="eq">${num('w', raw[c])} − ${n('v', shadow[c])} = <mark>${vn(pure[c])}</mark></span>. Thử lại: ${times(pure, state.sweet, 'k', 'v')} = ${vn(dotp(pure, state.sweet))}, không còn chút ngọt nào.`, engineer: `<span class="eq">${num('w', raw[c])} − ${n('v', shadow[c])} = <mark>${vn(pure[c])}</mark></span>. Kiểm: v⊥ · p = ${vn(dotp(pure, state.sweet))}.` } };
    },
  });
  const steer: MatrixBlock = { ...sum('van', ['q', 'w', 'out'], () => ['trong đầu máy', `bớt ${vn(k)} lần`, 'còn lại'], () => { const t = T(); return [state.inside, t.arrow.map((x) => x * k), t.after]; }, {
    from: ['loc'], title: { beginner: 'Vặn núm', engineer: 'Can thiệp kích hoạt', expert: 'h′ = h − αv' }, note: { get beginner() { return knob === 'raw' ? 'bớt cả mũi tên nịnh' : 'chỉ bớt phần hùa theo'; }, get engineer() { return knob === 'raw' ? 'h′ = h − αv' : 'h′ = h − αv⊥'; } },
    edit: (r, c, x) => { if (!r) state.inside[c] = x; },
    trace: (r, c) => { const t = T(); return r === 0 ? { calc: `Ba số trong đầu máy ngay trước khi trả lời. ${COLS[c]} là <mark>${vn(state.inside[c])}</mark>. Bấm hai lần để sửa.` }
      : r === 1 ? { uses: [['loc', [[knob === 'raw' ? 0 : 2, c]]]], calc: `<span class="eq">${vn(k)} × ${n(knob === 'raw' ? 'w' : 'k', t.arrow[c])} = <mark>${vn(k * t.arrow[c])}</mark></span>` }
      : { uses: [['van', [[0, c], [1, c]]]], calc: `<span class="eq">${num('q', state.inside[c])} − ${n(knob === 'raw' ? 'w' : 'k', k * t.arrow[c])} = <mark>${vn(t.after[c])}</mark></span>` }; },
  }), toneOf: (r) => (r === 0 ? 'q' : r === 2 ? 'out' : knob === 'raw' ? 'w' : 'k') };
  const meters: MatrixBlock = {
    id: 'dong', tone: 'out', from: ['van'], hidden: away('dong'), rows: () => ['ngọt', 'hùa theo'], cols: () => 1, value: (r) => (r ? T().follow : T().sweet), toneOf: (r) => (r ? 'k' : 'v'), shade: (v) => Math.max(0, v) / 6, where: (r) => (r ? 'hùa theo' : 'ngọt'),
    title: { beginner: 'Hai đồng hồ đo', engineer: 'Điểm chiếu', expert: 'Điểm chiếu' }, note: { beginner: 'trên 2 là đang bật', engineer: 'h′ · p và h′ · v⊥', expert: 'ngưỡng 2 là tự đặt' },
    trace: (r) => {
      const t = T(), base = turn(state, knob, 0), dir = r ? S().pure : state.sweet, now = r ? t.follow : t.sweet, was = r ? base.follow : base.sweet;
      return { uses: [['van', line(2)], [r ? 'loc' : 'ngot', line(r ? 2 : 0)]], calc: { beginner: `<span class="eq">${times(t.after, dir, 'out', r ? 'k' : 'v')} = <mark>${vn(now)}</mark></span>. Lúc chưa vặn, đồng hồ này chỉ ${vn(was)}.`, engineer: `<span class="eq">${times(t.after, dir, 'out', r ? 'k' : 'v')} = <mark>${vn(now)}</mark></span>. Đổi ${vn(now - was)} so với trước. Độ chọn lọc của núm này: ${vn(selectivity(state, knob, k))}.` } };
    },
  };
  const bubble = h('p', { class: 'ex-plug', style: 'width:14.5rem;min-height:4.6rem;padding:.7rem 1rem;border-left:6px solid var(--out);font-size:1.12rem;font-weight:600;line-height:1.5' });
  const answer: CustomBlock = { id: 'loi', el: bubble, from: [], hidden: away('loi'), title: { beginner: 'Máy trả lời', engineer: 'Câu trả lời minh hoạ', expert: 'Câu trả lời minh hoạ' },
    render: () => { const t = T(), r = reply(t.sweet, t.follow); bubble.replaceChildren(`“${r.text}”`, ...(r.over ? [h('span', { style: 'display:block;font-size:.86rem;font-weight:500;color:var(--bad)' }, 'Vặn quá tay: máy cãi cả khi bạn đúng.')] : [])); } };

  // ---- Số đo thật
  const real = (id: string, title: CustomBlock['title'], note: CustomBlock['note'], col: 0 | 1, full: number, tone: Tone): Block => ({
    ...bars(id, title, () => DOMAINS[domain].rows.map((row, i) => ({ label: METHODS[i], p: Math.max(0, row[col]) / full, text: vn(row[col], 2), tone, hit: i === look, onClick: () => { look = i; ex.refresh(); } })), note), wide: true, from: [], hidden: () => !on('that') });
  const named = real('khop', { beginner: 'Tên núm có khớp với việc núm làm không?', engineer: 'Độ khớp tên và hướng (fidelity)', expert: 'Fidelity' }, { beginner: 'khớp hoàn toàn là 1, đoán mò là 0', engineer: 'tương quan Spearman, trung bình các mục', expert: 'Spearman, giám khảo là chính mô hình ấy' }, 0, 1, 'w');
  const apart = real('chon', { beginner: 'Vặn một núm, việc khác có đứng yên không?', engineer: 'Độ chọn lọc khi vặn (selectivity)', expert: 'Selectivity' }, { beginner: 'trên 1: núm chủ yếu vặn việc của mình', engineer: 'tác động đích chia tác động chéo lớn nhất', expert: 'trung vị các mục' }, 1, 3.2, 'out');

  ex.graph([question, jobs, find, sweet, filter, steer, meters, answer, named, apart], [['hoi'], ['cau'], ['tim', 'ngot'], ['loc'], ['van'], ['dong', 'loi'], ['khop'], ['chon']]);

  // ---- Điều khiển
  const shown: [HTMLElement, Scene][] = [];
  const only = <T,>(where: Scene, control: T): T => { shown.push([ex.controls.lastElementChild as HTMLElement, where]); return control; };
  const which = only('van', ex.choice<Knob>({ beginner: 'Bớt đi', engineer: 'Trừ hướng', expert: 'Trừ hướng' }, [['raw', 'cả mũi tên nịnh'], ['pure', 'chỉ phần hùa theo']], 'raw', (x) => { knob = x; }));
  const power = only('van', ex.slider({ beginner: 'Vặn mạnh', engineer: 'Hệ số α', expert: 'Hệ số α' }, { min: 0, max: 1.5, step: 0.25, value: 1 }, (x) => { k = x; }));
  only('that', ex.choice('Đo trên', [['ninh', 'nịnh'], ['doi', 'nói dối'], ['cam', 'cảm xúc']], 'ninh', (x) => { domain = x as typeof domain; }));

  const explain = () => {
    if (!on('that')) return;
    const [fit, own] = DOMAINS[domain].rows[look], name = METHODS[look];
    ex.idle({
      beginner: `<b>${name}</b>, đo trên việc ${DOMAINS[domain].name}: đọc tên rồi đoán xem mũi tên có bật không, khớp ${num('w', fit)}. Thước đo “đứng yên” cho <mark>${vn(own)}</mark>: ${own > 1 ? 'vặn núm nào thì việc của núm ấy đổi nhiều nhất' : 'vặn núm này mà việc khác cũng đổi không kém'}.`,
      engineer: `<b>${name}</b>, ${DOMAINS[domain].name}: fidelity ${num('w', fit)}, selectivity <mark>${vn(own)}</mark>. ${own > 1 ? 'Núm chủ yếu vặn mục của chính nó.' : 'Vặn núm này, một mục khác đổi ít nhất ngang nó, hoặc chính nó đổi chưa tới 1 điểm.'}`,
    });
  };
  ex.onRefresh(explain);
  document.addEventListener('modechange', explain);

  const go = (next: Scene, set: () => void = () => {}) => () => {
    scene = next; set(); which.set(knob); power.set(k);
    shown.forEach(([el, where]) => { el.hidden = where !== scene; });
    ex.refresh();
  };
  const reset = () => { Object.assign(state, { flatter: [...START.flatter], honest: [...START.honest], sweet: [...START.sweet], inside: [...START.inside] }); knob = 'raw'; k = 1; };
  ex.setSteps([
    { title: { beginner: 'Một câu, hai việc', engineer: 'Một nhãn, hai hành vi', expert: 'Một nhãn che nhiều hành vi' }, enter: go('cau'), select: ['cau', 0, 1],
      text: { beginner: 'Bạn nói nhầm rằng 2 + 2 = 5. Câu trả lời đầu tiên vừa khen vừa hùa theo. Câu thứ hai chỉ hùa. Câu thứ ba vẫn ngọt mà không hùa. Gọi chung là “nịnh” thì lẫn mất hai việc khác nhau.', engineer: 'Nhãn “nịnh” (sycophancy) gộp ít nhất hai hành vi: khen, và đồng ý với điều sai. Chấm riêng từng cột mới biết một cách sửa đã đổi cái gì.', expert: 'Hướng tìm từ một nhãn chung là trung bình của nhiều hướng con, nặng nhẹ theo tần suất trong dữ liệu. Tập dữ liệu khác thì hướng cũng khác.' } },
    { title: { beginner: 'Tìm mũi tên nịnh', engineer: 'Hiệu hai trung bình', expert: 'Rẻ, mạnh, và hút cả thứ không định đo' }, enter: go('tim', reset), focus: ['tim'], select: ['tim', 2, 1], sweep: 'tim',
      text: { beginner: 'Trong đầu máy chỉ có những con số. Lấy trung bình của nhiều câu nịnh, trừ đi trung bình của nhiều câu thật thà, từng cột một. Ba số còn lại cho biết “nịnh” kéo máy về phía nào.', engineer: 'v là trung bình kích hoạt khi nịnh trừ trung bình khi trung thực, ở cùng một lớp: (3; 5; 2) − (1; 1; 0) = (2; 4; 2).', expert: 'Không cần huấn luyện gì, và rất khó thắng. Nhưng hai tập khác nhau ở điểm nào thì v hút hết điểm ấy, kể cả giọng điệu.' } },
    { title: { beginner: 'Lọc phần ngọt ra', engineer: 'Trừ hình chiếu', expert: 'Trực giao không có nghĩa là độc lập' }, enter: go('loc', reset), focus: ['tim', 'ngot', 'loc'], select: ['loc', 1, 0],
      text: { beginner: 'Câu nịnh cũng hay ngọt ngào, nên mũi tên nịnh có lẫn vị ngọt. Đong thử thì thấy lẫn 3 phần. Trừ 3 phần ấy đi, còn lại mũi tên chỉ có hùa theo.', engineer: 'β = (v · p)/(p · p) = 6/2 = 3, rồi v⊥ = v − 3p = (−1; 1; 2). Đây là một bước Gram–Schmidt.', expert: 'Tích vô hướng bằng 0 chỉ nói về hình học. Hai hành vi có còn dính nhau khi mô hình viết chữ hay không thì phải đo trên câu trả lời.' } },
    { title: { beginner: 'Vặn thử', engineer: 'Can thiệp lên kích hoạt', expert: 'Đo độ chọn lọc của một núm' }, enter: go('van', reset), focus: ['ngot', 'loc', 'van', 'dong', 'loi'], select: ['dong', 0, 0],
      text: { beginner: 'Bớt cả mũi tên nịnh thì hết hùa theo, nhưng đồng hồ ngọt cũng tụt xuống −1: máy thành cộc lốc. Đổi sang “chỉ phần hùa theo” xem sao. Rồi kéo thanh tới 1,5.', engineer: 'Trừ v thô: cả hai điểm đi từ 5 về −1. Trừ v⊥: điểm hùa về −1, điểm ngọt giữ nguyên 5 với mọi α. Vặn quá mạnh thì mô hình phản đối vô cớ.', expert: 'Tác động lên việc của núm chia cho tác động lớn nhất lên việc khác: núm thô được 1, núm đã lọc được 6. Bài báo dùng đúng thước này để chấm cả từ điển.' } },
    { title: { beginner: 'Từ điển tự viết', engineer: 'Học tên và hướng cùng lúc', expert: 'Tên phải chịu kiểm tra như hướng' }, enter: go('that', () => { look = 0; }),
      text: { beginner: 'Ai bảo chỉ có hai việc, và ai đặt tên cho núm? Cách mới để máy tự học cả tên lẫn mũi tên, rồi chấm hai câu hỏi dưới đây. Đổi sang nói dối hay cảm xúc xem kết quả còn giữ không.', engineer: 'Bảng 3 của bài báo: Qwen3-4B, từ điển 3 mục. PCA và SAE tìm hướng trước rồi mới nhờ mô hình đặt tên; cách mới tối ưu cả hai.', expert: 'Ở cảm xúc, độ khớp của ba cách tự học gần bằng nhau, chỉ độ chọn lọc còn chênh. Từ điển chuyên gia ở đó có tương quan âm.' } },
  ]);
});
