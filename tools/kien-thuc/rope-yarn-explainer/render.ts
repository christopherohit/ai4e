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
  title: 'Góc giữa hai kim chỉ phụ thuộc khoảng cách giữa hai chữ',
  duration: 10,
  idle: false,
  beats: () => {
    const delta = state.posM - state.posN;
    const base = currentBase();
    return [
      { at: 0, text: 'Mỗi chữ đeo 64 chiếc đồng hồ, đây là ba chiếc trong đó. Đứng ở chỗ thứ mấy thì kim quay bấy nhiêu nấc. Kim giây quay nhanh, kim giờ quay rất chậm.' },
      { at: 3.4, text: `Chữ hỏi đứng ở ${state.posM}, chữ được nhìn đứng ở ${state.posN}, cách nhau ${delta}. Góc giữa hai kim chỉ phụ thuộc số ${delta} này. Dời cả hai chữ đi cùng một đoạn, góc vẫn y nguyên.` },
      { at: 6.8, text: `Cơ số b đang là ${vn(base, 0)}. Tăng b thì những kim chậm càng chậm hơn, nên văn bản dài mấy chúng cũng chưa quay hết một vòng. Llama 3 dùng 500.000, bản đọc 1 triệu chữ của Qwen dùng 10 triệu.` },
    ];
  },
  formula: () => `⟨R_m q, R_n k⟩ = Σ Re(qᵢ kᵢ* · e^{i(m−n)θᵢ})   |   Δ = m − n = ${state.posM - state.posN}   |   θᵢ = ${vn(currentBase(), 0)}^(−2i/128)`,
  render(f) {
    const { g, t, narrow } = f;
    const base = currentBase();
    const delta = state.posM - state.posN;
    const [topArea, botArea] = split(f.safe, narrow ? [1, 1.25] : [1.45, 0.82], true, 12);
    const clocks = split(topArea, [1, 1, 1], false, narrow ? 6 : 12);
    const rev = fast(t, 0.85);

    const dialSpecs = [
      { idx: 0, title: 'Kim giây (cặp 0)', role: 'Cú pháp cục bộ', col: C.cyan },
      { idx: 16, title: 'Kim phút (cặp 16)', role: 'Câu & đoạn văn', col: C.amber },
      { idx: 40, title: 'Kim giờ (cặp 40)', role: 'Ngữ cảnh toàn cục', col: C.lime },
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
      const cy = box.y + box.h * (narrow ? 0.5 : 0.54);
      const rad = Math.max(28, Math.min(box.w * (narrow ? 0.34 : 0.3), box.h * 0.34));

      // Polar dial circle & crosshair
      g.circle(cx, cy, rad, alpha(C.ink, 0.03), { stroke: alpha(spec.col, 0.35), width: 1.2 });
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

      const beside = (x: number, y: number, turn: number) => [0, 0.42, -0.42, 0.8, -0.8].map((d) => [x + Math.cos(turn + d) * 13, y - Math.sin(turn + d) * 13] as const);
      g.float('kₙ', beside(kx, ky, angN), { size: 10.5, color: C.amber, align: 'center', weight: 700 });
      g.float('qₘ', beside(qx, qy, angM), { size: 10.5, color: C.cyan, align: 'center', weight: 700 });

      const cosVal = Math.cos(delta * theta);
      const waveTxt = wave >= 1e6 ? `${vn(wave / 1e6, 1)}M` : wave >= 1000 ? `${vn(wave / 1000, 1)}K` : vn(wave, 1);
      g.text(`một vòng: ${waveTxt} chữ, cos = ${vn(cosVal, 2)}`, box.x + box.w / 2, box.y + box.h - (narrow ? 26 : 14), { size: 9.8, color: spec.col, align: 'center', weight: 650, max: box.w });
    });

    // Bottom panel: Dot-product kernel K(Δ) = (1/64) Σ cos(Δ · θ_i) across relative distance Δ
    g.panel(botArea.x, botArea.y, botArea.w, botArea.h, `Cộng cả 64 kim: hai chữ càng xa thì điểm càng thấp (b = ${vn(base, 0)})`, C.violet);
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
      { label: 'Cách nhau', value: `${delta} chữ`, tone: 'lime' },
      { label: 'Cơ số b', value: vn(base, 0), tone: 'cyan' },
      { label: 'Kim chậm nhất quay một vòng', value: wMax >= 1e6 ? `${vn(wMax / 1e6, 1)}M` : `${vn(wMax / 1000, 1)}K`, tone: 'amber' },
    ];
  },
};

const chapter2: Scene = {
  title: 'Kim nào để yên, kim nào phải chậm lại?',
  duration: 10,
  idle: false,
  beats: () => {
    const spec = computeFrequencySpectrum(state.scale, state.alpha, state.beta);
    const nExt = spec.filter(p => p.gamma === 1).length;
    const nInt = spec.filter(p => p.gamma === 0).length;
    return [
      { at: 0, text: `Mỗi chấm là một cây kim, xếp từ nhanh tới chậm. Cách đơn giản nhất là cho mọi kim chậm lại ${state.scale} lần. Kim chậm hết đi lạc, nhưng kim nhanh cũng chậm theo, nên hai chữ cạnh nhau khó phân biệt.` },
      { at: 3.4, text: `YaRN hỏi: trong 4.096 chữ đã học, kim này quay được mấy vòng? Trên ${state.beta} vòng thì để yên: ${nExt} kim. Dưới ${state.alpha} vòng thì chậm lại hết mức: ${nInt} kim.` },
      { at: 6.8, text: `${64 - nExt - nInt} kim ở giữa được chậm lại vừa vừa, theo một con dốc. Máy đọc được tới ${4 * state.scale}K chữ mà vẫn phân biệt tốt các chữ đứng sát nhau.` },
    ];
  },
  formula: () => `h(θᵢ) = (1 − γ(rᵢ))·(θᵢ / ${state.scale}) + γ(rᵢ)·θᵢ   |   rᵢ = 4096 / λᵢ   |   α = ${state.alpha}, β = ${state.beta}  (Mục tiêu ${4 * state.scale}K)`,
  render(f) {
    const { g, t, narrow } = f;
    const spec = computeFrequencySpectrum(state.scale, state.alpha, state.beta);
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.3, 1], narrow);
    const rev = fast(t, 0.9);

    // Left: Log10 effective wavelength across 64 rotary pairs
    g.panel(left.x, left.y, left.w, left.h, `Mỗi kim cần đọc bao nhiêu chữ mới quay hết một vòng (kéo ${state.scale} lần)`, C.cyan);
    const yMax = Math.max(6.4, spec[63]!.logWavePI + 0.4);
    const plotL = new Plot(g, left, [0, 63], [0.5, yMax], { l: 48, r: 16, t: 46, b: 36 });
    plotL.axes({
      xTicks: [0, 16, 32, 48, 63],
      yTicks: [1, 2, 3, 4, 5, 6],
      fx: v => String(v),
      fy: v => ['', '10', '100', '1K', '10K', '100K', '1M'][v] ?? '',
      xLabel: 'Kim số mấy, từ nhanh nhất tới chậm nhất',
    });

    // Horizontal reference lines for L = 4096 and L' = s * 4096
    const logL = Math.log10(4096);
    const logLp = Math.log10(4096 * state.scale);
    plotL.line([[0, logL], [63, logL]], alpha(C.white, 0.35), { width: 1.2, dash: [4, 3] });
    g.text('đã học: 4K chữ', plotL.px(2), plotL.py(logL) - 9, { size: 9.5, color: C.muted });
    if (logLp <= yMax) {
      plotL.line([[0, logLp], [63, logLp]], alpha(C.amber, 0.45), { width: 1.2, dash: [4, 3] });
      g.text(`muốn đọc: ${4 * state.scale}K chữ`, plotL.px(2), plotL.py(logLp) - 9, { size: 9.5, color: C.amber });
    }

    plotL.line(spec.map(p => [p.pairIdx, p.logWaveVanilla] as const), alpha(C.muted, 0.7), { width: 1.6, dash: [3, 3], alpha: rev });
    plotL.line(spec.map(p => [p.pairIdx, p.logWavePI] as const), C.red, { width: 2.0, dash: [5, 3], alpha: rev });
    plotL.line(spec.map(p => [p.pairIdx, p.logWaveNTK] as const), C.amber, { width: 2.0, alpha: rev });
    plotL.line(spec.map(p => [p.pairIdx, p.logWaveYaRN] as const), C.lime, { width: 3.0, glow: 10, alpha: rev });

    g.text('YaRN', plotL.px(35), plotL.py(2.05), { size: 10.5, color: C.lime, weight: 700 });
    g.text('Đổi cơ số', plotL.px(35), plotL.py(1.55), { size: 10, color: C.amber });
    g.text('Chậm lại đều', plotL.px(35), plotL.py(1.05), { size: 10, color: C.red });

    // Right: YaRN Ramp function gamma(i) showing the 3 regimes
    g.panel(right.x, right.y, right.w, right.h, 'YaRN giữ lại bao nhiêu tốc độ cũ của từng kim', C.lime);
    const plotR = new Plot(g, right, [0, 63], [-0.08, 1.15], { l: 44, r: 16, t: 46, b: 36 });
    plotR.axes({
      xTicks: [0, 16, 32, 48, 63],
      yTicks: [0, 0.5, 1.0],
      fx: v => String(v),
      fy: v => vn(v, 1),
      xLabel: 'Kim số mấy',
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
    g.text('để yên', plotR.px(Math.max(2, tIdx * 0.45)), plotR.py(1.07), { size: 9.5, color: C.cyan, align: 'center', weight: 650 });
    g.text('chậm hết mức', plotR.px(Math.min(60, (iIdx + 63) / 2)), plotR.py(0.14), { size: 9.5, color: C.magenta, align: 'center', weight: 650 });
  },
  metrics: () => {
    const spec = computeFrequencySpectrum(state.scale, state.alpha, state.beta);
    const keep = spec.filter(p => p.gamma === 1).length;
    const interp = spec.filter(p => p.gamma === 0).length;
    return [
      { label: 'Muốn đọc', value: `${4 * state.scale}K chữ`, tone: 'cyan' },
      { label: 'Để yên / vừa / chậm', value: `${keep} / ${64 - keep - interp} / ${interp}`, tone: 'lime' },
      { label: 'Vặn to (nhân điểm)', value: vn(yarnSqrtInvTemp(state.scale) ** 2, 2), tone: 'amber' },
    ];
  },
};

const chapter3: Scene = {
  title: 'Văn bản dài ra thì chữ quan trọng bị chìm',
  duration: 10,
  idle: false,
  beats: () => {
    const sim = simulateAttentionEntropy(state.entropyScale);
    return [
      { at: 0, text: `Văn bản dài gấp ${state.entropyScale} lần thì có thêm hàng chục nghìn chữ cùng đòi một phần chú ý. Mỗi chữ lấy một tí, và chữ quan trọng bị chìm.` },
      { at: 3.4, text: `YaRN nhân mọi điểm chú ý với ${vn(sim.invT, 2)} trước khi chia phần trăm. Điểm cao tách khỏi điểm thấp, và chữ quan trọng nổi lại từ ${vn(sim.unscaledPeakProb, 0)}% lên ${vn(sim.scaledPeakProb, 0)}%.` },
      { at: 6.8, text: `Mẹo để không tốn thêm phép tính nào: nhân sẵn ${vn(sim.sqrtInvT, 3)} vào bảng cos, sin của cả chữ hỏi và chữ được nhìn. Nhân hai lần thì ra đúng ${vn(sim.invT, 2)}.` },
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
    g.panel(left.x, left.y, left.w, left.h, state.tempScaleOn ? `Đã vặn to ${vn(sim.invT, 2)} lần: chữ quan trọng nổi lên` : 'Chưa vặn to: chữ quan trọng bị chìm', state.tempScaleOn ? C.lime : C.amber);
    const plotL = new Plot(g, left, [-0.5, 15.5], [0, 82], { l: 44, r: 14, t: 46, b: 36 });
    plotL.axes({
      xTicks: [0, 3, 7, 10, 15],
      yTicks: [0, 20, 40, 60, 80],
      fx: v => v === 3 ? 'chữ cần tìm' : '',
      fy: v => `${v}%`,
      xLabel: '16 nhóm chữ trong văn bản',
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
    g.panel(right.x, right.y, right.w, right.h, 'Chú ý bị dàn mỏng tới mức nào (entropy)', C.cyan);
    const plotR = new Plot(g, right, [0, 8], [0.6, 2.7], { l: 46, r: 16, t: 46, b: 36 });
    plotR.axes({
      xTicks: [0, 2, 4, 5, 8],
      yTicks: [0.8, 1.4, 2.0, 2.6],
      fx: v => v === 0 ? '4K' : v === 5 ? '128K' : v === 8 ? '1M' : `${4 * 2 ** v}K`,
      fy: v => vn(v, 1),
      xLabel: 'Độ dài văn bản',
    });
    const logScales = Array.from({ length: 33 }, (_, i) => i * 0.25);
    plotR.line([[0, sim.targetEntropy], [8, sim.targetEntropy]], alpha(C.white, 0.35), { width: 1.2, dash: [4, 3] });
    plotR.line(logScales.map(ls => [ls, simulateAttentionEntropy(2 ** ls).unscaledEntropy] as const), C.red, { width: 2.3, dash: [5, 3], alpha: rev });
    plotR.line(logScales.map(ls => [ls, simulateAttentionEntropy(2 ** ls).scaledEntropy] as const), C.lime, { width: 2.8, glow: 9, alpha: rev });

    const curLogS = Math.log2(state.entropyScale);
    g.circle(plotR.px(curLogS), plotR.py(sim.unscaledEntropy), 5, C.red);
    g.circle(plotR.px(curLogS), plotR.py(sim.scaledEntropy), 6, C.lime, { glow: 12 });
    g.text('Không vặn to', plotR.px(0.3), plotR.py(2.55), { size: 9.8, color: C.red });
    g.text('Có vặn to', plotR.px(0.3), plotR.py(2.34), { size: 9.8, color: C.lime, weight: 650 });
  },
  metrics: () => {
    const sim = simulateAttentionEntropy(state.entropyScale);
    return [
      { label: 'Nhân điểm với', value: vn(sim.invT, 2), tone: 'amber' },
      { label: 'Chữ cần tìm', value: `${vn(sim.unscaledPeakProb, 0)}% → ${vn(sim.scaledPeakProb, 0)}%`, tone: 'lime' },
      { label: 'Độ dàn mỏng', value: `${vn(sim.unscaledEntropy, 2)} → ${vn(sim.scaledEntropy, 2)}`, tone: 'cyan' },
    ];
  },
};

const chapter4: Scene = {
  title: 'Đọc dài tới đâu thì vỡ? Số đo trong bài báo YaRN',
  duration: 10,
  idle: false,
  beats: () => [
    { at: 0, text: 'Perplexity càng thấp thì đoán chữ càng tốt. Đây là Bảng 7 của bài báo YaRN: các bản kéo dài của Llama 2 7B đọc mười tài liệu dài 128K.' },
    { at: 3.4, text: 'Bản nội suy đều được học tới 32K. Trong khoảng ấy nó tốt nhất, ra khỏi là vỡ: trên 100 ở 64K. Bản đổi cơ số đi tới 128K nhưng nhích lên ở cuối. YaRN kéo 32 lần giữ 2,37.' },
    { at: 6.8, text: 'Ở 8K, YaRN kéo 32 lần lại kém hơn một chút: 3,56 so với 3,50. Kéo càng dài thì văn bản ngắn càng chịu thiệt. Muốn tới 1 triệu token, người ta ghép thêm hai kỹ thuật nữa ở khung bên phải.' },
  ],
  formula: () => 'Llama 2 7B ở 128K:  YaRN 32 lần 2,37  |  đổi cơ số 2,71  |  YaRN 16 lần trên 10  |  nội suy đều trên 10.000',
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.28, 1], narrow);
    const rev = fast(t, 0.9);

    g.panel(left.x, left.y, left.w, left.h, 'Perplexity theo độ dài đọc (Proof-pile, Llama 2 7B)', C.lime);
    const plot = new Plot(g, left, [0, 136], [2.2, 4.4], { l: 46, r: 16, t: 46, b: 36 });
    plot.axes({ xTicks: [8, 32, 64, 96, 128], yTicks: [2.5, 3, 3.5, 4], fx: v => `${v}K`, fy: v => vn(v, 1), xLabel: 'Số chữ phải đọc' });
    const series = [
      { key: 'pi', name: 'Nội suy đều, học tới 32K', color: C.magenta, dash: [5, 3] },
      { key: 'ntk', name: 'Đổi cơ số (Code Llama)', color: C.amber, dash: [] },
      { key: 'yarn16', name: 'YaRN kéo 16 lần', color: C.cyan, dash: [2, 3] },
      { key: 'yarn32', name: 'YaRN kéo 32 lần', color: C.lime, dash: [] },
    ] as const;
    // Bài báo chỉ cho chặn dưới ở những điểm đã vỡ, nên đường chỉ vọt khỏi khung, không có chấm.
    plot.clip(() => {
      for (const line of series) plot.line(PROOF_PILE_PPL.map(p => [p.ctxK, Math.min(9, p[line.key])] as const), line.color, { width: line.key === 'yarn32' ? 3.2 : 2.2, dash: [...line.dash], alpha: rev });
    });
    for (const line of series) for (const p of PROOF_PILE_PPL) if (p[line.key] < 5) g.circle(plot.px(p.ctxK), plot.py(p[line.key]), line.key === 'yarn32' ? 4 : 3, line.color, { alpha: rev });
    series.forEach((line, i) => {
      const y = plot.box.y + 12 + i * 17, x = plot.box.x + plot.box.w - 8;
      g.text(line.name, x, y, { size: 11, color: line.color, align: 'right', weight: line.key === 'yarn32' ? 700 : 500 });
    });
    g.text('vỡ', plot.px(45), plot.box.y + 12, { size: 11, color: C.magenta });
    g.tag('2,37', plot.px(128) - 2, plot.py(2.37) - 16, C.lime);

    // Right: Evolution to 1M+ Tokens (ABF + YaRN + Dual Chunk Attention)
    g.panel(right.x, right.y, right.w, right.h, state.view1M ? 'Ba tầng để đọc 1 triệu chữ' : 'Các mốc đã qua', C.cyan);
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
        { title: 'Nâng cơ số b lên 10 triệu', desc: 'Kim chậm càng chậm hơn, phải học thêm từng nấc', col: C.cyan },
        { title: 'YaRN', desc: 'Chỉnh từng kim và vặn to tiếng, không phải học lại', col: C.lime },
        { title: 'Chia khúc (Dual Chunk Attention)', desc: 'Đánh số lại trong từng khúc, để không số nào vượt mức đã học', col: C.amber },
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
    { label: 'YaRN 7B ở 128K', value: '2,37', tone: 'lime' },
    { label: 'YaRN 13B ở 128K', value: '2,24', tone: 'cyan' },
    { label: 'Học thêm', value: '600 bước', tone: 'amber' },
  ],
  table: () => {
    const show = (v: number) => (v < 5 ? vn(v, 2) : `trên ${vn(v, 0)}`);
    return {
      caption: 'Perplexity cửa sổ trượt trên Proof-pile, Llama 2 7B. Nguồn: Bảng 7, arXiv:2309.00071.',
      headers: ['Độ dài', 'Nội suy đều (học tới 32K)', 'Đổi cơ số', 'YaRN 16 lần', 'YaRN 32 lần'],
      rows: PROOF_PILE_PPL.map(p => [`${p.ctxK}K`, show(p.pi), show(p.ntk), show(p.yarn16), show(p.yarn32)]),
    };
  },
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
