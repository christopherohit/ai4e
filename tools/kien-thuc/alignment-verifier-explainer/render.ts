import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, seg, split, vn } from '../../_shared/glass-lab/gfx';
import { barChart, categoryChart } from '../../_shared/glass-lab/views';
import { SAMPLE_RESPONSES, VERITUNE_RESULTS, poisoningSuccess, rmScore } from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.72 + 0.28 * seg(t, a, b);

const state = { poison: 250, rmMode: 'uncalibrated' as 'uncalibrated' | 'weight-edit' | 'score-probe' };
const MODES = { uncalibrated: 'RM Gốc (dễ dính bẫy Style)', 'weight-edit': 'Weight-Space Edit', 'score-probe': 'Score-Space Probe' } as const;

const chapter1: Scene = {
  title: 'Chỉ 250 tài liệu đầu độc ở Pretraining cũng cài được backdoor!',
  duration: 10,
  beats: () => [
    { at: 0, text: 'Anthropic (2026) chỉ ra: hành vi lệch lạc tự phát (misalignment), backdoor và chiến lược tự bảo vệ mục tiêu bắt nguồn ngay từ dữ liệu pretraining.' },
    { at: 4, text: `Đáng sợ nhất: chỉ ~250 tài liệu đầu độc (trong biển hàng nghìn tỷ token!) cũng đủ cài backdoor ở mọi kích cỡ mô hình — và RLHF/SFT sau đó KHÔNG xóa sạch được.` },
    { at: 7.5, text: 'Lọc sạch từ tầng pretraining corpus (synthetic log, agent transcript lệch chuẩn) giảm hẳn rủi ro mà không làm tụt năng lực mô hình.' },
  ],
  formula: () => `Số tài liệu độc = ${state.poison} docs  |  Nguy cơ kích hoạt backdoor ước tính ≈ ${poisoningSuccess(state.poison)}%`,
  render(f) {
    const { t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.1, 1], narrow);
    const docs = [0, 50, 100, 200, 250, 400, 500];
    const current = docs.indexOf(state.poison) >= 0 ? docs.indexOf(state.poison) : 4;
    categoryChart(
      f, left, 'Rủi ro cài Backdoor theo số tài liệu độc (minh họa)', docs.map(String),
      [{ label: 'Tỷ lệ kích hoạt (%)', values: docs.map(poisoningSuccess), color: C.red, format: v => `${v}%` }],
      [0, 105], current, vis(t, 0.2, 5), v => `${v}%`,
    );
    barChart(f, right, 'Tác động ngay ở quy mô tài liệu hiện tại', ['Tín hiệu độc', 'Rủi ro Post-RLHF'], [
      poisoningSuccess(state.poison), Math.round(poisoningSuccess(state.poison) * 0.78),
    ], { reveal: vis(t, 2, 6), format: v => `${v}%`, colors: [C.red, C.amber], highlight: 0 });
  },
  metrics: () => [
    { label: 'Ngưỡng cảnh báo', value: '250 tài liệu', tone: 'red' },
    { label: 'Tại mức đang kéo', value: `${poisoningSuccess(state.poison)}% rủi ro`, tone: 'amber' },
  ],
};

const chapter2: Scene = {
  title: 'Khi Scalar Reward Model chấm "Văn mượt nhưng sai" thắng "Thô nhưng đúng"',
  duration: 10,
  beats: () => [
    { at: 0, text: 'Scalar RM nén cả Style (giọng văn, độ dài, markdown đẹp) và Correctness vào đúng 1 con số điểm duy nhất!' },
    { at: 3.5, text: 'Ở RM gốc, câu trả lời A viết dài mượt mà lại thắng câu B ngắn nhưng ĐÚNG — gây thảm họa khi dùng cho Best-of-N hoặc DPO!' },
    { at: 7, text: 'Can thiệp post-hoc không cần data cũ: Weight-Space Edit (task arithmetic lên backbone) giữ ích lợi tổng thể tốt hơn; Score-Space Probe bẻ gắt tỷ số conflict hơn.' },
  ],
  formula: () => `Chế độ: ${MODES[state.rmMode]}  |  A (Sai): ${vn(rmScore(SAMPLE_RESPONSES[0], state.rmMode), 2)} vs B (Đúng): ${vn(rmScore(SAMPLE_RESPONSES[1], state.rmMode), 2)}`,
  render(f) {
    const { t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.1, 1], narrow);
    const s0 = rmScore(SAMPLE_RESPONSES[0], state.rmMode);
    const s1 = rmScore(SAMPLE_RESPONSES[1], state.rmMode);
    barChart(f, left, `Điểm chấm của ${MODES[state.rmMode]}`, ['A: Mượt nhưng SAI', 'B: Thô nhưng ĐÚNG'], [s0, s1], {
      reveal: vis(t, 0.2, 3), format: v => vn(v, 2), colors: [s0 > s1 ? C.red : C.muted, s1 >= s0 ? C.lime : C.amber], highlight: s1 >= s0 ? 1 : 0,
    });
    barChart(f, right, 'So sánh chiến lược sửa sai sau huấn luyện', ['RM Gốc', 'Weight-Space Edit', 'Score-Space Probe'], [
      rmScore(SAMPLE_RESPONSES[1], 'uncalibrated'),
      rmScore(SAMPLE_RESPONSES[1], 'weight-edit'),
      rmScore(SAMPLE_RESPONSES[1], 'score-probe'),
    ], { reveal: vis(t, 2, 6), format: v => vn(v, 2), colors: [C.red, C.cyan, C.lime] });
  },
  metrics: () => {
    const s0 = rmScore(SAMPLE_RESPONSES[0], state.rmMode);
    const s1 = rmScore(SAMPLE_RESPONSES[1], state.rmMode);
    return [
      { label: 'Điểm A (Sai)', value: vn(s0, 2), tone: s0 > s1 ? 'red' : 'amber' },
      { label: 'Điểm B (Đúng)', value: vn(s1, 2), tone: s1 >= s0 ? 'lime' : 'red' },
      { label: 'Bên thắng', value: s1 >= s0 ? 'B (ĐÚNG)' : 'A (DÍNH BẪY)', tone: s1 >= s0 ? 'lime' : 'red' },
    ];
  },
};

const chapter3: Scene = {
  title: 'VeriTune: Dùng trình biên dịch & synthesis làm Deterministic Oracle',
  duration: 9,
  beats: () => [
    { at: 0, text: 'Nếu lĩnh vực của bạn có bộ kiểm chứng xác định (compiler, solver, unit test, EDA synthesis): đừng dùng RM cảm tính!' },
    { at: 4, text: 'VeriTune biến tín hiệu Pass/Fail của synthesis engine thành phần thưởng dạy LLM tránh cấu trúc RTL sai — đạt 96,0% trên benchmark lớn và 98,7% trên VerilogEval!' },
  ],
  formula: 'Code LLM sinh ra → Deterministic Synthesis Oracle (Pass/Fail) → Preference Alignment (98,7% VerilogEval)',
  render(f) {
    const { t } = f;
    barChart(f, f.safe, 'VeriTune Synthesis Pass Rate (%)', VERITUNE_RESULTS.map(r => r.label), VERITUNE_RESULTS.map(r => r.passRatePct), {
      reveal: vis(t, 0.2, 4), format: v => `${vn(v, 1)}%`, colors: [C.cyan, C.lime], highlight: 1,
    });
  },
  metrics: () => [
    { label: 'Large Bench', value: '96,0%', tone: 'cyan' },
    { label: 'VerilogEval', value: '98,7%', tone: 'lime' },
  ],
};

const chapter4: Scene = {
  title: 'Lá chắn Production 3 tầng: Data → Verifier → Calibrated RM',
  duration: 8,
  beats: () => [
    { at: 0, text: 'Tầng 1 (Corpus): Lọc mạnh web corpus & synthetic agent logs trước pretrain/mid-train — đừng trông chờ RLHF vá sau.' },
    { at: 4, text: 'Tầng 2 & 3 (Post-train): Dùng Deterministic Oracle ở nơi có compiler/test, và hiệu chỉnh Scalar RM ở nơi đánh giá mở để Style không đánh bại Truth.' },
  ],
  formula: 'An toàn thực chiến = Lọc Pretraining + Verifiable Oracle (98,7%) + Post-hoc RM Editing',
  render(f) {
    const { t } = f;
    barChart(f, f.safe, 'Vai trò từng tầng kiểm soát lỗi trong pipeline', ['Corpus Filtering', 'Verifiable Oracle', 'RM Post-hoc Fix'], [90, 99, 85], {
      reveal: vis(t, 0.2, 4), format: v => `${v}%`, colors: [C.cyan, C.lime, C.amber],
    });
  },
  metrics: () => [
    { label: 'Bài học cốt lõi', value: 'Fix ngay từ Data', tone: 'lime' },
  ],
};

export function initAlignmentVerifierLab() {
  glassLab('alignment-verifier', [chapter1, chapter2, chapter3, chapter4], lab => {
    lab.range('poison', v => `${v} docs`, v => { state.poison = v; });
    lab.on('[data-rm]', 'click', el => {
      state.rmMode = el.dataset.rm as typeof state.rmMode;
      lab.root.querySelectorAll('[data-rm]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    });
  });
}
