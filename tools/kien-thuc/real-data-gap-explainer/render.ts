import { explorer, num, pct, s, vn, type Cell, type Text } from '../../_shared/o-ly/kit';
import { bars, type Bar } from '../../_shared/o-ly/parts';
import { COLS, PAPER, ROOM, ROWS, TRUTH, complete, grade, key, scan, thingAt, type Guess, type Spot } from './model';

const HOME: Spot = [2, 2], SECOND: Spot = [3, 9];
explorer('real-data-gap-explainer', (ex) => {
  let spots: Spot[] = [HOME], photo = false, lesson = false;
  let seen = scan(spots), guess: Guess[] = [], owner = new Map<number, Guess>();
  const look = () => { seen = scan(spots); guess = complete(seen, photo); owner = new Map(guess.flatMap((g) => g.cells.map((x) => [x, g] as const))); };
  look();
  const hits = () => seen.stop.flatMap((n, i) => (n ? [i] : []));
  const where = (r: number, c: number) => `hàng ${r + 1}, cột ${c + 1}`;
  const map = { rows: () => ROWS, cols: () => COLS, pixel: true, where } as const;
  const mark = (sign: string, on = false) => `<i class="rr-mark${on ? ' on' : ''}">${sign}</i>`;
  const marks = (painted: number[]) => { const g = grade(painted); return `${g.right} đúng${g.extra ? `, ${g.extra} thừa` : ''}: ${pct(g.f)}`; };

  ex.graph([
    { ...map, id: 'room', tone: 'plain', hidden: () => lesson, title: { beginner: 'Căn phòng thật', engineer: 'Cảnh thật', expert: 'Cảnh thật' }, note: { beginner: 'bấm ô trống để dời máy quét', engineer: 'bấm ô trống để dời trạm quét', expert: 'bấm ô trống để dời trạm quét' },
      value: (r, c) => (thingAt(r, c) ? 1 : 0), shade: (v) => v * 0.78, text: (r, c) => { const t = ROOM.find((x) => x.r === r && x.c === c); return t ? `<span class="rr-name">${t.kind}</span>` : ''; },
      trace: (r, c) => ({ calc: { beginner: thingAt(r, c) ? `Ở đây có <b>${thingAt(r, c)!.kind}</b>. Đồ đạc chiếm tất cả <mark>${TRUTH.size}</mark> ô.` : 'Ô trống. Bấm vào để đặt máy quét ở đây.', engineer: thingAt(r, c) ? `${thingAt(r, c)!.kind}. Lưới có ${TRUTH.size} ô bị chiếm.` : 'Ô trống, đặt trạm quét được.' } }) },
    { ...map, id: 'scan', tone: 'q', hidden: () => lesson, title: { beginner: 'Máy quét biết được gì?', engineer: 'Bản quét: (h, m) từng ô', expert: 'Bản quét: (h, m) từng ô' }, get note(): Text { const n = seen.unknown.filter(Boolean).length; return { beginner: `gạch chéo: ${n} ô chưa tia nào tới`, engineer: `h tia dừng, m tia xuyên; ${n} ô có h = m = 0` }; },
      value: (r, c) => { const i = key(r, c); return seen.unknown[i] ? NaN : seen.stop[i] ? 1 : 0.1; }, text: () => '', shade: (v) => v,
      trace: (r, c) => { const i = key(r, c), h = seen.stop[i], m = seen.pass[i]; return { uses: [['room', [[r, c]]]] as [string, Cell[]][], calc: h ? { beginner: `<mark>${h}</mark> tia laser dừng lại ở đây, nên chắc chắn có đồ vật.`, engineer: `h = <mark>${h}</mark>, m = ${m}: bề mặt đã quan sát.`, expert: `h = <mark>${h}</mark>, m = ${m}. RealRecon giữ riêng hai số đếm chứ không gộp thành một xác suất, để bằng chứng trái ngược (như kính) không bị xoá mất.` } : m ? { beginner: `<mark>${m}</mark> tia đi xuyên qua mà không vướng gì, nên chắc chắn trống.`, engineer: `h = 0, m = <mark>${m}</mark>: khoảng trống đã quan sát.`, expert: `h = 0, m = <mark>${m}</mark>. “Trống” là một phép đo có giá trị: thầy tô vào đây là bị bắt lỗi ngay.` } : { beginner: 'Không tia nào tới được đây. <mark>Chưa biết</mark>, chứ không phải là trống.', engineer: 'h = m = <mark>0</mark>: chưa quan sát, khác với trống.', expert: 'h = m = <mark>0</mark>. Coi ô này là trống là dạy cho mô hình một điều sai.' } }; } },
    { ...map, id: 'fill', tone: 'k', title: { beginner: 'Thầy điền nốt', engineer: 'Mục tiêu sau khi thầy điền', expert: 'Mục tiêu sau khi thầy điền' }, get note(): Text { const g = grade(owner.keys()); return { beginner: `cam là thầy đoán${g.missing ? ', ? là còn thiếu' : ''}${g.extra ? ', × là tô thừa' : ''}`, engineer: `cam: phần điền${g.missing ? '; ?: thiếu' : ''}${g.extra ? '; ×: thừa' : ''}` }; },
      value: (r, c) => { const i = key(r, c); return owner.has(i) ? 1 : TRUTH.has(i) ? NaN : 0; }, shade: (v) => v * 0.9, toneOf: (r, c) => (seen.stop[key(r, c)] ? 'q' : 'k'), text: (r, c) => { const i = key(r, c); return owner.has(i) ? (TRUTH.has(i) ? '' : mark('×', true)) : TRUTH.has(i) ? mark('?') : ''; },
      trace: (r, c) => {
        const i = key(r, c), g = owner.get(i), real = thingAt(r, c), uses = (g ? [['scan', g.seen.map((x) => [Math.floor(x / COLS), x % COLS] as const)]] : [['scan', [[r, c]]]]) as [string, Cell[]][];
        if (!g) return { uses, calc: real ? { beginner: `Thật ra ở đây có <b>${real.kind}</b>. ${seen.unknown[i] ? 'Không tia nào tới nên thầy bỏ sót.' : ''}`, engineer: `Thiếu một ô của ${real.kind}: làm tụt độ phủ (recall).` } : { beginner: seen.pass[i] ? 'Tia đã đi xuyên qua đây, thầy để trống.' : 'Không tia nào tới. Thầy đoán chỗ này trống.', engineer: seen.pass[i] ? 'Trống, đã quan sát.' : 'Trống, do thầy đoán.' } };
        const [h, w] = [new Set(g.cells.map((x) => Math.floor(x / COLS))).size, new Set(g.cells.map((x) => x % COLS)).size], right = real?.kind === g.kind;
        return { uses, calc: { beginner: `Tia chỉ chạm ${num('q', g.seen.length)} ô của món này. ${photo ? 'Nhìn ảnh, thầy nhận ra' : 'Thầy thử các khuôn, thấy vừa khít'} <b>${g.kind}</b> ${h} × ${w} ô${g.cells.length > g.seen.length ? `, nên tô thêm ${num('k', g.cells.length - g.seen.length)} ô` : ''}. ${right ? 'Đúng món rồi.' : `Nhưng thật ra đó là <mark>${real?.kind ?? 'khoảng trống'}</mark>.`}`, engineer: `Khuôn nhỏ nhất phủ ${num('q', g.seen.length)} ô chạm tia và không đè lên ô có m > 0: <b>${g.kind}</b> ${h} × ${w}${g.ways > 1 ? `, có ${g.ways} vị trí ngang nhau` : ''}. ${right ? 'Khớp với thật.' : `Thật: <mark>${real?.kind ?? 'trống'}</mark>.`}`, expert: `<b>${g.kind}</b>, ${g.ways > 1 ? `${g.ways} lời giải cùng khớp bản quét` : 'một lời giải khớp bản quét'}. ${right ? 'Lần này đúng.' : 'Sai mà vẫn khớp mọi tia: bộ lọc dựa trên bản quét không thể phát hiện.'}` } };
      } },
    { ...bars('score', { beginner: 'Tìm được mấy ô đồ đạc?', engineer: 'Điểm F so với cảnh thật', expert: 'Điểm F so với cảnh thật' }, () => {
      const list: Bar[] = [['chỉ tia laser', hits()], ['thầy điền', complete(seen, false).flatMap((g) => g.cells)], ['thầy xem thêm ảnh', complete(seen, true).flatMap((g) => g.cells)]].map(([label, cells], i) => ({ label: label as string, p: grade(cells as number[]).f, text: marks(cells as number[]), tone: (['q', 'k', 'out'] as const)[i], cut: i > 0 && (i === 2) !== photo }));
      return list;
    }, { beginner: `phòng có ${TRUTH.size} ô đồ đạc`, engineer: 'F = 2 × đúng ÷ (đã tô + có thật)' }), hidden: () => lesson },
    { ...bars('paper', { beginner: 'Trò vẽ trúng bao nhiêu bề mặt?', engineer: 'F-score của trò (Bảng 4, bản 1024)', expert: 'F-score của trò (Bảng 4, bản 1024)' }, () => [
      { label: 'Lệch dưới 2 cm, chỉ học nhà búp bê', p: PAPER.toy.f2 / 100, text: pct(PAPER.toy.f2 / 100, 1), tone: 'w' }, { label: 'Lệch dưới 2 cm, thêm nhà thật', p: PAPER.real.f2 / 100, text: pct(PAPER.real.f2 / 100, 1), tone: 'out' },
      { label: 'Lệch dưới 5 cm, chỉ học nhà búp bê', p: PAPER.toy.f5 / 100, text: pct(PAPER.toy.f5 / 100, 1), tone: 'w' }, { label: 'Lệch dưới 5 cm, thêm nhà thật', p: PAPER.real.f5 / 100, text: pct(PAPER.real.f5 / 100, 1), tone: 'out' },
    ], { beginner: 'số đo thật của bài báo RealRecon', engineer: 'cùng kiến trúc, chỉ thêm dữ liệu thật' }), hidden: () => !lesson },
  ], [['room'], [{ op: 'quét', hidden: () => lesson }], ['scan'], [{ op: 'điền', hidden: () => lesson }], ['fill'], ['score'], [{ op: 'dạy trò', hidden: () => !lesson }], ['paper']]);

  const block = (id: string) => ex.stage.querySelector<HTMLElement>(`[data-block="${id}"]`)!, room = block('room');
  /** Tia laser vẽ đè lên phòng; máy quét là chấm vàng trên cả hai bản đồ đầu. */
  const draw = () => {
    for (const id of ['room', 'scan']) {
      const body = block(id).querySelector('.ex-body');
      if (!body) continue;
      body.querySelector('.rr-rays')?.remove();
      body.append(s('svg', { class: 'rr-rays', viewBox: `0 0 ${COLS} ${ROWS}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }, ...(id === 'room' ? seen.rays.filter((_, i) => i % 2 === 0).map(({ from, to }) => s('line', { x1: from[1], y1: from[0], x2: to[1], y2: to[0] })) : []), ...spots.map(([r, c]) => s('circle', { cx: c + 0.5, cy: r + 0.5, r: 0.33 }))));
    }
  };
  const move = (target: EventTarget | null) => {
    const cell = (target as HTMLElement | null)?.closest<HTMLElement>('.ex-cell');
    if (!cell) return;
    const next: Spot = [Number(cell.dataset.r), Number(cell.dataset.c)];
    if (thingAt(...next)) return;
    const far = spots.map(([r, c]) => (r - next[0]) ** 2 + (c - next[1]) ** 2);
    spots[far.indexOf(Math.min(...far))] = next;
    look(); ex.refresh();
  };
  room.addEventListener('click', (event) => move(event.target));
  room.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); move(event.target); } });

  const count = ex.choice<'1' | '2'>({ beginner: 'Máy quét đứng', engineer: 'Số trạm quét', expert: 'Số trạm quét' }, [['1', 'một chỗ'], ['2', 'hai chỗ']], '1', (v) => { spots = v === '1' ? [spots[0]] : [spots[0], SECOND]; look(); });
  const hint = ex.toggle({ beginner: 'Cho thầy xem thêm ảnh chụp', engineer: 'Thầy nhận thêm ảnh', expert: 'Thầy nhận thêm ảnh' }, false, (on) => { photo = on; look(); });
  const controls = [...ex.controls.children] as HTMLElement[];
  const explain = () => {
    controls.forEach((el) => { el.hidden = lesson; });
    draw();
    if (lesson) return ex.idle({ beginner: `Thêm nhà thật đã điền, khoảng lệch trung bình của trò giảm từ ${vn(PAPER.toy.cd)} cm xuống <mark>${vn(PAPER.real.cd)} cm</mark>. Không nhiều, nhưng thang nào cũng tốt hơn.`, engineer: `Chamfer distance ${vn(PAPER.toy.cd)} cm xuống <mark>${vn(PAPER.real.cd)} cm</mark>. Dữ liệu thật mới chiếm khoảng một phần mười số khối huấn luyện: 40 nghìn so với 368 nghìn.`, expert: `CD ${vn(PAPER.toy.cd)} cm xuống <mark>${vn(PAPER.real.cd)} cm</mark>. Trong cùng bảng, đổi cách đưa ảnh vào lưới giúp nhiều hơn thế.` });
    const g = grade(owner.keys()), painted = g.right + g.extra;
    ex.idle({ beginner: `Thầy tô ${painted} ô, đúng ${g.right}. Phòng thật có ${TRUTH.size} ô. Điểm: <span class="eq">2 × ${g.right} ÷ (${painted} + ${TRUTH.size}) = <mark>${pct(g.f)}</mark></span>`, engineer: `Precision ${g.right}/${painted}, recall ${g.right}/${TRUTH.size}. <span class="eq">F = 2 × ${g.right} ÷ (${painted} + ${TRUTH.size}) = <mark>${pct(g.f)}</mark></span>` });
  };
  ex.onRefresh(explain);
  document.addEventListener('modechange', draw); document.addEventListener('themechange', draw);
  const show = (next: { spots?: Spot[]; photo?: boolean; lesson?: boolean }) => { spots = next.spots ?? [HOME]; photo = next.photo ?? false; lesson = next.lesson ?? false; count.set(String(spots.length) as '1'); hint.set(photo); look(); ex.clear(); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Tia laser đi thẳng, không vòng ra sau ghế', engineer: 'Bản quét chỉ có bề mặt trong tầm nhìn', expert: 'Thiếu ngay từ khâu đo' }, focus: ['room', 'scan'], enter: () => show({}), select: ['scan', 0, 5],
      text: { beginner: 'Tia chạm vật gì thì dừng. Phía sau vật ấy không tia nào tới, nên bản đồ gạch chéo. Bấm vào ô khác trong phòng để dời máy quét.', engineer: 'Mỗi tia cho hai loại bằng chứng: ô nó xuyên qua là trống, ô nó dừng là bề mặt. Phần còn lại không có dữ liệu.', expert: 'Lỗ hổng không ngẫu nhiên: nó nằm sau lưng, trong hốc, dưới gầm, đúng nơi hình học phức tạp nhất.' } },
    { title: { beginner: 'Đứng thêm chỗ thứ hai', engineer: 'Thêm trạm quét', expert: 'Nhiều trạm vẫn không đủ' }, focus: ['room', 'scan'], enter: () => show({ spots: [HOME, SECOND] }), select: ['scan', 0, 5],
      text: { beginner: 'Hai chỗ đứng thì thấy nhiều hơn, mà khe sau lưng ghế vẫn chưa ai thấy. Thử dời máy xem có chỗ nào quét hết được không.', engineer: 'Thêm trạm làm lỗ hổng nhỏ lại chứ không mất. Bản quét thật dùng nhiều trạm mà vẫn thiếu như vậy.', expert: 'Mô hình khuếch tán cần cả khối sạch và đủ để thêm nhiễu rồi khử. Một khối thủng thì không làm mục tiêu được.' } },
    { title: { beginner: 'Thầy điền nốt phần khuất', engineer: 'Thầy hoàn thiện bản quét', expert: 'Tiên nghiệm tổng hợp lấp chỗ trống' }, focus: ['scan', 'fill', 'score'], enter: () => show({}),
      text: { beginner: 'Thầy đã xem rất nhiều nhà búp bê nên thuộc các khuôn đồ đạc. Thầy tìm khuôn nhỏ nhất vừa với chỗ tia chạm. Nhìn từ bên hông, thầy tưởng chiếc ghế dài là cái bàn.', engineer: 'Thầy học trên cảnh tổng hợp có bản quét giả lập, nên biết cả bản quét lẫn đáp án đủ. Ở đây: khuôn nhỏ nhất khớp mọi tia.', expert: 'Bản điền sai này không cãi lại tia nào. Lọc bằng bản quét chỉ bắt được lỗi ở chỗ đã quan sát.' } },
    { title: { beginner: 'Cho thầy xem thêm ảnh', engineer: 'Thêm điều kiện ảnh', expert: 'Ảnh thu hẹp không gian lời giải' }, focus: ['scan', 'fill', 'score'], enter: () => show({ photo: true }),
      text: { beginner: 'Có tấm ảnh, thầy nhận ra ngay đó là ghế dài, và tô đủ. Bỏ dấu tích để xem thầy đoán chay. Rồi dời máy quét tới góc dưới bên trái xem thầy còn đúng không.', engineer: 'Đo thật trên ScanNet++, ở chỗ cách phần đã quét 1 tới 2 m: thầy chỉ có bản quét đạt F@5 cm 37,1; có thêm ảnh đạt 87,3 (Bảng 3).', expert: 'Phần lớn sức mạnh ở vùng khuất tới từ ảnh chứ không tới từ bản quét: 37,1 lên 87,3 ở khoảng cách 1 tới 2 m.' } },
    { title: { beginner: 'Trò học từ nhà thật đã điền', engineer: 'Trò chỉ nhận ảnh, mục tiêu đã đủ', expert: 'Lợi ích thật, và còn khiêm tốn' }, focus: ['fill', 'paper'], enter: () => show({ photo: true, lesson: true }),
      text: { beginner: 'Trò không có máy quét, chỉ được xem ảnh, rồi phải vẽ ra cả phòng. Bài mẫu để tập là những căn nhà thật mà thầy đã điền đủ.', engineer: 'Mục tiêu nào cũng đủ nên trò dùng nguyên hàm mất mát flow matching, không cần mặt nạ. Bản điền lệch bản quét quá nhiều thì bị loại.', expert: 'Sửa dữ liệu cho hợp với hàm mất mát, thay vì sửa hàm mất mát cho hợp với dữ liệu thủng.' } },
  ]);
});
