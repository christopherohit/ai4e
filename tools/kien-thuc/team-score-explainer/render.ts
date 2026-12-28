import { explorer, mode, num, pct, vn, word, type Block, type Cell, type CustomBlock, type MatrixBlock } from '../../_shared/o-ly/kit';
import { bars, Plane } from '../../_shared/o-ly/parts';
import { baked, CROSS, majority, MEASURED, MIXED, passes, PEOPLE, points, QUESTIONS, right, RULES, shared, tally, teamPoints, type Person } from './model';

type Scene = 'do' | 'nhieu' | 'banh' | 'that';

explorer('team-score-explainer', (ex) => {
  let scene: Scene = 'do', second: Person = 'binh', third: Person = 'chi', rho = 0.9, cook: 'an' | 'binh' = 'an', look = 5;
  const told = RULES.map(() => false);
  const on = (...names: Scene[]) => names.includes(scene);
  const team = (): Person[] => ['an', second, third], names = () => team().map((who) => PEOPLE[who].name);
  const grade = (x: number, digits = 0) => (mode() === 'beginner' ? `${vn(x, digits)} điểm` : `${vn(x, digits)}/10`);
  const knows = (i: number) => cook === 'an' || told[i];

  // ---- Vòng một: đố vui, trả lời theo số đông
  const votes: MatrixBlock = {
    id: 'phieu', tone: 'q', hidden: () => !on('do'), rows: () => [...names(), 'Số phiếu đúng', 'Cả đội'], cols: () => Array.from({ length: QUESTIONS }, (_, i) => String(i + 1)),
    title: { beginner: 'Ai trả lời đúng câu nào?', engineer: 'Phiếu của từng thành viên', expert: 'Đọc theo cột, đừng đọc theo hàng' },
    note: { beginner: 'ô cam là trả lời sai', engineer: 'hàng: thành viên, cột: câu hỏi', expert: 'điểm đội nằm ở chỗ lỗi chồng lên nhau' },
    value: (r, c) => { const n = tally(team())[c]; return r < 3 ? (right(team()[r], c + 1) ? 1 : -1) : r === 3 ? n : n >= 2 ? 1 : -1; },
    text: (r, _, v) => (r === 3 ? String(v) : v > 0 ? '✓' : '✗'), shade: (v) => (v < 0 ? 0.95 : v * 0.17),
    toneOf: (r, c) => { const n = tally(team())[c]; return r === 3 ? 'w' : (r < 3 ? right(team()[r], c + 1) : n >= 2) ? 'v' : 'k'; },
    where: (_, c) => `câu ${c + 1}`,
    trace: (r, c) => {
      const n = tally(team())[c], column = [0, 1, 2].map((i) => [i, c] as Cell), each = team().map((who) => `${PEOPLE[who].name} ${right(who, c + 1) ? word('v', 'đúng') : word('k', 'sai')}`).join(', ');
      if (r < 3) { const who = team()[r], ok = right(who, c + 1); return { calc: { beginner: `${PEOPLE[who].name} trả lời câu ${c + 1} <mark>${ok ? 'đúng' : 'sai'}</mark>.${!ok && ['an', 'binh', 'chi'].includes(who) ? ' Quyển vở cả ba bạn An, Bình, Chi cùng học chép nhầm đúng câu này.' : ''}`, engineer: `${PEOPLE[who].name}: ${points(who)}/10. Điểm này không cho biết ${PEOPLE[who].name} sai ở câu nào.` } }; }
      if (r === 3) return { uses: [['phieu', column]], calc: `${each}: có <mark>${n}</mark> phiếu đúng.` };
      return { uses: [['phieu', [...column, [3, c]]]], calc: { beginner: `${each}. Có ${n} phiếu đúng, ${n >= 2 ? 'đủ quá nửa' : 'chưa quá nửa'}, nên cả đội trả lời <mark>${n >= 2 ? 'đúng' : 'sai'}</mark>.`, engineer: `Cần ít nhất 2 phiếu đúng, cột này có ${num('w', n)}: đội <mark>${n >= 2 ? 'đúng' : 'sai'}</mark>. ${n >= 2 ? 'Ai sai ở cột này đều được hai người kia sửa.' : 'Ít nhất hai người cùng sai ở cột này thì không ai sửa được.'}` } };
    },
  };
  const score: Block = { ...bars('diem', { beginner: 'Được mấy điểm?', engineer: 'Điểm riêng và điểm đội', expert: 'Điểm riêng và điểm đội' },
    () => [...team().map((who) => ({ label: PEOPLE[who].name, p: points(who) / 10, text: grade(points(who)), tone: 'q' as const })), { label: 'Cả đội', p: teamPoints(team()) / 10, text: grade(teamPoints(team())), tone: 'out' as const, hit: true }],
    { beginner: 'đội trả lời theo số đông', engineer: 'đội lấy đa số trên ba phiếu', expert: 'đa số trên ba phiếu' }), hidden: () => !on('do') };

  // ---- Thi thật nhiều lần: điểm trung bình theo mức giống nhau
  const plane = new Plane(600, 330, [0, 1], [7.8, 9.15], { l: 52, r: 18, t: 16, b: 46 }, 'Điểm trung bình của đội khi ba bạn càng lúc càng giống nhau');
  const many: CustomBlock = {
    id: 'duong', el: plane.el as unknown as HTMLElement, wide: true, from: [], hidden: () => !on('nhieu'),
    title: { beginner: 'Điểm trung bình của đội nếu thi rất nhiều lần', engineer: 'Kỳ vọng của phiếu đa số theo tương quan lỗi ρ', expert: 'Kỳ vọng của phiếu đa số theo tương quan lỗi ρ' },
    render: () => {
      plane.clear().axes([0, 0.25, 0.5, 0.75, 1], [8, 8.5, 9], mode() === 'beginner' ? 'ba bạn 8 điểm giống nhau bao nhiêu' : 'tương quan lỗi ρ của đội ba bạn 8 điểm', '', (v) => pct(v), (v) => vn(v, 1));
      plane.line([[0, MIXED * 10], [1, MIXED * 10]], 'var(--v)', 3.5).curve((x) => shared(0.8, x) * 10, 'var(--w)', 3.5);
      plane.line([[rho, 7.8], [rho, 9.1]], 'var(--color-text)', 1.4, { 'stroke-dasharray': '4 5' });
      plane.text('An, Bình, Chi', 0.03, 9.02, { class: 'strong', style: 'fill:var(--w)' }).text('An, Dũng, Hà', 0.03, 8.32, { class: 'strong', style: 'fill:var(--v)' });
      plane.dot(rho, shared(0.8, rho) * 10, 7, 'var(--w)').dot(rho, MIXED * 10, 7, 'var(--v)');
    },
  };
  const both: Block = { ...bars('sosanh', { beginner: 'Đội nào hơn?', engineer: 'So hai đội', expert: 'So hai đội' },
    () => { const a = shared(0.8, rho), b = MIXED; return [{ label: 'An, Bình, Chi', p: (a * 10 - 7) / 2.2, text: vn(a * 10, 2), tone: 'w' as const, hit: a > b }, { label: 'An, Dũng, Hà', p: (b * 10 - 7) / 2.2, text: vn(b * 10, 2), tone: 'v' as const, hit: b >= a }]; },
    { beginner: 'thanh bắt đầu từ 7 điểm', engineer: 'thanh bắt đầu từ 7', expert: 'thanh bắt đầu từ 7' }), hidden: () => !on('nhieu') };

  // ---- Vòng hai: tờ công thức và bốn điều chỉ An biết. Trên điện thoại các bảng xếp dọc, nên bảng nào cũng cần tên hàng.
  const narrow = matchMedia('(max-width: 1000px)');
  narrow.addEventListener('change', () => ex.refresh());
  const row = (extra: Omit<MatrixBlock, 'rows' | 'cols' | 'hidden'> & { named?: boolean }): MatrixBlock => ({ rows: () => (extra.named || narrow.matches ? RULES.map((x) => x.short) : 4), cols: () => 1, hidden: () => !on('banh'), where: (i) => RULES[i].name, ...extra });
  const cake: Block[] = [
    row({ id: 'congthuc', tone: 'q', named: true, from: [], title: { beginner: 'Công thức trên mạng', engineer: 'Giá trị mặc định', expert: 'Mặc định' }, note: { beginner: 'ai cũng đọc được', engineer: 'ai cũng thấy', expert: 'thông tin chung' }, value: (i) => RULES[i].recipe,
      trace: (i) => ({ calc: `Công thức ghi ${RULES[i].name} là <mark>${RULES[i].recipe}</mark>. Cả đội ai cũng đọc được.` }) }),
    row({ id: 'luat', tone: 'k', from: [], title: { beginner: 'Điều chỉ An biết', engineer: 'Ràng buộc riêng', expert: 'Ràng buộc riêng' }, note: { beginner: 'không được hơn số này', engineer: 'trần, chỉ An thấy', expert: 'thông tin không chung' }, value: (i) => RULES[i].limit, shade: () => 0.45, text: (_, __, v) => `≤${v}`,
      trace: (i) => ({ calc: { beginner: `An biết: ${RULES[i].why}. Vậy ${RULES[i].name} không được quá <mark>${RULES[i].limit}</mark>.`, engineer: `Ràng buộc riêng: ${RULES[i].name} ≤ <mark>${RULES[i].limit}</mark>. Người khác không thấy và cũng không đoán được từ công thức.` } }) }),
    row({ id: 'ke', tone: 'w', from: [], title: { beginner: 'An đã kể chưa?', engineer: 'Đã nói ra?', expert: 'Đã nói ra?' }, note: { beginner: 'bấm vào ô để đổi', engineer: 'bấm vào ô để đổi', expert: 'bấm vào ô để đổi' }, value: (i) => Number(told[i]), text: (_, __, v) => (v ? 'rồi' : 'chưa'), shade: (v) => v * 0.8,
      trace: (i) => ({ calc: told[i] ? `An đã nói với cả đội: “${RULES[i].why}”. Bấm lần nữa để An giấu đi.` : `An chưa nói với ai rằng ${RULES[i].why}. <mark>Bấm vào ô để An kể ra.</mark>` }) }),
    row({ id: 'nuong', tone: 'v', from: ['ke'], title: { beginner: 'Đem đi nướng', engineer: 'Cấu hình cuối', expert: 'Cấu hình cuối' }, value: (i) => baked(i, knows(i)), shade: () => 0.35,
      note: { get beginner() { return cook === 'an' ? 'An lặng lẽ sửa giúp' : 'Bình làm theo sổ chung'; }, get engineer() { return cook === 'an' ? 'người giữ luật tự sửa' : 'người thay chỉ biết điều đã nói'; } },
      trace: (i) => ({ uses: [['congthuc', [[i, 0]]], ...(knows(i) ? [['luat', [[i, 0]]] as [string, Cell[]]] : []), ...(cook === 'binh' ? [['ke', [[i, 0]]] as [string, Cell[]]] : [])], calc: knows(i)
        ? `${cook === 'an' ? 'An nhớ trong đầu' : 'Bình đọc thấy trong sổ'} rằng không được quá ${num('k', RULES[i].limit)}, nên lấy số nhỏ hơn giữa ${num('q', RULES[i].recipe)} và ${num('k', RULES[i].limit)}: <mark>${baked(i, true)}</mark>.`
        : `Không ai nói với Bình về ${RULES[i].name}, nên Bình làm đúng như công thức: <mark>${baked(i, false)}</mark>.` }) }),
    row({ id: 'dat', tone: 'out', from: ['nuong'], title: { beginner: 'Có đạt không?', engineer: 'Kiểm tra', expert: 'Kiểm tra' }, note: { get beginner() { return `đạt ${RULES.filter((_, i) => passes(i, knows(i))).length} trong 4 điều`; } }, value: (i) => (passes(i, knows(i)) ? 1 : -1), text: (_, __, v) => (v > 0 ? 'đạt' : 'hỏng'), shade: (v) => (v > 0 ? 0.3 : 0.95), toneOf: (i) => (passes(i, knows(i)) ? 'v' : 'k'),
      trace: (i) => { const x = baked(i, knows(i)), ok = passes(i, knows(i)); return { uses: [['nuong', [[i, 0]]], ['luat', [[i, 0]]]], calc: `<span class="eq">${num('v', x)} ≤ ${num('k', RULES[i].limit)} ?</span> <mark>${ok ? 'Đạt' : 'Hỏng'}</mark>.${ok && !told[i] && cook === 'binh' ? ' Điều này An quên kể mà may không sao, vì công thức vốn đã nằm dưới trần.' : ''}` }; } }),
  ];
  const outcome: Block = { ...bars('ketqua', { beginner: 'Bánh có đem thi được không?', engineer: 'Số ràng buộc đạt', expert: 'Cùng điểm cuối, khác trạng thái để lại' },
    () => { const k = RULES.filter((_, i) => passes(i, told[i])).length; return [{ label: 'Có An ngồi đó', p: 1, text: '4/4', tone: 'out' as const, hit: cook === 'an' }, { label: 'Bình vào thay', p: k / 4, text: `${k}/4`, tone: 'out' as const, hit: cook === 'binh' }]; },
    { beginner: 'thiếu một điều là hỏng cả mẻ', engineer: 'phải đạt cả bốn mới tính là xong', expert: 'thanh trên không bao giờ đổi' }), from: [], hidden: () => !on('banh') };

  // ---- Số đo thật
  const list = (id: string, title: CustomBlock['title'], note: CustomBlock['note'], pick: (x: typeof MEASURED[number]) => { p: number; text: string }, tone: 'w' | 'out'): Block => ({
    ...bars(id, title, () => MEASURED.map((x, i) => ({ label: x.name, tone, hit: i === look, onClick: () => { look = i; ex.refresh(); }, ...pick(x) })), note), wide: true, from: [], hidden: () => !on('that') });
  const toldBars = list('kebao', { beginner: 'Kể được mấy luật trong 7', engineer: 'Số luật kể ra ở vòng 1, trung bình', expert: 'Luật kể ra ở vòng 1' }, { beginner: 'mỗi máy giữ 7 luật riêng', engineer: 'trên 7 luật riêng, Bảng 1', expert: 'trên 7, gộp cả lượt nói trước và nói sau' }, (x) => ({ p: x.told / 7, text: vn(x.told, mode() === 'beginner' ? 1 : 2) }), 'w');
  const doneBars = list('thay', { beginner: 'Máy này rời đi, máy khác làm xong', engineer: 'Người thay làm xong', expert: 'Người thay làm xong' }, { beginner: 'cứ 100 lần thay thì xong mấy lần', engineer: 'máy của hãng khác vào thay, Bảng B2', expert: 'máy nói trước bị rút sau vòng 2' }, (x) => ({ p: x.done, text: pct(x.done, 1) }), 'out');

  ex.graph([votes, score, many, both, ...cake, outcome, toldBars, doneBars], [['phieu', 'congthuc'], ['duong'], ['kebao'], ['thay'], ['luat'], ['ke'], ['nuong'], ['dat'], ['diem', 'sosanh', 'ketqua']]);
  // Mười câu phải nằm vừa một màn điện thoại
  ex.stage.querySelector<HTMLElement>('[data-block="phieu"]')!.style.setProperty('--o', 'min(44px, calc((100vw - 10rem) / 10))');

  // ---- Điều khiển: mỗi cảnh chỉ hiện nút của mình
  const shown: [HTMLElement, Scene][] = [];
  const only = <T,>(where: Scene, control: T): T => { shown.push([ex.controls.lastElementChild as HTMLElement, where]); return control; };
  const seat2 = only('do', ex.choice<'binh' | 'dung'>('Ghế hai', [['binh', 'Bình, 8 điểm'], ['dung', 'Dũng, 7 điểm']], 'binh', (x) => { second = x; }));
  const seat3 = only('do', ex.choice<'chi' | 'ha'>('Ghế ba', [['chi', 'Chi, 8 điểm'], ['ha', 'Hà, 7 điểm']], 'chi', (x) => { third = x; }));
  const alike = only('nhieu', ex.slider({ beginner: 'An, Bình, Chi giống nhau', engineer: 'Tương quan lỗi ρ', expert: 'Tương quan lỗi ρ' }, { min: 0, max: 1, step: 0.05, value: rho, format: (x) => pct(x) }, (x) => { rho = x; }));
  const chef = only('banh', ex.choice<'an' | 'binh'>('Người đứng bếp', [['an', 'An'], ['binh', 'Bình thay An']], 'an', (x) => { cook = x; }));
  const speak = only('banh', ex.choice<'khong' | 'het'>('An kể', [['khong', 'không kể gì'], ['het', 'kể hết']], 'khong', (x) => { told.fill(x === 'het'); }));
  const flip = (target: EventTarget | null) => {
    const cell = (target as HTMLElement | null)?.closest<HTMLElement>('[data-block="ke"] .ex-cell');
    if (!cell) return false;
    const i = Number(cell.dataset.r);
    told[i] = !told[i]; speak.set((told.every(Boolean) ? 'het' : told.some(Boolean) ? '' : 'khong') as 'het'); ex.refresh();
    return true;
  };
  ex.stage.addEventListener('click', (event) => { flip(event.target); });
  ex.stage.addEventListener('keydown', (event) => { if ((event.key === 'Enter' || event.key === ' ') && flip(event.target)) event.preventDefault(); });

  const explain = () => {
    if (on('nhieu')) {
      const value = shared(0.8, rho), wins = value > MIXED;
      const eq = `${vn(rho)} × 0,8 + ${vn(1 - rho)} × ${vn(majority(0.8, 0.8, 0.8), 3)} = <mark>${vn(value, 3)}</mark>`;
      ex.idle({
        beginner: `Cứ 100 câu thì ${vn(rho * 100, 0)} câu cả ba bạn nghĩ y hệt nhau, ${vn((1 - rho) * 100, 0)} câu mỗi bạn tự nghĩ. Đội An, Bình, Chi được trung bình <mark>${vn(value * 10, 2)} điểm</mark>. ${wins ? 'Lúc này ba bạn điểm cao vẫn hơn.' : 'Lúc này đội có hai bạn 7 điểm lại hơn.'}`,
        engineer: `<span class="eq">P = ρ·p + (1 − ρ)(3p² − 2p³) = ${eq}</span>. Đội trộn độc lập: 0,826. Hai đường cắt nhau ở ρ = ${vn(CROSS, 2)}.`,
        expert: `<span class="eq">${eq}</span>, so với 0,826. Kích thước đội hiệu dụng 3 : (1 + 2ρ) = <mark>${vn(3 / (1 + 2 * rho), 2)}</mark> người.`,
      });
    } else if (on('that')) {
      const x = MEASURED[look];
      ex.idle({
        beginner: `<b>${x.name}</b> kể trung bình ${num('w', x.told, 1)} trong 7 luật. Khi nó rời đi giữa chừng, máy khác vào thay làm xong <mark>${pct(x.done, 1)}</mark> trong ${x.n} lần thử.`,
        engineer: `<b>${x.name}</b>: ${num('w', x.told)} luật mỗi ván. Bị rút khi là người nói trước: <mark>${pct(x.done, 1)}</mark> trên ${x.n} lượt thay bằng máy của hãng khác.`,
        expert: `<b>${x.name}</b>: ${num('w', x.told)}/7 luật, <mark>${pct(x.done, 1)}</mark> trên ${x.n} lượt. Mỗi ván được thử với nhiều máy thay, nên ${x.n} lượt này không phải ${x.n} mẫu độc lập.`,
      });
    }
  };
  ex.onRefresh(explain);
  document.addEventListener('modechange', explain);

  const go = (next: Scene, set: () => void = () => {}) => () => {
    scene = next; set();
    seat2.set(second as 'binh'); seat3.set(third as 'chi'); chef.set(cook); alike.set(rho); speak.set(told.every(Boolean) ? 'het' : told.some(Boolean) ? ('' as 'het') : 'khong');
    shown.forEach(([el, where]) => { el.hidden = where !== scene; });
    ex.refresh();
  };
  ex.setSteps([
    { title: { beginner: 'Ba bạn điểm cao nhất', engineer: 'Ba người giỏi, một bộ lỗi', expert: 'Đội toàn sao, lỗi trùng nhau' }, enter: go('do', () => { second = 'binh'; third = 'chi'; }), select: ['phieu', 4, 3],
      text: { beginner: 'An, Bình, Chi đều được 8 điểm, nên lớp chọn cả ba. Đội trả lời theo số đông. Nhìn câu 4 và câu 8: cả ba cùng sai, nên đội cũng sai. Điểm đội vẫn là 8.', engineer: 'Ba thành viên cùng đúng 8/10 và sai đúng hai câu giống nhau. Bỏ phiếu đa số không sửa được lỗi nào.', expert: 'Bảng xếp hạng chỉ in tổng của từng hàng. Điểm của đội lại nằm ở các cột, nơi lỗi chồng lên nhau, và không bảng xếp hạng nào in cột ấy ra.' } },
    { title: { beginner: 'Đổi hai người', engineer: 'Đổi lấy lỗi khác nhau', expert: 'Hai phiếu cùng nguồn đã là đa số' }, enter: go('do', () => { second = 'dung'; third = 'ha'; }), select: ['phieu', 4, 3],
      text: { beginner: 'Dũng và Hà chỉ được 7 điểm, nhưng vấp ở những câu khác. Giờ chỉ còn câu 6 có hai bạn cùng sai. Đội được 9 điểm. Thử trả lại một ghế thôi xem điểm đội ra sao.', engineer: 'Điểm riêng trung bình giảm từ 8 xuống 7,3 mà điểm đội tăng từ 8 lên 9. Trả lại một ghế: hai người cùng nguồn lại chiếm đa số và đội về 8.', expert: 'Chỉ cần hai phiếu cùng nguồn là mọi ý kiến độc lập bị phủ quyết. Trọng số phiếu phải xét theo nguồn, không chỉ đếm đầu người.' } },
    { title: { beginner: 'Mười câu thì còn may rủi', engineer: 'Kỳ vọng theo tương quan lỗi', expert: 'Đa dạng chỉ có lợi từ một ngưỡng' }, enter: go('nhieu', () => { rho = 0.9; }),
      text: { beginner: 'Nếu thi rất nhiều lần thì sao? Kéo thanh “giống nhau”. Ba bạn mỗi người học một nơi thì đội được gần 9 điểm. Càng chung một quyển vở, đội càng tụt về 8. Qua chừng 73%, đội của An, Dũng, Hà hơn.', engineer: 'Mô hình trộn: với xác suất ρ cả ba đi chung một lối nghĩ, phần còn lại độc lập. Đường ngang là đội có p = 0,8; 0,7; 0,7 với lỗi độc lập.', expert: 'Dưới ngưỡng 73% thì giữ ba người giỏi vẫn hơn. Muốn đổi người yếu hơn vào đội, phải đo ρ trước đã.' } },
    { title: { beginner: 'An về giữa chừng', engineer: 'Rút một người, thay người khác', expert: 'Can thiệp thay cho quan sát' }, enter: go('banh', () => { cook = 'binh'; told.fill(false); }), select: ['dat', 0, 0],
      text: { beginner: 'Vòng hai là làm bánh. An biết bốn điều mà không kể, chỉ lặng lẽ sửa giúp nên bánh vẫn ngon. Rồi An ốm, Bình vào thay và bánh hỏng. Bấm vào cột tím để An kể ra, xem có cứu được không.', engineer: 'Bản thu nhỏ của Config Repair: ràng buộc nằm riêng trong đầu một người. Người ấy còn ngồi đó thì bộ kiểm tra luôn báo đạt. Thay người thì chỉ những luật đã nói ra mới được giữ.', expert: 'Điểm cuối bằng nhau, trạng thái để lại khác nhau. Muốn thấy khác biệt phải rút một người ra rồi xem phần còn lại có chạy tiếp được không.' } },
    { title: { beginner: 'Người ta đo thật', engineer: 'Số đo trong bài báo', expert: 'Bảy điểm dữ liệu, một nhiệm vụ' }, enter: go('that', () => { look = 5; }),
      text: { beginner: 'Bảy máy trả lời, mỗi máy giữ 7 luật riêng. Máy nào kể nhiều thì khi nó rời đi, máy vào thay gần như lần nào cũng làm xong. Hai máy kể ít nhất: 10 lần chỉ xong chừng 6 lần.', engineer: 'Trái: số luật kể ra trung bình ở vòng 1. Phải: tỉ lệ máy của hãng khác làm xong sau khi máy này bị rút khỏi ván. Bấm một dòng để xem số lượt thử.', expert: 'Đây mới là tương quan giữa các mô hình. Bằng chứng mạnh hơn nằm trong cùng một mô hình: GPT-6.2 Astra kể đủ thì 50/50 lượt thay làm xong, kể thiếu thì 41/90.' } },
  ]);
});
