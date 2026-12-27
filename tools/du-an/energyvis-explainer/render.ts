import { explorer, h, num, pct, s, say, vn, type Block, type MatrixBlock, type Text, type Tone } from '../../_shared/o-ly/kit';
import { Plane, bars, type Bar } from '../../_shared/o-ly/parts';
import { BALLOON, BLOOM, CARDS, LB, OLD, PLACES, PUE, TOTAL, energy, fit, force, lap, place, running, smoke, swap, type State } from './model';

type View = 'o' | 'lanh' | 'bando' | 'doan' | 'may' | 'con';
type Swap = 'giu' | 'them' | 'rtx' | 't4' | 'tron';
const css = (name: string) => `var(--${name})`, SVG = (n: SVGElement) => n as unknown as HTMLElement;
const FLEETS: Record<Swap, number[]> = { giu: [4, 0, 0, 0], them: [8, 0, 0, 0], rtx: [0, 4, 0, 0], t4: [0, 0, 0, 4], tron: [2, 0, 0, 2] };
const GEORGIA = place(6, 7)!;

explorer('energyvis-explainer', (ex) => {
  let view: View = 'o', pue = PUE, spot: State = GEORGIA, seen = 4, grow = false, done = false, fleet: Swap = 'rtx';
  const machine = { nhanh: { w: 400, t: 2 }, cham: { w: 200, t: 8 } }, on = (...v: View[]) => () => !v.includes(view);
  const chart = (id: string, v: View, title: Text, note: Text, items: () => Bar[], wide = false): Block => ({ ...bars(id, title, items, note), hidden: on(v), from: [], wide });

  // ---------- Đếm ô: cao là sức ăn, dài là số giờ ----------
  const field = (id: 'nhanh' | 'cham', tone: Tone, title: Text): MatrixBlock => {
    const m = machine[id], inside = (r: number, c: number) => c < m.t && 5 - r <= m.w / 100;
    return { id, tone, title, hidden: on('o'), from: [], note: { beginner: 'cao: sức ăn (oát). dài: số giờ', engineer: 'hàng: công suất (W); cột: thời gian (h)' }, rows: () => ['500', '400', '300', '200', '100'], cols: () => Array.from({ length: 10 }, (_, i) => String(i + 1)), value: (r, c) => +inside(r, c), text: (r, c) => (inside(r, c) ? String(c * m.w / 100 + 5 - r) : ''), shade: (v) => v * 0.42, where: () => '',
      trace: (r, c) => { const w = (5 - r) * 100, t = c + 1, n = m.w / 100 * m.t, same = w === m.w && t === m.t; return { calc: { beginner: `${vn(m.w)} oát trong ${m.t} giờ: ${m.w / 100} ô cao × ${m.t} ô dài = ${n} ô. Mỗi ô là 0,1 ký điện, vậy tốn <mark>${vn(n / 10, 1)} ký điện</mark>.${same ? '' : ` Bấm vào ô này để đổi thành ${w} oát trong ${t} giờ.`}`, engineer: `<span class="eq">${num(tone, m.w)} W × ${num(tone, m.t)} h ÷ 1.000 = <mark>${vn(energy(m.w, m.t), 1)} kWh</mark></span>${same ? '' : ` Bấm để đặt ${w} W, ${t} h.`}` } }; } };
  };

  // ---------- Toà nhà: máy tính và máy lạnh ----------
  const squares = new Plane(560, 214, [0, 11], [0, 4], { l: 2, r: 2, t: 2, b: 2 }, 'Mỗi ô là 0,1 ký điện: ô xanh cho máy tính, ô cam cho máy lạnh, đèn và hao hụt');
  const drawSquares = () => {
    squares.el.replaceChildren(); const size = 50, box = (i: number, part: number, tone: string) => { const x = 8 + (i % 10) * (size + 4), y = 8 + Math.floor(i / 10) * (size + 4); squares.add(s('rect', { x, y, width: size, height: size, fill: 'none', stroke: css('color-border-strong'), 'stroke-dasharray': '3 4' }), s('rect', { x, y, width: size * part, height: size, fill: `color-mix(in srgb, ${css(tone)} 62%, ${css('color-surface')})`, stroke: css(tone), 'stroke-width': 2 })); };
    for (let i = 0; i < 10; i++) box(i, 1, 'q'); const more = (pue - 1) * 10;
    for (let i = 0; i < Math.ceil(more - 1e-6); i++) box(10 + i, Math.min(1, more - i), 'k');
  };

  // ---------- Bóng bay ----------
  const cloud = s('svg', { class: 'ev-bong ex-plug', viewBox: '0 0 396 300', role: 'img', 'aria-label': 'Số quả bóng chứa đủ lượng khí thải' });
  const kg = () => smoke(1, pue, spot[4]);
  const drawCloud = () => {
    const n = Math.round(kg() / BALLOON);
    cloud.replaceChildren(...(n ? Array.from({ length: Math.min(66, n) }, (_, i) => { const x = 18 + (i % 11) * 36, y = 24 + Math.floor(i / 11) * 48; return s('g', {}, s('path', { d: `M${x} ${y + 17}q4 6 0 12`, class: 'ev-day' }), s('ellipse', { cx: x, cy: y, rx: 14, ry: 17, class: 'ev-qua' }), s('ellipse', { cx: x - 5, cy: y - 7, rx: 3, ry: 4.5, class: 'ev-bongsang' })); }) : [s('text', { x: 198, y: 130, 'text-anchor': 'middle', class: 'ev-khong' }, 'gần như không có khói')]));
  };

  // ---------- Đo vài vòng rồi kéo thẳng ----------
  const plane = new Plane(560, 320, [0, 16.6], [0, 2.8], { l: 46, r: 14, t: 14, b: 44 }, 'Điện cộng dồn qua 16 vòng học');
  const guess = () => { const sum = running(lap(grow)), line = fit(sum.slice(0, seen)); return { sum, line, end: line.at(15), real: sum[15] }; };
  const drawPlane = () => {
    const { sum, line, end, real } = guess();
    plane.clear().axes([2, 4, 6, 8, 10, 12, 14, 16], [0, 0.5, 1, 1.5, 2, 2.5], say({ beginner: 'vòng học thứ mấy', engineer: 'epoch' }), say({ beginner: 'ký điện, cộng dồn', engineer: 'kWh cộng dồn' }));
    plane.line([[seen, line.at(seen - 1)], [16, end]], css('w'), 3, { 'stroke-dasharray': '10 8' }).line([[1, line.at(0)], [seen, line.at(seen - 1)]], css('w'), 3);
    sum.forEach((y, i) => { if (i < seen) plane.dot(i + 1, y, 7, css('q')); else if (done) plane.dot(i + 1, y, 6, css('color-surface'), { stroke: css('k'), 'stroke-width': 3 }); });
    const above = !done || end >= real, tag = (label: string, y: number, up: boolean, tone: string) => plane.text(`${label} ${vn(y)}`, 16, y, { class: 'strong', 'text-anchor': 'end', dx: up ? -10 : 4, dy: up ? -14 : 38, style: `fill:${css(tone)}` });
    plane.dot(16, end, 7, css('w')); tag('đoán', end, above, 'w'); if (done) tag('thật', real, !above, 'k');
  };

  // ---------- Còn gì công-tơ không thấy ----------
  const rest = h('ul', { class: 'ev-con ex-plug' });
  const drawRest = () => rest.replaceChildren(...([
    [{ beginner: 'những lần học thử rồi bỏ', engineer: 'các mô hình thử nghiệm' }, { beginner: 'cả dự án BLOOM, lần học cuối chỉ chiếm hơn một phần ba khói', engineer: 'lần huấn luyện cuối chỉ là 37% phát thải khi chạy của cả dự án BLOOM' }],
    [{ beginner: 'nước để làm mát', engineer: 'nước bay hơi' }, { beginner: 'dạy GPT-3 có thể làm bay hơi 700 nghìn lít nước sạch', engineer: 'ước lượng 700.000 lít cho GPT-3 tại trung tâm dữ liệu ở Mỹ' }],
    [{ beginner: 'lúc robot đã đi làm', engineer: 'lúc phục vụ người dùng' }, { beginner: 'ai hỏi một câu cũng tốn thêm một chút điện', engineer: 'cộng dồn theo số lượt gọi, không dừng khi học xong' }],
    [{ beginner: 'giờ nào trong ngày', engineer: 'cường độ theo giờ' }, { beginner: 'trưa có nắng, điện sạch hơn tối', engineer: 'EnergyVis dùng một con số trung bình cho mỗi bang' }],
  ] as [Text, Text][]).map(([name, more]) => h('li', {}, h('b', { html: say(name) }), h('span', { html: say(more) }))));

  const cols = 11, tile = (r: number, c: number) => place(r, c);
  ex.graph([
    field('nhanh', 'q', { beginner: 'Máy ăn khoẻ, xong nhanh', engineer: 'Card nhanh' }),
    field('cham', 'k', { beginner: 'Máy ăn ít, làm lâu', engineer: 'Card chậm' }),
    { id: 'hoadon', tone: 'out', hidden: on('o'), from: ['nhanh', 'cham'], title: { beginner: 'Hoá đơn', engineer: 'Điện năng' }, note: { beginner: 'ký điện', engineer: 'kWh' }, rows: () => (matchMedia('(max-width: 1000px)').matches ? [say({ beginner: 'ăn khoẻ', engineer: 'nhanh' }), say({ beginner: 'ăn ít', engineer: 'chậm' })] : 2), cols: () => 1, value: (r) => { const m = r ? machine.cham : machine.nhanh; return energy(m.w, m.t); }, text: (_, __, v) => vn(v, 1),
      trace: (r) => { const m = r ? machine.cham : machine.nhanh; return { calc: { beginner: `${m.w / 100 * m.t} ô × 0,1 = <mark>${vn(energy(m.w, m.t), 1)} ký điện</mark>`, engineer: `<span class="eq">${num(r ? 'k' : 'q', m.w)} × ${num(r ? 'k' : 'q', m.t)} ÷ 1.000 = <mark>${vn(energy(m.w, m.t), 1)}</mark></span>` } }; } } as MatrixBlock,
    { id: 'oto', el: SVG(squares.el), hidden: on('lanh'), from: [], title: { beginner: 'Máy tính ăn 10 ô thì cả toà nhà ăn mấy ô?', engineer: '1 kWh cho máy tính, cả toà nhà tốn bao nhiêu?' }, note: { beginner: 'xanh: máy tính. cam: máy lạnh, đèn, hao hụt', engineer: 'xanh: thiết bị tính; cam: làm mát, đèn, hao hụt nguồn' }, render: drawSquares },
    chart('noi', 'lanh', { beginner: 'Toà nhà nào khéo hơn?', engineer: 'PUE của vài nơi' }, { beginner: 'bấm vào một dòng để xem', engineer: 'bấm để đặt vào hình' }, () => ([[{ beginner: 'nơi dạy BLOOM ở Pháp', engineer: 'Jean Zay, Pháp (BLOOM)' }, 1.2], [{ beginner: 'trung bình năm 2026', engineer: 'khảo sát 2026' }, 1.52], [{ beginner: 'trung bình năm 2020', engineer: 'khảo sát 2020, số của EnergyVis' }, 1.59], [{ beginner: 'ví dụ: bật máy lạnh mà quên đóng cửa', engineer: 'ví dụ: phòng máy nhỏ, mát kém' }, 2.4]] as [Text, number][]).map(([label, v]) => ({ label: say(label), p: v / 2.5, text: vn(v), tone: 'k' as Tone, hit: Math.abs(v - pue) < 0.005, onClick: () => { pue = v; dial.set(v); ex.refresh(); } }))),
    { id: 'bando', tone: 'k', hidden: on('bando'), from: [], title: { beginner: 'Bản đồ khói', engineer: 'Cường độ phát thải theo bang' }, note: { beginner: 'mỗi ô một bang nước Mỹ, càng đậm càng nhiều khói. Ô VN là nhà mình', engineer: 'kg CO₂ mỗi kWh, đậm là cao; thêm Việt Nam ở góc trái' }, rows: () => 8, cols: () => cols, value: (r, c) => tile(r, c)?.[4] ?? NaN, text: (r, c) => tile(r, c)?.[0] ?? '', shade: (v) => (Number.isFinite(v) ? 0.04 + v / 1.9 : 0), where: (r, c) => tile(r, c)?.[1] ?? '',
      trace: (r, c) => { const p = tile(r, c); if (!p) return { calc: '' }; const g = p[4] * LB * 1000, out = smoke(1, pue, p[4]) * 1000; return { uses: [], calc: { beginner: `Ở đây, 1 ký điện đi kèm ${vn(g, 0)} gam khói. Cả toà nhà ăn ${vn(pue)} ký: ${vn(pue)} × ${vn(g, 0)} = <mark>${vn(out, 0)} gam</mark>${out >= 10 ? `, đủ thổi chừng ${vn(out / 1000 / BALLOON, 0)} quả bóng bay` : ''}.`, engineer: `<span class="eq">1 kWh × ${vn(pue)} × ${num('k', p[4], 3)} lb/kWh × 0,4536 = <mark>${vn(out / 1000, 3)} kg CO₂</mark></span>${p[0] === 'VN' ? ' Lưới điện Việt Nam 2024: 0,681 kg CO₂ tương đương mỗi kWh.' : ''}` } }; } },
    { id: 'bong', el: SVG(cloud), hidden: on('bando'), from: ['bando'], get title(): Text { return `${spot[1]}: ${vn(kg() * 1000, 0)} gam`; }, note: { beginner: 'mỗi quả bóng chứa 20 gam khí', engineer: 'mỗi quả 20 g CO₂, khoảng 11 lít ở 25 °C' }, render: drawCloud },
    { id: 'doan', el: SVG(plane.el), hidden: on('doan'), from: [], title: { beginner: 'Mới đo vài vòng, đoán cả 16 vòng', engineer: 'Hồi quy tuyến tính trên điện cộng dồn' }, note: { beginner: 'chấm xanh: đã đo. gạch tím: kéo thước cho thẳng', engineer: 'chấm: số đo; nét đứt: ngoại suy như EnergyVis' }, render: drawPlane },
    { id: 'may', tone: 'v', hidden: on('may'), from: [], title: { beginner: 'Bốn loại card', engineer: 'Dàn card' }, note: { beginner: 'cột đầu: một oát làm được bao nhiêu việc', engineer: 'GFLOPS/W ở độ chính xác đơn; số lượng trước và sau' }, rows: () => CARDS.map((k) => k.name), cols: () => say({ beginner: 'việc mỗi<br>oát|máy<br>cũ|máy<br>mới', engineer: 'GFLOPS<br>/W|số<br>cũ|số<br>mới' }).split('|'), value: (r, c) => [CARDS[r].eff, OLD[r], FLEETS[fleet][r]][c], text: (r, c, v) => (c ? (v ? String(v) : '·') : vn(v, 1)), shade: (v) => (v > 9 ? v / 160 : v / 14), toneOf: (_, c) => (['v', 'q', 'k'] as const)[c],
      trace: (r, c) => { const now = swap(FLEETS[fleet]); return { calc: c ? { beginner: `${CARDS[r].name}: ${[0, OLD[r], FLEETS[fleet][r]][c]} cái.`, engineer: `<span class="eq">r = ${vn(45.36)} ÷ H(mới) = <mark>${vn(now.r)}</mark></span>, chỉ nhân vào phần card.` } : { beginner: `Một oát của ${CARDS[r].name} làm được ${vn(CARDS[r].eff, 0)} phần việc. Số càng to càng đỡ tốn điện.`, engineer: `${CARDS[r].name}: ${vn(CARDS[r].eff)} GFLOPS/W × ${CARDS[r].watt} W ≈ ${vn(CARDS[r].eff * CARDS[r].watt / 1000, 1)} TFLOPS.` } }; } },
    chart('sau', 'may', { beginner: 'Điện mỗi vòng học', engineer: 'Điện mỗi epoch' }, { beginner: 'ký điện', engineer: 'kWh; phần CPU không đổi' }, () => { const now = swap(FLEETS[fleet]); return [{ label: say({ beginner: 'bộ xử lý', engineer: 'CPU' }), p: 0.5, text: '0,05', tone: 'q' as Tone }, { label: say({ beginner: 'card, dàn cũ', engineer: 'GPU cũ' }), p: 0.5, text: '0,05', tone: 'q' as Tone }, { label: say({ beginner: 'card, dàn mới', engineer: 'GPU mới' }), p: now.gpu * 10, text: vn(now.gpu, 3), tone: 'k' as Tone, hit: true }]; }),
    chart('bloom', 'con', { beginner: 'Khói của lần dạy BLOOM, một mô hình lớn', engineer: 'BLOOM 176B: 50,5 tấn CO₂ tương đương' }, { beginner: 'tấn khí', engineer: 'tấn, theo Luccioni và cộng sự' }, () => ([[{ beginner: 'lúc máy đang tính', engineer: 'điện khi tính' }, BLOOM.running, 'v'], [{ beginner: 'lúc máy bật mà ngồi chờ', engineer: 'điện khi chờ' }, BLOOM.idle, 'k'], [{ beginner: 'lúc làm ra cái máy', engineer: 'chế tạo thiết bị' }, BLOOM.making, 'w']] as [Text, number, Tone][]).map(([label, v, tone]) => ({ label: say(label), p: v / TOTAL, text: `${vn(v, 1)} (${pct(v / TOTAL)})`, tone, hit: tone === 'v' })), true),
    { id: 'con', el: rest, wide: true, hidden: on('con'), from: [], title: { beginner: 'Và mấy thứ này nữa', engineer: 'Ngoài phạm vi của phép tính' }, note: { beginner: 'đồng hồ điện của một lần học không ghi', engineer: 'EnergyVis cũng chưa tính' }, render: drawRest },
  ], [['bloom', 'con'], ['nhanh', 'oto', 'bando', 'doan', 'may'], ['cham', 'noi', 'bong', 'sau'], ['hoadon']]);

  // Bấm vào ô vở để kéo góc hình chữ nhật tới đó; chỉ vào bản đồ thì bóng bay đổi theo.
  for (const id of ['nhanh', 'cham'] as const) { const put = (event: Event) => { const cell = (event.target as HTMLElement).closest<HTMLElement>('.ex-cell'); if (!cell || (event instanceof KeyboardEvent && event.key !== 'Enter')) return; machine[id].w = (5 - Number(cell.dataset.r)) * 100; machine[id].t = Number(cell.dataset.c) + 1; ex.refresh(); }; const el = ex.stage.querySelector(`[data-block="${id}"]`)!; el.addEventListener('click', put); el.addEventListener('keydown', put); }
  const map = ex.stage.querySelector('[data-block="bando"]')!;
  const go = (event: Event) => { const cell = (event.target as HTMLElement).closest<HTMLElement>('.ex-cell'), p = cell && place(Number(cell.dataset.r), Number(cell.dataset.c)); if (p && p !== spot) { spot = p; ex.refresh(); } };
  map.addEventListener('pointerover', go); map.addEventListener('focusin', go); map.addEventListener('click', go);

  const dial = ex.slider({ beginner: 'Cả toà nhà ăn gấp mấy lần máy tính', engineer: 'PUE' }, { min: 1, max: 2.5, step: 0.01, value: pue, format: (v) => vn(v) }, (v) => { pue = v; });
  const count = ex.slider({ beginner: 'Đã đo mấy vòng', engineer: 'Số epoch đã đo' }, { min: 2, max: 14, step: 1, value: seen, format: (v) => `${v} vòng` }, (v) => { seen = v; });
  const kind = ex.choice<'deu' | 'to'>({ beginner: 'Cách học', engineer: 'Lịch huấn luyện' }, [['deu', 'đều đều'], ['to', 'từ vòng 9 học ảnh to']], 'deu', (v) => { grow = v === 'to'; });
  const open = ex.toggle({ beginner: 'Cho học hết để xem số thật', engineer: 'Hiện số đo thật' }, false, (v) => { done = v; });
  const pick = ex.choice<Swap>({ beginner: 'Đổi máy', engineer: 'Dàn mới' }, [['giu', 'giữ nguyên'], ['them', 'thêm 4 cái cùng loại'], ['rtx', '4 RTX 2080 Ti'], ['t4', '4 Tesla T4'], ['tron', 'nửa cũ, nửa T4']], fleet, (v) => { fleet = v; });
  const tools = [...ex.controls.children] as HTMLElement[], shown: Partial<Record<View, number[]>> = { lanh: [0], doan: [1, 2, 3], may: [4] };
  ex.onRefresh(() => {
    tools.forEach((el, i) => { el.hidden = !(shown[view] ?? []).includes(i); }); ex.controls.hidden = !shown[view];
    const a = energy(machine.nhanh.w, machine.nhanh.t), b = energy(machine.cham.w, machine.cham.t), { end, real } = guess(), now = swap(FLEETS[fleet]), slower = force(OLD) / force(FLEETS[fleet]);
    const says: Record<View, Text> = {
      o: { beginner: `Đếm ô: máy bên trái ${vn(a * 10, 0)} ô, máy bên phải ${vn(b * 10, 0)} ô.`, engineer: `${vn(a, 1)} kWh và ${vn(b, 1)} kWh.` },
      lanh: { beginner: `Máy tính ăn 1 ký điện thì đồng hồ của cả toà nhà chạy <mark>${vn(pue)} ký</mark>. Phần thêm ${vn(pue - 1)} ký là để thổi mát, thắp đèn và rơi rớt dọc đường.`, engineer: `Điện cả cơ sở = PUE × điện thiết bị = <mark>${vn(pue)} kWh</mark>.` }, bando: '',
      doan: { beginner: `Đo ${seen} vòng, kéo thẳng ra 16 vòng được <mark>${vn(end)} ký</mark>.${done ? ` Thật ra hết ${vn(real)} ký, lệch ${pct(Math.abs(end / real - 1))}.` : ' Bấm “Cho học hết” để xem đoán có trúng không.'}`, engineer: `Dự đoán <mark>${vn(end)} kWh</mark>${done ? `, thật ${vn(real)} kWh, sai ${end >= real ? '+' : '−'}${pct(Math.abs(end / real - 1))}` : ''}.${grow ? ' Đường thẳng không biết trước lịch huấn luyện.' : ''}` },
      may: { beginner: fleet === 'giu' ? 'Chưa đổi gì: mỗi vòng 0,1 ký điện.' : fleet === 'them' ? 'Thêm thợ cùng loại thì xong sớm gấp đôi, nhưng <mark>điện vẫn 0,1 ký</mark> mỗi vòng. Việc vẫn bấy nhiêu.' : `Mỗi vòng còn <mark>${vn(now.all, 3)} ký</mark>, đỡ ${pct(1 - now.all / 0.1)}. ${slower > 1.05 ? `Nhưng dàn này yếu hơn, học xong lâu gấp ${vn(slower, 1)} lần.` : 'Dàn này còn chạy nhanh hơn dàn cũ.'}`, engineer: `r = ${vn(now.r, 3)}; mỗi epoch 0,05 + ${vn(now.gpu, 3)} = <mark>${vn(now.all, 3)} kWh</mark>. Sức tính đỉnh của dàn: ${vn(force(FLEETS[fleet]), 1)} so với ${vn(force(OLD), 1)} TFLOPS${slower > 1.05 ? ', tức chạy lâu hơn, mà EnergyVis không báo' : ''}.` },
      con: { beginner: 'Lúc máy tính toán chỉ ra gần <mark>một nửa</mark> số khói. Nửa còn lại, hoá đơn điện của phần tính toán không ghi.', engineer: 'Phép tính công suất × thời gian × cường độ chỉ bắt được <mark>49%</mark> tổng phát thải trong nghiên cứu này.' },
    };
    ex.idle(says[view]);
  });
  const show = (next: View) => () => { view = next; pue = PUE; spot = GEORGIA; seen = 4; grow = false; done = false; fleet = 'rtx'; dial.set(pue); count.set(seen); kind.set('deu'); open.set(false); pick.set(fleet); ex.clear(); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Đếm ô để biết tốn bao nhiêu điện', engineer: 'Công suất nhân thời gian', expert: 'Oát thấp chưa chắc đã tiết kiệm' }, enter: show('o'), select: ['cham', 3, 7],
      text: { beginner: 'Hai cái máy cùng dạy một con robot. Máy nào tốn điện hơn? Đừng nhìn chiều cao, hãy đếm ô. Bấm vào ô khác để đổi máy.', engineer: 'Mỗi ô là 100 W trong một giờ, tức 0,1 kWh. Điện năng là diện tích, không phải chiều cao.', expert: 'So mô hình bằng công suất là so chiều cao của hai hình chữ nhật.' } },
    { title: { beginner: 'Máy nóng thì phải có máy lạnh', engineer: 'PUE: điện của cả cơ sở', expert: 'PUE thấp chưa chắc đã sạch' }, enter: show('lanh'),
      text: { beginner: 'Hàng nghìn cái máy xếp chung một phòng thì nóng như lò. Cứ 10 ô cho máy tính lại thêm vài ô cho máy lạnh.', engineer: 'PUE là tỉ số giữa điện của cả toà nhà và điện của riêng thiết bị tính.', expert: 'PUE đo hiệu quả của toà nhà. Máy tính chạy không tải vẫn làm PUE đẹp.' } },
    { title: { beginner: 'Điện từ đâu ra?', engineer: 'Cường độ phát thải theo vùng', expert: 'Trung bình năm, chưa phải theo giờ' }, enter: show('bando'), select: ['bando', 6, 7],
      text: { beginner: 'Cùng 1 ký điện. Nơi có đập nước thì hầu như không khói, nơi đốt than thì khói mù. Thử ô WA, ô KY, rồi ô VN.', engineer: 'Cùng 1 kWh cho máy tính và cùng PUE, chỉ đổi nơi đặt máy.', expert: 'Số ở đây là trung bình của mỗi bang. Quyết định dời máy lại cần con số cận biên, theo từng giờ.' } },
    { title: { beginner: 'Đo vài vòng rồi đoán cả chặng', engineer: 'Ngoại suy tuyến tính', expert: 'Đoán sớm để dừng sớm' }, enter: show('doan'),
      text: { beginner: 'Robot phải học 16 vòng. Đo vài vòng đầu, đặt thước kẻ thẳng ra là đoán được hoá đơn. Rồi thử cho nó học ảnh to từ vòng 9.', engineer: 'EnergyVis khớp một đường thẳng qua điện cộng dồn, rồi kéo dài thêm số epoch bạn chọn.', expert: 'Giá trị nằm ở chỗ biết trước để dừng. Điểm yếu là mọi thay đổi giữa chừng.' } },
    { title: { beginner: 'Thêm máy và đổi máy khác nhau thế nào?', engineer: 'Đổi phần cứng: trung bình điều hoà', expert: 'Phần không đổi sẽ chặn phần tiết kiệm' }, enter: show('may'),
      text: { beginner: 'Dàn cũ có bốn cái card giống nhau. Thử thêm bốn cái cùng loại, rồi thử thay bằng loại khéo hơn.', engineer: 'Tỉ số r là hiệu suất dàn cũ chia dàn mới. Thêm card cùng loại thì r = 1, đường biểu đồ đứng yên.', expert: 'Card tiết kiệm đến đâu thì phần CPU vẫn còn nguyên: một dạng định luật Amdahl cho điện.' } },
    { title: { beginner: 'Đồng hồ điện không thấy gì?', engineer: 'Phạm vi của phép đo', expert: 'Ranh giới quyết định kết luận' }, enter: show('con'),
      text: { beginner: 'Làm ra cái máy cũng tốn khói. Máy bật mà ngồi chờ cũng tốn khói.', engineer: 'Nghiên cứu về BLOOM tính cả điện chờ và phần chế tạo thiết bị.', expert: 'Hai báo cáo chọn ranh giới khác nhau thì không so được với nhau.' } },
  ]);
});
