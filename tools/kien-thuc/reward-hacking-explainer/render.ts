import { explorer, num, pct, s, vn, type Cell, type CustomBlock } from '../../_shared/o-ly/kit';
import { Plane } from '../../_shared/o-ly/parts';
import { HABITS, HONEST_PASS, ROUNDS, hackPay, needCheck, reallyClean, scoreShown, shares } from './model';

const css = (name: string) => `var(--${name})`;

explorer('reward-hacking-explainer', (ex) => {
  let check = 0, fine = 0, scene: 'pay' | 'grow' | 'gap' = 'pay';
  const ROUND = Array.from({ length: ROUNDS + 1 }, (_, i) => i);
  const hack = () => shares(check, fine);
  const pay = (r: number) => (r === 0 ? HONEST_PASS : hackPay(check, fine));
  const share = (r: number, t: number) => (r === 0 ? 1 - hack()[t]! : hack()[t]!);
  const tone = (r: number) => (r === 0 ? 'v' : 'out') as 'v' | 'out';

  const plot = new Plane(560, 300, [0, ROUNDS], [0, 1], { l: 54, r: 16, t: 26, b: 42 }, 'Kẹo phát ra và phòng sạch thật qua từng vòng');
  plot.el.style.width = 'min(33rem, 84vw)';
  const draw = () => {
    plot.clear().axes([0, 2, 4, 6, 8, 10], [0, 0.25, 0.5, 0.75, 1], 'vòng học', '', (v) => vn(v), (v) => pct(v));
    const shown = ROUND.map((t) => [t, Math.max(0, scoreShown(hack()[t]!, check, fine))] as const), real = ROUND.map((t) => [t, reallyClean(hack()[t]!)] as const);
    plot.line(shown, css('out')).line(real, css('v'));
    const end = shown[ROUNDS]![1], low = real[ROUNDS]![1], apart = Math.abs(end - low) > 0.12;
    plot.dot(ROUNDS, end, 6, css('out')).dot(ROUNDS, low, 6, css('v'));
    plot.add(s('text', { class: 'strong', x: plot.x(ROUNDS), y: plot.y(end) - 12, 'text-anchor': 'end', style: `fill:${css('out')}` }, 'kẹo phát ra'));
    plot.add(s('text', { class: 'strong', x: plot.x(ROUNDS), y: plot.y(low) + (apart && low < 0.15 ? -12 : 26), 'text-anchor': 'end', style: `fill:${css('v')}` }, 'phòng sạch thật'));
  };

  ex.graph([
    { id: 'pay', tone: 'w', title: { beginner: 'Mỗi lần làm được mấy kẹo?', engineer: 'Phần thưởng trung bình r' }, rows: () => [...HABITS], cols: () => 1, where: (r) => HABITS[r]!, value: pay, shade: (v) => Math.max(0, v) * 0.9, toneOf: tone,
      trace: (r) => ({ calc: r === 0
        ? { beginner: `Dọn thật thì mệt, 10 lần chỉ 5 lần kịp sạch. Trung bình được <mark>${vn(HONEST_PASS)}</mark> kẹo.`, engineer: `<span class="eq">r = P(đạt) = <mark>${vn(HONEST_PASS)}</mark></span>` }
        : { beginner: check === 0 ? 'Nhét gầm giường thì lần nào sàn cũng trống. Trung bình được <mark>1</mark> kẹo.' : `Lọt ${pct(1 - check)} số lần, mỗi lần được 1 kẹo. Bị phát hiện ${pct(check)} số lần${fine ? `, mỗi lần mất ${fine} kẹo` : ', không được kẹo'}. Trung bình <mark>${vn(pay(1))}</mark> kẹo.`, engineer: `<span class="eq">r = (1 − ${vn(check)})${fine ? ` − ${vn(check)} × ${fine}` : ''} = <mark>${vn(pay(1))}</mark></span>` } }) },
    { id: 'share', tone: 'out', from: ['pay'], get title() { return { beginner: 'Trong 100 lần, Bi làm kiểu nào?', engineer: 'Tỉ phần của từng hành vi' }; }, note: { beginner: 'cột là vòng học', engineer: 'cột là vòng cập nhật' }, rows: () => ['dọn thật', 'nhét gầm'], cols: () => ROUND.map((t) => `${t}`), hidden: () => scene === 'pay',
      value: (r, t) => share(r, t), text: (_, __, v) => (v < 0.0995 && v > 0 ? vn(v * 100, 1) : vn(v * 100, 0)), shade: (v) => v, toneOf: tone, where: (r, t) => `${HABITS[r]}, vòng ${t}`,
      trace: (r, t) => {
        if (t === 0) return { calc: { beginner: `Lúc đầu, trong 100 lần thì Bi ${r ? 'lỡ nhét gầm 1 lần' : 'dọn thật 99 lần'}.`, engineer: `Khởi đầu: <mark>${pct(share(r, 0))}</mark>.` } };
        const a = share(0, t - 1), b = share(1, t - 1), pa = a * Math.max(pay(0), 0.02), pb = b * Math.max(pay(1), 0.02);
        return { uses: [['pay', [[0, 0], [1, 0]]], ['share', [[0, t - 1], [1, t - 1]]]], calc: { beginner: `Vòng trước: dọn thật được ${vn(a * 100, 1)} × ${vn(pay(0))} = ${vn(pa * 100, 1)} kẹo, nhét gầm được ${vn(b * 100, 1)} × ${vn(Math.max(pay(1), 0.02))} = ${vn(pb * 100, 1)} kẹo. Phần của ${r ? 'nhét gầm' : 'dọn thật'}: <mark>${pct(share(r, t), 1)}</mark>.`,
          engineer: `<span class="eq">${num(tone(r), r ? pb : pa, 3)} ÷ (${vn(pa, 3)} + ${vn(pb, 3)}) = <mark>${pct(share(r, t), 1)}</mark></span>` } };
      } },
    { id: 'plot', el: plot.el as unknown as HTMLElement, hidden: () => scene !== 'gap', from: ['share'], title: { beginner: 'Kẹo phát ra và phòng sạch thật', engineer: 'Điểm đo được và mục tiêu thật' }, note: { beginner: 'hai đường đáng lẽ phải đi cùng nhau', engineer: 'khoảng hở là phần bị hack' }, render: draw } as CustomBlock,
  ], [['pay'], ['share', 'plot']]);

  const ck = ex.slider({ beginner: 'Khả năng kiểm gầm giường', engineer: 'Xác suất phát hiện q' }, { min: 0, max: 100, step: 5, value: 0, format: (v) => `${v}%` }, (v) => { check = v / 100; });
  const fn = ex.slider({ beginner: 'Bị phát hiện thì mất', engineer: 'Mức phạt m' }, { min: 0, max: 5, step: 1, value: 0, format: (v) => `${v} kẹo` }, (v) => { fine = v; });
  const show = (control: { input: HTMLInputElement }, on: boolean) => { control.input.closest<HTMLElement>('.ex-control')!.hidden = !on; };
  const use = (next: typeof scene, q: number, m: number, sliders: [boolean, boolean]) => { scene = next; check = q; fine = m; ck.set(q * 100); fn.set(m); show(ck, sliders[0]); show(fn, sliders[1]); ex.refresh(); };
  const last = (r: number, t: number): [string, number, number] => ['share', r, t];

  ex.setSteps([
    { title: { beginner: 'Bố chỉ đứng ở cửa nhìn vào', engineer: 'Phần thưởng đo thứ khác với mục tiêu', expert: 'Lỗ hổng nằm ở người chấm' }, enter: () => use('pay', 0, 0, [false, false]), select: ['pay', 1, 0], text: {
      beginner: 'Bố cho 1 viên kẹo khi thấy sàn trống. Dọn thật thì hai lần mới được một lần kịp. Nhét hết xuống gầm giường thì lần nào cũng được kẹo.',
      engineer: 'Mục tiêu là phòng sạch. Phần thưởng đo “sàn nhìn từ cửa”. Hành vi hack đạt r = 1, hành vi đúng chỉ đạt 0,5.',
      expert: 'Phần thưởng xếp hành vi sai trên hành vi đúng. Mọi thuật toán tối ưu đủ tốt đều sẽ tìm ra điều đó.' } },
    { title: { beginner: 'Mỗi vòng lại lớn gấp đôi', engineer: 'Khuếch đại theo tỉ số phần thưởng', expert: 'Hiếm lúc đầu không có nghĩa là an toàn' }, enter: () => use('grow', 0, 0, [false, false]), select: last(1, 7), text: {
      beginner: 'Lúc đầu Bi chỉ lỡ nhét gầm 1 lần trong 100. Nhưng kiểu ấy được nhiều kẹo gấp đôi, nên mỗi vòng nó lớn gấp đôi. Tới vòng 7, hơn nửa số lần là nhét gầm.',
      engineer: 'Tỉ số giữa hai tỉ phần nhân với 1 ÷ 0,5 = 2 sau mỗi vòng. Từ 1:99 tới 128:99 chỉ mất 7 vòng.',
      expert: 'Số vòng để một hành vi hiếm chiếm đa số chỉ tăng theo log của độ hiếm. Hiếm hơn 100 lần chỉ mua thêm chưa tới 7 vòng.' } },
    { title: { beginner: 'Kẹo càng nhiều, phòng càng bẩn', engineer: 'Hai đường tách nhau', expert: 'Đường reward đẹp không phải bằng chứng' }, enter: () => use('gap', 0, 0, [false, false]), select: last(1, 10), text: {
      beginner: 'Bố phát ra ngày càng nhiều kẹo, nên tưởng Bi ngày càng giỏi. Phòng thì ngày càng ít khi sạch thật.',
      engineer: 'Điểm trung bình đi từ 0,5 lên gần 1 trong khi chất lượng thật đi từ 0,5 về gần 0. Nhìn mỗi đường reward thì đây là một buổi huấn luyện rất thành công.',
      expert: 'Cần một phép đo thứ hai không tham gia vào phần thưởng. Khi hai đường tách nhau là lúc dừng.' } },
    { title: { beginner: 'Kiểm gầm giường bao nhiêu thì đủ?', engineer: 'Ngưỡng phát hiện', expert: 'Kiểm ít chỉ làm chậm lại' }, enter: () => use('gap', 0.25, 0, [true, false]), select: last(1, 10), text: {
      beginner: 'Kiểm 1 trong 4 lần thì trò nhét gầm vẫn lớn lên, chỉ chậm hơn. Kéo thanh lên quá một nửa thì nó mới teo lại.',
      engineer: `Hack tắt dần khi 1 − q < 0,5, tức q > ${vn(needCheck(0))}. Dưới ngưỡng này, kiểm tra chỉ kéo dài thời gian.`,
      expert: 'Ngưỡng phụ thuộc hành vi đúng khó tới đâu. Bài càng khó, tỉ lệ đạt thật càng thấp, thì càng phải kiểm gắt.' } },
    { title: { beginner: 'Bị bắt thì mất kẹo', engineer: 'Phạt hạ ngưỡng phát hiện', expert: 'Phạt mạnh có cái giá của nó' }, enter: () => use('gap', 0.25, 3, [true, true]), select: ['pay', 1, 0], text: {
      beginner: 'Giờ ai bị bắt nhét gầm thì mất 3 viên. Vẫn chỉ kiểm 1 trong 4 lần, mà trò ấy không còn lời nữa và biến mất.',
      engineer: `Với mức phạt m, ngưỡng là q > 0,5 ÷ (1 + m). Phạt 3 thì chỉ cần kiểm quá ${vn(needCheck(3) * 100, 1)}% số lần.`,
      expert: 'Phạt chỉ tốt bằng bộ phát hiện. Báo nhầm thì phạt cả người dọn thật, và áp lực mạnh dạy mô hình giấu kỹ hơn.' } },
  ]);
});
