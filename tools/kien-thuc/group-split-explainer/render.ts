import { explorer, h, pct, s, vn, type CustomBlock } from '../../_shared/o-ly/kit';
import { bars, Plane } from '../../_shared/o-ly/parts';
import { CARS, leakChance, nearest, photos, score, split, type Photo } from './model';

explorer('group-split-explainer', (ex) => {
  let perCar = 5, byCar = false, seed = 1, all: Photo[] = [], held: boolean[] = [], look = -1, r = { exam: 0, real: 0, leaked: 0 };
  const build = () => { all = photos(perCar); held = split(all, perCar, byCar, seed); r = score(all, held); look = held.indexOf(true); };
  build();
  const plate = (id: number) => `xe ${String.fromCharCode(65 + id)}`;
  const watch = (i: number) => { if (look === i) return; look = i; ex.refresh(); };
  const grid = h('div', { class: 'ex-plug gs-cars' });
  const cars: CustomBlock = {
    id: 'cars', el: grid, title: { beginner: 'Album ảnh của 15 chiếc xe', engineer: 'Mẫu, xếp theo nhóm', expert: 'Mẫu, xếp theo nhóm' }, note: { beginner: 'viền đậm là ảnh để dành làm bài thi', engineer: 'viền đậm: tập kiểm tra (20%)', expert: 'viền đậm: tập kiểm tra (20%)' },
    render: () => {
      const twin = look >= 0 && held[look] ? nearest(all[look], all, held) : -1;
      grid.replaceChildren(...Array.from({ length: CARS }, (_, id) => {
        const mine = all.flatMap((p, i) => (p.car === id ? [i] : [])), both = mine.some((i) => held[i]) && mine.some((i) => !held[i]);
        return h('p', { class: both ? 'is-leak' : '' }, h('b', {}, plate(id)), ...mine.map((i) => h('button', { type: 'button', class: `gs-photo${held[i] ? ' is-exam' : ''}${all[i].scratched ? ' is-scratched' : ''}${i === look ? ' is-look' : ''}${i === twin ? ' is-twin' : ''}`, 'aria-label': `${plate(id)}, ${all[i].scratched ? 'có xước' : 'không xước'}, ${held[i] ? 'ảnh thi' : 'ảnh học'}`, onpointerenter: () => watch(i), onfocus: () => watch(i), onclick: () => watch(i) })), h('span', {}, both ? 'lộ đề' : ''));
      }));
    },
  };
  const plane = new Plane(520, 400, [0, 10], [0, 8], { l: 12, r: 12, t: 12, b: 12 }, 'Bản đồ: ảnh giống nhau nằm gần nhau');
  const css = (name: string) => `var(--${name})`;
  const map: CustomBlock = {
    id: 'map', el: plane.el as unknown as HTMLElement, wide: true, from: [], title: { beginner: 'Ảnh giống nhau đứng gần nhau', engineer: 'Không gian đặc trưng', expert: 'Không gian đặc trưng' },
    render: () => {
      plane.clear();
      for (let v = 0; v <= 10; v += 1) plane.add(s('line', { class: 'rule', x1: plane.x(v), x2: plane.x(v), y1: 12, y2: 388 }));
      for (let v = 0; v <= 8; v += 1) plane.add(s('line', { class: 'rule', x1: 12, x2: 508, y1: plane.y(v), y2: plane.y(v) }));
      const p = all[look], twin = p && held[look] ? nearest(p, all, held) : -1;
      if (twin >= 0) plane.line([[p.x, p.y], [all[twin].x, all[twin].y]], css('color-text'), 2.4);
      all.forEach((q, i) => {
        const color = css(q.scratched ? 'k' : 'q');
        const mark = held[i] ? s('rect', { x: plane.x(q.x) - 7, y: plane.y(q.y) - 7, width: 14, height: 14, fill: css('color-surface'), stroke: color, 'stroke-width': 3.5 }) : s('circle', { cx: plane.x(q.x), cy: plane.y(q.y), r: 6, fill: color });
        const hit = s('circle', { cx: plane.x(q.x), cy: plane.y(q.y), r: 14, fill: 'transparent', style: 'cursor:pointer', onpointerenter: () => watch(i) });
        if (i === look || i === twin) plane.add(s('circle', { cx: plane.x(q.x), cy: plane.y(q.y), r: 13, fill: 'none', stroke: css('color-text'), 'stroke-width': 2 }));
        plane.add(mark, hit);
      });
      const legend: [string, string, boolean][] = [['có xước', 'k', false], ['không xước', 'q', false], ['ảnh thi', 'color-text', true]];
      legend.forEach(([name, color, square], i) => plane.add(square ? s('rect', { x: 24 + i * 118, y: 374, width: 11, height: 11, fill: css('color-surface'), stroke: css(color), 'stroke-width': 3 }) : s('circle', { cx: 30 + i * 118, cy: 380, r: 6, fill: css(color) }), s('text', { x: 42 + i * 118, y: 385, class: 'strong' }, name)));
    },
  };
  ex.graph([cars, map, bars('score', { beginner: 'Máy làm đúng mấy phần?', engineer: 'Độ chính xác', expert: 'Ước lượng và thực tế' }, () => [
    { label: 'Bài thi', p: r.exam, tone: 'w' }, { label: 'Xe mới tinh', p: r.real, tone: 'v' }, { label: 'Xe bị lộ', p: r.leaked / CARS, text: `${r.leaked}/15`, tone: 'k' },
  ], { beginner: 'hai thanh đầu nên dài bằng nhau', engineer: 'khoảng cách hai thanh đầu là độ ảo', expert: 'tập kiểm tra chỉ có 3 nhóm nên rất nhiễu' })], [['cars'], ['map'], ['score']]);
  const explain = () => {
    const p = all[look];
    if (!p) return ex.idle('');
    if (!held[look]) return ex.idle({ beginner: `Ảnh này của ${plate(p.car)} nằm trong phần để học. Chỉ vào một ảnh viền đậm để xem bài thi.`, engineer: `${plate(p.car)}: mẫu huấn luyện.`, expert: `${plate(p.car)}: mẫu huấn luyện.` });
    const twin = all[nearest(p, all, held)], same = twin.car === p.car, right = twin.scratched === p.scratched;
    ex.idle({
      beginner: same ? `Ảnh thi này của <b>${plate(p.car)}</b>. Máy thấy nó giống hệt một tấm khác cũng của <b>${plate(p.car)}</b> đã học hôm trước, nên chép luôn câu trả lời. <mark>Đúng, nhưng là nhờ nhớ mặt xe.</mark>` : `Ảnh thi này của <b>${plate(p.car)}</b>, chiếc xe máy chưa từng gặp. Tấm giống nhất là của <b>${plate(twin.car)}</b>. Máy trả lời theo tấm đó: <mark>${right ? 'lần này đúng' : 'lần này sai'}</mark>.`,
      engineer: same ? `Láng giềng gần nhất thuộc cùng nhóm (${plate(p.car)}). Nhãn trùng vì nhãn đi theo xe: <mark>rò rỉ nhóm</mark>.` : `Láng giềng gần nhất thuộc nhóm khác (${plate(twin.car)}). Dự đoán ${right ? 'đúng' : 'sai'}, và lần này nó đo khả năng khái quát thật.`,
      expert: `${same ? 'Cùng nhóm: điểm số đang đo nhận dạng cá thể, không đo nhận dạng vết xước.' : 'Khác nhóm: đây mới là phân phối lúc triển khai.'} Với ${perCar} ảnh mỗi xe, xác suất một xe rò qua hai bên khi bốc từng ảnh là 1 − 0,8<sup>${perCar}</sup> − 0,2<sup>${perCar}</sup> = <mark>${pct(leakChance(perCar))}</mark>.`,
    });
  };
  ex.onRefresh(explain); explain();
  const how = ex.choice<'photo' | 'car'>({ beginner: 'Chia theo', engineer: 'Chia theo', expert: 'Chia theo' }, [['photo', 'từng ảnh'], ['car', 'từng xe']], 'photo', (v) => { byCar = v === 'car'; build(); });
  const amount = ex.slider({ beginner: 'Mỗi xe chụp', engineer: 'Ảnh mỗi xe (m)', expert: 'Ảnh mỗi xe (m)' }, { min: 1, max: 8, step: 1, value: perCar, format: (v) => `${v} ảnh` }, (v) => { perCar = v; build(); });
  ex.button('Chia lại', () => { seed++; build(); });
  const use = (car: boolean) => { byCar = car; seed = 1; perCar = 5; amount.set(5); how.set(car ? 'car' : 'photo'); build(); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Chia ảnh như chia bài', engineer: 'Chia ngẫu nhiên theo mẫu', expert: 'Giả định độc lập bị phá' }, text: { beginner: 'Ta xáo hết 75 tấm ảnh rồi rút 15 tấm làm bài thi. Nghe rất công bằng. Nhưng xem kìa: 11 chiếc xe có ảnh ở cả hai bên!', engineer: '75 ảnh, giữ lại 20% để kiểm tra. Các ảnh của cùng một xe không độc lập với nhau, nên chia theo ảnh làm một xe xuất hiện ở cả hai tập.', expert: 'Đơn vị độc lập là chiếc xe, không phải tấm ảnh. Cỡ mẫu hiệu dụng ở đây gần 15 hơn là 75.' }, focus: ['cars'], enter: () => use(false) },
    { title: { beginner: 'Máy chỉ cần nhớ mặt xe', engineer: 'Mô hình ghi nhớ nhóm', expert: 'Đường tắt rẻ nhất luôn thắng' }, text: { beginner: 'Ảnh cùng một xe đứng sát nhau trên bản đồ. Gặp ảnh thi, máy tìm tấm giống nhất đã học rồi chép đáp án. Được 93 điểm mà chẳng cần biết vết xước là gì.', engineer: 'Hầu hết điểm kiểm tra nằm giữa đám điểm huấn luyện của chính xe đó. 1-NN đạt 93%.', expert: 'Mạng nơ-ron cũng thế: màu sơn, bối cảnh bãi xe, góc máy là những đặc trưng nhận dạng cá thể dễ học hơn vết xước.' }, focus: ['cars', 'map'], enter: () => use(false) },
    { title: { beginner: 'Ra đường gặp xe mới', engineer: 'Khoảng cách với thực tế', expert: 'Ước lượng lạc quan có hệ thống' }, text: { beginner: 'Đem máy ra thử với 600 chiếc xe mới tinh, nó chỉ đúng 66 lần trong 100 lần. Con số 93 lúc nãy là ảo.', engineer: 'Điểm kiểm tra 93%, điểm trên xe mới 66%. Không ai sửa code cả, chỉ là phép đo sai từ đầu.', expert: 'Sai lệch này không giảm khi thêm ảnh; thêm ảnh mỗi xe còn làm rò rỉ nặng hơn. Chỉ thêm xe mới có ích.' }, focus: ['score', 'map'], enter: () => use(false) },
    { title: { beginner: 'Chia theo xe', engineer: 'GroupKFold', expert: 'Đúng kỳ vọng, nhưng nhiễu' }, text: { beginner: 'Giờ cả chiếc xe phải nằm hẳn một bên. Ba xe đi thi là ba xe máy chưa từng thấy. Điểm thi tụt xuống 73, gần với sự thật hơn nhiều.', engineer: 'Mỗi nhóm nằm trọn trong một tập. Bấm “Chia lại” vài lần: điểm nhảy mạnh, vì tập kiểm tra chỉ có 3 xe. Dùng K-fold theo nhóm rồi lấy trung bình.', expert: 'Phương sai tới từ số nhóm, không phải số ảnh. Báo cáo khoảng tin cậy bằng bootstrap theo nhóm, đừng bootstrap theo ảnh.' }, enter: () => use(true) },
  ]);
});
