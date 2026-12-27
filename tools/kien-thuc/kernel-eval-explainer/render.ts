// Phần "Soi một lời khoe": trần của GPU H100 theo số phép tính mỗi byte, và tăng tốc nhân với mức của bản gốc thì ra gì.
import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, seg, vn } from '../../_shared/glass-lab/gfx';
import { H100_ROOFLINE, PAPER, rooflineCeilingTflops } from './model';

export const explainerKind = 'analytical-simulation';
const state = { intensity: 1, base: 20, gain: 0.6 };
const work = () => 10 ** state.intensity, roof = () => rooflineCeilingTflops(work());
const speed = () => 10 ** state.gain, reached = () => state.base * speed();
const short = (v: number) => vn(v, v < 10 ? 1 : 0);

const chapter1: Scene = {
  title: 'Trần của một con chip không phải một con số',
  duration: 8,
  beats: () => [
    { at: 0, text: 'Con chip H100 làm được 989 nghìn tỉ phép tính mỗi giây. Nhưng số liệu phải bê từ bộ nhớ vào, mỗi giây chỉ được 3,35 nghìn tỉ byte.' },
    { at: 2.5, text: `Mỗi byte bê vào mà chỉ dùng cho ${short(work())} phép tính thì trần là ${short(roof())} nghìn tỉ phép mỗi giây. ${work() < H100_ROOFLINE.ridgePoint ? 'Chip phải ngồi chờ bộ nhớ.' : 'Bộ nhớ dư sức, giờ chip mới là chỗ nghẽn.'}` },
    { at: 5, text: 'Chỗ gãy nằm ở khoảng 295 phép mỗi byte. Chuẩn hoá và sinh từng chữ nằm sâu bên trái. Nhân ma trận lớn nằm bên phải. Kéo thanh để đi dọc mái nhà.' },
  ],
  formula: () => `trần = min(989; 3,35 × ${short(work())}) = ${short(roof())} nghìn tỉ phép tính mỗi giây`,
  render(f) {
    const { g, t, narrow } = f, r = f.safe;
    g.panel(r.x, r.y, r.w, r.h, 'Nhanh nhất có thể trên NVIDIA H100 (nghìn tỉ phép tính mỗi giây)', C.amber);
    const plot = new Plot(g, r, [-1, 3.4], [-0.6, 3.3], { l: 54, r: 20, t: 46, b: 38 }), grow = 0.35 + 0.65 * seg(t, 0, 2.4), end = -1 + 4.4 * grow;
    plot.axes({ xTicks: [-1, 0, 1, 2, 3], yTicks: [0, 1, 2, 3], fx: v => vn(10 ** v, v < 0 ? 1 : 0), fy: v => vn(10 ** v, 0), xLabel: 'mỗi byte bê vào được dùng cho mấy phép tính' });
    const height = (x: number) => Math.log10(Math.min(989, 3.35 * 10 ** x)), knee = Math.log10(989 / 3.35);
    plot.clip(() => { g.polygon([[plot.px(-1), plot.py(-0.6)], ...Array.from({ length: 45 }, (_, i) => { const x = -1 + (end + 1) * i / 44; return [plot.px(x), plot.py(height(x))] as const; }), [plot.px(end), plot.py(-0.6)]], alpha(C.amber, 0.1)); });
    plot.line([[-1, height(-1)], ...(end > knee ? [[knee, height(knee)] as const] : []), [end, height(end)]], C.amber, { width: 3.5 });
    g.text('nghẽn ở bộ nhớ', plot.px(-0.75), plot.py(1.5), { size: 13, color: C.cyan, weight: 700 });
    if (!narrow) g.text('nghẽn ở tính toán', plot.px(3.35), plot.py(3.14), { size: 13, color: C.lime, weight: 700, align: 'right' });
    const x = state.intensity, y = height(x);
    g.line([[plot.px(x), plot.py(y)], [plot.px(x), plot.box.y + plot.box.h]], C.ink, { width: 1.3, dash: [4, 4] });
    g.circle(plot.px(x), plot.py(y), 7, C.amber, { stroke: C.bg0, width: 2 });
    g.tag(`trần ${short(roof())}`, Math.min(plot.box.x + plot.box.w - 60, Math.max(plot.box.x + 60, plot.px(x))), plot.py(y) + 26, C.amber);
  },
  metrics: () => [{ label: 'Trần ở đây', value: `${short(roof())} nghìn tỉ phép/giây`, tone: 'amber' }, { label: 'Đang nghẽn ở', value: work() < H100_ROOFLINE.ridgePoint ? 'bộ nhớ' : 'tính toán', tone: 'cyan' }],
};

const chapter2: Scene = {
  title: 'Máy soi lời khoe',
  duration: 8,
  beats: () => [
    { at: 0, text: 'Mỗi đường chéo là một bản gốc. Bản gốc càng yếu thì đường càng nằm thấp: cùng khoe nhanh 10 lần, mà chỗ đứng thật khác nhau xa.' },
    { at: 3, text: `Bản gốc dùng ${vn(state.base, 0)}% sức chip, khoe nhanh ${short(speed())} lần, vậy bản mới phải dùng ${short(reached())}%. ${reached() > 100 ? 'Hơn 100% là chuyện không thể: hoặc đo sai, hoặc làm thiếu việc.' : reached() > 60 ? 'Khá gần trần rồi.' : 'Còn xa trần lắm.'}` },
    { at: 5.5, text: 'Hai chấm lớn là số thật trong bài báo: phép chập ba chiều khoe 4,6 lần nhưng ở mức 4%, phép nhân ma trận khoe 2,2 lần mà đã tới 70%.' },
  ],
  formula: () => `phần của trần = mức của bản gốc × số lần nhanh hơn = ${vn(state.base, 0)}% × ${short(speed())} = ${short(reached())}%`,
  render(f) {
    const { g, t } = f, r = f.safe;
    g.panel(r.x, r.y, r.w, r.h, 'Khoe nhanh gấp mấy lần, và thật ra đang ở đâu', C.red);
    const plot = new Plot(g, r, [0, 2.1], [-0.4, 2.5], { l: 56, r: 20, t: 46, b: 38 });
    plot.axes({ xTicks: [0, 0.301, 0.699, 1, 1.301, 1.699, 2], yTicks: [0, 1, 2], fx: v => `${vn(10 ** v, 0)}×`, fy: v => `${vn(10 ** v, 0)}%`, xLabel: 'khoe nhanh gấp mấy lần' });
    g.ctx.fillStyle = alpha(C.red, 0.09); g.ctx.fillRect(plot.box.x, plot.box.y, plot.box.w, plot.py(2) - plot.box.y);
    g.line([[plot.box.x, plot.py(2)], [plot.box.x + plot.box.w, plot.py(2)]], C.red, { width: 2 });
    g.text('không thể: vượt quá sức chip', plot.box.x + 12, plot.py(2.24), { size: 12.5, color: C.red, weight: 700 });
    const on = 0.3 + 0.7 * seg(t, 0, 2);
    plot.clip(() => { for (const b of [1, 5, 20, 50]) plot.line([[0, Math.log10(b)], [2.1, Math.log10(b) + 2.1]], alpha(C.ink, 0.25), { width: 1.2, alpha: on }); plot.line([[0, Math.log10(state.base)], [2.1, Math.log10(state.base) + 2.1]], C.cyan, { width: 2.6 }); });
    for (const b of [1, 5, 20, 50]) g.text(`gốc ${b}%`, plot.px(0.02), plot.py(Math.log10(b)) - 21, { size: 11, color: C.muted, alpha: on });
    const show = 0.25 + 0.75 * seg(t, 5, 6.5);
    ([['chập ba chiều', PAPER.conv3d], ['nhân ma trận', PAPER.gemm]] as const).forEach(([name, p]) => { const x = plot.px(Math.log10(p.speedup)), y = plot.py(Math.log10(p.ceiling)); g.circle(x, y, 8, C.amber, { stroke: C.bg0, width: 2, alpha: show }); g.text(`${name}, ${p.ceiling}%`, x + (p.ceiling > 50 ? 2 : 14), y + (p.ceiling > 50 ? -17 : 14), { size: 12.5, color: C.amber, weight: 700, alpha: show }); });
    const bad = reached() > 100, x = plot.px(Math.min(2.08, state.gain)), y = plot.py(Math.min(2.45, Math.log10(reached())));
    g.circle(x, y, 7, bad ? C.red : C.cyan, { stroke: C.bg0, width: 2 });
  },
  metrics: () => [{ label: 'Lời khoe', value: `${short(speed())} lần`, tone: 'red' }, { label: 'Thật ra đang ở', value: `${short(reached())}% trần`, tone: reached() > 100 ? 'red' : 'amber' }],
};

export const initKernelEvalLab = () => glassLab('kernel-eval', [chapter1, chapter2], lab => {
  lab.range('intensity', v => `${short(10 ** v)} phép`, v => { state.intensity = v; });
  lab.range('base', v => `${v}% trần`, v => { state.base = v; });
  lab.range('gain', v => `${short(10 ** v)} lần`, v => { state.gain = v; });
});
