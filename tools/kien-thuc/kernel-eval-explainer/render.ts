import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, alpha, seg, split, vn } from '../../_shared/glass-lab/gfx';
import { barChart } from '../../_shared/glass-lab/views';
import { CANDIDATES, SHAPES, meanCoverageSol, minCoverageSol, passesProductionGate } from './model';

export const explainerKind = 'analytical-simulation';

const state = { candIdx: 3, tolExp: -3 }; // tol = 10^tolExp
const cand = () => CANDIDATES[state.candIdx]!;
const tol = () => 10 ** state.tolExp;

const chapter1: Scene = {
  title: 'Vì sao con số "3,9× Speedup" thường là cái bẫy trong Production?',
  duration: 10,
  idle: false,
  beats: () => [
    { at: 0, text: 'Hầu hết benchmark sinh kernel Triton/CUDA/PTX bằng LLM chỉ đo một số duy nhất: Speedup so với PyTorch baseline.' },
    { at: 3.5, text: 'Bẫy #1: Baseline PyTorch eager vốn chậm sẵn (chỉ dùng ~24% phần cứng), nên đạt "3×" vẫn có thể thua xa giới hạn phần cứng thật!' },
    { at: 7, text: 'Bẫy #2 & #3: Một kernel khoe 3,9× có thể lén cắt bớt độ chính xác FP32 (sai số ngầm 0,085 ở input biên), hoặc chỉ được tune cứng cho đúng 1 kích thước batch/seq.' },
  ],
  formula: () => `${cand().name}: Speedup = ×${vn(cand().naiveSpeedup, 1)}  |  Production Gate = ${passesProductionGate(cand(), tol()) ? 'PASS ✓' : 'REJECT ✗'}`,
  render(f) {
    const { t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1, 1], narrow);
    barChart(
      f,
      left,
      'Thước đo cũ: Speedup so với Eager PyTorch (dễ đánh lừa)',
      CANDIDATES.map(c => c.id),
      CANDIDATES.map(c => c.naiveSpeedup),
      {
        max: 4.5,
        highlight: state.candIdx,
        reveal: seg(t, 0.3, 4),
        format: v => `×${vn(v, 1)}`,
        colors: CANDIDATES.map((c, i) => (i === state.candIdx ? C.amber : c.naiveSpeedup > 3 ? C.violet : C.muted)),
      },
    );
    barChart(
      f,
      right,
      'Thực tế Production: % Speed-of-Light tối thiểu trên 6 shape',
      CANDIDATES.map(c => c.id),
      CANDIDATES.map(c => (c.maxAbsErrEdge <= tol() ? minCoverageSol(c) : 0)),
      {
        max: 100,
        highlight: state.candIdx,
        reveal: seg(t, 3.5, 7.5),
        format: v => (v === 0 ? 'FAIL' : `${vn(v, 0)}%`),
        colors: CANDIDATES.map((c, i) => (c.maxAbsErrEdge > tol() ? C.red : i === state.candIdx ? C.lime : C.cyan)),
      },
    );
  },
  metrics: () => {
    const c = cand(), ok = passesProductionGate(c, tol());
    return [
      { label: 'Speedup cũ', value: `×${vn(c.naiveSpeedup, 1)}`, tone: 'violet' },
      { label: 'Min SOL (6 shape)', value: `${minCoverageSol(c)}%`, tone: minCoverageSol(c) >= 65 ? 'lime' : 'red' },
      { label: 'Cổng Production', value: ok ? 'PASS' : 'REJECT', tone: ok ? 'lime' : 'red' },
    ];
  },
};

const chapter2: Scene = {
  title: 'Objective 1 · Capability: Đo bằng % Speed-of-Light phần cứng thật',
  duration: 10,
  idle: false,
  beats: () => [
    { at: 0, text: 'Thay vì so với một baseline PyTorch bấp bênh, Auto-KForge đo tỷ lệ % Speed-of-Light (% SOL): kernel đang tận dụng bao nhiêu % băng thông HBM hoặc đỉnh Tensor Core của GPU đích.' },
    { at: 3.5, text: 'Ví dụ một kernel RMSNorm / Softmax là memory-bound: Speed-of-Light = tổng byte đọc+ghi ÷ băng thông HBM (ví dụ 3,35 TB/s trên H100).' },
    { at: 7, text: `Đích % SOL chuẩn hóa trên phần cứng thật giúp agent biết ngay: 24% SOL (baseline) còn cực nhiều dư địa tối ưu, còn 84% SOL (Auto-KForge) đã tiệm cận giới hạn vật lý!` },
  ],
  formula: '% Speed-of-Light = (Thời gian lý tưởng vật lý / Thời gian đo thực trên GPU) × 100%',
  render(f) {
    const { t } = f;
    barChart(
      f,
      f.safe,
      'Capability: % Speed-of-Light trung bình trên 6 shape sản xuất',
      CANDIDATES.map(c => c.name),
      CANDIDATES.map(c => meanCoverageSol(c)),
      {
        max: 100,
        highlight: state.candIdx,
        reveal: seg(t, 0.3, 5.5),
        format: v => `${vn(v, 1)}% SOL`,
        colors: CANDIDATES.map((c, i) => (i === state.candIdx ? C.amber : meanCoverageSol(c) >= 75 ? C.lime : meanCoverageSol(c) >= 40 ? C.cyan : C.red)),
      },
    );
  },
  metrics: () => [
    { label: 'Đỉnh SOL', value: `${cand().solPct}%`, tone: 'amber' },
    { label: 'TB 6 shape', value: `${meanCoverageSol(cand())}%`, tone: meanCoverageSol(cand()) >= 75 ? 'lime' : 'red' },
  ],
};

const chapter3: Scene = {
  title: 'Objective 2 · Correctness: Production Contract vượt ngoài unit test mẫu',
  duration: 10,
  idle: false,
  beats: () => [
    { at: 0, text: 'Nhiều kernel do LLM sinh vượt qua unit test ngẫu nhiên `torch.randn` (giá trị nhỏ quanh 0), nhưng vỡ trận trên dữ liệu thật có outlier lớn, padding 0 hoặc tensor không liên tục (non-contiguous).' },
    { at: 3.5, text: `Với ngưỡng dung sai hiện tại (tol = ${tol().toExponential(0)}), kernel "${cand().name}" có sai số biên max|err| = ${cand().maxAbsErrEdge}.` },
    { at: 7, text: 'Production Contract yêu cầu kiểm tra toàn bộ miền giá trị biên, thứ tự làm tròn FP32 accumulator, masking, và không rò rỉ bộ nhớ GPU trước khi chấp nhận kernel.' },
  ],
  formula: () => `Production Contract: max|y_kernel − y_ref| ≤ ${tol().toExponential(0)}  |  Hiện tại: ${cand().maxAbsErrEdge} (${cand().maxAbsErrEdge <= tol() ? 'ĐẠT ✓' : 'VI PHẠM ✗'})`,
  render(f) {
    const { g, t } = f;
    g.panel(f.safe.x, f.safe.y, f.safe.w, f.safe.h, `Sai số số học tối đa trên input biên (thang log₁₀, đường đỏ = ngưỡng ${tol().toExponential(0)})`, C.cyan);
    const padX = 28, topY = f.safe.y + 58, rowH = (f.safe.h - 104) / CANDIDATES.length;
    const minLog = -4.5, maxLog = -0.5;
    const xOf = (val: number) => f.safe.x + 210 + ((Math.max(minLog, Math.min(maxLog, Math.log10(val))) - minLog) / (maxLog - minLog)) * (f.safe.w - 240 - padX);
    const tolX = xOf(tol());
    g.line([[tolX, topY - 12], [tolX, f.safe.y + f.safe.h - 32]], C.red, { width: 2, dash: [5, 4] });
    g.text(`Ngưỡng ${tol().toExponential(0)}`, tolX, topY - 20, { size: 11, color: C.red, align: 'center', weight: 650 });
    const rev = seg(t, 0.3, 4.5);
    CANDIDATES.forEach((c, i) => {
      const y = topY + i * rowH + rowH * 0.45;
      const fail = c.maxAbsErrEdge > tol();
      const col = fail ? C.red : i === state.candIdx ? C.amber : C.lime;
      g.text(c.name, f.safe.x + 18, y, { size: 11.5, color: i === state.candIdx ? C.amber : C.ink, weight: i === state.candIdx ? 700 : 500 });
      const xEnd = f.safe.x + 210 + (xOf(c.maxAbsErrEdge) - (f.safe.x + 210)) * rev;
      g.ctx.fillStyle = alpha(col, 0.78);
      g.ctx.fillRect(f.safe.x + 210, y - 9, Math.max(4, xEnd - (f.safe.x + 210)), 18);
      g.text(`${c.maxAbsErrEdge} ${fail ? '✗' : '✓'}`, xEnd + 8, y, { size: 11, color: col, mono: true });
    });
  },
  metrics: () => {
    const ok = cand().maxAbsErrEdge <= tol();
    return [
      { label: 'Sai số biên', value: String(cand().maxAbsErrEdge), tone: ok ? 'lime' : 'red' },
      { label: 'Contract', value: ok ? 'ĐẠT' : 'LỖI', tone: ok ? 'lime' : 'red' },
    ];
  },
};

const chapter4: Scene = {
  title: 'Objective 3 · Coverage: Đừng overfit vào đúng 1 shape!',
  duration: 10,
  idle: false,
  beats: () => [
    { at: 0, text: 'Traffic LLM thật biến động liên tục: lúc batch=1 ngữ cảnh 4K (prefill dài), lúc batch=64 ngữ cảnh 512 (decode đông người).' },
    { at: 3.5, text: 'So sánh thanh của "Overfit 1-Shape" (82% SOL ở B16·S2K nhưng rớt thảm xuống 16–24% ở 5 shape còn lại) với "Auto-KForge Production" (ổn định 72–86% SOL trên cả 6 shape).' },
    { at: 7, text: `Nhận xét cho "${cand().name}": ${cand().reason}` },
  ],
  formula: () => `${cand().name}: Min = ${minCoverageSol(cand())}% SOL · Mean = ${meanCoverageSol(cand())}% SOL trên 6 shape`,
  render(f) {
    const { t } = f;
    const c = cand();
    barChart(
      f,
      f.safe,
      `Độ phủ hiệu năng (% Speed-of-Light) trên 6 tensor shape — ${c.name}`,
      [...SHAPES],
      [...c.shapeSol],
      {
        max: 100,
        reveal: seg(t, 0.3, 5),
        format: v => `${vn(v, 0)}%`,
        colors: c.shapeSol.map(v => (v >= 70 ? C.lime : v >= 45 ? C.amber : C.red)),
      },
    );
  },
  metrics: () => [
    { label: 'Min Shape SOL', value: `${minCoverageSol(cand())}%`, tone: minCoverageSol(cand()) >= 65 ? 'lime' : 'red' },
    { label: 'Mean Shape SOL', value: `${meanCoverageSol(cand())}%`, tone: 'cyan' },
    { label: 'Chấp nhận?', value: passesProductionGate(cand(), tol()) ? 'ACCEPT' : 'REJECT', tone: passesProductionGate(cand(), tol()) ? 'lime' : 'red' },
  ],
};

export const initKernelEvalLab = () => glassLab('kernel-eval', [chapter1, chapter2, chapter3, chapter4], lab => {
  lab.on('[data-cand]', 'click', el => {
    state.candIdx = Number(el.dataset.cand);
    document.querySelectorAll<HTMLElement>('[data-cand]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    lab.invalidate();
  });
  lab.range('tol', v => `1e${v}`, v => { state.tolExp = v; });
});
