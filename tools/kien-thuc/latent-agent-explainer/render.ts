import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, alpha, seg, split, vn } from '../../_shared/glass-lab/gfx';
import { barChart } from '../../_shared/glass-lab/views';
import { ACTIVATION_CONTEXT_BENCH, MEMORY_PUZZLE_DELTA, PLAR_BENCHMARKS, totalTrajectoryTokens } from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.72 + 0.28 * seg(t, a, b);

const state = { steps: 20, latents: 10 };

const chapter1: Scene = {
  title: 'Tại sao ép Agent viết 486 chữ mỗi bước lại vừa chậm vừa kém?',
  duration: 10,
  beats: () => [
    { at: 0, text: `Nếu một agent phải nghĩ ${state.steps} bước bằng chữ (Text World Model), nó tốn ${state.steps} × 486 = ${vn(totalTrajectoryTokens(state.steps, 486))} token! Kết quả Qwen3-VL-4B chỉ đạt 32%.` },
    { at: 4, text: `PLAR cắt bỏ vòng lặp sinh chữ rườm rà, ép thông tin kế hoạch của exact solver vào đúng ${state.latents} vector tiềm ẩn mỗi nước (ít hơn gần 48× kích thước!).` },
  ],
  formula: () => `${state.steps} bước: Text CoT = ${vn(totalTrajectoryTokens(state.steps, 486))} token (32%)  |  PLAR = ${vn(totalTrajectoryTokens(state.steps, state.latents))} latents (60%)`,
  render(f) {
    const { t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1, 1.1], narrow);
    barChart(f, left, `Tổng đơn vị suy luận cho ${state.steps} bước`, ['Text CoT (token)', `PLAR (${state.latents} latents)`], [
      totalTrajectoryTokens(state.steps, 486), totalTrajectoryTokens(state.steps, state.latents),
    ], { reveal: vis(t, 0.2, 3), format: v => vn(v, 0), colors: [C.red, C.lime], highlight: 1 });
    barChart(f, right, 'Tỷ lệ thành công trên Qwen3-VL-4B (%)', PLAR_BENCHMARKS.map(b => b.name.split(' (')[0]), PLAR_BENCHMARKS.map(b => b.successPct), {
      reveal: vis(t, 2, 6), format: v => `${v}%`, colors: [C.red, C.amber, C.cyan, C.lime], highlight: 3,
    });
  },
  metrics: () => [
    { label: 'Text CoT', value: '32% (486 tok)', tone: 'red' },
    { label: 'PLAR 10 latent', value: '60% (+RL 67%)', tone: 'lime' },
  ],
};

const chapter2: Scene = {
  title: 'Latent Bottleneck: Ép Action phải nhìn xuyên qua vector tiềm ẩn',
  duration: 10,
  beats: () => [
    { at: 0, text: 'Trong PLAR, từng nhóm vector latent được train để giải mã trạng thái bàn cờ sau 1, 2, k bước kế tiếp từ lời giải tối ưu của game solver.' },
    { at: 4, text: 'Mặt nạ attention cố tình chặn Action nhìn thẳng vào ảnh gốc: muốn chọn nước đi, Action BẮT BUỘC phải đọc xuyên qua cụm latent!' },
    { at: 7.5, text: 'Nhờ cấu trúc nút cổ chai này, Memory Latents đẩy tỷ lệ giải các bài memory puzzle vọt từ 34% lên 72%!' },
  ],
  formula: 'Observation → [ Latent Multi-Step Lookahead (n = 10) ] ─(Attention Bottleneck)→ Action (72% Memory)',
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.15, 1], narrow);
    g.panel(left.x, left.y, left.w, left.h, `Kiến trúc Attention Bottleneck (${state.latents} latents)`, C.cyan);
    const midY = left.y + left.h * 0.52, bw = Math.min(92, left.w * 0.22);
    const x1 = left.x + 22, x2 = left.x + left.w * 0.42, x3 = left.x + left.w - bw - 22;
    g.ctx.fillStyle = alpha(C.cyan, 0.2); g.ctx.strokeStyle = C.cyan;
    g.ctx.beginPath(); g.ctx.roundRect(x1, midY - 36, bw, 72, 12); g.ctx.fill(); g.ctx.stroke();
    g.text('Vision Obs', x1 + bw / 2, midY, { size: 11.5, color: C.ink, align: 'center', weight: 650 });

    g.ctx.fillStyle = alpha(C.lime, 0.25); g.ctx.strokeStyle = C.lime;
    g.ctx.beginPath(); g.ctx.roundRect(x2, midY - 46, bw + 14, 92, 12); g.ctx.fill(); g.ctx.stroke();
    g.text(`${state.latents} Latents`, x2 + (bw + 14) / 2, midY - 10, { size: 12, color: C.lime, align: 'center', weight: 700 });
    g.text('Lookahead', x2 + (bw + 14) / 2, midY + 10, { size: 10.5, color: C.ink, align: 'center' });

    g.ctx.fillStyle = alpha(C.amber, 0.22); g.ctx.strokeStyle = C.amber;
    g.ctx.beginPath(); g.ctx.roundRect(x3, midY - 36, bw, 72, 12); g.ctx.fill(); g.ctx.stroke();
    g.text('Action', x3 + bw / 2, midY, { size: 12, color: C.amber, align: 'center', weight: 700 });

    if (vis(t, 1, 5) > 0.1) {
      g.arrow(x1 + bw + 4, midY, x2 - 6, midY, C.cyan, { width: 2.5 });
      g.arrow(x2 + bw + 18, midY, x3 - 6, midY, C.lime, { width: 2.5 });
    }
    g.text('Bị Mask chặn (không đi tắt)', left.x + left.w / 2, midY - 78, { size: 10.5, color: C.red, align: 'center' });
    g.line([[x1 + bw / 2, midY - 38], [x3 + bw / 2, midY - 38]], alpha(C.red, 0.55), { width: 1.5, dash: [4, 4] });

    barChart(f, right, 'Memory Puzzles: Có vs Không có Memory Latents', ['Không Memory Latent', 'Có Memory Latents'], [
      MEMORY_PUZZLE_DELTA.baseline, MEMORY_PUZZLE_DELTA.withMemoryLatents,
    ], { reveal: vis(t, 2, 7), format: v => `${v}%`, colors: [C.magenta, C.lime], highlight: 1 });
  },
  metrics: () => [
    { label: 'Memory Puzzle', value: '34% → 72%', tone: 'lime' },
    { label: 'PLAR + RL', value: '67% (Hard)', tone: 'cyan' },
  ],
};

const chapter3: Scene = {
  title: 'Activation Contexts: Subagent giao tiếp bằng KV & Residual thay vì tóm tắt văn bản',
  duration: 10,
  beats: () => [
    { at: 0, text: 'Thông thường subagent đọc xong 100 trang rồi phải tóm tắt lại thành vài dòng text (luôn làm mất chi tiết!).' },
    { at: 3.5, text: 'Activation Contexts đóng băng model chính và dạy encoder ghi thẳng ngữ cảnh vào embedding / hidden residual / KV pair.' },
    { at: 7, text: 'Kết quả: LongHealth đạt 81,5% với 10× ít token hơn (Cartridges chỉ 69%), nén nhanh hơn tóm tắt 5,6×, DeepMath-103K đạt 86,6%!' },
  ],
  formula: 'Harness Encoder → Nạp thẳng KV / Hidden Residual (9–19× ít token hơn · DeepMath 86,6%)',
  render(f) {
    const { t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1, 1], narrow);
    barChart(f, left, 'LongHealth QA (10× ít token hơn Full Text)', ['Cartridges', 'Full Text (1×)', 'Activation Ctx (10×)'], [
      ACTIVATION_CONTEXT_BENCH.cartridgesBaselinePct, ACTIVATION_CONTEXT_BENCH.longHealthFullTextPct, ACTIVATION_CONTEXT_BENCH.longHealth10xTrainedPct,
    ], { reveal: vis(t, 0.2, 4), format: v => `${vn(v, 1)}%`, colors: [C.amber, C.cyan, C.lime], highlight: 2 });
    barChart(f, right, 'Multi-Agent Synthesis trên DeepMath-103K (%)', ['Text Synthesis (TB)', 'Activation Contexts'], [
      ACTIVATION_CONTEXT_BENCH.deepMathTextPct, ACTIVATION_CONTEXT_BENCH.deepMathActivationPct,
    ], { reveal: vis(t, 3, 7), format: v => `${vn(v, 1)}%`, colors: [C.amber, C.lime], highlight: 1 });
  },
  metrics: () => [
    { label: 'Token tiết kiệm', value: '9–19×', tone: 'lime' },
    { label: 'Resume trajectory', value: '5,6× nhanh hơn', tone: 'cyan' },
    { label: 'DeepMath-103K', value: '86,6%', tone: 'amber' },
  ],
};

const chapter4: Scene = {
  title: 'Khi nào dùng Text CoT, khi nào đầu tư Latent & White-box Co-Design?',
  duration: 8,
  beats: () => [
    { at: 0, text: 'Nếu hệ thống gọi qua API đóng (không sửa được tensor KV/residual bên trong) hoặc cần con người kiểm toán từng bước lập luận: dùng Text CoT + Prompt.' },
    { at: 4, text: 'Nếu tự host model (open-weights) cho retrieval dài, simulator/game hoặc multi-agent tải lớn: Activation Contexts & PLAR cắt 10× chi phí token.' },
  ],
  formula: 'API đóng → Text CoT  |  Self-host + Verifier / Simulator → Latent Bottleneck & KV Injection',
  render(f) {
    const { t } = f;
    barChart(f, f.safe, 'Lợi thế định lượng của giao tiếp bằng Latent / KV',
      ['Tiết kiệm Token (×)', 'Tốc độ nén Resume (×)', 'Độ chính xác DeepMath (%)'],
      [14, ACTIVATION_CONTEXT_BENCH.resumeSpeedupVsText, ACTIVATION_CONTEXT_BENCH.deepMathActivationPct],
      { reveal: vis(t, 0.2, 4), format: v => vn(v, 1), colors: [C.cyan, C.amber, C.lime] },
    );
  },
  metrics: () => [
    { label: 'Đòi hỏi runtime', value: 'Ghi KV/Residual', tone: 'amber' },
    { label: 'API Black-box', value: 'Chưa hỗ trợ', tone: 'red' },
  ],
};

export function initLatentAgentLab() {
  glassLab('latent-agent', [chapter1, chapter2, chapter3, chapter4], lab => {
    lab.range('steps', v => `${v} bước`, v => { state.steps = v; });
    lab.range('latents', v => `${v} latents`, v => { state.latents = v; });
  });
}
