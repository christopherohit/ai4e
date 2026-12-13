import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, seg, split, vn } from '../../_shared/glass-lab/gfx';
import {
  OUTLIER_AND_QUANT,
  TOKENS,
  attentionSinkProfile,
  computeDiffHeatmaps,
  keyRetrievalCurve,
  lambdaInitForLayer,
} from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.68 + 0.32 * seg(t, a, b);
const fast = (t: number, d = 0.8) => 0.85 + 0.15 * seg(t, 0, d);

const state = {
  lambda: 0.78,
  noise: 0.75,
  layer: 16,
  needles: 4 as 1 | 4 | 6,
};

const chapter1: Scene = {
  title: 'Khử nhiễu Attention bằng Phép trừ Hai Softmax (Differential Attention)',
  duration: 10,
  idle: false,
  beats: () => {
    const h = computeDiffHeatmaps(state.lambda, state.noise);
    return [
      { at: 0, text: `Attention chuẩn chỉ có một softmax duy nhất nên bị ép chia trọng số dương cho mọi token: ở câu truy vấn "chót?", ${vn(h.noiseMassPctStd, 1)}% khối lượng bị rò sang <bos> và các từ đệm không liên quan.` },
      { at: 3.4, text: `Differential Attention tính hai bản đồ softmax song song rồi lấy hiệu A₁ − λ·A₂ (giống tai nghe chống ồn chủ động ANC): nhiễu nền chung xuất hiện ở cả hai bản đồ tự triệt tiêu lẫn nhau!` },
      { at: 6.8, text: `Tại λ = ${vn(state.lambda, 2)}, tỷ lệ tín hiệu / nhiễu (SNR) trên cặp đáp án ("mã", "A74") vọt từ ${vn(h.signalToNoiseStd, 2)}× lên ${vn(h.signalToNoiseDiff, 2)}×. Kéo λ > 1,0 để xem hiện tượng trừ lố (âm mạnh)!` },
    ];
  },
  formula: () => {
    const h = computeDiffHeatmaps(state.lambda, state.noise);
    return `DiffAttn = (softmax(Q₁K₁ᵀ/√d) − ${vn(state.lambda, 2)}·softmax(Q₂K₂ᵀ/√d))·V  |  SNR: ${vn(h.signalToNoiseStd, 2)}× → ${vn(h.signalToNoiseDiff, 2)}×`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const h = computeDiffHeatmaps(state.lambda, state.noise);
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1, 1], narrow);
    const rev = fast(t, 0.85);

    const drawMatrix = (
      rect: { x: number; y: number; w: number; h: number },
      title: string,
      mat: number[][],
      accent: string,
      isDiff: boolean,
    ) => {
      g.panel(rect.x, rect.y, rect.w, rect.h, title, accent);
      const n = TOKENS.length;
      const padL = 56, padT = 46, padR = 16, padB = 34;
      const size = Math.min(rect.w - padL - padR, rect.h - padT - padB);
      const ox = rect.x + padL + (rect.w - padL - padR - size) / 2;
      const oy = rect.y + padT + (rect.h - padT - padB - size) / 2;
      const cell = size / n;

      // Highlight key answer columns 3 ("mã") and 4 ("A74")
      g.ctx.strokeStyle = alpha(C.lime, 0.45);
      g.ctx.lineWidth = 1.2;
      g.ctx.setLineDash([3, 3]);
      g.ctx.strokeRect(ox + 3 * cell, oy, 2 * cell, size);
      g.ctx.setLineDash([]);

      for (let i = 0; i < n; i++) {
        g.text(TOKENS[i]!, ox - 6, oy + (i + 0.5) * cell, { size: 9.8, color: i === n - 1 ? C.amber : C.muted, align: 'right', weight: i === n - 1 ? 700 : 500, mono: i === 0 });
        g.text(TOKENS[i]!, ox + (i + 0.5) * cell, oy + size + 12, { size: 9.2, color: i === 3 || i === 4 ? C.lime : i === 0 ? C.red : C.muted, align: 'center', weight: i === 3 || i === 4 ? 700 : 500, mono: i === 0 });

        for (let j = 0; j < n; j++) {
          const cx = ox + j * cell + 1;
          const cy = oy + i * cell + 1;
          const cw = Math.max(4, cell - 2);
          if (j > i) {
            g.ctx.fillStyle = 'rgba(255,255,255,0.02)';
            g.ctx.fillRect(cx, cy, cw, cw);
            continue;
          }
          const v = mat[i]![j]! * rev;
          if (!isDiff) {
            const intensity = Math.min(1, v * 1.9);
            const col = j === 0 ? C.red : (j === 3 || j === 4 ? C.cyan : C.amber);
            g.ctx.fillStyle = alpha(col, 0.08 + 0.86 * intensity);
          } else if (v >= 0) {
            const intensity = Math.min(1, v * 2.1);
            const col = (j === 3 || j === 4) ? C.lime : C.cyan;
            g.ctx.fillStyle = alpha(col, 0.05 + 0.9 * intensity);
          } else {
            const neg = Math.min(1, Math.abs(v) * 2.4);
            g.ctx.fillStyle = alpha(C.magenta, 0.1 + 0.78 * neg);
          }
          g.ctx.fillRect(cx, cy, cw, cw);

          if (i === n - 1 && cell >= 24) {
            g.text(vn(mat[i]![j]!, 2), cx + cw / 2, cy + cw / 2, { size: 8.6, color: C.white, align: 'center', weight: 650, mono: true });
          }
        }
      }
      g.text(isDiff ? 'Xanh lá = tín hiệu giữ lại · Hồng = trừ âm' : 'Đỏ = Attention Sink <bos> · Cam = nhiễu từ đệm', rect.x + rect.w / 2, rect.y + rect.h - 10, { size: 9.5, color: C.muted, align: 'center' });
    };

    drawMatrix(left, '1. Softmax Attention chuẩn (A₁ — rò nhiễu nền)', h.stdMap, C.amber, false);
    drawMatrix(right, `2. Differential Attention (A₁ − ${vn(state.lambda, 2)}·A₂)`, h.diffMap, C.lime, true);
  },
  metrics: () => {
    const h = computeDiffHeatmaps(state.lambda, state.noise);
    return [
      { label: 'Nhiễu Std', value: `${vn(h.noiseMassPctStd, 1)}%`, tone: 'amber' },
      { label: 'Nhiễu Diff', value: `${vn(h.noiseMassPctDiff, 1)}%`, tone: 'lime' },
      { label: 'SNR Diff / Std', value: `${vn(h.signalToNoiseDiff, 2)}× vs ${vn(h.signalToNoiseStd, 2)}×`, tone: 'cyan' },
    ];
  },
};

const chapter2: Scene = {
  title: 'Attention Sink (<bos>) & Lịch khởi tạo λ_init(l) theo chiều sâu lớp',
  duration: 10,
  idle: false,
  beats: () => {
    const prof = attentionSinkProfile(state.layer);
    const lam = lambdaInitForLayer(state.layer);
    return [
      { at: 0, text: 'Tại sao Transformer chuẩn luôn đổ 45–68% trọng số vào token đầu tiên <bos>? Vì ràng buộc tổng xác suất softmax bằng 1 buộc mọi head "nhàn rỗi" phải tìm một thùng rác chung để gửi khối lượng thừa (StreamingLLM, arXiv:2309.17453).' },
      { at: 3.4, text: `Tại lớp l = ${state.layer}, Attention chuẩn lãng phí ${vn(prof.stdSinkPct, 1)}% vào <bos> và chỉ dành ${vn(prof.stdTargetPct, 1)}% cho các token khóa. Differential Attention (λ_init = ${vn(lam, 3)}) triệt tiêu phần đổ dồn chung đó, nâng tỷ trọng tín hiệu khóa lên ${vn(prof.diffTargetPct, 1)}%!` },
      { at: 6.8, text: 'Công thức khởi tạo λ_init(l) = 0,8 − 0,6·exp(−0,3·(l − 1)) bắt đầu dịu nhẹ ở lớp nông (0,20 tại l=1) rồi tăng dần lên ~0,80 ở lớp sâu — đúng nơi nhiễu nền và attention sink tích tụ mạnh nhất.' },
    ];
  },
  formula: () => `λ_init(l = ${state.layer}) = 0,8 − 0,6 · exp(−0,3 · (${state.layer} − 1)) = ${vn(lambdaInitForLayer(state.layer), 3)}   |   <bos> Sink: ${vn(attentionSinkProfile(state.layer).stdSinkPct, 1)}% → ${vn(attentionSinkProfile(state.layer).diffSinkPct, 1)}%`,
  render(f) {
    const { g, t, narrow } = f;
    const prof = attentionSinkProfile(state.layer);
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.3, 1], narrow);
    const rev = fast(t, 0.85);

    // Left: Token-by-token probability bar comparison (Standard vs Diff)
    g.panel(left.x, left.y, left.w, left.h, `Phân bổ trọng số Attention tại lớp l = ${state.layer} (16 tokens)`, C.red);
    const plotL = new Plot(g, left, [-0.5, 15.5], [0, 75], { l: 44, r: 14, t: 46, b: 36 });
    plotL.axes({
      xTicks: [0, 3, 6, 9, 12, 15],
      yTicks: [0, 25, 50, 75],
      fx: v => v === 0 ? '<bos>' : `t${v}`,
      fy: v => `${v}%`,
      xLabel: 'Vị trí token trong ngữ cảnh',
    });

    const slotW = plotL.box.w / 16;
    const bw = Math.max(4, slotW * 0.38);
    prof.tokens.forEach((tk, i) => {
      const cx = plotL.px(i);
      const y0 = plotL.py(0);
      const yStd = plotL.py(tk.stdMass * rev);
      const yDiff = plotL.py(tk.diffMass * rev);

      const stdCol = tk.role === 'sink' ? C.red : tk.role === 'target' ? C.amber : alpha(C.muted, 0.8);
      const diffCol = tk.role === 'target' ? C.lime : C.cyan;

      g.ctx.fillStyle = alpha(stdCol, 0.85);
      g.ctx.fillRect(cx - bw - 1, yStd, bw, Math.max(1.5, y0 - yStd));

      g.ctx.fillStyle = alpha(diffCol, 0.9);
      g.ctx.fillRect(cx + 1, yDiff, bw, Math.max(1.5, y0 - yDiff));

      if (tk.role === 'target') {
        g.text('★', cx, Math.min(yStd, yDiff) - 10, { size: 10, color: C.lime, align: 'center' });
      }
    });
    g.text('■ Std: đổ dồn <bos> sink', plotL.px(2.5), plotL.py(68), { size: 10, color: C.red, weight: 650 });
    g.text('■ Diff: tập trung vào Key (★)', plotL.px(2.5), plotL.py(58), { size: 10, color: C.lime, weight: 650 });

    // Right: Exponential layer schedule lambda_init(l) across layers 1..32
    g.panel(right.x, right.y, right.w, right.h, 'Lịch khởi tạo λ_init(l) theo độ sâu lớp (1 → 32)', C.violet);
    const plotR = new Plot(g, right, [1, 32], [0.1, 0.9], { l: 46, r: 16, t: 46, b: 36 });
    plotR.axes({
      xTicks: [1, 8, 16, 24, 32],
      yTicks: [0.2, 0.4, 0.6, 0.8],
      fx: v => `L${v}`,
      fy: v => vn(v, 1),
      xLabel: 'Chỉ số lớp Transformer (l)',
    });
    plotR.line([[1, 0.8], [32, 0.8]], alpha(C.amber, 0.45), { width: 1.2, dash: [4, 3] });
    g.text('Tiệm cận 0,80', plotR.px(31), plotR.py(0.8) - 10, { size: 9.8, color: C.amber, align: 'right' });

    const pts = Array.from({ length: 32 }, (_, idx) => [idx + 1, lambdaInitForLayer(idx + 1)] as const);
    plotR.line(pts, C.violet, { width: 2.8, glow: 8, alpha: rev });

    const curLam = lambdaInitForLayer(state.layer);
    g.line([[plotR.px(state.layer), plotR.box.y], [plotR.px(state.layer), plotR.box.y + plotR.box.h]], alpha(C.white, 0.35), { width: 1.2, dash: [3, 3] });
    g.circle(plotR.px(state.layer), plotR.py(curLam), 6.5, C.lime, { glow: 14 });
    g.tag(`L${state.layer}: ${vn(curLam, 3)}`, Math.min(plotR.box.x + plotR.box.w - 44, plotR.px(state.layer) + 8), Math.max(plotR.box.y + 16, plotR.py(curLam) - 18), C.lime);
  },
  metrics: () => {
    const prof = attentionSinkProfile(state.layer);
    return [
      { label: 'λ_init(l)', value: vn(lambdaInitForLayer(state.layer), 3), tone: 'violet' },
      { label: '<bos> Sink (Std→Diff)', value: `${vn(prof.stdSinkPct, 0)}% → ${vn(prof.diffSinkPct, 0)}%`, tone: 'red' },
      { label: 'Khối lượng Key (★)', value: `${vn(prof.stdTargetPct, 0)}% → ${vn(prof.diffTargetPct, 0)}%`, tone: 'lime' },
    ];
  },
};

const chapter3: Scene = {
  title: 'Truy xuất Đa kim (Multi-Needle Retrieval) & Khắc phục Lost-in-the-Middle',
  duration: 10,
  idle: false,
  beats: () => {
    const pts = keyRetrievalCurve(state.needles);
    const avgStd = pts.reduce((a, b) => a + b.stdAcc, 0) / pts.length;
    const avgDiff = pts.reduce((a, b) => a + b.diffAcc, 0) / pts.length;
    return [
      { at: 0, text: 'Trong các bài kiểm tra tìm thông tin ẩn giữa tài liệu dài (Needle-in-a-Haystack), Transformer chuẩn thường rơi vào hiệu ứng "mất tích ở giữa" (Lost-in-the-Middle): chỉ đọc tốt đoạn đầu và đoạn cuối.' },
      { at: 3.4, text: `Khi tăng lên N = ${state.needles} mẩu thông tin cần truy xuất đồng thời, độ chính xác trung bình của Transformer chuẩn tụt xuống ~${vn(avgStd, 1)}% (đáy giữa tài liệu rớt mạnh) do nhiễu nền cộng dồn khắp hàng chục nghìn token.` },
      { at: 6.8, text: `Differential Transformer giữ đường truy xuất phẳng và cao (~${vn(avgDiff, 1)}%, khớp kết quả 0,85 vs 0,55 trong arXiv:2410.05258), đồng thời chỉ cần ~65% tham số hoặc token huấn luyện để đạt cùng loss.` },
    ];
  },
  formula: () => {
    const pts = keyRetrievalCurve(state.needles);
    const avgStd = pts.reduce((a, b) => a + b.stdAcc, 0) / pts.length;
    const avgDiff = pts.reduce((a, b) => a + b.diffAcc, 0) / pts.length;
    return `Multi-Needle (N=${state.needles}):  Diff Transformer ≈ ${vn(avgDiff, 1)}%  vs  Standard Transformer ≈ ${vn(avgStd, 1)}%  (+${vn(avgDiff - avgStd, 1)} điểm %)`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const pts = keyRetrievalCurve(state.needles);
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.35, 1], narrow);
    const rev = fast(t, 0.9);

    // Left: Accuracy vs Document Depth (0% -> 100%)
    g.panel(left.x, left.y, left.w, left.h, `Độ chính xác truy xuất theo độ sâu vị trí trong ngữ cảnh (N = ${state.needles} kim)`, C.cyan);
    const plot = new Plot(g, left, [0, 100], [20, 102], { l: 48, r: 16, t: 46, b: 36 });
    plot.axes({
      xTicks: [0, 25, 50, 75, 100],
      yTicks: [20, 40, 60, 80, 100],
      fx: v => `${v}%`,
      fy: v => `${v}%`,
      xLabel: 'Vị trí thông tin cần tìm trong tài liệu (0% đầu → 100% cuối)',
    });

    // Shaded "Lost-in-the-Middle" zone (30%..70%)
    g.ctx.fillStyle = alpha(C.red, 0.07);
    g.ctx.fillRect(plot.px(30), plot.box.y, plot.px(70) - plot.px(30), plot.box.h);
    g.text('Vùng Lost-in-the-Middle', plot.px(50), plot.box.y + 14, { size: 10, color: C.red, align: 'center', weight: 650 });

    const nShow = Math.max(2, Math.round(pts.length * rev));
    const shown = pts.slice(0, nShow);
    plot.line(shown.map(p => [p.depthPct, p.stdAcc] as const), C.amber, { width: 2.5, dash: [5, 3] });
    plot.line(shown.map(p => [p.depthPct, p.diffAcc] as const), C.lime, { width: 3.0, glow: 10 });

    shown.forEach(p => {
      g.circle(plot.px(p.depthPct), plot.py(p.stdAcc), 3.8, C.amber);
      g.circle(plot.px(p.depthPct), plot.py(p.diffAcc), 4.2, C.lime, { glow: 6 });
    });

    // Annotate midpoint gap at depth=50%
    const mid = pts[5]!;
    g.arrow(plot.px(50), plot.py(mid.stdAcc) - 4, plot.px(50), plot.py(mid.diffAcc) + 4, C.cyan, { width: 1.6, head: 7 });
    g.tag(`+${vn(mid.diffAcc - mid.stdAcc, 1)}% tại giữa`, plot.px(50), plot.py((mid.stdAcc + mid.diffAcc) / 2), C.cyan);

    g.text('── Differential Transformer', plot.px(4), plot.py(34), { size: 10.5, color: C.lime, weight: 650 });
    g.text('- - Standard Transformer', plot.px(4), plot.py(25), { size: 10.5, color: C.amber });

    // Right: Efficiency & Scaling summary cards from arXiv:2410.05258
    g.panel(right.x, right.y, right.w, right.h, 'Hiệu quả mở rộng quy mô (arXiv:2410.05258)', C.lime);
    const items = [
      { title: 'Ngân sách tham số / token', val: '65%', desc: 'Diff 6,8B khớp loss của Standard 11B', col: C.lime },
      { title: 'Multi-Needle Retrieval', val: '0,85 vs 0,55', desc: 'Cải thiện mạnh nhất ở vùng giữa 64K', col: C.cyan },
      { title: 'Giảm nhạy cảm thứ tự ví dụ', val: 'In-Context', desc: 'Ổn định hơn rõ khi xáo trộn few-shot', col: C.violet },
    ];
    const pad = 14;
    const ch = Math.max(54, (right.h - 74) / 3);
    items.forEach((it, i) => {
      const cy = right.y + 44 + i * (ch + 8);
      const a = vis(t, i * 1.1, i * 1.1 + 1.5);
      g.ctx.fillStyle = alpha(it.col, 0.12 * a);
      g.ctx.strokeStyle = alpha(it.col, 0.72 * a);
      g.ctx.beginPath(); g.ctx.roundRect(right.x + pad, cy, right.w - pad * 2, ch, 9); g.ctx.fill(); g.ctx.stroke();
      g.text(it.title, right.x + pad + 12, cy + ch * 0.28, { size: 10.5, color: C.muted, alpha: a });
      g.text(it.val, right.x + pad + 12, cy + ch * 0.65, { size: 15, color: it.col, weight: 700, mono: true, alpha: a });
      g.text(it.desc, right.x + right.w - pad - 10, cy + ch * 0.72, { size: 9.5, color: C.ink, align: 'right', alpha: a });
    });
  },
  metrics: () => {
    const pts = keyRetrievalCurve(state.needles);
    const avgStd = pts.reduce((a, b) => a + b.stdAcc, 0) / pts.length;
    const avgDiff = pts.reduce((a, b) => a + b.diffAcc, 0) / pts.length;
    return [
      { label: 'TB Diff Attn', value: `${vn(avgDiff, 1)}%`, tone: 'lime' },
      { label: 'TB Std Attn', value: `${vn(avgStd, 1)}%`, tone: 'amber' },
      { label: 'Tiết kiệm Scale', value: '65% tham số', tone: 'cyan' },
    ];
  },
};

const chapter4: Scene = {
  title: 'Kiềm chế Activation Outliers & Sức bền Lượng tử hóa 4-bit / 6-bit',
  duration: 10,
  idle: false,
  beats: () => [
    { at: 0, text: 'Một hệ quả bất ngờ nhưng cực kỳ giá trị cho triển khai production: các đỉnh activation outlier khổng lồ trong Transformer chuẩn vốn liên hệ mật thiết với cơ chế attention sink.' },
    { at: 3.4, text: 'Vì Differential Attention loại bỏ phần nhiễu nền tích tụ và chuẩn hóa riêng từng head (GroupNorm/RMSNorm), biên độ các kênh outlier lớn nhất giảm đi khoảng 6 lần — không còn các cột giá trị vọt lên >140.' },
    { at: 6.8, text: 'Nhờ phổ kích hoạt phẳng hơn hẳn, Differential Transformer lượng tử hóa xuống 4-bit vẫn giữ độ chính xác ngang ngửa Transformer chuẩn ở 6-bit và vượt Transformer chuẩn 4-bit xấp xỉ +25 điểm phần trăm!' },
  ],
  formula: () => 'Top-1 Activation Outlier: ~148 (Standard) → ~24 (Diff)   |   Lượng tử hóa: Diff 4-bit (68,5%) ≈ Standard 6-bit (68,4%) ≫ Standard 4-bit (43,2%)',
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.15, 1], narrow);
    const rev = fast(t, 0.9);

    // Left: Top-12 activation outlier magnitudes (Standard vs Diff)
    g.panel(left.x, left.y, left.w, left.h, 'Top-12 kênh Activation Outlier lớn nhất (Standard vs Diff)', C.magenta);
    const plotL = new Plot(g, left, [0.4, 12.6], [0, 165], { l: 46, r: 14, t: 46, b: 36 });
    plotL.axes({
      xTicks: [1, 4, 8, 12],
      yTicks: [0, 50, 100, 150],
      fx: v => `#${v}`,
      fy: v => `${v}`,
      xLabel: 'Xếp hạng kênh activation lớn nhất',
    });
    const slotW = plotL.box.w / 12;
    const bw = Math.max(4, slotW * 0.36);
    OUTLIER_AND_QUANT.stdOutliers.forEach((sv, idx) => {
      const dv = OUTLIER_AND_QUANT.diffOutliers[idx]!;
      const cx = plotL.px(idx + 1);
      const y0 = plotL.py(0);
      const ys = plotL.py(sv * rev);
      const yd = plotL.py(dv * rev);
      g.ctx.fillStyle = alpha(C.magenta, 0.85);
      g.ctx.fillRect(cx - bw - 1, ys, bw, Math.max(2, y0 - ys));
      g.ctx.fillStyle = alpha(C.lime, 0.9);
      g.ctx.fillRect(cx + 1, yd, bw, Math.max(2, y0 - yd));
    });
    g.text('■ Standard Transformer (đỉnh ~148)', plotL.px(4.2), plotL.py(148), { size: 10.5, color: C.magenta, weight: 650 });
    g.text('■ Differential Transformer (đỉnh ~24)', plotL.px(4.2), plotL.py(132), { size: 10.5, color: C.lime, weight: 650 });

    // Right: Zero-shot accuracy degradation across 16-bit -> 8-bit -> 6-bit -> 4-bit
    g.panel(right.x, right.y, right.w, right.h, 'Độ chính xác Zero-Shot khi nén lượng tử hóa (16b → 4b)', C.lime);
    const plotR = new Plot(g, right, [-0.3, 3.3], [35, 78], { l: 46, r: 16, t: 46, b: 36 });
    plotR.axes({
      xTicks: [0, 1, 2, 3],
      yTicks: [40, 50, 60, 70],
      fx: v => OUTLIER_AND_QUANT.bitLabels[v] ?? '',
      fy: v => `${v}%`,
      xLabel: 'Độ rộng bit lượng tử hóa kích hoạt (Absmax)',
    });

    const stdPts = OUTLIER_AND_QUANT.stdQuantAcc.map((v, i) => [i, v] as const);
    const diffPts = OUTLIER_AND_QUANT.diffQuantAcc.map((v, i) => [i, v] as const);
    plotR.line(stdPts, C.amber, { width: 2.5, dash: [5, 3], alpha: rev });
    plotR.line(diffPts, C.lime, { width: 3.0, glow: 10, alpha: rev });

    stdPts.forEach(([x, y]) => g.circle(plotR.px(x), plotR.py(y), 4.5, C.amber));
    diffPts.forEach(([x, y]) => g.circle(plotR.px(x), plotR.py(y), 5, C.lime, { glow: 8 }));

    // Highlight 4-bit Diff vs 4-bit Std gap (+25%)
    g.arrow(plotR.px(3), plotR.py(44.5), plotR.px(3), plotR.py(67.2), C.cyan, { width: 1.8, head: 7 });
    g.tag('+25,3% @ 4-bit', plotR.px(2.42), plotR.py(55.5), C.cyan);
    // Horizontal parity dashed line between 6-bit Std (68.4%) and 4-bit Diff (68.5%)
    plotR.line([[2, 68.4], [3, 68.5]], alpha(C.white, 0.55), { width: 1.3, dash: [3, 3] });
    g.text('4-bit Diff ≈ 6-bit Std', plotR.px(2.5), plotR.py(73.8), { size: 10, color: C.lime, align: 'center', weight: 650 });
  },
  metrics: () => [
    { label: 'Đỉnh Outlier', value: '148 → 24 (~6×)', tone: 'magenta' },
    { label: 'Diff @ 4-bit', value: '68,5% (≈ Std 6b)', tone: 'lime' },
    { label: 'Chênh lệch 4-bit', value: '+25,3% vs Std', tone: 'cyan' },
  ],
};

export const initDiffAttentionLab = () => glassLab('diff-attention', [chapter1, chapter2, chapter3, chapter4], lab => {
  lab.range('lambda', v => `λ = ${vn(v, 2)}`, v => { state.lambda = v; });
  lab.range('noise', v => `${Math.round(v * 100)}%`, v => { state.noise = v; });
  lab.range('layer', v => `Lớp ${v} / 32`, v => { state.layer = v; });
  lab.on('[data-needles]', 'click', el => {
    state.needles = Number(el.dataset.needles) as 1 | 4 | 6;
    lab.root.querySelectorAll<HTMLElement>('[data-needles]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    lab.invalidate();
  });
});
