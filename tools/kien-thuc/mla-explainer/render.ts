import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, seg, split, vn } from '../../_shared/glass-lab/gfx';
import {
  DEEPSEEK_V3_MLA,
  absorptionDecodeCompare,
  decoupledRopeStats,
  fullModelKvCacheGB,
  kvPerTokenStats,
} from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.68 + 0.32 * seg(t, a, b);
const fast = (t: number, d = 0.8) => 0.85 + 0.15 * seg(t, 0, d);

const state = {
  dc: 512,
  nHeads: 128,
  absMode: 'absorbed' as 'naive' | 'absorbed',
  batchSize: 16,
  dRope: 64,
  curveBatch: 8,
};

const chapter1: Scene = {
  title: 'MHA vs GQA vs MLA: Nén chung K, V vào một vector tiềm ẩn duy nhất',
  duration: 10,
  idle: false,
  beats: () => {
    const kv = kvPerTokenStats(state.nHeads, state.dc);
    return [
      { at: 0, text: `MHA tiêu chuẩn (${state.nHeads} heads × 128 chiều) phải lưu riêng ${vn(kv.mhaElems, 0)} phần tử K, V mỗi token mỗi lớp. GQA-8 chia sẻ KV cho từng cụm 16 head để giảm xuống ${vn(kv.gqa8Elems, 0)} phần tử nhưng vẫn đánh đổi biểu diễn.` },
      { at: 3.4, text: `MLA của DeepSeek-V2/V3 chiếu hₜ xuống một vector tiềm ẩn chung cₜᴷⱽ kích thước d_c = ${state.dc} cộng khóa RoPE dùng chung d_R = 64 → chỉ còn ${vn(kv.mlaElems, 0)} phần tử trong KV cache!` },
      { at: 6.8, text: `Tổng dung lượng lưu trữ nhỏ hơn MHA tới ${vn(kv.mlaVsMhaSavingPct, 1)}% (tương đương GQA chỉ ${vn(kv.gqaEquivGroups, 2)} nhóm KV, và giảm 93,3% so với DeepSeek 67B) trong khi vẫn giữ đầy đủ ${state.nHeads} đầu attention độc lập.` },
    ];
  },
  formula: () => {
    const kv = kvPerTokenStats(state.nHeads, state.dc);
    return `Cache/token/lớp: MHA = 2·${state.nHeads}·128 = ${vn(kv.mhaElems, 0)}  |  GQA-8 = ${vn(kv.gqa8Elems, 0)}  |  MLA = d_c(${state.dc}) + d_R(64) = ${vn(kv.mlaElems, 0)} (≡ GQA-${vn(kv.gqaEquivGroups, 2)})`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const kv = kvPerTokenStats(state.nHeads, state.dc);
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.35, 1], narrow);

    // Left: Architectural comparison schematic (3 side-by-side columns: MHA, GQA-8, MLA)
    g.panel(left.x, left.y, left.w, left.h, 'So sánh đường đi KV Cache: MHA vs GQA-8 vs MLA', C.cyan);
    const cols = split({ x: left.x + 14, y: left.y + 42, w: left.w - 28, h: left.h - 54 }, [1, 1, 1.15], false, 10);

    const drawArchCard = (
      box: { x: number; y: number; w: number; h: number },
      title: string,
      subtitle: string,
      col: string,
      headCount: number,
      kvCount: number,
      isMla: boolean,
      a: number,
    ) => {
      g.ctx.fillStyle = alpha(col, 0.08 * a);
      g.ctx.strokeStyle = alpha(col, 0.58 * a);
      g.ctx.lineWidth = 1.2;
      g.ctx.beginPath(); g.ctx.roundRect(box.x, box.y, box.w, box.h, 10); g.ctx.fill(); g.ctx.stroke();

      g.text(title, box.x + box.w / 2, box.y + 16, { size: 12, color: col, align: 'center', weight: 700, alpha: a });
      g.text(subtitle, box.x + box.w / 2, box.y + 32, { size: 9.8, color: C.muted, align: 'center', mono: true, alpha: a });

      // Top row: Q heads
      const qY = box.y + 52;
      const qN = Math.min(8, headCount);
      const qW = (box.w - 24) / qN;
      for (let i = 0; i < qN; i++) {
        g.ctx.fillStyle = alpha(C.cyan, 0.35 * a);
        g.ctx.strokeStyle = alpha(C.cyan, 0.8 * a);
        g.ctx.fillRect(box.x + 12 + i * qW + 1, qY, Math.max(4, qW - 3), 14);
        g.ctx.strokeRect(box.x + 12 + i * qW + 1, qY, Math.max(4, qW - 3), 14);
      }
      g.text(`Q (${state.nHeads} heads)`, box.x + box.w / 2, qY - 8, { size: 9.5, color: C.cyan, align: 'center', alpha: a });

      // Middle: Cached KV blocks (highlighted box = stored in HBM!)
      const cacheY = box.y + box.h * 0.48;
      if (!isMla) {
        const kvW = (box.w - 24) / kvCount;
        for (let i = 0; i < kvCount; i++) {
          const kx = box.x + 12 + i * kvW + 1.5;
          g.ctx.fillStyle = alpha(col, 0.42 * a);
          g.ctx.strokeStyle = alpha(col, 0.9 * a);
          g.ctx.fillRect(kx, cacheY, Math.max(6, kvW - 3), 24);
          g.ctx.strokeRect(kx, cacheY, Math.max(6, kvW - 3), 24);
          // Connect Q heads to KV groups
          const groupRatio = qN / kvCount;
          const midQ = box.x + 12 + ((i + 0.5) * groupRatio) * qW;
          g.line([[midQ, qY + 15], [kx + (kvW - 3) / 2, cacheY - 2]], alpha(col, 0.45 * a), { width: 1 });
        }
        g.text('K, V lưu trong HBM', box.x + box.w / 2, cacheY + 36, { size: 9.8, color: C.ink, align: 'center', weight: 600, alpha: a });
      } else {
        // MLA bottleneck: single compact latent c_t^KV + tiny shared k_t^R
        const latW = (box.w - 30) * 0.72;
        const ropeW = (box.w - 30) * 0.24;
        const lx = box.x + 12;
        const rx = lx + latW + 6;

        // Fan-out lines from latent up-projection to all Q heads
        for (let i = 0; i < qN; i++) {
          const qx = box.x + 12 + (i + 0.5) * qW;
          g.line([[qx, qY + 15], [lx + latW / 2, cacheY - 2]], alpha(C.lime, 0.42 * a), { width: 1 });
        }
        g.ctx.fillStyle = alpha(C.lime, 0.35 * a);
        g.ctx.strokeStyle = alpha(C.lime, 0.95 * a);
        g.ctx.beginPath(); g.ctx.roundRect(lx, cacheY, latW, 26, 6); g.ctx.fill(); g.ctx.stroke();
        g.text(`cₜᴷⱽ (${state.dc})`, lx + latW / 2, cacheY + 13, { size: 10, color: C.ink, align: 'center', weight: 700, mono: true, alpha: a });

        g.ctx.fillStyle = alpha(C.amber, 0.35 * a);
        g.ctx.strokeStyle = alpha(C.amber, 0.95 * a);
        g.ctx.beginPath(); g.ctx.roundRect(rx, cacheY, ropeW, 26, 6); g.ctx.fill(); g.ctx.stroke();
        g.text('kᴿ', rx + ropeW / 2, cacheY + 13, { size: 9.5, color: C.amber, align: 'center', weight: 700, mono: true, alpha: a });

        g.text('Chỉ lưu latent nén!', box.x + box.w / 2, cacheY + 38, { size: 9.8, color: C.lime, align: 'center', weight: 700, alpha: a });
      }

      // Bottom input h_t
      const hY = box.y + box.h - 24;
      g.ctx.fillStyle = 'rgba(255,255,255,0.06)';
      g.ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      g.ctx.beginPath(); g.ctx.roundRect(box.x + 16, hY - 9, box.w - 32, 18, 5); g.ctx.fill(); g.ctx.stroke();
      g.text('Hidden hₜ (d=7168)', box.x + box.w / 2, hY, { size: 9.5, color: C.muted, align: 'center', mono: true, alpha: a });
    };

    drawArchCard(cols[0]!, 'MHA', `${vn(kv.mhaElems, 0)} phần tử`, C.magenta, 8, 8, false, vis(t, 0, 1.2));
    drawArchCard(cols[1]!, 'GQA-8', `${vn(kv.gqa8Elems, 0)} phần tử`, C.amber, 8, 2, false, vis(t, 1.2, 2.5));
    drawArchCard(cols[2]!, 'MLA (DeepSeek)', `${vn(kv.mlaElems, 0)} phần tử`, C.lime, 8, 1, true, vis(t, 2.4, 3.8));

    // Right: Log-scale horizontal capacity bars showing extreme KV compression
    g.panel(right.x, right.y, right.w, right.h, 'Dung lượng KV Cache / token / lớp (BF16)', C.lime);
    const items = [
      { label: `MHA (${state.nHeads} heads)`, kb: kv.mhaBytesPerLayer / 1024, col: C.magenta },
      { label: 'GQA-8 (8 KV groups)', kb: kv.gqa8BytesPerLayer / 1024, col: C.amber },
      { label: `MLA (d_c=${state.dc} + 64)`, kb: kv.mlaBytesPerLayer / 1024, col: C.lime },
    ];
    const maxKB = Math.max(4, items[0]!.kb);
    const rev = fast(t, 0.9);
    const padX = 18;
    const rowH = Math.max(54, (right.h - 90) / 3);
    items.forEach((it, i) => {
      const y = right.y + 50 + i * rowH;
      const frac = Math.max(0.035, (it.kb / maxKB) * rev);
      g.text(it.label, right.x + padX, y, { size: 11.5, color: C.ink, weight: 650 });
      g.text(`${vn(it.kb, 2)} KB`, right.x + right.w - padX, y, { size: 11.5, color: it.col, align: 'right', weight: 700, mono: true });
      const bw = (right.w - padX * 2) * frac;
      g.ctx.fillStyle = 'rgba(255,255,255,0.06)';
      g.ctx.beginPath(); g.ctx.roundRect(right.x + padX, y + 12, right.w - padX * 2, 16, 6); g.ctx.fill();
      g.ctx.fillStyle = alpha(it.col, 0.85);
      g.ctx.beginPath(); g.ctx.roundRect(right.x + padX, y + 12, bw, 16, 6); g.ctx.fill();
    });
    g.text(`MLA giảm ${vn(kv.mlaVsMhaSavingPct, 1)}% so với MHA cùng số head (≡ GQA-${vn(kv.gqaEquivGroups, 2)})`, right.x + right.w / 2, right.y + right.h - 20, { size: 10.5, color: C.lime, align: 'center', weight: 650 });
  },
  metrics: () => {
    const kv = kvPerTokenStats(state.nHeads, state.dc);
    return [
      { label: 'MLA / token / lớp', value: `${vn(kv.mlaElems, 0)} dims`, tone: 'lime' },
      { label: 'Giảm vs MHA', value: `${vn(kv.mlaVsMhaSavingPct, 1)}%`, tone: 'cyan' },
      { label: 'Tương đương GQA', value: `${vn(kv.gqaEquivGroups, 2)} nhóm`, tone: 'amber' },
    ];
  },
};

const chapter2: Scene = {
  title: 'Thủ thuật Hấp thụ Ma trận (Matrix Absorption): Decode trực tiếp trên cₜᴷⱽ',
  duration: 10,
  idle: true,
  beats: () => {
    const st = absorptionDecodeCompare(state.absMode, state.batchSize);
    return [
      { at: 0, text: 'Câu hỏi kỹ thuật sống còn: nếu ở mỗi bước decode ta phải nhân cₜᴷⱽ với Wᵁᴷ và Wᵁⱽ để giải nén lại thành 128 head K, V đầy đủ cho cả chuỗi 16K token, chi phí tính toán và băng thông sẽ phình to trở lại!' },
      { at: 3.4, text: 'Nhờ tính kết hợp của phép nhân ma trận, ta hấp thụ Wᵁᴷ trực tiếp vào Wᵁᵠ (tính q̃ₜ = qₜ·Wᵁᴷ chỉ một lần cho token hiện tại) và hấp thụ Wᵁⱽ vào ma trận đầu ra Wᴼ.' },
      { at: 6.8, text: `Chế độ ${state.absMode === 'absorbed' ? 'Matrix Absorption' : 'Giải nén ngây thơ'} (batch ${state.batchSize}, 16K ctx): đọc HBM ${vn(st.hbmReadMBPerStep, 1)} MB/bước/lớp — hấp thụ ma trận giữ nguyên lợi thế băng thông cực nhẹ của cₜᴷⱽ!` },
    ];
  },
  formula: () => state.absMode === 'absorbed'
    ? 'Score = (qₜᶜ)ᵀ (Wᵁᴷ cⱼᴷⱽ) = (qₜᶜ · Wᵁᴷ)ᵀ · cⱼᴷⱽ   &   Wᴼ · (Wᵁⱽ cⱼᴷⱽ) = (Wᴼ Wᵁⱽ) · cⱼᴷⱽ  (Không giải nén K, V!)'
    : 'Ngây thơ: Kⱼ = Wᵁᴷ·cⱼᴷⱽ ∈ ℝ^(128×128), Vⱼ = Wᵁⱽ·cⱼᴷⱽ  →  Giải nén lặp lại toàn bộ L token mỗi bước decode!',
  render(f) {
    const { g, t, time, narrow } = f;
    const naive = absorptionDecodeCompare('naive', state.batchSize);
    const abs = absorptionDecodeCompare('absorbed', state.batchSize);
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.35, 1], narrow);

    // Left: Dual algebraic flow diagram (Naive decompression vs Absorbed contraction)
    g.panel(left.x, left.y, left.w, left.h, 'Đường đi phép nhân tensor trong pha Decode (q_len = 1)', state.absMode === 'absorbed' ? C.lime : C.red);
    const pad = 16;
    const topBox = { x: left.x + pad, y: left.y + 44, w: left.w - pad * 2, h: (left.h - 68) * 0.46 };
    const botBox = { x: left.x + pad, y: topBox.y + topBox.h + 14, w: left.w - pad * 2, h: (left.h - 68) * 0.5 };

    // Top row: Naive flow
    const isNaive = state.absMode === 'naive';
    g.ctx.fillStyle = alpha(C.red, isNaive ? 0.14 : 0.05);
    g.ctx.strokeStyle = alpha(C.red, isNaive ? 0.85 : 0.3);
    g.ctx.beginPath(); g.ctx.roundRect(topBox.x, topBox.y, topBox.w, topBox.h, 10); g.ctx.fill(); g.ctx.stroke();
    g.text('1. Giải nén ngây thơ (tốn HBM & FLOPs lặp theo L)', topBox.x + 12, topBox.y + 16, { size: 11, color: isNaive ? C.red : C.muted, weight: 700 });

    const nNodes = [
      { x: 0.12, label: 'cⱼᴷⱽ (512)', col: C.lime },
      { x: 0.38, label: '× Wᵁᴷ (L lần)', col: C.red },
      { x: 0.65, label: 'Kⱼ (128×128)', col: C.magenta },
      { x: 0.90, label: 'qᵀ Kⱼ', col: C.cyan },
    ];
    const ny = topBox.y + topBox.h * 0.62;
    nNodes.forEach((nd, i) => {
      const cx = topBox.x + topBox.w * nd.x;
      const bw = Math.min(96, topBox.w * 0.21);
      g.ctx.fillStyle = alpha(nd.col, isNaive ? 0.22 : 0.08);
      g.ctx.strokeStyle = alpha(nd.col, isNaive ? 0.9 : 0.35);
      g.ctx.beginPath(); g.ctx.roundRect(cx - bw / 2, ny - 15, bw, 30, 6); g.ctx.fill(); g.ctx.stroke();
      g.text(nd.label, cx, ny, { size: 9.8, color: isNaive ? C.ink : C.muted, align: 'center', weight: 650, mono: true });
      if (i < nNodes.length - 1) {
        const nx = topBox.x + topBox.w * nNodes[i + 1]!.x - bw / 2 - 2;
        g.arrow(cx + bw / 2 + 2, ny, nx, ny, alpha(C.red, isNaive ? 0.85 : 0.3), { width: 1.5, head: 6 });
      }
    });

    // Bottom row: Absorbed flow
    const isAbs = state.absMode === 'absorbed';
    const pulse = 0.6 + 0.4 * Math.sin(time * 3.8);
    g.ctx.fillStyle = alpha(C.lime, isAbs ? 0.14 : 0.05);
    g.ctx.strokeStyle = alpha(C.lime, isAbs ? 0.9 : 0.3);
    g.ctx.lineWidth = isAbs ? 1.6 : 1;
    g.ctx.beginPath(); g.ctx.roundRect(botBox.x, botBox.y, botBox.w, botBox.h, 10); g.ctx.fill(); g.ctx.stroke();
    g.text('2. Matrix Absorption (Hấp thụ Wᵁᴷ vào Q · giữ cⱼᴷⱽ nguyên dạng nén)', botBox.x + 12, botBox.y + 16, { size: 11, color: isAbs ? C.lime : C.muted, weight: 700 });

    const ay = botBox.y + botBox.h * 0.58;
    const aNodes = [
      { x: 0.14, label: 'qₜᶜ (1 token)', col: C.cyan },
      { x: 0.42, label: 'q̃ₜ = qₜᶜ·Wᵁᴷ', col: C.amber },
      { x: 0.70, label: 'Dot vs cⱼᴷⱽ', col: C.lime },
      { x: 0.91, label: '×(WᴼWᵁⱽ)', col: C.violet },
    ];
    aNodes.forEach((nd, i) => {
      const cx = botBox.x + botBox.w * nd.x;
      const bw = Math.min(104, botBox.w * 0.22);
      g.ctx.fillStyle = alpha(nd.col, isAbs ? 0.24 : 0.08);
      g.ctx.strokeStyle = alpha(nd.col, isAbs ? 0.95 : 0.35);
      g.ctx.beginPath(); g.ctx.roundRect(cx - bw / 2, ay - 16, bw, 32, 6); g.ctx.fill(); g.ctx.stroke();
      g.text(nd.label, cx, ay, { size: 9.8, color: isAbs ? C.ink : C.muted, align: 'center', weight: 700, mono: true });
      if (i < aNodes.length - 1) {
        const nx = botBox.x + botBox.w * aNodes[i + 1]!.x - bw / 2 - 2;
        g.arrow(cx + bw / 2 + 2, ay, nx, ay, alpha(C.lime, isAbs ? 0.9 : 0.3), { width: 1.8, head: 7, glow: isAbs ? 6 * pulse : 0 });
      }
    });
    g.text('Tích q̃ₜ chỉ tính 1 lần cho token mới → cⱼᴷⱽ (512 chiều) ở lại cache suốt 128K token!', botBox.x + botBox.w / 2, botBox.y + botBox.h - 14, { size: 10, color: isAbs ? C.lime : C.muted, align: 'center' });

    // Right: HBM bandwidth per decode step vs Batch Size
    g.panel(right.x, right.y, right.w, right.h, 'Băng thông HBM đọc mỗi bước Decode (1 lớp, 16K ctx)', C.amber);
    const maxMB = absorptionDecodeCompare('naive', 64).hbmReadMBPerStep * 1.05;
    const plot = new Plot(g, right, [1, 64], [0, maxMB], { l: 54, r: 16, t: 46, b: 36 });
    plot.axes({
      xTicks: [1, 16, 32, 48, 64],
      yTicks: [0, Math.round(maxMB * 0.33), Math.round(maxMB * 0.66), Math.round(maxMB)],
      fx: v => `B=${v}`,
      fy: v => v >= 1000 ? `${vn(v / 1000, 1)}G` : `${vn(v, 0)}M`,
      xLabel: 'Batch size phục vụ đồng thời',
    });
    const rev = fast(t, 0.9);
    const bs = [1, 4, 8, 16, 24, 32, 48, 64];
    plot.line(bs.map(b => [b, absorptionDecodeCompare('naive', b).hbmReadMBPerStep] as const), C.red, { width: 2.3, dash: [5, 3], alpha: rev });
    plot.line(bs.map(b => [b, absorptionDecodeCompare('absorbed', b).hbmReadMBPerStep] as const), C.lime, { width: 3.0, glow: 9, alpha: rev });

    g.line([[plot.px(state.batchSize), plot.box.y], [plot.px(state.batchSize), plot.box.y + plot.box.h]], alpha(C.white, 0.35), { width: 1.2, dash: [3, 3] });
    g.circle(plot.px(state.batchSize), plot.py(naive.hbmReadMBPerStep), 5, C.red);
    g.circle(plot.px(state.batchSize), plot.py(abs.hbmReadMBPerStep), 6, C.lime, { glow: 12 });
    g.text('- - Giải nén K, V đầy đủ', plot.px(4), plot.py(maxMB * 0.88), { size: 10.5, color: C.red, weight: 650 });
    g.text('── Hấp thụ Wᵁᴷ (đọc cₜᴷⱽ)', plot.px(4), plot.py(maxMB * 0.76), { size: 10.5, color: C.lime, weight: 650 });
  },
  metrics: () => {
    const st = absorptionDecodeCompare(state.absMode, state.batchSize);
    return [
      { label: 'Đọc HBM / lớp', value: `${vn(st.hbmReadMBPerStep, 1)} MB`, tone: state.absMode === 'absorbed' ? 'lime' : 'red' },
      { label: 'Cường độ tính toán', value: `${vn(st.arithmeticIntensity, 1)} F/B`, tone: 'cyan' },
      { label: 'Tăng tốc băng thông', value: `${vn(st.relativeDecodeSpeedup, 1)}×`, tone: 'amber' },
    ];
  },
};

const chapter3: Scene = {
  title: 'Decoupled RoPE: Vì sao RoPE phá vỡ hấp thụ ma trận và cách tách kᶜ + kᴿ',
  duration: 10,
  idle: false,
  beats: () => {
    const r = decoupledRopeStats(state.dRope);
    return [
      { at: 0, text: 'Nếu gắn thẳng phép xoay RoPE Rₘ, Rₙ vào qₜ và kⱼ đã giải nén, tích vô hướng trở thành (qₜᶜ)ᵀ (Wᵁᵠ)ᵀ Rₙ₋ₘ Wᵁᴷ cⱼᴷⱽ — ma trận xoay Rₙ₋ₘ phụ thuộc vị trí (n−m) kẹt đúng giữa hai ma trận trọng số, phá hỏng việc gộp Wᵁᴷ vào Wᵁᵠ!' },
      { at: 3.5, text: 'Giải pháp tinh gọn của DeepSeek: tách mỗi head thành hai nhánh ghép nối — nhánh nội dung NoPE (128 chiều, không gắn RoPE nên hấp thụ hoàn toàn vào cₜᴷⱽ) và nhánh vị trí RoPE dùng chung duy nhất một vector kₜᴿ.' },
      { at: 7.0, text: `Với d_Rʰ = ${r.dRope} chiều (DeepSeek-V2/V3 chọn 64), phần phụ trội cache chỉ chiếm ${vn(r.ropeOverheadPct, 1)}% tổng vector lưu (${r.totalCachedDims} chiều), vừa bảo toàn Matrix Absorption vừa giữ độ phân giải vị trí ~${vn(r.posResolutionScore, 1)}%.` },
    ];
  },
  formula: () => `qₜ = [ qₜᶜ (NoPE, d=128) ; qₜᴿ (RoPE, d=${state.dRope}) ]  |  kⱼ = [ Wᵁᴷ cⱼᴷⱽ ; kⱼᴿ (shared d=${state.dRope}) ]  ⇒  qₜ·kⱼ = (qₜᶜWᵁᴷ)·cⱼᴷⱽ + (qₜᴿ)·kⱼᴿ`,
  render(f) {
    const { g, t, narrow } = f;
    const r = decoupledRopeStats(state.dRope);
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.22, 1], narrow);

    // Left: Commutativity breakdown vs Decoupled RoPE concatenation diagram
    g.panel(left.x, left.y, left.w, left.h, 'Phân tách NoPE (Hấp thụ được) + Shared RoPE (Vị trí)', C.violet);
    const pad = 16;
    const topH = (left.h - 70) * 0.42;
    const botY = left.y + 44 + topH + 14;
    const botH = left.y + left.h - botY - 14;

    // Top: Why naive RoPE breaks absorption
    g.ctx.fillStyle = alpha(C.red, 0.09);
    g.ctx.strokeStyle = alpha(C.red, 0.55);
    g.ctx.beginPath(); g.ctx.roundRect(left.x + pad, left.y + 44, left.w - pad * 2, topH, 10); g.ctx.fill(); g.ctx.stroke();
    g.text('Xung đột khi gắn RoPE trực tiếp lên K giải nén:', left.x + pad + 12, left.y + 60, { size: 11, color: C.red, weight: 700 });

    const midY1 = left.y + 44 + topH * 0.62;
    const eqParts = [
      { txt: '(Wᵁᵠ)ᵀ', col: C.cyan, x: 0.18 },
      { txt: 'Rₘᵀ Rₙ', col: C.red, x: 0.44 },
      { txt: 'Wᵁᴷ', col: C.amber, x: 0.68 },
      { txt: 'cⱼᴷⱽ', col: C.lime, x: 0.88 },
    ];
    eqParts.forEach((p, i) => {
      const px = left.x + pad + (left.w - pad * 2) * p.x;
      const bw = 58;
      g.ctx.fillStyle = alpha(p.col, i === 1 ? 0.28 : 0.16);
      g.ctx.strokeStyle = alpha(p.col, 0.9);
      g.ctx.beginPath(); g.ctx.roundRect(px - bw / 2, midY1 - 14, bw, 28, 6); g.ctx.fill(); g.ctx.stroke();
      g.text(p.txt, px, midY1, { size: 10.5, color: i === 1 ? C.white : p.col, align: 'center', weight: 700, mono: true });
    });
    g.text('✗ Ma trận xoay Rₙ₋ₘ chặn ở giữa → không thể gộp (Wᵁᵠ)ᵀ·Wᵁᴷ trước!', left.x + left.w / 2, left.y + 44 + topH - 12, { size: 9.8, color: C.red, align: 'center' });

    // Bottom: Decoupled RoPE solution
    const a2 = vis(t, 1.4, 3.0);
    g.ctx.fillStyle = alpha(C.lime, 0.09 * a2);
    g.ctx.strokeStyle = alpha(C.lime, 0.72 * a2);
    g.ctx.beginPath(); g.ctx.roundRect(left.x + pad, botY, left.w - pad * 2, botH, 10); g.ctx.fill(); g.ctx.stroke();
    g.text('Decoupled RoPE (DeepSeek-V2 / V3): tách thành 2 tổng độc lập', left.x + pad + 12, botY + 17, { size: 11, color: C.lime, weight: 700, alpha: a2 });

    const lane1Y = botY + botH * 0.42;
    const lane2Y = botY + botH * 0.76;
    // Branch 1: Content NoPE (Absorbed)
    g.ctx.fillStyle = alpha(C.cyan, 0.18 * a2);
    g.ctx.strokeStyle = alpha(C.cyan, 0.85 * a2);
    g.ctx.beginPath(); g.ctx.roundRect(left.x + pad + 12, lane1Y - 15, left.w - pad * 2 - 24, 30, 7); g.ctx.fill(); g.ctx.stroke();
    g.text('Nhánh 1 (NoPE, d=128/head):  (qₜᶜ · Wᵁᴷ) · cⱼᴷⱽ   ← Lưu cⱼᴷⱽ (512) · Hấp thụ 100%', left.x + left.w / 2, lane1Y, { size: 10, color: C.ink, align: 'center', weight: 650, mono: true, alpha: a2 });

    // Branch 2: Shared RoPE
    g.ctx.fillStyle = alpha(C.amber, 0.18 * a2);
    g.ctx.strokeStyle = alpha(C.amber, 0.85 * a2);
    g.ctx.beginPath(); g.ctx.roundRect(left.x + pad + 12, lane2Y - 15, left.w - pad * 2 - 24, 30, 7); g.ctx.fill(); g.ctx.stroke();
    g.text(`Nhánh 2 (RoPE, d=${state.dRope}):  RoPE(qₜᴿ) · RoPE(kⱼᴿ)   ← Lưu 1 vector kⱼᴿ chung cho 128 head!`, left.x + left.w / 2, lane2Y, { size: 10, color: C.amber, align: 'center', weight: 650, mono: true, alpha: a2 });

    // Right: Trade-off plot: d_R^h vs Positional Resolution & Cache Overhead %
    g.panel(right.x, right.y, right.w, right.h, 'Đánh đổi chiều RoPE tách rời d_Rʰ (0 → 128)', C.amber);
    const plot = new Plot(g, right, [0, 128], [0, 105], { l: 46, r: 16, t: 46, b: 36 });
    plot.axes({
      xTicks: [0, 32, 64, 96, 128],
      yTicks: [0, 25, 50, 75, 100],
      fx: v => `${v}`,
      fy: v => `${v}%`,
      xLabel: 'Số chiều khóa RoPE dùng chung d_Rʰ',
    });
    const rev = fast(t, 0.9);
    const xs = Array.from({ length: 33 }, (_, i) => i * 4);
    plot.line(xs.map(d => [d, decoupledRopeStats(d).posResolutionScore] as const), C.lime, { width: 2.6, glow: 8, alpha: rev });
    plot.line(xs.map(d => [d, decoupledRopeStats(d).ropeOverheadPct] as const), C.amber, { width: 2.2, dash: [5, 3], alpha: rev });

    // DeepSeek default d_R = 64 marker
    g.line([[plot.px(64), plot.box.y], [plot.px(64), plot.box.y + plot.box.h]], alpha(C.cyan, 0.35), { width: 1, dash: [3, 3] });
    g.text('DeepSeek=64', plot.px(64), plot.box.y + 12, { size: 9.5, color: C.cyan, align: 'center' });

    // Current slider marker
    g.circle(plot.px(state.dRope), plot.py(r.posResolutionScore), 6, C.lime, { glow: 12 });
    g.circle(plot.px(state.dRope), plot.py(r.ropeOverheadPct), 5, C.amber, { glow: 8 });
    g.text('── Độ phân giải vị trí', plot.px(8), plot.py(94), { size: 10.5, color: C.lime, weight: 650 });
    g.text('- - Tỷ trọng cache của kᴿ', plot.px(8), plot.py(82), { size: 10.5, color: C.amber });
  },
  metrics: () => {
    const r = decoupledRopeStats(state.dRope);
    return [
      { label: 'Tổng cache / lớp', value: `${r.totalCachedDims} dims`, tone: 'cyan' },
      { label: 'Phụ trội kᴿ', value: `${vn(r.ropeOverheadPct, 1)}%`, tone: 'amber' },
      { label: 'Phân giải vị trí', value: `${vn(r.posResolutionScore, 1)}%`, tone: 'lime' },
    ];
  },
};

const chapter4: Scene = {
  title: 'Dấu chân VRAM của KV Cache (4K → 128K) và Thông lượng Sinh 5,76×',
  duration: 10,
  idle: false,
  beats: () => {
    const mha128 = fullModelKvCacheGB('mha', state.curveBatch, 131072, state.dc);
    const gqa128 = fullModelKvCacheGB('gqa8', state.curveBatch, 131072, state.dc);
    const mla128 = fullModelKvCacheGB('mla', state.curveBatch, 131072, state.dc);
    return [
      { at: 0, text: `Trên cấu hình 61 lớp BF16 của DeepSeek-V3 với batch = ${state.curveBatch} yêu cầu chạy song song ở ngữ cảnh 128K tokens: MHA cần tới ${vn(mha128, 0)} GB chỉ riêng cho KV cache — vượt xa hoàn toàn một GPU H100 80 GB!` },
      { at: 3.4, text: `Ngay cả GQA-8 cũng tiêu thụ ${vn(gqa128, 1)} GB KV cache. Trong khi đó MLA chỉ chiếm đúng ${vn(mla128, 1)} GB — giải phóng không gian VRAM để tăng gấp nhiều lần kích thước batch phục vụ đồng thời.` },
      { at: 6.8, text: 'Kết quả công bố ở DeepSeek-V2 (arXiv:2405.04434): giảm 93,3% KV cache so với DeepSeek 67B, giảm 42,5% chi phí huấn luyện và đẩy thông lượng sinh tối đa lên 5,76×.' },
    ];
  },
  formula: () => `61 lớp BF16 · Batch=${state.curveBatch} · 128K ctx:  MHA = ${vn(fullModelKvCacheGB('mha', state.curveBatch, 131072, state.dc), 0)} GB  |  GQA-8 = ${vn(fullModelKvCacheGB('gqa8', state.curveBatch, 131072, state.dc), 1)} GB  |  MLA = ${vn(fullModelKvCacheGB('mla', state.curveBatch, 131072, state.dc), 1)} GB`,
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.32, 1], narrow);

    // Left: KV Cache GB vs Context Length (4K -> 128K) with H100 80 GB ceiling
    g.panel(left.x, left.y, left.w, left.h, `VRAM cho KV Cache 61 lớp BF16 (Batch = ${state.curveBatch}) vs Trần H100 80 GB`, C.cyan);
    const gqaMax = fullModelKvCacheGB('gqa8', state.curveBatch, 131072, state.dc);
    const yCap = Math.max(100, Math.ceil((gqaMax * 1.15) / 20) * 20);
    const plot = new Plot(g, left, [4, 128], [0, yCap], { l: 54, r: 16, t: 46, b: 36 });
    plot.axes({
      xTicks: [4, 32, 64, 96, 128],
      yTicks: [0, Math.round(yCap * 0.25), Math.round(yCap * 0.5), Math.round(yCap * 0.75), yCap],
      fx: v => `${v}K`,
      fy: v => `${v} GB`,
      xLabel: 'Độ dài ngữ cảnh (nghìn tokens)',
    });

    // H100 80 GB horizontal threshold line
    if (80 <= yCap) {
      plot.line([[4, 80], [128, 80]], C.red, { width: 1.6, dash: [6, 4] });
      g.text('Trần 1 GPU H100 (80 GB HBM)', plot.px(126), plot.py(80) - 10, { size: 10, color: C.red, align: 'right', weight: 700 });
    }

    const rev = fast(t, 0.9);
    const ctxs = [4, 16, 32, 48, 64, 80, 96, 112, 128];
    plot.clip(() => {
      plot.line(ctxs.map(k => [k, fullModelKvCacheGB('mha', state.curveBatch, k * 1024, state.dc)] as const), C.magenta, { width: 2.1, dash: [3, 3], alpha: rev });
      plot.line(ctxs.map(k => [k, fullModelKvCacheGB('gqa8', state.curveBatch, k * 1024, state.dc)] as const), C.amber, { width: 2.5, glow: 6, alpha: rev });
      plot.line(ctxs.map(k => [k, fullModelKvCacheGB('mla', state.curveBatch, k * 1024, state.dc)] as const), C.lime, { width: 3.0, glow: 10, alpha: rev });
    });

    const mla128 = fullModelKvCacheGB('mla', state.curveBatch, 131072, state.dc);
    const gqa128 = fullModelKvCacheGB('gqa8', state.curveBatch, 131072, state.dc);
    g.circle(plot.px(128), plot.py(mla128), 5.5, C.lime, { glow: 10 });
    g.tag(`MLA: ${vn(mla128, 1)} GB`, plot.px(108), Math.max(plot.box.y + 18, plot.py(mla128) - 18), C.lime);
    g.circle(plot.px(128), plot.py(Math.min(yCap, gqa128)), 4.5, C.amber);

    g.text('·· MHA (tràn ngoài thang)', plot.px(8), plot.py(yCap * 0.92), { size: 10, color: C.magenta });
    g.text('── GQA-8', plot.px(8), plot.py(yCap * 0.82), { size: 10.5, color: C.amber, weight: 650 });
    g.text(`── MLA (d_c=${state.dc})`, plot.px(8), plot.py(yCap * 0.72), { size: 10.5, color: C.lime, weight: 650 });

    // Right: DeepSeek-V2 / V3 Paper Scorecard
    g.panel(right.x, right.y, right.w, right.h, 'Số liệu gốc DeepSeek-V2 & V3', C.lime);
    const cards = [
      { k: 'Giảm KV Cache (vs DeepSeek 67B)', v: `${vn(DEEPSEEK_V3_MLA.v2KvReductionVs67BPct, 1)}%`, sub: 'arXiv:2405.04434 · 576 dims/token/lớp', col: C.lime },
      { k: 'Tăng thông lượng sinh tối đa', v: `${vn(DEEPSEEK_V3_MLA.v2ThroughputGainX, 2)}×`, sub: 'Nhờ tăng batch size trên cùng VRAM', col: C.cyan },
      { k: 'Cấu hình DeepSeek-V3 (671B MoE)', v: 'd_c=512 · d_R=64', sub: '61 lớp · 128 heads · d_model=7.168', col: C.amber },
    ];
    const pad = 14;
    const ch = Math.max(54, (right.h - 74) / 3);
    cards.forEach((c, i) => {
      const cy = right.y + 44 + i * (ch + 8);
      const a = vis(t, i * 1.1, i * 1.1 + 1.5);
      g.ctx.fillStyle = alpha(c.col, 0.12 * a);
      g.ctx.strokeStyle = alpha(c.col, 0.72 * a);
      g.ctx.beginPath(); g.ctx.roundRect(right.x + pad, cy, right.w - pad * 2, ch, 9); g.ctx.fill(); g.ctx.stroke();
      g.text(c.k, right.x + pad + 12, cy + ch * 0.28, { size: 10.5, color: C.muted, alpha: a });
      g.text(c.v, right.x + pad + 12, cy + ch * 0.62, { size: 15, color: c.col, weight: 700, mono: true, alpha: a });
      g.text(c.sub, right.x + right.w - pad - 10, cy + ch * 0.76, { size: 9.5, color: C.ink, align: 'right', alpha: a });
    });
  },
  metrics: () => [
    { label: 'MLA @ 128K', value: `${vn(fullModelKvCacheGB('mla', state.curveBatch, 131072, state.dc), 1)} GB`, tone: 'lime' },
    { label: 'GQA-8 @ 128K', value: `${vn(fullModelKvCacheGB('gqa8', state.curveBatch, 131072, state.dc), 1)} GB`, tone: 'amber' },
    { label: 'MHA @ 128K', value: `${vn(fullModelKvCacheGB('mha', state.curveBatch, 131072, state.dc), 0)} GB`, tone: 'magenta' },
  ],
  table: () => ({
    caption: `KV Cache toàn mô hình 61 lớp BF16 (GB) tại Batch = ${state.curveBatch}, d_c = ${state.dc}`,
    headers: ['Ngữ cảnh', 'MHA (GB)', 'GQA-8 (GB)', 'MLA (GB)'],
    rows: [4, 16, 32, 64, 128].map(k => [
      `${k}K`,
      vn(fullModelKvCacheGB('mha', state.curveBatch, k * 1024, state.dc), 1),
      vn(fullModelKvCacheGB('gqa8', state.curveBatch, k * 1024, state.dc), 1),
      vn(fullModelKvCacheGB('mla', state.curveBatch, k * 1024, state.dc), 2),
    ]),
  }),
};

export const initMlaLab = () => glassLab('mla', [chapter1, chapter2, chapter3, chapter4], lab => {
  lab.range('dc', v => `d_c = ${v}`, v => { state.dc = v; });
  lab.range('nheads', v => `${v} heads`, v => { state.nHeads = v; });
  lab.on('[data-absmode]', 'click', el => {
    state.absMode = el.dataset.absmode as 'naive' | 'absorbed';
    lab.root.querySelectorAll<HTMLElement>('[data-absmode]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    lab.invalidate();
  });
  lab.range('batch', v => `Batch ${v}`, v => { state.batchSize = v; });
  lab.range('drope', v => `d_R = ${v}`, v => { state.dRope = v; });
  lab.range('cbatch', v => `Batch ${v}`, v => { state.curveBatch = v; });
});
