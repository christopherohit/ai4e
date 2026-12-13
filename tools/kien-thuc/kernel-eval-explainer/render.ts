import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, seg, split, vn } from '../../_shared/glass-lab/gfx';
import { barChart } from '../../_shared/glass-lab/views';
import { CANDIDATES, H100_ROOFLINE, SHAPES, meanCoverageSol, minCoverageSol, passesProductionGate, rooflineCeilingTflops } from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.58 + 0.42 * seg(t, a, b);
const fast = (t: number, d = 0.8) => 0.84 + 0.16 * seg(t, 0, d);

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
        reveal: fast(t, 0.9),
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
        reveal: fast(t, 1.1),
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
  title: 'Objective 1 · Capability: Đường Roofline NVIDIA H100 & % Speed-of-Light',
  duration: 11,
  idle: false,
  beats: () => [
    { at: 0, text: `Thay vì so với baseline PyTorch bấp bênh (bài báo chỉ ra kernel khoe 4,6× speedup nhưng chỉ đạt 4% SOL!), Auto-KForge đo theo trần vật lý H100 SXM5: HBM3 3,35 TB/s & FP16 989 TFLOP/s.` },
    { at: 3.8, text: `Điểm gãy (Ridge Point) của H100 nằm ở I* = 989 / 3,35 ≈ ${vn(H100_ROOFLINE.ridgePoint, 1)} FLOPs/byte: bên trái là Memory-Bound (LLM decode, RMSNorm), bên phải là Compute-Bound (GEMM prefill).` },
    { at: 7.4, text: `Nhìn lên biểu đồ Roofline log-log: Eager Baseline nằm tít dưới đáy (~24% trần), còn "${cand().name}" đạt đỉnh ${cand().solPct}% SOL (TB ${meanCoverageSol(cand())}% trên 6 shape)!` },
  ],
  formula: () => `H100 SXM5 Roofline: min(3,35 TB/s × I, 989 TFLOP/s)  |  Ridge I* ≈ 295,2 FLOPs/byte  |  ${cand().name}: ${cand().solPct}% SOL`,
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.3, 1], narrow);

    // Left: Log-Log NVIDIA H100 SXM5 Hardware Roofline Plot
    g.panel(left.x, left.y, left.w, left.h, 'NVIDIA H100 SXM5 Roofline (Log₁₀ TFLOP/s vs FLOPs/byte)', C.cyan);
    const plot = new Plot(g, left, [0, 3.2], [0.5, 3.2], { l: 48, r: 16, t: 44, b: 36 });
    plot.axes({
      xTicks: [0, 1, 2, 3],
      yTicks: [1, 2, 3],
      fx: v => `${10 ** v}`,
      fy: v => `${10 ** v}`,
      xLabel: 'Cường độ tính toán (FLOPs/byte)',
      yLabel: 'TFLOP/s',
    });
    const rev = fast(t, 1.0);
    const ridgeLogX = Math.log10(H100_ROOFLINE.ridgePoint);
    const roofPts: [number, number][] = [];
    for (let i = 0; i <= 40; i++) {
      const lx = (i / 40) * 3.15 * rev;
      const ai = 10 ** lx;
      roofPts.push([lx, Math.log10(rooflineCeilingTflops(ai))]);
    }
    plot.line(roofPts, C.cyan, { width: 2.8, glow: 10 });
    // Ridge vertical marker
    if (rev > 0.78) {
      const rx = plot.px(ridgeLogX), ry = plot.py(Math.log10(989));
      g.line([[rx, ry], [rx, plot.box.y + plot.box.h]], alpha(C.amber, 0.55), { width: 1.4, dash: [4, 4] });
      g.circle(rx, ry, 4.5, C.amber, { glow: 8 });
      g.text('Ridge 295 F/B', rx - 6, ry - 12, { size: 10, color: C.amber, align: 'right', weight: 650 });
    }
    // Plot candidate kernels at Memory-Bound workload (I = 16 FLOPs/byte, ceiling = 53.6 TFLOP/s)
    const aiSample = 16;
    const lxSample = Math.log10(aiSample);
    const ceilAt16 = rooflineCeilingTflops(aiSample);
    {
      const aPts = vis(t, 0.6, 2.4);
      // Weak baseline trap point from paper (4.6x speedup = only 4% SOL)
      const trapY = Math.log10(ceilAt16 * 0.04);
      g.circle(plot.px(lxSample - 0.25), plot.py(Math.max(0.58, trapY)), 4.5, C.red, { alpha: aPts });
      g.text('Bẫy 4,6× = 4% SOL', plot.px(lxSample - 0.16), plot.py(Math.max(0.6, trapY)), { size: 9.5, color: C.red, alpha: aPts });
      CANDIDATES.forEach((c, i) => {
        const yVal = Math.log10(Math.max(3.5, ceilAt16 * (c.solPct / 100)));
        const px = plot.px(lxSample + i * 0.14);
        const py = plot.py(yVal);
        const sel = i === state.candIdx;
        const col = sel ? C.amber : c.verdict === 'accept' ? C.lime : C.violet;
        g.circle(px, py, sel ? 6.5 : 4.5, col, { glow: sel ? 12 : 4, alpha: aPts });
        if (sel) {
          g.text(`${c.solPct}% SOL`, px + 8, py - 2, { size: 10.5, color: C.amber, weight: 700, alpha: aPts });
        }
      });
    }
    g.text('Memory-Bound (3,35 TB/s)', plot.px(0.15), plot.py(2.85), { size: 10, color: C.cyan });
    g.text('Compute-Bound (989 TF)', plot.px(3.1), plot.py(2.85), { size: 10, color: C.lime, align: 'right' });

    // Right: Mean SOL comparison bars
    barChart(
      f,
      right,
      'Capability TB trên 6 shape (% SOL)',
      CANDIDATES.map(c => c.id),
      CANDIDATES.map(c => meanCoverageSol(c)),
      {
        max: 100,
        highlight: state.candIdx,
        reveal: fast(t, 1.0),
        format: v => `${vn(v, 1)}%`,
        colors: CANDIDATES.map((c, i) => (i === state.candIdx ? C.amber : meanCoverageSol(c) >= 75 ? C.lime : meanCoverageSol(c) >= 40 ? C.cyan : C.red)),
      },
    );
  },
  metrics: () => [
    { label: 'Ridge H100', value: '295,2 F/B', tone: 'cyan' },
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
    const rev = fast(t, 0.9);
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
    const { g, t, narrow } = f;
    const c = cand();
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.15, 1], narrow);

    // Left: 2x3 Shape Coverage Heatmap (Batch × SeqLen)
    g.panel(left.x, left.y, left.w, left.h, `Bản đồ nhiệt độ phủ 6 Production Shape — ${c.name}`, C.lime);
    const cols = 3, rows = 2, gap = 10, pad = 16;
    const cw = (left.w - pad * 2 - gap * (cols - 1)) / cols;
    const ch = (left.h - 86 - gap * (rows - 1)) / rows;
    const rev = fast(t, 1.0);
    c.shapeSol.forEach((sol, idx) => {
      const col = idx % cols, row = Math.floor(idx / cols);
      const x = left.x + pad + col * (cw + gap);
      const y = left.y + 44 + row * (ch + gap);
      const a = Math.min(1, Math.max(0.15, rev * 6 - idx * 0.5));
      const colHex = sol >= 70 ? C.lime : sol >= 45 ? C.amber : C.red;
      g.ctx.fillStyle = alpha(colHex, (0.14 + (sol / 100) * 0.34) * a);
      g.ctx.strokeStyle = alpha(colHex, 0.85 * a);
      g.ctx.lineWidth = 1.5;
      g.ctx.beginPath(); g.ctx.roundRect(x, y, cw, ch, 10); g.ctx.fill(); g.ctx.stroke();
      g.text(SHAPES[idx]!, x + cw / 2, y + ch * 0.34, { size: 11, color: C.ink, align: 'center', weight: 650, mono: true, alpha: a });
      g.text(`${sol}% SOL`, x + cw / 2, y + ch * 0.66, { size: 15, color: colHex, align: 'center', weight: 700, mono: true, alpha: a });
    });
    g.text('Xanh ≥70% (Đạt) · Vàng 45–69% · Đỏ <45% (Sụp hiệu năng)', left.x + left.w / 2, left.y + left.h - 16, { size: 10, color: C.muted, align: 'center' });

    // Right: Bar profile across the 6 shapes
    barChart(
      f,
      right,
      'So sánh biên độ % SOL từng shape',
      [...SHAPES],
      [...c.shapeSol],
      {
        max: 100,
        reveal: fast(t, 1.0),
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
