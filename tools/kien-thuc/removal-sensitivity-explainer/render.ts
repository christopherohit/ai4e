import { explorer, h, num, s, vn, type Text } from '../../_shared/o-ly/kit';
import { bars } from '../../_shared/o-ly/parts';
import { ALL, BOAT, PAPER, PLACE, TILES, pick, removal, same, understand, type Rule } from './model';

const full = understand(ALL), W = 100;
const at = (i: number) => ({ x: PLACE[i][1] * W, y: PLACE[i][0] * W });
/** Tấm ảnh chụp từ trên cao, vẽ một lần. */
function scene() {
  const g: SVGElement[] = [], wave = (x: number, y: number) => s('path', { class: 'rm-wave', d: `M${x} ${y}q7 -7 14 0t14 0t14 0` });
  TILES.forEach((tile, i) => {
    const { x, y } = at(i);
    const wet = ['thuyền', 'bến', 'nước'].includes(tile.kind);
    g.push(s('rect', { class: wet ? 'rm-water' : tile.kind === 'rừng' ? 'rm-wood' : 'rm-land', x, y, width: W, height: W }));
    if (tile.kind === 'nước') g.push(wave(x + 12, y + 30), wave(x + 44, y + 54), wave(x + 16, y + 80));
    if (tile.kind === 'rừng') for (const [dx, dy, r] of [[24, 28, 17], [62, 22, 14], [80, 56, 16], [44, 60, 20], [18, 78, 13], [70, 86, 12]]) g.push(s('circle', { class: 'rm-tree', cx: x + dx, cy: y + dy, r }));
    if (tile.kind === 'đường') g.push(s('path', { class: 'rm-road', d: `M${x} ${y + 62}Q${x + 50} ${y + 56} ${x + 100} ${y + 24}` }), s('path', { class: 'rm-dash', d: `M${x} ${y + 62}Q${x + 50} ${y + 56} ${x + 100} ${y + 24}` }));
    if (tile.kind === 'bến') { g.push(s('rect', { class: 'rm-dock', x: x + 2, y: y + 44, width: 92, height: 20 })); for (let k = 0; k < 7; k++) g.push(s('line', { class: 'rm-plank', x1: x + 14 + k * 12, x2: x + 14 + k * 12, y1: y + 44, y2: y + 64 })); g.push(s('rect', { class: 'rm-dock', x: x + 2, y: y + 14, width: 16, height: 74 })); }
    if (tile.kind === 'thuyền') g.push(wave(x + 50, y + 90), s('path', { class: 'rm-hull', d: `M${x + 6} ${y + 26}H${x + 58}Q${x + 88} ${y + 32} ${x + 94} ${y + 40}Q${x + 88} ${y + 48} ${x + 58} ${y + 54}H${x + 6}Z` }), s('rect', { class: 'rm-cabin', x: x + 20, y: y + 32, width: 26, height: 16 }));
  });
  return s('svg', { viewBox: `0 0 ${4 * W} ${2 * W}`, 'aria-hidden': 'true' }, ...g);
}

explorer('removal-sensitivity-explainer', (ex) => {
  let rule: Rule | 'tay' = 'tay', budget = 3, mine = new Set(ALL), lesson = false;
  let kept: number[] = [...ALL], points = pick('ca', 0).points, share = pick('ca', 0).share;
  const look = () => { const p = pick(rule === 'tay' ? 'ca' : rule, rule === 'tay' ? 0 : budget); kept = rule === 'tay' ? ALL.filter((i) => mine.has(i)) : p.chosen; points = p.points; share = p.share; };
  look();
  const seesBoat = () => kept.includes(BOAT), now = () => understand(kept);
  const verdict = () => { if (!seesBoat()) return 'không thấy thuyền đâu'; const [dock, water] = now(); return dock > water ? 'thuyền đậu ở bến' : 'thuyền ở giữa sông'; };
  const right = () => seesBoat() && now()[0] > now()[1];

  const cover = h('div', { class: 'rm-tiles' }), photo = h('div', { class: 'rm-photo ex-plug' }, scene(), cover);
  const paint = () => cover.replaceChildren(...[...ALL].sort((a, b) => PLACE[a][0] - PLACE[b][0] || PLACE[a][1] - PLACE[b][1]).map((i) => {
    const on = kept.includes(i), nth = rule === 'tay' ? 0 : kept.indexOf(i) + 1;
    return h('button', { type: 'button', class: `rm-tile${on ? '' : ' is-out'}`, 'aria-pressed': String(on), 'aria-label': `Ô ${TILES[i].name}, ${on ? 'đang giữ' : 'đã bỏ'}`, onclick: () => {
      mine = new Set(kept); if (on) mine.delete(i); else mine.add(i);
      if (!mine.size) mine.add(i);
      rule = 'tay'; way.set('tay'); look(); ex.clear(); ex.refresh();
    } }, h('span', {}, TILES[i].name), nth ? h('b', {}, String(nth)) : '');
  }));
  const sum = (k: 0 | 1) => {
    const mass = kept.reduce((a, i) => a + TILES[i].look, 0), parts = kept.filter((i) => TILES[i].says[k]).map((i) => `${vn(TILES[i].look)} × ${TILES[i].says[k]}`), whole = Math.abs(mass - 1) < 1e-9;
    if (!parts.length) return `0`;
    return `${whole ? parts.join(' + ') : `(${parts.join(' + ')}) ÷ ${vn(mass)}`} = <mark>${vn(now()[k])}</mark>`;
  };

  ex.graph([
    { id: 'photo', el: photo, hidden: () => lesson, title: { beginner: 'Ảnh chụp từ trên cao', engineer: 'Tám nhóm token ảnh', expert: 'Tám nhóm token ảnh' }, get note(): Text { return { beginner: `còn ${kept.length} trên 8 ô, bấm để bỏ hoặc lấy lại`, engineer: `giữ ${kept.length}/8; số là thứ tự được chọn` }; }, render: paint },
    { ...bars('sense', { beginner: 'Ô thuyền biết gì về quanh nó?', engineer: 'Đầu ra attention của ô thuyền', expert: 'Đầu ra attention của ô thuyền' }, () => (['cạnh bến', 'giữa nước'] as const).map((label, k) => ({ label, p: seesBoat() ? now()[k] / 4 : 0, text: seesBoat() ? vn(now()[k]) : 'không rõ', tone: k ? 'q' as const : 'out' as const, hit: seesBoat() && now()[k] >= Math.max(...now()) })), { beginner: `khi đủ tám ô: ${vn(full[0])} và ${vn(full[1])}`, engineer: `đủ ảnh: (${vn(full[0])}; ${vn(full[1])})` }), hidden: () => lesson },
    { id: 'score', tone: 'out', hidden: () => lesson, title: { beginner: 'Chấm điểm từng ô', engineer: 'Điểm từng nhóm', expert: 'Điểm từng nhóm' }, note: { beginner: 'bấm một ô số để xem nó ở đâu ra', engineer: 'bấm để xem phép tính' },
      rows: () => TILES.map((t) => t.name), cols: () => ['giống<br>câu hỏi', 'bỏ thử<br>thì lệch', 'điểm<br>để chọn'], value: (r, c) => (c === 0 ? TILES[r].alike : c === 1 ? removal(r) : points[r]), toneOf: (_, c) => (['q', 'k', 'out'] as const)[c], shade: (v) => Math.min(1, v) * 0.85,
      text: (r, c, v) => (c === 1 && r === BOAT ? 'miễn' : vn(v)),
      where: (r, c) => `${TILES[r].name}, ${['giống câu hỏi', 'bỏ thử thì lệch', 'điểm để chọn'][c]}`,
      trace: (r, c) => {
        const t = TILES[r];
        if (c === 0) return { calc: { beginner: `Ô ${t.name} nghe giống câu “Con thuyền đang đậu ở đâu?” tới <mark>${vn(t.alike)}</mark> phần (cao nhất là 1).`, engineer: `Cosine giữa vector nhóm ${t.name} và trung bình vector câu hỏi: <mark>${vn(t.alike)}</mark> (tự đặt).` } };
        if (c === 1) {
          if (r === BOAT) return { calc: { beginner: 'Câu hỏi đã gọi thẳng tên con thuyền, nên ô này không cần đem ra bỏ thử.', engineer: 'Nhóm thuộc tập truy vấn P thì R = 0: điểm của nó tới từ độ giống câu hỏi.' } };
          const less = understand(ALL.filter((j) => j !== r)), d = [0, 1].map((k) => Math.abs(full[k] - less[k]));
          const math = `<span class="eq">${vn(d[0])}² + ${vn(d[1])}² = <mark>${vn(removal(r), 3)}</mark></span>`;
          return { calc: { beginner: `Đủ ảnh, thuyền biết (${vn(full[0])}; ${vn(full[1])}). Che ô ${t.name} đi, chỉ còn (${vn(less[0])}; ${vn(less[1])}). Lệch ${vn(d[0])} và ${vn(d[1])}. ${math}`, engineer: `m = ${vn(t.look)}, b = (${vn(t.look * t.says[0])}; ${vn(t.look * t.says[1])}). Δ = (b − m·o) ÷ (1 − m), ${math}` } };
        }
        const near = ALL.filter((j) => j !== r && same(r, j));
        if (rule === 'giong') return { calc: { beginner: `Cách này chỉ nhìn cột đầu: <mark>${vn(points[r])}</mark>.`, engineer: `Chỉ dùng độ giống: <mark>${vn(points[r])}</mark>.` } };
        if (rule === 'bo') return { calc: { beginner: `Cách này chỉ nhìn cột giữa: <mark>${vn(points[r])}</mark>.`, engineer: `Chỉ dùng độ nhạy: <mark>${vn(points[r])}</mark>.` } };
        const extra = points[r] - share[r];
        return { calc: { beginner: `Điểm giống câu hỏi, chia lại cho tám ô cộng đủ 1: ${num('q', share[r], 3)}. Điểm lo được cho mình${near.length ? ' và cho ô giống mình ở bên cạnh' : ''}: ${num('k', extra, 3)}. Cộng lại <mark>${vn(points[r], 3)}</mark>.${extra < 0.0005 && r !== BOAT ? ' Phần sau bằng 0 vì ô bên cạnh đã được chọn và lo giùm rồi.' : ''}`, engineer: `p + λH = ${num('q', share[r], 3)} + ${num('k', extra, 3)} = <mark>${vn(points[r], 3)}</mark>, với λ = 1. H cộng R của ${near.length ? `nó và ${near.length} nhóm giống nó trong bán kính 1` : 'chính nó'}, trừ phần đã có nhóm khác phủ.` } };
      } },
    { ...bars('paper', { beginner: 'Trả lời đúng bao nhiêu câu?', engineer: 'Độ chính xác trên MME-RealWorld-RS', expert: 'Độ chính xác trên MME-RealWorld-RS' }, () => PAPER.map((m, i) => ({ label: m.name, p: m.right / 60, text: `${vn(m.right, 1)}%, ${vn(m.seconds, 1)} giây`, tone: i === 0 ? 'q' as const : i === 4 ? 'out' as const : 'w' as const, hit: i === 4 })), { beginner: 'phần trăm câu đúng, thời gian mỗi câu; bốn cách dưới chỉ giữ 20 trên 100 ô ảnh', engineer: 'bỏ 80% token; thời gian đo trên XLRS-Bench' }), hidden: () => !lesson, wide: true },
  ], [['photo'], [{ op: 'nhìn quanh', hidden: () => lesson }], ['sense'], ['score', 'paper']]);

  const way = ex.choice<Rule | 'tay'>({ beginner: 'Giữ ô nào', engineer: 'Luật chọn', expert: 'Luật chọn' }, [['tay', 'tự bấm'], ['giong', 'giống câu hỏi'], ['bo', 'bỏ thử'], ['ca', 'cả hai']], 'tay', (v) => { rule = v; if (v === 'tay') mine = new Set(kept); look(); ex.clear(); });
  const size = ex.slider({ beginner: 'Được giữ mấy ô', engineer: 'Ngân sách K', expert: 'Ngân sách K' }, { min: 1, max: 6, step: 1, value: 3, format: (v) => `${v} ô` }, (v) => { budget = v; if (rule === 'tay') { rule = 'ca'; way.set('ca'); } look(); ex.clear(); });
  const controls = [...ex.controls.children] as HTMLElement[];
  ex.onRefresh(() => {
    controls.forEach((el) => { el.hidden = lesson; });
    photo.classList.toggle('is-wrong', !right());
    if (lesson) return ex.idle({ beginner: `Bỏ 80 trên 100 ô mà đúng nhiều hơn. Tác giả cho rằng bớt chỗ gây rối thì máy dễ tìm ra vật được hỏi. Thời gian trả lời từ ${vn(3.2, 1)} giây còn <mark>${vn(0.5, 1)} giây</mark>.`, engineer: `FLOPs từ 102,3 T còn 45,2 T, tức giảm <mark>55,8%</mark>. DivPrune và ZOO-Prune bỏ bớt token mà chậm hơn cả lúc không bỏ, vì chính khâu chọn tốn thời gian.`, expert: 'Khâu chọn cũng phải tính tiền: hai phương pháp ở giữa mất 4,6 và 4,8 giây, lâu hơn 3,2 giây của mô hình để nguyên.' });
    if (!seesBoat()) return ex.idle({ beginner: 'Ô có con thuyền bị bỏ mất rồi, nên hỏi gì về thuyền cũng chịu.', engineer: 'Mất nhóm truy vấn: không còn vector nào của thuyền để đọc.' });
    ex.idle({ beginner: `Cạnh bến: <span class="eq">${sum(0)}</span>. Giữa nước: <span class="eq">${sum(1)}</span>. Máy đáp: <b>${verdict()}</b>${right() ? '.' : ', <b>sai rồi</b>.'}`, engineer: `Bến: <span class="eq">${sum(0)}</span>; nước: <span class="eq">${sum(1)}</span>. Kết luận: ${verdict()}${right() ? '' : ' (sai)'}.` });
  });
  const show = (next: { rule?: Rule | 'tay'; budget?: number; lesson?: boolean }) => { rule = next.rule ?? 'tay'; budget = next.budget ?? 3; lesson = next.lesson ?? false; mine = new Set(ALL); way.set(rule); size.set(budget); look(); ex.clear(); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Con thuyền đang đậu ở đâu?', engineer: 'Đủ ảnh: thuyền đọc cả bến lẫn nước', expert: 'Điểm xuất phát: chưa bỏ gì' }, focus: ['photo', 'sense'], enter: () => show({}),
      text: { beginner: 'Ô thuyền nhìn sang các ô khác để biết mình ở cạnh cái gì. Bấm bỏ ô “bến”, xem câu trả lời đổi. Lấy lại, rồi bỏ một ô “nước”.', engineer: 'Mỗi nhóm token gửi giá trị của nó sang ô thuyền theo trọng số chú ý. Bỏ một nhóm thì softmax chia lại trọng số cho phần còn lại.', expert: 'Bỏ token giữa chừng không chỉ mất token ấy, nó còn đổi đầu ra của mọi token ở lại.' } },
    { title: { beginner: 'Chỉ giữ ô nghe giống câu hỏi', engineer: 'Chọn theo độ giống câu hỏi', expert: 'Độ giống văn bản bỏ sót bằng chứng' }, focus: ['photo', 'sense', 'score'], enter: () => show({ rule: 'giong' }),
      text: { beginner: 'Thuyền thì đi với nước, nên hai ô nước được giữ. Ô “bến” điểm thấp nên bị bỏ. Máy bèn đáp thuyền ở giữa sông.', engineer: 'Ba nhóm điểm cao nhất là thuyền và hai ô nước giống hệt nhau. Bến, thứ quyết định đáp án, đứng thứ năm.', expert: 'Trong bài báo, độ giống và độ nhạy chỉ tương quan hạng 0,136: hai cột này gần như nói hai chuyện khác nhau.' } },
    { title: { beginner: 'Bỏ thử từng ô xem lệch bao nhiêu', engineer: 'Độ nhạy khi gỡ, tính một lần', expert: 'Can thiệp giả lập, không chạy lại' }, focus: ['photo', 'sense', 'score'], enter: () => show({}), select: ['score', 1, 1],
      text: { beginner: 'Che ô bến, điều thuyền biết lệch hẳn đi. Che một ô nước thì gần như không sao, vì còn hai ô nước nữa. Bấm lần lượt cột giữa để so.', engineer: 'Không cần chạy lại mô hình cho từng nhóm: có sẵn trọng số m, phần đóng góp b và đầu ra o là tính được ngay phần lệch.', expert: 'Công thức đúng cho một tầng khi giữ nguyên Q, K, V. Nó chưa biết chuyện gì xảy ra ở các tầng sau.' } },
    { title: { beginner: 'Cộng hai loại điểm, chọn từng ô một', engineer: 'Chọn tham lam có trừ phần trùng', expert: 'Phủ độ nhạy, không phủ diện tích' }, focus: ['photo', 'sense', 'score'], enter: () => show({ rule: 'ca' }),
      text: { beginner: 'Bến, thuyền, rồi ô nước đứng giữa, vì nó nói thay được cho hai ô nước hai bên. Cũng ba ô mà lần này đáp đúng. Kéo số ô xuống 2, rồi xuống 1.', engineer: 'Mỗi lượt lấy nhóm có p + λH lớn nhất. Nước 2 hơn nước 1 và 3 vì nằm giữa nên phủ được cả ba.', expert: 'Hàm phủ này có tính lợi ích giảm dần, nên cách chọn tham lam có bảo đảm (1 − 1/e) so với tốt nhất.' } },
    { title: { beginner: 'Đo thật trên ảnh vệ tinh', engineer: 'Bảng 2, bỏ 80% token', expert: 'Nhanh hơn, và đúng hơn trên bộ này' }, focus: ['paper'], enter: () => show({ lesson: true }),
      text: { beginner: 'Bài báo hỏi máy về những tấm ảnh chụp mặt đất rất lớn. Bốn cách cùng chỉ giữ lại 20 trên 100 ô.', engineer: 'Mô hình nền là Qwen3-VL-8B, cắt ở tầng 18 của bộ mã hoá ảnh, không huấn luyện thêm.', expert: 'Cắt mà điểm tăng từ 41,9 lên 56,2 thì phải hỏi bản để nguyên đang kém vì lẽ gì. Bài báo chưa tách riêng câu trả lời ấy.' } },
  ]);
});
