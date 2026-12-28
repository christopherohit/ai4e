// Phần "Số đo thật": trang tự đo dán hiệu chỉnh mà không học lại, điểm trong bài báo LoopBit, và TranscribePsy2 nén tới 4 bit.
import { glassLab, type Frame, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, seg, split, vn, type Rect } from '../../_shared/glass-lab/gfx';
import { barChart } from '../../_shared/glass-lab/views';
import { SITE, SPEECH, STAGES } from './model';

export const explainerKind = 'measured-replay';

const RUNS = SITE.runs.slice(1);
const chapter1: Scene = {
  title: 'Dán giấy nhớ mà không học lại thì sao?',
  duration: 8,
  beats: () => [
    { at: 0, text: 'Trang này tự thử trên Qwen2.5-0.5B: ép mọi bảng số về ba dấu, rồi dán lần lượt ba bộ giấy nhớ, mỗi bộ 32 tờ. Chỗ sai trong bảng giảm đều, bớt được gần một phần năm.' },
    { at: 4, text: 'Nhưng máy vẫn nói năng vô nghĩa. Độ bối rối của bản gốc là 22; ba bản đã dán đều trên 90 nghìn, và lên xuống thất thường. Sai một chút ở mỗi tầng, qua 24 tầng thì hỏng cả câu. Vì vậy phải học lại.' },
  ],
  formula: () => 'Sai số: căn trung bình bình phương của (trọng số gốc − trọng số đã sửa).\nĐộ bối rối (perplexity): càng thấp càng đoán chữ tốt. Cột bên phải vẽ theo số chữ số 0.',
  render(f) {
    const { t, narrow } = f, [left, right] = split(f.safe, narrow ? [1, 1] : [1, 1.1], narrow);
    const names = RUNS.map((run, i) => (i ? `${run.loops} bộ` : 'ba dấu'));
    barChart(f, left, 'Chỗ sai trong bảng số (RMSE nhân 100)', names, RUNS.map(run => run.weightRmse * 100), { max: 1.4, reveal: 0.25 + 0.75 * seg(t, 0, 2), format: v => vn(v, 2), color: C.amber, accent: C.amber, highlight: -1 });
    barChart(f, right, 'Độ bối rối khi đọc văn bản, mỗi vạch gấp 10', ['bản gốc', ...names], SITE.runs.map(run => Math.log10(run.perplexity)), { max: 7, reveal: 0.25 + 0.75 * seg(t, 3, 5), format: v => { const p = 10 ** v; return p > 1000 ? `${vn(p / 1000, 0)} nghìn` : vn(p, 0); }, colors: [C.cyan, C.red, C.red, C.red, C.red], accent: C.red });
  },
  metrics: () => [{ label: 'Bản gốc', value: vn(SITE.runs[0].perplexity, 1), tone: 'cyan' }, { label: 'Ba dấu, dán 3 bộ', value: `${vn(SITE.runs[4].perplexity / 1000, 0)} nghìn`, tone: 'red' }],
  table: () => ({ caption: `${SITE.model}, ${SITE.device}, 8.192 token WikiText-2, không huấn luyện lại.`, headers: ['Bản', 'Sai số trọng số', 'Perplexity', 'Tham số thêm'], rows: SITE.runs.map((run, i) => [i === 0 ? 'Bản gốc' : i === 1 ? 'Ba dấu' : `Ba dấu, ${run.loops} bộ hạng 32`, vn(run.weightRmse, 5), vn(run.perplexity, run.perplexity < 100 ? 1 : 0), `${vn(run.extraAdapterPct, 1)}%`]) }),
};

function scores(f: Frame, rect: Rect, title: string, pick: (s: (typeof STAGES)[number]) => number, reveal: number) {
  barChart(f, rect, title, STAGES.map(s => (f.narrow ? s.name.split(' ').slice(-2).join(' ') : s.name)), STAGES.map(pick), { max: 100, reveal, format: v => vn(v, 1), colors: [C.cyan, C.muted, C.amber, C.lime], accent: C.violet });
}
const chapter2: Scene = {
  title: 'LoopBit được mấy điểm?',
  duration: 9,
  beats: () => [
    { at: 0, text: 'Số trong bài báo, mô hình Qwen3.5-4B. Ép về ba dấu và học lại, đọc một lượt: bài toán khó tụt từ 77,1 xuống 22,7 điểm. Các bài thường chỉ tụt từ 90,5 xuống 77,9.' },
    { at: 3, text: 'Đọc ba lượt thì lên 27,1. Luyện thi riêng phần giấy nhớ, cộng mẹo LoopCD, lên 33,5. Tệp vẫn nặng 1,42 GB.' },
    { at: 6, text: 'Vẫn chưa bằng một nửa bản gốc ở bài toán khó. Nhỏ đi 5,9 lần không phải là miễn phí, nhất là với bài phải nghĩ nhiều bước.' },
  ],
  formula: () => 'LoopBit + RL giữ 82,1 / 90,5 = 91% điểm cốt lõi và 33,5 / 77,1 = 43% điểm AIME.',
  render(f) {
    const { t, narrow } = f, [left, right] = split(f.safe, [1, 1], narrow);
    scores(f, left, 'Bài toán khó, AIME 2025/26', s => s.aime, 0.3 + 0.7 * seg(t, 0, 2.5));
    scores(f, right, 'Trung bình sáu bài thi thường', s => s.core, 0.3 + 0.7 * seg(t, 1, 3.5));
  },
  metrics: () => [{ label: 'Kích thước', value: '8,41 xuống 1,42 GB', tone: 'lime' }, { label: 'Giữ được điểm AIME', value: '43%', tone: 'red' }, { label: 'Viết mỗi chữ lâu hơn', value: '2,3 lần', tone: 'red' }],
  table: () => ({ caption: 'Bảng 2 của bài báo, chế độ suy nghĩ, arXiv:2612.15928.', headers: ['Bản', 'GB', 'Cốt lõi', 'AIME 25/26', 'Công cụ và suy luận', 'Lần qua tầng'], rows: STAGES.map(s => [s.long, vn(s.gb, 2), vn(s.core, 1), vn(s.aime, 1), vn(s.agentic, 1), s.passes]) }),
};

const chapter3: Scene = {
  title: 'Máy nghe giọng nói nén tới 4 bit',
  duration: 8,
  beats: () => [
    { at: 0, text: 'Không phải việc nào cũng khó nén như giải toán. TranscribePsy2 là máy chép lời nói thành chữ. Bản lớn từ 8 bit xuống 4 bit chỉ còn 411 MiB, vừa một chiếc điện thoại.' },
    { at: 4, text: 'Chép sai thêm bao nhiêu? Cứ 100 từ thì thêm chừng 0,17 từ sai. Bản nhỏ thêm 0,21. Gần như không nhận ra.' },
  ],
  formula: () => 'WER = số từ chép sai trên 100 từ. Cột bên phải là phần tăng thêm so với bản đầy đủ.',
  render(f) {
    const { g, t, narrow } = f, [left, right] = split(f.safe, [1, 1], narrow);
    const lines = (rect: Rect, title: string, k: 0 | 1, max: number, digits: number, on: number) => {
      g.panel(rect.x, rect.y, rect.w, rect.h, title, k ? C.red : C.amber);
      const plot = new Plot(g, rect, [-0.4, 2.4], [0, max], { l: 50, r: 16, t: 44, b: 32 });
      plot.axes({ xTicks: [0, 1, 2], yTicks: k ? [0, 0.1, 0.2] : [0, 200, 400, 600], fx: i => SPEECH[i].bits, fy: v => vn(v, k ? 1 : 0) });
      ([['big', C.cyan, 'bản lớn, 627 triệu'], ['small', C.lime, 'bản nhỏ, 254 triệu']] as const).forEach(([key, color, name], m) => {
        const pts = SPEECH.map((s, i) => [i, s[key][k]] as const);
        plot.line(pts, color, { width: 3, alpha: on });
        pts.forEach(([x, y]) => { g.circle(plot.px(x), plot.py(y), 5, color, { stroke: C.bg0, alpha: on }); g.text(vn(y, digits), plot.px(x), plot.py(y) + (k ? ((m === 1) === (x < 2) ? 18 : -15) : -15), { size: 12, color, align: 'center', weight: 700, alpha: on }); });
        g.text(name, plot.box.x + (k ? 10 : plot.box.w - 6), plot.box.y + 12 + m * 19, { size: 12, color, weight: 700, align: k ? 'left' : 'right' });
      });
    };
    lines(left, 'Tệp nặng bao nhiêu (MiB)', 0, 800, 0, 0.3 + 0.7 * seg(t, 0, 2));
    lines(right, 'Chép sai thêm bao nhiêu từ trên 100 từ', 1, 0.26, 2, 0.3 + 0.7 * seg(t, 3, 5));
  },
  metrics: () => [{ label: 'Bản lớn, 4 bit', value: '411 MiB', tone: 'cyan' }, { label: 'Bản nhỏ, 4 bit', value: '180 MiB', tone: 'lime' }],
  table: () => ({ caption: 'Nguồn: trang giới thiệu TranscribePsy2 trên Hugging Face, tiếng Anh, giải mã tham lam.', headers: ['Số bit', 'Bản lớn (MiB)', 'WER thêm', 'Bản nhỏ (MiB)', 'WER thêm'], rows: SPEECH.map(s => [s.bits, s.big[0], `+${vn(s.big[1], 2)}`, s.small[0], `+${vn(s.small[1], 2)}`]) }),
};

export const initLoopedLlmLab = () => glassLab('looped-llm', [chapter1, chapter2, chapter3], () => {});
