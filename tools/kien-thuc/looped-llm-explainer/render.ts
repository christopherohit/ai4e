import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, seg, split, vn } from '../../_shared/glass-lab/gfx';
import { barChart, lossChart } from '../../_shared/glass-lab/views';
import { LOOPBIT_STAGES, adapterOverheadPct, residualErrorTrace } from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.72 + 0.28 * seg(t, a, b);

const state = { loops: 3, rank: 32 };

const chapter1: Scene = {
  title: 'Nhỏ hơn 5,9× so với BF16 nhưng không đánh mất reasoning',
  duration: 10,
  beats: () => [
    { at: 0, text: 'Qwen3.5-4B ở BF16 chiếm khoảng 8,38 GB. Ép xuống trọng số tam phân {-1, 0, +1} giúp file chỉ còn ~1,30–1,42 GB (vừa in VRAM laptop/điện thoại!).' },
    { at: 4, text: 'Nếu chỉ nén 1 lần ("unlooped"), mô hình hụt reasoning rõ rệt. LoopBit giữ chung đúng 1 lõi ternary và cho phép chạy qua nó nhiều vòng tinh chỉnh.' },
  ],
  formula: 'Qwen3.5-4B: 8,38 GB (BF16) → 1,42 GB (LoopBit Ternary, nhỏ hơn 5,9×)',
  render(f) {
    const { t } = f;
    barChart(f, f.safe, 'Dung lượng file trọng số (GB)', LOOPBIT_STAGES.map(s => s.name), LOOPBIT_STAGES.map(s => s.sizeGb), {
      reveal: vis(t, 0.2, 4), format: v => `${vn(v, 2)} GB`, colors: [C.red, C.amber, C.cyan, C.lime], highlight: 3,
    });
  },
  metrics: () => [
    { label: 'BF16', value: '8,38 GB', tone: 'red' },
    { label: 'LoopBit', value: '1,42 GB (−5,9×)', tone: 'lime' },
  ],
};

const chapter2: Scene = {
  title: 'Khởi tạo Low-Rank từ chính sai số lượng tử hóa của vòng trước',
  duration: 10,
  beats: () => [
    { at: 0, text: `Thay vì lặp lại phép tính y hệt nhau, mỗi vòng Loop k gắn thêm một ma trận 16-bit rank ${state.rank} trích xuất trực tiếp từ (W_thật − W_lõi_ternary).` },
    { at: 4, text: `Chạy ${state.loops} vòng giúp triệt tiêu phần sai số còn sót lại theo cấp số nhân, chỉ tốn thêm ~${vn(adapterOverheadPct(state.loops, state.rank), 2)}% tham số adapter.` },
    { at: 7.5, text: 'Khi giải mã, LoopCD ngoại suy độ dời hidden state giữa các vòng nên gần như không tốn thêm chi phí tính toán!' },
  ],
  formula: () => `W_pass(k) = W_ternary + ΔW_16bit(rank=${state.rank})  |  Pass = ${state.loops} (+${vn(adapterOverheadPct(state.loops, state.rank), 2)}% size)`,
  render(f) {
    const { t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.2, 1], narrow);
    const trace = residualErrorTrace(state.loops, state.rank);
    const cursor = vis(t, 0.5, 6) * state.loops;
    lossChart(f, left, [{ values: trace, color: C.lime }], cursor, 1.05, 0, 'Sai số lượng tử hóa còn lại sau mỗi vòng Loop', 'Vòng Loop');
    barChart(f, right, 'Chi phí adapter 16-bit (%)', trace.map((_, i) => `L${i}`), trace.map((_, i) => adapterOverheadPct(i, state.rank)), {
      reveal: vis(t, 2, 6), format: v => `${vn(v, 1)}%`, color: C.cyan,
    });
  },
  metrics: () => {
    const errs = residualErrorTrace(state.loops, state.rank);
    return [
      { label: 'Sai số còn lại', value: `${vn(errs.at(-1)! * 100, 1)}%`, tone: 'lime' },
      { label: 'Adapter 16-bit', value: `+${vn(adapterOverheadPct(state.loops, state.rank), 2)}%`, tone: 'cyan' },
    ];
  },
};

const chapter3: Scene = {
  title: 'Loop-Only RL: Giữ nguyên lõi Ternary, nâng AIME +6,5 điểm!',
  duration: 10,
  beats: () => [
    { at: 0, text: 'Vì phần lõi nặng nhất bị đóng băng dưới dạng ternary 2-bit/trọng số, ta chỉ cần chạy RL trên phần adapter 16-bit nhẹ bẫng!' },
    { at: 4, text: 'Kết quả trên Qwen3.5-4B: riêng Distillation đã hơn bản ternary unlooped 1,30 GB (+1,9 điểm core, +3,8 AIME). Loop-Only RL cộng thêm +6,5 AIME và +7,0 agentic!' },
  ],
  formula: 'LoopBit Distill (+3,8 AIME)  →  Loop-Only RL (+2,1 core · +6,5 AIME 25/26 · +7,0 agentic)',
  render(f) {
    const { t } = f;
    barChart(
      f, f.safe, 'Mức tăng điểm so với Ternary Unlooped 1,30 GB',
      ['Distill Core', 'Distill AIME', 'RL Core (tổng)', 'RL Agentic', 'RL AIME (tổng)'],
      [1.9, 3.8, 4.0, 9.0, 10.3],
      { reveal: seg(t, 0.2, 4), format: v => `+${vn(v, 1)}`, colors: [C.cyan, C.cyan, C.lime, C.amber, C.lime], highlight: 4 },
    );
  },
  metrics: () => [
    { label: 'Loop-RL AIME', value: '+6,5 điểm', tone: 'lime' },
    { label: 'Agentic & Reason', value: '+7,0 điểm', tone: 'amber' },
  ],
};

const chapter4: Scene = {
  title: 'Chuẩn đo hiệu năng Edge & Auto-KForge: Đừng tin mỗi Speedup!',
  duration: 9,
  beats: () => [
    { at: 0, text: 'Khi triển khai edge model nén thấp bit (như GGUF 4-bit..16-bit của TranscribePsy2 đạt 17.000× real-time), làm sao đánh giá kernel GPU trung thực?' },
    { at: 4, text: 'Auto-KForge đề xuất 3 thước đo thay cho "speedup ảo": % Speed-of-Light phần cứng, Correctness vượt tolerance, và Shape Coverage trên đa dạng kích thước.' },
  ],
  formula: 'Đánh giá kernel = (% Speed-of-Light) × (Strict Tolerance Contract) × (Multi-Shape Coverage)',
  render(f) {
    const { t } = f;
    barChart(f, f.safe, 'Ba trụ cột chấp nhận Kernel trong Production (Auto-KForge)',
      ['% Speed-of-Light', 'Tolerance Contract', 'Multi-Shape Coverage'],
      [88, 100, 92],
      { reveal: seg(t, 0.2, 4), format: v => `${vn(v, 0)}%`, colors: [C.cyan, C.lime, C.amber], highlight: 1 },
    );
  },
  metrics: () => [
    { label: 'TranscribePsy2', value: '17.000× RT (H100)', tone: 'cyan' },
    { label: 'Auto-KForge', value: 'SOL + Correct + Shape', tone: 'lime' },
  ],
};

export function initLoopedLlmLab() {
  glassLab('looped-llm', [chapter1, chapter2, chapter3, chapter4], lab => {
    lab.range('loops', v => `${v} pass`, v => { state.loops = v; });
    lab.range('rank', v => `r = ${v}`, v => { state.rank = v; });
  });
}
