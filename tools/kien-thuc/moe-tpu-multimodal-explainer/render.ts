import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, seg, split, vn } from '../../_shared/glass-lab/gfx';
import { barChart } from '../../_shared/glass-lab/views';
import {
  MDCT_COEFFS,
  NEMOTRON_PROFILES,
  OLMO_MOE,
  activeParamsForTopK,
  computeSavingsVsDense32B,
  mdctFidelityPct,
  reconstructMdctSample,
  tpuWallClockDays,
} from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.58 + 0.42 * seg(t, a, b);
const fast = (t: number, d = 0.8) => 0.82 + 0.18 * seg(t, 0, d);

const state = {
  topK: 8,
  tpuChips: 3072,
  nemotronIdx: 0,
  mdctTerms: 8,
  bandNoise: true,
};

const nemoNow = () => NEMOTRON_PROFILES[state.nemotronIdx]!;

const chapter1: Scene = {
  title: 'Olmo MoE 72,6B / 4,1B Active + Hybrid Attention 7:1',
  duration: 11,
  idle: false,
  beats: () => {
    const active = activeParamsForTopK(state.topK);
    const save = computeSavingsVsDense32B(state.topK);
    return [
      { at: 0, text: 'Thay vì đánh thức toàn bộ 72,6 tỷ tham số cho mọi token như Dense LLM, mỗi lớp MoE của Olmo chia thành 256 chuyên gia (routed experts) + 1 chuyên gia dùng chung (shared expert).' },
      { at: 3.8, text: `Với top-k = ${state.topK}/256 chuyên gia được router chọn, mỗi token chỉ kích hoạt ~${vn(active, 2)}B tham số (chỉ ${vn((active / OLMO_MOE.totalParamsB) * 100, 1)}% tổng bộ não!) — tiết kiệm ~${vn(save, 0)}% compute so với Olmo 3 32B.` },
      { at: 7.4, text: 'Chưa hết: cứ 7 lớp Kimi Delta Linear Attention (trạng thái kích thước cố định, tốc độ O(1)/token) mới chèn 1 lớp Full Attention — tỷ lệ 7:1 đồng thiết kế thẳng cho phần cứng TPU!' },
    ];
  },
  formula: () => `Active = ${vn(activeParamsForTopK(state.topK), 2)}B / 72,6B (${state.topK}/256 routed + 1 shared)  |  Hybrid 7:1  |  Tiết kiệm ≈ ${vn(computeSavingsVsDense32B(state.topK), 0)}% compute vs Dense 32B`,
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.3, 1], narrow);

    // Left: 16x16 = 256 Routed Experts Grid + 1 Shared Expert
    g.panel(left.x, left.y, left.w, left.h, `Router kích hoạt ${state.topK}/256 Chuyên gia + 1 Shared Expert`, C.cyan);
    const cols = 16, rows = 16;
    const padX = 18, topY = left.y + 44, footH = 44;
    const gridW = left.w - padX * 2;
    const gridH = Math.max(80, left.h - 44 - footH - 8);
    const cellW = gridW / cols, cellH = gridH / rows;
    const step = Math.floor(t * 1.4);
    const activeSet = new Set<number>();
    for (let i = 0; i < state.topK; i++) {
      activeSet.add((step * 37 + i * 29 + 11) % 256);
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const on = activeSet.has(idx);
        const cx = left.x + padX + c * cellW + 1;
        const cy = topY + r * cellH + 1;
        g.ctx.fillStyle = on ? alpha(C.lime, 0.92) : 'rgba(130,155,210,0.12)';
        g.ctx.fillRect(cx, cy, Math.max(2, cellW - 2.2), Math.max(2, cellH - 2.2));
      }
    }
    // Shared expert bar at bottom of grid
    const sy = topY + gridH + 10;
    g.ctx.fillStyle = alpha(C.amber, 0.24);
    g.ctx.strokeStyle = alpha(C.amber, 0.85);
    g.ctx.lineWidth = 1.2;
    g.ctx.beginPath(); g.ctx.roundRect(left.x + padX, sy, gridW, 24, 6); g.ctx.fill(); g.ctx.stroke();
    g.text('1 Shared Expert (luôn bật cho mọi token)  +  Router Top-' + state.topK, left.x + left.w / 2, sy + 12, { size: 11, color: C.amber, align: 'center', weight: 650 });

    // Right: 16-layer Hybrid Attention 7:1 tower
    g.panel(right.x, right.y, right.w, right.h, 'Tháp 16 lớp Hybrid Attention (tỷ lệ 7:1)', C.violet);
    const lPad = 16, lTop = right.y + 44, lH = (right.h - 84) / 16;
    const rev = fast(t, 1.0);
    for (let i = 0; i < 16; i++) {
      const isFull = (i + 1) % 8 === 0;
      const ly = lTop + i * lH;
      const a = Math.min(1, Math.max(0.15, rev * 16 - i));
      const col = isFull ? C.magenta : C.cyan;
      g.ctx.fillStyle = alpha(col, (isFull ? 0.34 : 0.16) * a);
      g.ctx.strokeStyle = alpha(col, (isFull ? 0.9 : 0.45) * a);
      g.ctx.lineWidth = isFull ? 1.4 : 0.8;
      g.ctx.fillRect(right.x + lPad, ly + 1, right.w - lPad * 2, Math.max(4, lH - 2.5));
      g.ctx.strokeRect(right.x + lPad, ly + 1, right.w - lPad * 2, Math.max(4, lH - 2.5));
      if (lH >= 11 || isFull) {
        g.text(
          isFull ? `L${i + 1} · Full Attention (nhớ toàn cục)` : `L${i + 1} · Kimi Delta Linear`,
          right.x + lPad + 8,
          ly + lH / 2,
          { size: isFull ? 10.5 : 9.5, color: isFull ? C.ink : C.muted, weight: isFull ? 700 : 500, alpha: a },
        );
      }
    }
    g.text('7 Linear : 1 Full → giữ ngữ cảnh dài, cắt mạnh KV VRAM', right.x + right.w / 2, right.y + right.h - 18, { size: 10.5, color: C.cyan, align: 'center' });
  },
  metrics: () => [
    { label: 'Active / Total', value: `${vn(activeParamsForTopK(state.topK), 2)}B / 72,6B`, tone: 'lime' },
    { label: 'Tiết kiệm Compute', value: `~${vn(computeSavingsVsDense32B(state.topK), 0)}%`, tone: 'amber' },
    { label: 'Hybrid Ratio', value: '7 Delta : 1 Full', tone: 'magenta' },
  ],
};

const chapter2: Scene = {
  title: '3.072 Cloud TPU v4: 14T Tokens trong 17,8 ngày & Portability PyTorch ↔ JAX',
  duration: 11,
  idle: false,
  beats: () => {
    const days = tpuWallClockDays(state.tpuChips);
    return [
      { at: 0, text: `Ai2 + Google Cloud pretrain 14 nghìn tỷ tokens trên 1 slice 3.072 TPU v4 (768 host) qua JAX + MaxText + Cloud Pathways + Pallas kernels trong đúng 17,8 ngày (422 giờ, hiệu suất 96,3%).` },
      { at: 3.8, text: `Thử kéo thanh số chip TPU v4: ở mức ${vn(state.tpuChips, 0)} chip, cùng 14T tokens ước tính cần ~${vn(days, 1)} ngày — Cloud Pathways điều phối single-controller giúp mở rộng gần tuyến tính.` },
      { at: 7.4, text: 'Bí quyết kỹ thuật sống còn: trước khi scale, nhóm chuyển checkpoint qua lại giữa PyTorch (Olmo-core) và JAX (MaxText) trên cùng data loader để kiểm chứng đường loss khớp tuyệt đối!' },
    ];
  },
  formula: () => `${vn(state.tpuChips, 0)} TPU v4 (${Math.round(state.tpuChips / 4)} host) · 14T tokens ≈ ${vn(tpuWallClockDays(state.tpuChips), 1)} ngày  |  Thực nghiệm gốc: 3.072 chip = 17,8 ngày (96,3% eff.)`,
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.05, 1.15], narrow);

    // Left: Wall-clock days bar chart across TPU slice sizes
    const slices = [512, 1024, 2048, 3072];
    const labels = slices.map(s => `${s} TPU`);
    const daysVals = slices.map(s => tpuWallClockDays(s));
    const nearest = slices.reduce((best, s, i) => (Math.abs(s - state.tpuChips) < Math.abs(slices[best]! - state.tpuChips) ? i : best), 0);
    barChart(f, left, 'Thời gian train 14T tokens theo kích thước slice TPU v4 (ngày)', labels, daysVals, {
      max: 115,
      highlight: nearest,
      reveal: fast(t, 0.9),
      format: v => `${vn(v, 1)}d`,
      colors: slices.map((_, i) => (i === nearest ? C.amber : i === 3 ? C.lime : C.cyan)),
    });

    // Right: PyTorch (Olmo-core) vs JAX (MaxText) Loss Alignment verification
    g.panel(right.x, right.y, right.w, right.h, 'Đối chiếu Loss: PyTorch (Olmo-core) vs JAX (MaxText)', C.lime);
    const plot = new Plot(g, right, [0, 14], [1.6, 3.6], { l: 46, r: 16, t: 44, b: 36 });
    plot.axes({
      xTicks: [0, 3.5, 7, 10.5, 14],
      yTicks: [1.8, 2.2, 2.6, 3.0, 3.4],
      fx: v => `${v}T`,
      fy: v => vn(v, 1),
      xLabel: 'Tokens (nghìn tỷ)',
    });
    const prog = fast(t, 1.4);
    const steps = 48;
    const nShow = Math.max(2, Math.round(steps * prog));
    const ptCurve = Array.from({ length: nShow }, (_, i) => {
      const x = (i / (steps - 1)) * 14;
      const y = 1.78 + 1.68 * Math.exp(-0.34 * x) + 0.022 * Math.sin(x * 2.4);
      return [x, y] as const;
    });
    const jaxCurve = Array.from({ length: nShow }, (_, i) => {
      const x = (i / (steps - 1)) * 14;
      const y = 1.78 + 1.68 * Math.exp(-0.34 * x) + 0.022 * Math.sin(x * 2.4) + 0.012;
      return [x, y] as const;
    });
    plot.line(ptCurve, C.cyan, { width: 3.2, glow: 8 });
    plot.line(jaxCurve, C.amber, { width: 2.0, dash: [5, 4] });
    // Highlight checkpoint parity handoff at x = 2T
    const handX = plot.px(2.0);
    g.line([[handX, plot.box.y + 8], [handX, plot.box.y + plot.box.h]], alpha(C.lime, 0.55), { width: 1.3, dash: [3, 3] });
    g.text('Verify Checkpoint Parity', handX + 5, plot.box.y + 18, { size: 10, color: C.lime, weight: 650 });
    g.text('── PyTorch (Olmo-core)', plot.px(7.2), plot.py(3.25), { size: 10.5, color: C.cyan, weight: 650 });
    g.text('- - JAX (MaxText/Pathways)', plot.px(7.2), plot.py(3.0), { size: 10.5, color: C.amber, weight: 650 });
  },
  metrics: () => [
    { label: 'Slice đang chọn', value: `${vn(state.tpuChips, 0)} TPU v4`, tone: 'amber' },
    { label: 'Ước tính 14T', value: `${vn(tpuWallClockDays(state.tpuChips), 1)} ngày`, tone: 'lime' },
    { label: 'Hiệu suất gốc', value: '96,3% (422h)', tone: 'cyan' },
  ],
};

const chapter3: Scene = {
  title: 'NVIDIA Nemotron 3 & 3.5: 72 Dataset Công khai & Openness 83/100',
  duration: 10,
  idle: false,
  beats: () => {
    const p = nemoNow();
    return [
      { at: 0, text: 'Phần lớn mô hình "mở" chỉ phát hành file trọng số (open-weights). NVIDIA mở luôn 72 Hugging Face datasets dùng để train dòng Nemotron 3 & 3.5 (đạt 83/100 Artificial Analysis Openness Index).' },
      { at: 3.5, text: `Cấu hình đang xem (${p.name}): cốt lõi web sạch Nemotron-CC chiếm 9,1T tokens ở Ultra, phối hợp Code, Math, STEM và dữ liệu tổng hợp giúp tăng tốc hội tụ tới 4×.` },
      { at: 7, text: 'Ba tầng dữ liệu khép kín: Pretraining (20–25T tokens) → SFT (synthetic teacher đã kiểm duyệt) → RL NeMo Gym (unit test & schema verifier). Lưu ý: dữ liệu ảnh chỉ phát hành annotation + link nguồn do bản quyền.' },
    ];
  },
  formula: () => `${nemoNow().name}  |  Openness Index: ${nemoNow().opennessScore}/100  |  72 HF Datasets (Pretrain → SFT → NeMo Gym RL)`,
  render(f) {
    const { g, t, narrow } = f;
    const p = nemoNow();
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.3, 1], narrow);
    const palette = [C.cyan, C.lime, C.amber, C.violet, C.magenta];
    const isCount = p.id === 'stages';

    barChart(
      f,
      left,
      isCount ? 'Phân bổ 72 Hugging Face Datasets theo 3 giai đoạn (minh họa tỷ trọng)' : `Phân bổ thành phần corpus ${p.name} (nghìn tỷ tokens)`,
      p.slices.map(s => s.label),
      p.slices.map(s => s.tokensT),
      {
        max: isCount ? 48 : 13,
        reveal: fast(t, 0.9),
        format: v => (isCount ? `${vn(v, 0)} tập` : `${vn(v, 1)}T`),
        colors: p.slices.map((_, i) => palette[i % palette.length]!),
        highlight: 0,
      },
    );

    // Right: 3-stage pipeline + Openness scorecard
    g.panel(right.x, right.y, right.w, right.h, 'Chuỗi 3 tầng dữ liệu & Minh bạch (83/100)', C.amber);
    const cards = [
      { title: '1. Pretraining (20–25T)', desc: 'Nemotron-CC (9,1T), Code, Math, STEM, Law', col: C.cyan },
      { title: '2. SFT (Post-Training)', desc: 'Chat, Agentic tool use, SWE, Synthetic đã lọc', col: C.lime },
      { title: '3. RL (NeMo Gym)', desc: 'Môi trường chấm điểm unit-test & tool schema', col: C.violet },
    ];
    const pad = 14, ch = Math.max(46, (right.h - 104) / 3);
    cards.forEach((c, i) => {
      const cy = right.y + 42 + i * (ch + 8);
      const a = vis(t, 1.5 + i * 1.4, 3 + i * 1.4);
      g.ctx.fillStyle = alpha(c.col, 0.13 * a);
      g.ctx.strokeStyle = alpha(c.col, 0.72 * a);
      g.ctx.beginPath(); g.ctx.roundRect(right.x + pad, cy, right.w - pad * 2, ch, 9); g.ctx.fill(); g.ctx.stroke();
      g.text(c.title, right.x + pad + 12, cy + ch * 0.34, { size: 11.5, color: c.col, weight: 700, alpha: a });
      g.text(c.desc, right.x + pad + 12, cy + ch * 0.72, { size: 10.5, color: C.ink, alpha: a });
    });
    g.text('Lưu ý VLM: phát hành annotation + URL ảnh gốc (không phân phối file ảnh).', right.x + right.w / 2, right.y + right.h - 16, { size: 10, color: C.amber, align: 'center' });
  },
  metrics: () => [
    { label: 'Public Datasets', value: '72 tập HF', tone: 'cyan' },
    { label: 'Openness Index', value: '83 / 100', tone: 'lime' },
    { label: 'Nemotron-CC', value: '9,1T tokens', tone: 'amber' },
  ],
};

const chapter4: Scene = {
  title: 'Qwen-SVG: Hợp nhất Hình ảnh, Chữ viết, Chuyển động & Âm thanh MDCT trong 1 file SVG',
  duration: 11,
  idle: false,
  beats: () => {
    const fid = mdctFidelityPct(state.mdctTerms, state.bandNoise);
    return [
      { at: 0, text: 'Qwen-SVG (arXiv:2612.15631) không nén đa phương thức vào vector đen kín: toàn bộ một cảnh gồm hình, chuyển động, chữ viết và âm thanh đều viết bằng mã SVG có thể đọc và sửa tay!' },
      { at: 3.8, text: 'CodeImage/CodeVideo dùng <path>, <linearGradient>, <animateTransform>; CodeLanguage dùng <text> và nét ink/median; còn CodeAudio lưu hệ số lượng tử hóa MDCT trong thẻ <cosine> + <band>.' },
      { at: 7.4, text: `Kéo thanh số hệ số <cosine> (${state.mdctTerms}/16) để xem bộ giải mã JavaScript tổng hợp lại sóng âm ngay trong trình duyệt — độ khớp hiện tại đạt ${vn(fid, 1)}% (${state.bandNoise ? 'có' : 'tắt'} <band> noise)!` },
    ];
  },
  formula: () => `x[n] = Σ_{k=0..${state.mdctTerms - 1}} c_k·cos(π/N·(n+½+N/2)(k+½)) ${state.bandNoise ? '+ <band>' : ''}  |  Độ khớp sóng: ${vn(mdctFidelityPct(state.mdctTerms, state.bandNoise), 1)}%`,
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.05, 1.15], narrow);

    // Left: Unified SVG scene preview + executable code tags
    g.panel(left.x, left.y, left.w, left.h, '1 file .svg duy nhất = Vision + Motion + Text + Audio', C.violet);
    const sceneBox = { x: left.x + 16, y: left.y + 42, w: left.w - 32, h: Math.max(90, left.h * 0.44) };
    // Mini rendered SVG scene canvas
    const grad = g.ctx.createLinearGradient(sceneBox.x, sceneBox.y, sceneBox.x + sceneBox.w, sceneBox.y + sceneBox.h);
    grad.addColorStop(0, 'rgba(30,48,108,0.65)');
    grad.addColorStop(1, 'rgba(110,48,142,0.45)');
    g.ctx.fillStyle = grad;
    g.ctx.strokeStyle = alpha(C.cyan, 0.4);
    g.ctx.beginPath(); g.ctx.roundRect(sceneBox.x, sceneBox.y, sceneBox.w, sceneBox.h, 10); g.ctx.fill(); g.ctx.stroke();

    // Animated orbit / path (<animateTransform>)
    const ox = sceneBox.x + sceneBox.w * 0.28 + Math.sin(t * 1.4) * 24;
    const oy = sceneBox.y + sceneBox.h * 0.46 + Math.cos(t * 1.4) * 10;
    g.circle(ox, oy, 16, C.amber, { glow: 14 });
    // Vector wave path (<path>)
    const hillPts = Array.from({ length: 24 }, (_, i) => {
      const px = sceneBox.x + 8 + (i / 23) * (sceneBox.w - 16);
      const py = sceneBox.y + sceneBox.h - 14 - Math.sin(i * 0.35) * 16 - Math.cos(i * 0.2) * 8;
      return [px, py] as const;
    });
    g.line(hillPts, C.cyan, { width: 2.2, glow: 6 });
    // Editable <text> inside SVG
    g.text('<text> Qwen-SVG Scene </text>', sceneBox.x + sceneBox.w * 0.62, sceneBox.y + sceneBox.h * 0.36, { size: 11.5, color: C.white, align: 'center', weight: 700 });
    g.text('Editable DOM · Zero Neural Runtime', sceneBox.x + sceneBox.w * 0.62, sceneBox.y + sceneBox.h * 0.58, { size: 9.8, color: C.lime, align: 'center', mono: true });

    // Code lines underneath
    const lines = [
      { tag: '<path d="M..." fill="url(#g)"/>', note: 'CodeImage', col: C.cyan },
      { tag: '<animateTransform type="translate"/>', note: 'CodeVideo', col: C.amber },
      { tag: '<text> / <path class="ink"/>', note: 'CodeLanguage', col: C.violet },
      { tag: `<cosine k="${state.mdctTerms}"/> + <band ${state.bandNoise ? 'on' : 'off'}/>`, note: 'CodeAudio', col: C.lime },
    ];
    const lineY0 = sceneBox.y + sceneBox.h + 18;
    const lineStep = Math.min(24, (left.y + left.h - lineY0 - 8) / 4);
    lines.forEach((ln, i) => {
      const y = lineY0 + i * lineStep;
      g.text(ln.tag, left.x + 18, y, { size: 10.2, color: ln.col, mono: true });
      g.text(ln.note, left.x + left.w - 18, y, { size: 9.8, color: C.muted, align: 'right' });
    });

    // Right: Live MDCT Audio Reconstruction (Reference vs K-term <cosine> + <band>)
    g.panel(right.x, right.y, right.w, right.h, `Giải mã CodeAudio MDCT (${state.mdctTerms}/${MDCT_COEFFS.length} hệ số <cosine>)`, C.lime);
    const plot = new Plot(g, right, [0, 63], [-2.1, 2.1], { l: 42, r: 16, t: 44, b: 36 });
    plot.axes({
      xTicks: [0, 16, 32, 48, 63],
      yTicks: [-1.5, 0, 1.5],
      fx: v => `${v}`,
      fy: v => vn(v, 1),
      xLabel: 'Mẫu thời gian n (JS MDCT Decoder)',
    });
    const N = 64;
    const refPts = Array.from({ length: N }, (_, n) => [n, reconstructMdctSample(n, N, MDCT_COEFFS.length, true)] as const);
    const recPts = Array.from({ length: N }, (_, n) => [n, reconstructMdctSample(n, N, state.mdctTerms, state.bandNoise)] as const);
    plot.line(refPts, alpha(C.cyan, 0.45), { width: 1.6, dash: [4, 4] });
    plot.line(recPts, C.lime, { width: 2.5, glow: 8 });
    g.text('- - Sóng gốc (16 MDCT + band)', plot.px(2), plot.py(1.82), { size: 10, color: C.cyan });
    g.text(`── Tái tạo (${state.mdctTerms} <cosine>${state.bandNoise ? ' + <band>' : ''})`, plot.px(32), plot.py(1.82), { size: 10, color: C.lime, weight: 650 });
  },
  metrics: () => [
    { label: 'Hệ số <cosine>', value: `${state.mdctTerms} / 16`, tone: 'lime' },
    { label: 'Thẻ <band>', value: state.bandNoise ? 'Bật' : 'Tắt', tone: state.bandNoise ? 'cyan' : 'amber' },
    { label: 'Độ khớp sóng', value: `${vn(mdctFidelityPct(state.mdctTerms, state.bandNoise), 1)}%`, tone: 'amber' },
  ],
};

export const initMoeTpuMultimodalLab = () => glassLab('moe-tpu-multimodal', [chapter1, chapter2, chapter3, chapter4], lab => {
  lab.range('topk', v => `top-${v} / 256`, v => { state.topK = v; });
  lab.range('tpu', v => `${v} chip`, v => { state.tpuChips = v; });
  lab.on('[data-nemo]', 'click', el => {
    state.nemotronIdx = Number(el.dataset.nemo);
    lab.root.querySelectorAll<HTMLElement>('[data-nemo]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    lab.invalidate();
  });
  lab.range('mdct', v => `${v} hệ số`, v => { state.mdctTerms = v; });
  lab.on('[data-band]', 'click', el => {
    state.bandNoise = el.dataset.band === 'on';
    lab.root.querySelectorAll<HTMLElement>('[data-band]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    lab.invalidate();
  });
});
