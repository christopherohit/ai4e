import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, seg, split, vn } from '../../_shared/glass-lab/gfx';
import {
  MILLION_TOKEN_RECIPES,
  PROOF_PILE_PPL,
  ROPE_DEFAULTS,
  computeFrequencySpectrum,
  ropeTheta,
  ropeWavelength,
  simulateAttentionEntropy,
  yarnSqrtInvTemp,
} from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.68 + 0.32 * seg(t, a, b);
const fast = (t: number, d = 0.8) => 0.85 + 0.15 * seg(t, 0, d);

const state = {
  posM: 18,
  posN: 6,
  baseExp: 4.0, // 10^4 = 10,000 up to 10^7 = 10M
  scale: 32,
  alpha: 1,
  beta: 32,
  tempScaleOn: true,
  entropyScale: 32,
  view1M: false,
};

const currentBase = () => Math.round(10 ** state.baseExp);

const chapter1: Scene = {
  title: 'Đồng hồ Vector Xoay 2D (RoPE): Tích vô hướng chỉ phụ thuộc khoảng cách Δ = m − n',
  duration: 10,
  idle: false,
  beats: () => {
    const delta = state.posM - state.posN;
    const base = currentBase();
    return [
      { at: 0, text: 'RoPE ghép từng cặp tọa độ (x₂ᵢ, x₂ᵢ₊₁) thành một số phức trên mặt phẳng 2D rồi xoay Query ở vị trí m một góc m·θᵢ và Key ở vị trí n một góc n·θᵢ — giống 64 chiếc kim đồng hồ chạy ở các tốc độ khác nhau.' },
      { at: 3.4, text: `Tại m = ${state.posM}, n = ${state.posN} (khoảng cách Δ = ${delta}), phép xoay bảo toàn độ dài và góc kẹp giữa qₘ với kₙ chỉ phụ thuộc đúng vào Δ·θᵢ = (${delta})·θᵢ — bất biến hoàn toàn nếu dịch đồng thời cả hai token!` },
      { at: 6.8, text: `Thử kéo thanh RoPE Base b = 10^${vn(state.baseExp, 1)} (${vn(base, 0)}): nâng base (ABF) làm chậm các kim tần số thấp để chứa chuỗi dài tới 1M token mà không quay vòng đè pha (aliasing).` },
    ];
  },
  formula: () => `⟨R_m q, R_n k⟩ = Σ Re(qᵢ kᵢ* · e^{i(m−n)θᵢ})   |   Δ = m − n = ${state.posM - state.posN}   |   θᵢ = ${vn(currentBase(), 0)}^(−2i/128)`,
  render(f) {
    const { g, t, narrow } = f;
    const base = currentBase();
    const delta = state.posM - state.posN;
    const [topArea, botArea] = split(f.safe, narrow ? [1.35, 1] : [1.45, 0.82], true, 12);
    const clocks = split(topArea, [1, 1, 1], narrow, 12);
    const rev = fast(t, 0.85);

    const dialSpecs = [
      { idx: 0, title: 'Cặp i = 0 (Tần số cao · Kim giây)', role: 'Cú pháp cục bộ', col: C.cyan },
      { idx: 16, title: 'Cặp i = 16 (Tần số trung · Kim phút)', role: 'Câu & đoạn văn', col: C.amber },
      { idx: 40, title: 'Cặp i = 40 (Tần số thấp · Kim giờ)', role: 'Ngữ cảnh toàn cục', col: C.lime },
    ];

    dialSpecs.forEach((spec, k) => {
      const box = clocks[k]!;
      g.panel(box.x, box.y, box.w, box.h, spec.title, spec.col);
      const theta = ropeTheta(spec.idx, base, ROPE_DEFAULTS.headDim);
      const wave = ropeWavelength(spec.idx, base, ROPE_DEFAULTS.headDim);

      // Visual angular scaling so slow low-freq dials are clearly readable while strictly proportional to theta
      const angM = state.posM * theta;
      const angN = state.posN * theta;
      const cx = box.x + box.w / 2;
      const cy = box.y + box.h * 0.54;
      const rad = Math.max(28, Math.min(box.w * 0.3, box.h * 0.34));

      // Polar dial circle & crosshair
      g.circle(cx, cy, rad, 'rgba(255,255,255,0.03)', { stroke: alpha(spec.col, 0.35), width: 1.2 });
      g.line([[cx - rad - 6, cy], [cx + rad + 6, cy]], C.faint, { width: 1 });
      g.line([[cx, cy - rad - 6], [cx, cy + rad + 6]], C.faint, { width: 1 });

      // Relative angle arc between n*theta and m*theta
      const a0 = -angN;
      const a1 = -angM;
      g.ctx.save();
      g.ctx.beginPath();
      g.ctx.moveTo(cx, cy);
      g.ctx.arc(cx, cy, rad * 0.56, a0, a1, delta > 0);
      g.ctx.closePath();
      g.ctx.fillStyle = alpha(C.lime, 0.2 * rev);
      g.ctx.fill();
      g.ctx.restore();

      // Rotated Key vector k_n (amber) & Query vector q_m (cyan)
      const kx = cx + Math.cos(angN) * rad * 0.88 * rev;
      const ky = cy - Math.sin(angN) * rad * 0.88 * rev;
      const qx = cx + Math.cos(angM) * rad * 0.94 * rev;
      const qy = cy - Math.sin(angM) * rad * 0.94 * rev;

      g.arrow(cx, cy, kx, ky, C.amber, { width: 2.2, head: 7, glow: 6 });
      g.arrow(cx, cy, qx, qy, C.cyan, { width: 2.6, head: 8, glow: 8 });
      g.circle(cx, cy, 3.5, C.white);

      g.text(`kₙ`, kx + Math.cos(angN) * 11, ky - Math.sin(angN) * 11, { size: 10.5, color: C.amber, align: 'center', weight: 700, mono: true });
      g.text(`qₘ`, qx + Math.cos(angM) * 12, qy - Math.sin(angM) * 12, { size: 10.5, color: C.cyan, align: 'center', weight: 700, mono: true });

      const cosVal = Math.cos(delta * theta);
      const waveTxt = wave >= 1e6 ? `${vn(wave / 1e6, 1)}M` : wave >= 1000 ? `${vn(wave / 1000, 1)}K` : vn(wave, 1);
      g.text(`λ = ${waveTxt} tok · cos(Δθ) = ${vn(cosVal, 2)}`, box.x + box.w / 2, box.y + box.h - 14, { size: 9.8, color: spec.col, align: 'center', mono: true, weight: 650 });
    });

    // Bottom panel: Dot-product kernel K(Δ) = (1/64) Σ cos(Δ · θ_i) across relative distance Δ
    g.panel(botArea.x, botArea.y, botArea.w, botArea.h, `Tương quan RoPE theo khoảng cách tương đối Δ = m − n (Base b = ${vn(base, 0)})`, C.violet);
    const plot = new Plot(g, botArea, [-40, 40], [-0.35, 1.08], { l: 46, r: 16, t: 38, b: 30 });
    plot.axes({
      xTicks: [-40, -20, 0, 20, 40],
      yTicks: [0, 0.5, 1.0],
      fx: v => `Δ=${v}`,
      fy: v => vn(v, 1),
    });
    const kernel = (dVal: number) => {
      let s = 0;
      for (let i = 0; i < ROPE_DEFAULTS.pairs; i++) s += Math.cos(dVal * ropeTheta(i, base, ROPE_DEFAULTS.headDim));
      return s / ROPE_DEFAULTS.pairs;
    };
    const pts = Array.from({ length: 161 }, (_, idx) => {
      const dVal = -40 + idx * 0.5;
      return [dVal, kernel(dVal)] as const;
    });
    plot.line(pts, C.violet, { width: 2.3, glow: 7, alpha: rev });
    const clampedDelta = Math.max(-40, Math.min(40, delta));
    const curK = kernel(delta);
    g.circle(plot.px(clampedDelta), plot.py(curK), 6, C.lime, { glow: 12 });
    g.tag(`Δ=${delta} → ${vn(curK, 3)}`, Math.min(plot.box.x + plot.box.w - 58, Math.max(plot.box.x + 58, plot.px(clampedDelta))), Math.max(plot.box.y + 16, plot.py(curK) - 16), C.lime);
  },
  metrics: () => {
    const delta = state.posM - state.posN;
    const base = currentBase();
    const wMax = ropeWavelength(63, base, 128);
    return [
      { label: 'Khoảng cách Δ', value: `${delta} tokens`, tone: 'lime' },
      { label: 'RoPE Base b', value: vn(base, 0), tone: 'cyan' },
      { label: 'Bước sóng dài nhất λ₆₃', value: wMax >= 1e6 ? `${vn(wMax / 1e6, 1)}M` : `${vn(wMax / 1000, 1)}K`, tone: 'amber' },
    ];
  },
};

const chapter2: Scene = {
  title: 'Phổ Bước sóng & YaRN NTK-by-Parts: Bảo vệ Tần số cao, Nội suy Tần số thấp',
  duration: 10,
  idle: false,
  beats: () => {
    const spec = computeFrequencySpectrum(state.scale, state.alpha, state.beta);
    const nExt = spec.filter(p => p.gamma === 1).length;
    const nInt = spec.filter(p => p.gamma === 0).length;
    return [
      { at: 0, text: `Nội suy tuyến tính (Linear PI) chia đều MỌI tần số cho s = ${state.scale} — vô tình nén luôn các chiều tần số cao (kim giây), khiến mô hình mất khả năng phân biệt thứ tự từ sát nhau!` },
      { at: 3.4, text: `YaRN (arXiv:2309.00071) đo số vòng quay rᵢ = L/λᵢ trong cửa sổ gốc L=4.096 rồi chia 3 vùng bằng hai ngưỡng α = ${state.alpha} và β = ${state.beta}: ${nExt} cặp tần số cao giữ nguyên (γ=1), ${nInt} cặp tần số thấp nội suy tuyến tính (γ=0).` },
      { at: 6.8, text: `Các cặp chuyển tiếp ở giữa (${64 - nExt - nInt} cặp) được pha trộn mượt theo hàm dốc γ(rᵢ) = (rᵢ − α)/(β − α), vừa mở rộng ngữ cảnh lên ${4 * state.scale}K vừa bảo toàn hoàn toàn độ sắc nét cục bộ.` },
    ];
  },
  formula: () => `h(θᵢ) = (1 − γ(rᵢ))·(θᵢ / ${state.scale}) + γ(rᵢ)·θᵢ   |   rᵢ = 4096 / λᵢ   |   α = ${state.alpha}, β = ${state.beta}  (Mục tiêu ${4 * state.scale}K)`,
  render(f) {
    const { g, t, narrow } = f;
    const spec = computeFrequencySpectrum(state.scale, state.alpha, state.beta);
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.3, 1], narrow);
    const rev = fast(t, 0.9);

    // Left: Log10 effective wavelength across 64 rotary pairs
    g.panel(left.x, left.y, left.w, left.h, `Bước sóng hiệu dụng log₁₀(λᵢ') qua 64 cặp chiều (s = ${state.scale}× → ${4 * state.scale}K)`, C.cyan);
    const yMax = Math.max(6.4, spec[63]!.logWavePI + 0.4);
    const plotL = new Plot(g, left, [0, 63], [0.5, yMax], { l: 48, r: 16, t: 46, b: 36 });
    plotL.axes({
      xTicks: [0, 16, 32, 48, 63],
      yTicks: [1, 2, 3, 4, 5, 6],
      fx: v => `i=${v}`,
      fy: v => `10^${v}`,
      xLabel: 'Chỉ số cặp chiều RoPE i (0: cục bộ → 63: toàn cục)',
    });

    // Horizontal reference lines for L = 4096 and L' = s * 4096
    const logL = Math.log10(4096);
    const logLp = Math.log10(4096 * state.scale);
    plotL.line([[0, logL], [63, logL]], alpha(C.white, 0.35), { width: 1.2, dash: [4, 3] });
    g.text('L = 4K', plotL.px(2), plotL.py(logL) - 9, { size: 9.5, color: C.muted });
    if (logLp <= yMax) {
      plotL.line([[0, logLp], [63, logLp]], alpha(C.amber, 0.45), { width: 1.2, dash: [4, 3] });
      g.text(`L' = ${4 * state.scale}K`, plotL.px(2), plotL.py(logLp) - 9, { size: 9.5, color: C.amber });
    }

    plotL.line(spec.map(p => [p.pairIdx, p.logWaveVanilla] as const), alpha(C.muted, 0.7), { width: 1.6, dash: [3, 3], alpha: rev });
    plotL.line(spec.map(p => [p.pairIdx, p.logWavePI] as const), C.red, { width: 2.0, dash: [5, 3], alpha: rev });
    plotL.line(spec.map(p => [p.pairIdx, p.logWaveNTK] as const), C.amber, { width: 2.0, alpha: rev });
    plotL.line(spec.map(p => [p.pairIdx, p.logWaveYaRN] as const), C.lime, { width: 3.0, glow: 10, alpha: rev });

    g.text('── YaRN (NTK-by-parts)', plotL.px(35), plotL.py(2.05), { size: 10.5, color: C.lime, weight: 700 });
    g.text('── NTK-aware', plotL.px(35), plotL.py(1.55), { size: 10, color: C.amber });
    g.text('- - Linear PI (hỏng cục bộ!)', plotL.px(35), plotL.py(1.05), { size: 10, color: C.red });

    // Right: YaRN Ramp function gamma(i) showing the 3 regimes
    g.panel(right.x, right.y, right.w, right.h, `Hàm dốc pha trộn YaRN γ(rᵢ) theo ngưỡng α=${state.alpha}, β=${state.beta}`, C.lime);
    const plotR = new Plot(g, right, [0, 63], [-0.08, 1.15], { l: 44, r: 16, t: 46, b: 36 });
    plotR.axes({
      xTicks: [0, 16, 32, 48, 63],
      yTicks: [0, 0.5, 1.0],
      fx: v => `i=${v}`,
      fy: v => vn(v, 1),
      xLabel: 'Cặp chiều RoPE i',
    });

    // Find zone boundaries
    const firstTransition = spec.findIndex(p => p.gamma < 1);
    const firstInterp = spec.findIndex(p => p.gamma === 0);
    const tIdx = firstTransition < 0 ? 63 : firstTransition;
    const iIdx = firstInterp < 0 ? 63 : firstInterp;

    // Shaded regimes
    g.ctx.fillStyle = alpha(C.cyan, 0.1);
    g.ctx.fillRect(plotR.px(0), plotR.box.y, plotR.px(tIdx) - plotR.px(0), plotR.box.h);
    g.ctx.fillStyle = alpha(C.amber, 0.1);
    g.ctx.fillRect(plotR.px(tIdx), plotR.box.y, Math.max(0, plotR.px(iIdx) - plotR.px(tIdx)), plotR.box.h);
    g.ctx.fillStyle = alpha(C.magenta, 0.1);
    g.ctx.fillRect(plotR.px(iIdx), plotR.box.y, plotR.px(63) - plotR.px(iIdx), plotR.box.h);

    plotR.line(spec.map(p => [p.pairIdx, p.gamma] as const), C.lime, { width: 3.0, glow: 9, alpha: rev });
    g.text('Giữ nguyên (γ=1)', plotR.px(Math.max(2, tIdx * 0.45)), plotR.py(1.07), { size: 9.5, color: C.cyan, align: 'center', weight: 650 });
    g.text('Nội suy 1/s (γ=0)', plotR.px(Math.min(60, (iIdx + 63) / 2)), plotR.py(0.14), { size: 9.5, color: C.magenta, align: 'center', weight: 650 });
  },
  metrics: () => {
    const spec = computeFrequencySpectrum(state.scale, state.alpha, state.beta);
    const keep = spec.filter(p => p.gamma === 1).length;
    const interp = spec.filter(p => p.gamma === 0).length;
    return [
      { label: 'Ngữ cảnh mục tiêu', value: `${4 * state.scale}K (s=${state.scale}×)`, tone: 'cyan' },
      { label: 'Giữ / Pha / Nội suy', value: `${keep} / ${64 - keep - interp} / ${interp}`, tone: 'lime' },
      { label: 'Hệ số √(1/t)', value: vn(yarnSqrtInvTemp(state.scale), 3), tone: 'amber' },
    ];
  },
};

const chapter3: Scene = {
  title: 'Ổn định Entropy Attention bằng Nhiệt độ √(1/t) = 0,1·ln(s) + 1',
  duration: 10,
  idle: false,
  beats: () => {
    const sim = simulateAttentionEntropy(state.entropyScale);
    return [
      { at: 0, text: `Ngay cả khi tần số RoPE đã được nội suy mượt, kéo dài chuỗi gấp ${state.entropyScale}× (tới ${4 * state.entropyScale}K tokens) vẫn khiến hàng chục nghìn token nhiễu chia bớt xác suất softmax — làm phân bố bị san phẳng và entropy phình từ ${vn(sim.targetEntropy, 2)} lên ${vn(sim.unscaledEntropy, 2)}.` },
      { at: 3.4, text: `YaRN nhân logit attention với nhiệt độ nghịch 1/t = (0,1·ln(s) + 1)² = ${vn(sim.invT, 3)} trước softmax — giúp sắc nét lại đỉnh chú ý (từ ${vn(sim.unscaledPeakProb, 1)}% khôi phục về ${vn(sim.scaledPeakProb, 1)}%) mà KHÔNG cần sửa kernel FlashAttention!` },
      { at: 6.8, text: `Bí quyết thực thi 0 ms phụ trội: vì qₘᵀkₙ / t = (√(1/t)·qₘ)ᵀ(√(1/t)·kₙ), chỉ cần nhân trực tiếp bảng hằng số cos/sin của RoPE với √(1/t) = ${vn(sim.sqrtInvT, 3)} lúc khởi tạo cache.` },
    ];
  },
  formula: () => {
    const sim = simulateAttentionEntropy(state.entropyScale);
    return `√(1/t) = 0,1·ln(${state.entropyScale}) + 1 = ${vn(sim.sqrtInvT, 3)}   ⇒   1/t = ${vn(sim.invT, 3)}   |   Entropy: ${vn(sim.unscaledEntropy, 2)} (chưa scale) → ${vn(sim.scaledEntropy, 2)} (YaRN)`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const sim = simulateAttentionEntropy(state.entropyScale);
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.2, 1], narrow);
    const rev = fast(t, 0.85);

    // Left: Softmax probability focus across 16 key buckets (with/without temperature scaling)
    g.panel(left.x, left.y, left.w, left.h, state.tempScaleOn ? `Phân bố Softmax tại s=${state.entropyScale}× CÓ nhiệt độ YaRN (1/t = ${vn(sim.invT, 2)})` : `Phân bố Softmax tại s=${state.entropyScale}× KHÔNG scale nhiệt độ (bị san phẳng)`, state.tempScaleOn ? C.lime : C.amber);
    const plotL = new Plot(g, left, [-0.5, 15.5], [0, 82], { l: 44, r: 14, t: 46, b: 36 });
    plotL.axes({
      xTicks: [0, 3, 7, 10, 15],
      yTicks: [0, 20, 40, 60, 80],
      fx: v => v === 3 ? 'Key*' : `k${v}`,
      fy: v => `${v}%`,
      xLabel: 'Nhóm khóa đại diện trong ngữ cảnh mở rộng',
    });

    const probs = state.tempScaleOn ? sim.scaledProbs : sim.unscaledProbs;
    const bw = Math.max(6, (plotL.box.w / 16) * 0.62);
    probs.forEach((p, i) => {
      const cx = plotL.px(i);
      const y0 = plotL.py(0);
      const yp = plotL.py(p * 100 * rev);
      const isPeak = i === 3;
      const col = isPeak ? (state.tempScaleOn ? C.lime : C.amber) : i === 10 ? C.cyan : C.muted;
      g.ctx.fillStyle = alpha(col, isPeak ? 0.92 : 0.55);
      g.ctx.fillRect(cx - bw / 2, yp, bw, Math.max(1.5, y0 - yp));
      if (isPeak) {
        g.tag(`${vn(p * 100, 1)}%`, cx, Math.max(plotL.box.y + 16, yp - 14), state.tempScaleOn ? C.lime : C.amber);
      }
    });

    // Right: Entropy drift curve from s=1x (4K) to s=256x (1M)
    g.panel(right.x, right.y, right.w, right.h, 'Trôi dạt Entropy Attention theo hệ số mở rộng s (1× → 256×)', C.cyan);
    const plotR = new Plot(g, right, [0, 8], [0.6, 2.7], { l: 46, r: 16, t: 46, b: 36 });
    plotR.axes({
      xTicks: [0, 2, 4, 5, 8],
      yTicks: [0.8, 1.4, 2.0, 2.6],
      fx: v => v === 0 ? '4K' : v === 5 ? '128K' : v === 8 ? '1M' : `${4 * 2 ** v}K`,
      fy: v => vn(v, 1),
      xLabel: 'Độ dài ngữ cảnh (thang log₂ s)',
    });
    const logScales = Array.from({ length: 33 }, (_, i) => i * 0.25);
    plotR.line([[0, sim.targetEntropy], [8, sim.targetEntropy]], alpha(C.white, 0.35), { width: 1.2, dash: [4, 3] });
    plotR.line(logScales.map(ls => [ls, simulateAttentionEntropy(2 ** ls).unscaledEntropy] as const), C.red, { width: 2.3, dash: [5, 3], alpha: rev });
    plotR.line(logScales.map(ls => [ls, simulateAttentionEntropy(2 ** ls).scaledEntropy] as const), C.lime, { width: 2.8, glow: 9, alpha: rev });

    const curLogS = Math.log2(state.entropyScale);
    g.circle(plotR.px(curLogS), plotR.py(sim.unscaledEntropy), 5, C.red);
    g.circle(plotR.px(curLogS), plotR.py(sim.scaledEntropy), 6, C.lime, { glow: 12 });
    g.text('- - Không scale nhiệt độ (entropy phình)', plotR.px(0.3), plotR.py(2.55), { size: 9.8, color: C.red });
    g.text('── Có YaRN √(1/t) (entropy ổn định)', plotR.px(0.3), plotR.py(2.34), { size: 9.8, color: C.lime, weight: 650 });
  },
  metrics: () => {
    const sim = simulateAttentionEntropy(state.entropyScale);
    return [
      { label: 'Hệ số √(1/t)', value: vn(sim.sqrtInvT, 3), tone: 'amber' },
      { label: 'Đỉnh Key* (Tắt→Bật)', value: `${vn(sim.unscaledPeakProb, 0)}% → ${vn(sim.scaledPeakProb, 0)}%`, tone: 'lime' },
      { label: 'Entropy (Tắt→Bật)', value: `${vn(sim.unscaledEntropy, 2)} → ${vn(sim.scaledEntropy, 2)}`, tone: 'cyan' },
    ];
  },
};

const chapter4: Scene = {
  title: 'Perplexity 4K → 128K (Proof-pile) & Công thức mở rộng lên 1M+ Tokens',
  duration: 10,
  idle: false,
  beats: () => [
    { at: 0, text: 'Trên tập Proof-pile đánh giá LLaMA-2-7B (arXiv:2309.00071), RoPE nguyên bản sụp đổ ngay lập tức sau mốc huấn luyện 4K (perplexity nhảy vọt lên hàng trăm).' },
    { at: 3.4, text: 'Linear PI chỉ giữ ổn trong cửa sổ tinh chỉnh rồi tụt mạnh về cuối; NTK-aware tốt hơn nhưng bắt đầu trôi sau 64K. YaRN (s=32) giữ đường perplexity giảm đều và đạt đúng 2,37 tại 128K (LLaMA-2-13B đạt 2,24) chỉ với 10× ít token fine-tune hơn!' },
    { at: 6.8, text: 'Để vượt mốc 128K tiến tới 1M+ tokens như Qwen2.5-1M, các hệ thống hiện đại kết hợp 3 lớp: nâng RoPE Base tiến bộ lên 10.000.000 (ABF) + hiệu chỉnh YaRN + Dual Chunk Attention (DCA) giới hạn khoảng cách cục bộ.' },
  ],
  formula: () => 'Proof-pile 128K (LLaMA-2-7B):  YaRN = 2,37  |  NTK-aware = 3,62  |  Linear PI = 7,40  |  Vanilla RoPE = sụp đổ (>100)',
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.28, 1], narrow);
    const rev = fast(t, 0.9);

    // Left: Proof-pile Sliding Window Perplexity (4K -> 128K)
    g.panel(left.x, left.y, left.w, left.h, 'Sliding-Window Perplexity trên Proof-pile (LLaMA-2-7B, 4K → 128K)', C.lime);
    const plot = new Plot(g, left, [4, 128], [2.0, 9.5], { l: 46, r: 16, t: 46, b: 36 });
    plot.axes({
      xTicks: [4, 32, 64, 96, 128],
      yTicks: [2, 4, 6, 8],
      fx: v => `${v}K`,
      fy: v => vn(v, 0),
      xLabel: 'Độ dài ngữ cảnh đánh giá (Proof-pile, S=256)',
    });

    // Mark original 4K training boundary
    g.line([[plot.px(4), plot.box.y], [plot.px(4), plot.box.y + plot.box.h]], alpha(C.white, 0.35), { width: 1.2, dash: [3, 3] });

    const clipY = (v: number) => Math.min(9.4, v);
    plot.clip(() => {
      plot.line(PROOF_PILE_PPL.map(p => [p.ctxK, clipY(p.vanilla)] as const), C.red, { width: 2.0, dash: [3, 3], alpha: rev });
      plot.line(PROOF_PILE_PPL.map(p => [p.ctxK, clipY(p.linearPI)] as const), C.magenta, { width: 2.2, dash: [5, 3], alpha: rev });
      plot.line(PROOF_PILE_PPL.map(p => [p.ctxK, clipY(p.ntkAware)] as const), C.amber, { width: 2.3, alpha: rev });
      plot.line(PROOF_PILE_PPL.map(p => [p.ctxK, clipY(p.yarn)] as const), C.lime, { width: 3.2, glow: 10, alpha: rev });
    });

    PROOF_PILE_PPL.forEach(p => {
      g.circle(plot.px(p.ctxK), plot.py(p.yarn), 4, C.lime, { glow: 6 });
    });
    g.tag('YaRN 128K: 2,37', plot.px(108), plot.py(2.37) - 18, C.lime);
    g.text('·· Vanilla RoPE (sụp sau 4K)', plot.px(16), plot.py(8.9), { size: 9.8, color: C.red });
    g.text('- - Linear PI (7,40 @ 128K)', plot.px(16), plot.py(8.1), { size: 9.8, color: C.magenta });
    g.text('── NTK-aware (3,62 @ 128K)', plot.px(16), plot.py(7.3), { size: 9.8, color: C.amber });
    g.text('── YaRN s=32 (2,37 @ 128K)', plot.px(16), plot.py(6.5), { size: 10.2, color: C.lime, weight: 700 });

    // Right: Evolution to 1M+ Tokens (ABF + YaRN + Dual Chunk Attention)
    g.panel(right.x, right.y, right.w, right.h, state.view1M ? 'Cơ chế Dual Chunk Attention (DCA) tiến tới 1M Tokens' : 'Lộ trình mở rộng RoPE: 4K → 128K → 1M+ Tokens', C.cyan);
    const pad = 14;
    if (!state.view1M) {
      const ch = Math.max(44, (right.h - 76) / 4);
      const cols = [C.muted, C.lime, C.cyan, C.amber];
      MILLION_TOKEN_RECIPES.forEach((rec, i) => {
        const cy = right.y + 42 + i * (ch + 6);
        const col = cols[i]!;
        const a = vis(t, i * 0.9, i * 0.9 + 1.2);
        g.ctx.fillStyle = alpha(col, 0.11 * a);
        g.ctx.strokeStyle = alpha(col, 0.65 * a);
        g.ctx.beginPath(); g.ctx.roundRect(right.x + pad, cy, right.w - pad * 2, ch, 8); g.ctx.fill(); g.ctx.stroke();
        g.text(`${rec.name} · ${rec.ctx}`, right.x + pad + 10, cy + ch * 0.34, { size: 11, color: col, weight: 700, alpha: a });
        g.text(`b=${rec.base}`, right.x + right.w - pad - 10, cy + ch * 0.34, { size: 10, color: C.ink, align: 'right', mono: true, alpha: a });
        g.text(rec.tech, right.x + pad + 10, cy + ch * 0.74, { size: 9.5, color: C.muted, alpha: a });
      });
    } else {
      // Visual schematic of Qwen2.5-1M 3-layer stack: ABF b=10M -> YaRN -> Dual Chunk Attention
      const blocks = [
        { title: '1. Progressive ABF (b = 10.000.000)', desc: 'Nâng base tần số từng nấc 10K → 1M → 10M trong continued pretraining', col: C.cyan },
        { title: '2. YaRN Frequency + √(1/t) Scaling', desc: 'Ổn định entropy softmax khi mở rộng thêm 4× lúc suy luận không cần train lại', col: C.lime },
        { title: '3. Dual Chunk Attention (DCA)', desc: 'Ánh xạ lại vị trí nội khối (Intra-Chunk) & liên khối (Inter-Chunk) không vượt ngưỡng', col: C.amber },
      ];
      const ch = Math.max(54, (right.h - 74) / 3);
      blocks.forEach((b, i) => {
        const cy = right.y + 44 + i * (ch + 8);
        g.ctx.fillStyle = alpha(b.col, 0.13);
        g.ctx.strokeStyle = alpha(b.col, 0.78);
        g.ctx.beginPath(); g.ctx.roundRect(right.x + pad, cy, right.w - pad * 2, ch, 9); g.ctx.fill(); g.ctx.stroke();
        g.text(b.title, right.x + pad + 12, cy + ch * 0.32, { size: 11.2, color: b.col, weight: 700 });
        g.text(b.desc, right.x + pad + 12, cy + ch * 0.7, { size: 9.8, color: C.ink });
      });
    }
  },
  metrics: () => [
    { label: 'YaRN 7B @ 128K', value: '2,37 PPL', tone: 'lime' },
    { label: 'YaRN 13B @ 128K', value: '2,24 PPL', tone: 'cyan' },
    { label: 'Tiết kiệm train', value: '10× ít tokens', tone: 'amber' },
  ],
  table: () => ({
    caption: 'Sliding-window Perplexity trên Proof-pile (LLaMA-2-7B, S=256, arXiv:2309.00071)',
    headers: ['Ngữ cảnh', 'Vanilla RoPE', 'Linear PI', 'NTK-aware', 'YaRN (s=32)'],
    rows: PROOF_PILE_PPL.map(p => [
      `${p.ctxK}K`,
      p.ctxK > 4 ? '>100 (sụp)' : vn(p.vanilla, 2),
      vn(p.linearPI, 2),
      vn(p.ntkAware, 2),
      vn(p.yarn, 2),
    ]),
  }),
};

export const initRopeYarnLab = () => glassLab('rope-yarn', [chapter1, chapter2, chapter3, chapter4], lab => {
  lab.range('posm', v => `m = ${v}`, v => { state.posM = v; });
  lab.range('posn', v => `n = ${v}`, v => { state.posN = v; });
  lab.range('baseexp', v => `10^${vn(v, 1)} (${vn(Math.round(10 ** v), 0)})`, v => { state.baseExp = v; });
  lab.range('scale', v => `s = ${v}× (${4 * v}K)`, v => { state.scale = v; });
  lab.range('alpha', v => `α = ${v}`, v => { state.alpha = v; });
  lab.range('beta', v => `β = ${v}`, v => { state.beta = v; });
  lab.on('[data-tempon]', 'click', el => {
    state.tempScaleOn = el.dataset.tempon === 'on';
    lab.root.querySelectorAll<HTMLElement>('[data-tempon]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    lab.invalidate();
  });
  lab.range('escale', v => `s = ${v}× (${4 * v}K)`, v => { state.entropyScale = v; });
  lab.on('[data-view1m]', 'click', el => {
    state.view1M = el.dataset.view1m === 'stack';
    lab.root.querySelectorAll<HTMLElement>('[data-view1m]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    lab.invalidate();
  });
});
