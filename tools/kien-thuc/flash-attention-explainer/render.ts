import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, seg, split, vn } from '../../_shared/glass-lab/gfx';
import { barChart } from '../../_shared/glass-lab/views';
import {
  H100_SPECS,
  buildPipelineSchedule,
  hbmTraffic,
  onlineSoftmaxTrace,
  simulateFp8Incoherent,
} from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.68 + 0.32 * seg(t, a, b);
const fast = (t: number, d = 0.8) => 0.85 + 0.15 * seg(t, 0, d);

const state = {
  seqLen: 8192,
  blockSize: 128,
  pipeMode: 'fa3' as 'fa2' | 'fa3',
  stages: 3,
  blockStep: 5,
  peakLogit: 6.2,
  hadamard: true,
  blockQuant: true,
};

const chapter1: Scene = {
  title: 'Phân tầng SRAM vs HBM: Tránh ghi ma trận N×N ra bộ nhớ ngoài',
  duration: 10,
  idle: true,
  beats: () => {
    const io = hbmTraffic(state.seqLen, state.blockSize);
    return [
      { at: 0, text: `Attention chuẩn phải ghi toàn bộ ma trận S = QKᵀ và P = softmax(S) kích thước ${state.seqLen}×${state.seqLen} ra HBM (3,35 TB/s), tốn ${vn(io.standardBytesMB, 0)} MB đọc/ghi mỗi lớp.` },
      { at: 3.4, text: `FlashAttention cắt Q, K, V thành các khối nhỏ (B = ${state.blockSize}) vừa khít 228 KB SRAM trên mỗi SM của H100 (~19 TB/s): tính xong QKᵀ → softmax → PV ngay trên chip rồi mới ghi O.` },
      { at: 6.8, text: `Lưu lượng HBM giảm từ ${vn(io.standardBytesMB, 0)} MB xuống còn ${vn(io.flashBytesMB, 0)} MB (giảm ${vn(io.reductionRatio, 1)}×), biến bài toán từ nghẽn băng thông (memory-bound) về tận dụng Tensor Core.` },
    ];
  },
  formula: () => {
    const io = hbmTraffic(state.seqLen, state.blockSize);
    return `IO_chuẩn = Θ(N² + Nd) = ${vn(io.standardBytesMB, 0)} MB  vs  IO_Flash = Θ(N²d² / M_SRAM) = ${vn(io.flashBytesMB, 0)} MB  (↓ ${vn(io.reductionRatio, 1)}× HBM)`;
  },
  render(f) {
    const { g, t, time, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.18, 1], narrow);
    const rev = fast(t, 0.8);

    // Left: Architectural HBM <-> SRAM Tiling diagram
    g.panel(left.x, left.y, left.w, left.h, 'Luồng Tiling trên chip NVIDIA H100 (HBM ↔ SRAM)', C.cyan);
    const pad = 16;
    const hbmY = left.y + 42;
    const hbmH = Math.max(76, (left.h - 76) * 0.36);
    const sramY = hbmY + hbmH + 34;
    const sramH = Math.max(94, left.y + left.h - sramY - 14);

    // HBM box
    g.ctx.fillStyle = alpha(C.magenta, 0.1 * rev);
    g.ctx.strokeStyle = alpha(C.magenta, 0.65 * rev);
    g.ctx.lineWidth = 1.2;
    g.ctx.beginPath(); g.ctx.roundRect(left.x + pad, hbmY, left.w - pad * 2, hbmH, 10); g.ctx.fill(); g.ctx.stroke();
    g.text('HBM3 (80 GB · 3,35 TB/s — chậm)', left.x + pad + 12, hbmY + 16, { size: 11, color: C.magenta, weight: 650 });

    // Q, K, V, O matrix blocks in HBM
    const mats = [
      { name: 'Q', col: C.cyan, sub: 'N×d' },
      { name: 'K', col: C.amber, sub: 'N×d' },
      { name: 'V', col: C.lime, sub: 'N×d' },
      { name: 'O', col: C.violet, sub: 'N×d' },
    ];
    const mw = (left.w - pad * 2 - 48) / 4;
    const activeTile = Math.floor(time * 1.4) % 4;
    mats.forEach((m, i) => {
      const mx = left.x + pad + 12 + i * (mw + 8);
      const my = hbmY + 28;
      const mh = Math.max(30, hbmH - 38);
      g.ctx.fillStyle = alpha(m.col, 0.16);
      g.ctx.strokeStyle = alpha(m.col, 0.72);
      g.ctx.beginPath(); g.ctx.roundRect(mx, my, mw, mh, 6); g.ctx.fill(); g.ctx.stroke();
      // Highlight sliding tile band inside K and V
      if (m.name === 'K' || m.name === 'V') {
        const bandH = mh / 4;
        g.ctx.fillStyle = alpha(m.col, 0.75);
        g.ctx.fillRect(mx + 2, my + activeTile * bandH + 1, mw - 4, Math.max(4, bandH - 2));
      }
      g.text(`${m.name} (${m.sub})`, mx + mw / 2, my + mh / 2, { size: 11, color: C.ink, align: 'center', weight: 700, mono: true });
    });

    // Animated TMA transfer arrows HBM -> SRAM and O writeback SRAM -> HBM
    const pulse = 0.55 + 0.45 * Math.sin(time * 4.2);
    const ax1 = left.x + pad + 12 + mw * 1.6;
    const ax2 = left.x + left.w - pad - 12 - mw * 0.5;
    g.arrow(ax1, hbmY + hbmH + 2, ax1, sramY - 3, C.amber, { width: 2.2, glow: 8 * pulse });
    g.text(`TMA nạp khối B=${state.blockSize}`, ax1 + 10, hbmY + hbmH + 16, { size: 10.5, color: C.amber, weight: 650 });
    g.arrow(ax2, sramY - 2, ax2, hbmY + hbmH + 3, C.violet, { width: 2, dash: [4, 3] });
    g.text('Chỉ ghi O cuối cùng', ax2 - 8, hbmY + hbmH + 16, { size: 10, color: C.violet, align: 'right' });

    // SRAM On-Chip box
    g.ctx.fillStyle = alpha(C.cyan, 0.11 * rev);
    g.ctx.strokeStyle = alpha(C.cyan, 0.8 * rev);
    g.ctx.lineWidth = 1.4;
    g.ctx.beginPath(); g.ctx.roundRect(left.x + pad, sramY, left.w - pad * 2, sramH, 10); g.ctx.fill(); g.ctx.stroke();
    g.text('On-Chip SRAM (228 KB/SM · ~19 TB/s — siêu nhanh)', left.x + pad + 12, sramY + 16, { size: 11, color: C.cyan, weight: 650 });

    // 3 Fused stages inside SRAM
    const stages = [
      { title: '1. Qᵢ · Kⱼᵀ', desc: `Khối ${state.blockSize}×${state.blockSize}`, col: C.cyan },
      { title: '2. Online Softmax', desc: 'Cập nhật m, ℓ tại chỗ', col: C.amber },
      { title: '3. Oᵢ += P̃ᵢⱼ · Vⱼ', desc: 'Không ghi S, P ra HBM', col: C.lime },
    ];
    const sw = (left.w - pad * 2 - 44) / 3;
    const sy = sramY + 30;
    const sh = Math.max(44, sramH - 42);
    stages.forEach((st, i) => {
      const sx = left.x + pad + 10 + i * (sw + 12);
      const a = vis(t, i * 1.1, i * 1.1 + 1.4);
      g.ctx.fillStyle = alpha(st.col, 0.18 * a);
      g.ctx.strokeStyle = alpha(st.col, 0.82 * a);
      g.ctx.beginPath(); g.ctx.roundRect(sx, sy, sw, sh, 8); g.ctx.fill(); g.ctx.stroke();
      g.text(st.title, sx + sw / 2, sy + sh * 0.36, { size: 11, color: st.col, align: 'center', weight: 700, mono: true });
      g.text(st.desc, sx + sw / 2, sy + sh * 0.72, { size: 9.8, color: C.ink, align: 'center' });
      if (i < 2) g.arrow(sx + sw + 2, sy + sh / 2, sx + sw + 11, sy + sh / 2, C.ink, { width: 1.4, head: 6 });
    });

    // Right: HBM traffic curve vs sequence length N
    g.panel(right.x, right.y, right.w, right.h, 'Lưu lượng đọc/ghi HBM theo độ dài chuỗi N (MB)', C.amber);
    const maxN = 16384;
    const maxMB = hbmTraffic(maxN, state.blockSize).standardBytesMB * 1.06;
    const plot = new Plot(g, right, [512, maxN], [0, maxMB], { l: 54, r: 16, t: 44, b: 36 });
    plot.axes({
      xTicks: [1024, 4096, 8192, 12288, 16384],
      yTicks: [0, Math.round(maxMB * 0.33), Math.round(maxMB * 0.66), Math.round(maxMB)],
      fx: v => `${v / 1024}K`,
      fy: v => v >= 1000 ? `${vn(v / 1000, 1)}G` : `${vn(v, 0)}M`,
      xLabel: 'Độ dài ngữ cảnh N (tokens)',
    });
    const steps = 40;
    const stdPts = Array.from({ length: steps }, (_, i) => {
      const n = 512 + (i / (steps - 1)) * (maxN - 512);
      return [n, hbmTraffic(n, state.blockSize).standardBytesMB] as const;
    });
    const flashPts = Array.from({ length: steps }, (_, i) => {
      const n = 512 + (i / (steps - 1)) * (maxN - 512);
      return [n, hbmTraffic(n, state.blockSize).flashBytesMB] as const;
    });
    plot.line(stdPts, C.magenta, { width: 2.5, glow: 6 });
    plot.line(flashPts, C.lime, { width: 2.8, glow: 8 });

    // Current seqLen marker
    const curN = Math.min(maxN, state.seqLen);
    const cur = hbmTraffic(curN, state.blockSize);
    g.line([[plot.px(curN), plot.box.y], [plot.px(curN), plot.box.y + plot.box.h]], alpha(C.white, 0.35), { width: 1.2, dash: [3, 3] });
    g.circle(plot.px(curN), plot.py(cur.standardBytesMB), 5, C.magenta, { glow: 10 });
    g.circle(plot.px(curN), plot.py(cur.flashBytesMB), 5, C.lime, { glow: 10 });
    g.text('── Attention chuẩn O(N²)', plot.px(1200), plot.py(maxMB * 0.88), { size: 10.5, color: C.magenta, weight: 650 });
    g.text(`── FlashAttention (B=${state.blockSize})`, plot.px(1200), plot.py(maxMB * 0.76), { size: 10.5, color: C.lime, weight: 650 });
  },
  metrics: () => {
    const io = hbmTraffic(state.seqLen, state.blockSize);
    return [
      { label: 'HBM Chuẩn', value: `${vn(io.standardBytesMB, 0)} MB`, tone: 'magenta' },
      { label: 'HBM Flash', value: `${vn(io.flashBytesMB, 0)} MB`, tone: 'lime' },
      { label: 'Giảm I/O', value: `${vn(io.reductionRatio, 1)}×`, tone: 'cyan' },
    ];
  },
  table: () => {
    const lens = [1024, 2048, 4096, 8192, 16384];
    return {
      caption: `Ước lượng lưu lượng HBM (B=8, H=32, d=128, BF16) với kích thước khối B=${state.blockSize}`,
      headers: ['Độ dài N', 'Chuẩn (MB)', 'Flash (MB)', 'Giảm I/O'],
      rows: lens.map(n => {
        const r = hbmTraffic(n, state.blockSize);
        return [`${n / 1024}K`, vn(r.standardBytesMB, 1), vn(r.flashBytesMB, 1), `${vn(r.reductionRatio, 1)}×`];
      }),
    };
  },
};

const chapter2: Scene = {
  title: 'Warp-Specialization & Ping-Pong Scheduling trên Hopper (TMA + WGMMA)',
  duration: 10,
  idle: false,
  beats: () => {
    const sch = buildPipelineSchedule(state.pipeMode, state.stages);
    return [
      { at: 0, text: 'Trên H100, FlashAttention-2 chỉ khai thác ~35% đỉnh Tensor Core vì tất cả warp cùng nạp bộ nhớ, chờ đồng bộ rồi mới chạy lần lượt QKᵀ → Softmax → PV.' },
      { at: 3.4, text: 'FlashAttention-3 tách hẳn 1 Producer Warpgroup chuyên gọi phần cứng TMA nạp K, V vào hàng đợi vòng (circular SMEM buffer), còn 2 Consumer Warpgroup chạy WGMMA bất đồng bộ.' },
      { at: 6.8, text: `Chế độ đang xem (${state.pipeMode === 'fa3' ? 'FA3 Ping-Pong' : 'FA2 Đồng bộ'}): hiệu suất Tensor Core đạt ~${sch.tensorCoreUtilPct}%, rút tổng chu kỳ xử lý xuống ${vn(sch.makespan, 2)} đơn vị nhờ chồng lấp Softmax (SFU) lên GEMM!` },
    ];
  },
  formula: () => state.pipeMode === 'fa3'
    ? `Hopper FA3: Producer(TMA, ${state.stages} stages) ∥ Consumer WG1(WGMMA ↔ SFU) ∥ Consumer WG2(SFU ↔ WGMMA)  →  ~${buildPipelineSchedule('fa3', state.stages).tensorCoreUtilPct}% H100 Peak`
    : 'FA2 Synchronous: Load(K,V) → QKᵀ → Softmax(SFU stall) → PV  →  Tensor Core chờ ~65% thời gian (~35% Peak)',
  render(f) {
    const { g, t } = f;
    const sch = buildPipelineSchedule(state.pipeMode, state.stages);
    g.panel(f.safe.x, f.safe.y, f.safe.w, f.safe.h, state.pipeMode === 'fa3' ? 'Lịch thực thi Ping-Pong Bất đồng bộ (FlashAttention-3 trên H100)' : 'Lịch thực thi Tuần tự Đồng bộ (FlashAttention-2)', state.pipeMode === 'fa3' ? C.lime : C.amber);

    const padL = 134, padR = 24, padT = 56, padB = 54;
    const area = { x: f.safe.x + padL, y: f.safe.y + padT, w: f.safe.w - padL - padR, h: f.safe.h - padT - padB };
    const maxT = 10.6;
    const px = (v: number) => area.x + (v / maxT) * area.w;
    const laneNames = state.pipeMode === 'fa3'
      ? ['Producer (TMA)', 'Consumer WG1', 'Consumer WG2']
      : ['Memory Load', 'All Warps (Sync)', 'Idle / Unused'];
    const laneH = area.h / 3;

    // Gridlines and lane labels
    for (let tick = 0; tick <= 10; tick += 2) {
      g.line([[px(tick), area.y], [px(tick), area.y + area.h]], C.faint, { width: 1 });
      g.text(`${tick}t`, px(tick), area.y + area.h + 14, { size: 10.5, color: C.muted, align: 'center', mono: true });
    }
    laneNames.forEach((name, idx) => {
      const cy = area.y + idx * laneH + laneH / 2;
      g.line([[area.x, area.y + idx * laneH], [area.x + area.w, area.y + idx * laneH]], C.faint, { width: 1 });
      g.text(name, area.x - 10, cy, { size: 11.5, color: idx === 0 ? C.amber : idx === 1 ? C.cyan : C.lime, align: 'right', weight: 650 });
    });

    const colorMap = {
      tma: C.amber,
      gemm0: C.cyan,
      softmax: C.magenta,
      gemm1: C.lime,
      stall: C.red,
    } as const;

    const cursorT = (0.35 + 0.65 * seg(t, 0, 7.5)) * maxT;
    sch.slots.forEach(slot => {
      const sx = px(slot.start);
      const ex = px(Math.min(slot.end, Math.max(slot.start + 0.05, cursorT)));
      if (cursorT < slot.start && t > 0.2) {
        // Draw faint preview so frame 1 is never sparse
      }
      const fullEx = px(slot.end);
      const isRevealed = slot.start <= cursorT;
      const barY = area.y + slot.lane * laneH + 12;
      const barH = Math.max(26, laneH - 24);
      const col = colorMap[slot.kind];
      const drawW = Math.max(6, (isRevealed ? Math.max(ex, fullEx * 0.35 + sx * 0.65) : fullEx) - sx);
      const a = isRevealed ? 0.9 : 0.28;

      g.ctx.fillStyle = alpha(col, slot.kind === 'stall' ? 0.18 * a : 0.28 * a);
      g.ctx.strokeStyle = alpha(col, 0.9 * a);
      g.ctx.lineWidth = 1.4;
      g.ctx.beginPath(); g.ctx.roundRect(sx, barY, Math.min(fullEx - sx, drawW), barH, 6); g.ctx.fill(); g.ctx.stroke();

      if (fullEx - sx > 34) {
        g.text(slot.label, sx + (fullEx - sx) / 2, barY + barH / 2, { size: 10.5, color: C.ink, align: 'center', weight: 650, mono: true, alpha: a });
      }
    });

    // Makespan vertical marker
    const mx = px(sch.makespan);
    g.line([[mx, area.y - 6], [mx, area.y + area.h + 4]], C.white, { width: 1.5, dash: [4, 3] });
    g.tag(`Hoàn tất: ${vn(sch.makespan, 2)}t`, Math.min(area.x + area.w - 60, mx), area.y - 12, state.pipeMode === 'fa3' ? C.lime : C.amber);

    // Legend along bottom
    const legend = [
      { label: 'TMA Async Copy', col: C.amber },
      { label: 'WGMMA QKᵀ', col: C.cyan },
      { label: 'Softmax (SFU)', col: C.magenta },
      { label: 'WGMMA PV', col: C.lime },
    ];
    let lx = area.x;
    const ly = f.safe.y + f.safe.h - 18;
    legend.forEach(item => {
      g.circle(lx + 5, ly, 4.5, item.col);
      g.text(item.label, lx + 14, ly, { size: 10.5, color: C.muted });
      lx += g.measure(item.label, 10.5) + 34;
    });
  },
  metrics: () => {
    const sch = buildPipelineSchedule(state.pipeMode, state.stages);
    return [
      { label: 'Chế độ', value: state.pipeMode === 'fa3' ? 'FA3 Ping-Pong' : 'FA2 Sync', tone: state.pipeMode === 'fa3' ? 'lime' : 'amber' },
      { label: 'Tensor Core Util', value: `~${sch.tensorCoreUtilPct}%`, tone: 'cyan' },
      { label: 'Chu kỳ 3 khối', value: `${vn(sch.makespan, 2)}t`, tone: 'violet' },
    ];
  },
};

const chapter3: Scene = {
  title: 'Online Softmax: Cập nhật Max trượt và Hệ số hiệu chỉnh e^(m_old − m_new)',
  duration: 10,
  idle: false,
  beats: () => {
    const trace = onlineSoftmaxTrace(state.peakLogit);
    const cur = trace[state.blockStep - 1]!;
    return [
      { at: 0, text: 'Thách thức của tiling: để tính softmax chính xác mà không tràn số, ta cần max toàn cục của cả hàng S — nhưng lúc xử lý khối j ta chưa hề đọc tới các khối sau!' },
      { at: 3.4, text: `Online Softmax giải quyết bằng 2 biến chạy (m, ℓ): khi khối ${cur.block} có max cục bộ ${vn(cur.blockMax, 2)}, max trượt nhảy lên ${vn(cur.runningMax, 2)} và toàn bộ tích lũy cũ được nhân thu phóng bởi α = ${vn(cur.alphaRescale, 3)}.` },
      { at: 6.8, text: `Kết quả sau khối ${cur.block}: O_est = ${vn(cur.outputEst, 4)} (đích chính xác toàn cục = ${vn(cur.exactOutput, 4)}). Đến khối 6, sai số bằng 0 tuyệt đối mà không cần lưu ma trận N×N!` },
    ];
  },
  formula: () => {
    const cur = onlineSoftmaxTrace(state.peakLogit)[state.blockStep - 1]!;
    return `m⁽ʲ⁾ = max(m⁽ʲ⁻¹⁾, m̃⁽ʲ⁾) = ${vn(cur.runningMax, 2)}  |  α = exp(m⁽ʲ⁻¹⁾−m⁽ʲ⁾) = ${vn(cur.alphaRescale, 3)}  |  ℓ⁽ʲ⁾ = α·ℓ⁽ʲ⁻¹⁾ + Σexp(s−m⁽ʲ⁾) = ${vn(cur.runningDenom, 2)}`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const trace = onlineSoftmaxTrace(state.peakLogit);
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.15, 1], narrow);
    const curIdx = state.blockStep - 1;

    // Left: Running max m^(j) and rescale factor alpha across 6 blocks
    g.panel(left.x, left.y, left.w, left.h, 'Diễn biến Max trượt m⁽ʲ⁾ và hệ số hiệu chỉnh α qua 6 khối K,V', C.cyan);
    const plotL = new Plot(g, left, [0.5, 6.5], [0, Math.max(7.5, state.peakLogit + 1)], { l: 46, r: 16, t: 46, b: 36 });
    plotL.axes({
      xTicks: [1, 2, 3, 4, 5, 6],
      yTicks: [0, 2, 4, 6, 8],
      fx: v => `Khối ${v}`,
      fy: v => vn(v, 0),
      xLabel: 'Chỉ số khối K, V nạp vào SRAM',
    });

    const rev = fast(t, 0.9);
    const mPts = trace.map(s => [s.block, s.runningMax] as const);
    const bPts = trace.map(s => [s.block, s.blockMax] as const);
    plotL.line(bPts, alpha(C.amber, 0.55), { width: 1.8, dash: [4, 3] });
    plotL.line(mPts, C.cyan, { width: 2.8, glow: 8, alpha: rev });

    trace.forEach((s, i) => {
      const isCur = i === curIdx;
      const x = plotL.px(s.block);
      const y = plotL.py(s.runningMax);
      g.circle(x, plotL.py(s.blockMax), 4, C.amber);
      g.circle(x, y, isCur ? 7 : 4.5, isCur ? C.lime : C.cyan, { glow: isCur ? 14 : 4 });
      if (s.alphaRescale < 0.95 && i > 0) {
        g.tag(`α=${vn(s.alphaRescale, 2)}`, x, Math.max(plotL.box.y + 18, y - 18), i === 4 ? C.magenta : C.amber);
      }
    });
    g.text('── Max trượt m⁽ʲ⁾', plotL.px(0.8), plotL.py(Math.max(7.5, state.peakLogit + 1) - 0.5), { size: 10.5, color: C.cyan, weight: 650 });
    g.text('- - Max cục bộ m̃⁽ʲ⁾', plotL.px(0.8), plotL.py(Math.max(7.5, state.peakLogit + 1) - 1.2), { size: 10.5, color: C.amber });

    // Right: Output convergence O_est vs Exact global softmax output
    g.panel(right.x, right.y, right.w, right.h, 'Hội tụ đầu ra O⁽ʲ⁾ về nghiệm Softmax toàn cục', C.lime);
    const plotR = new Plot(g, right, [0.5, 6.5], [0.2, 1.02], { l: 48, r: 16, t: 46, b: 36 });
    plotR.axes({
      xTicks: [1, 2, 3, 4, 5, 6],
      yTicks: [0.2, 0.4, 0.6, 0.8, 1.0],
      fx: v => `K${v}`,
      fy: v => vn(v, 2),
      xLabel: 'Bước cộng dồn Online Softmax',
    });
    const exactY = trace[0]!.exactOutput;
    plotR.line([[0.5, exactY], [6.5, exactY]], C.amber, { width: 1.8, dash: [5, 4] });
    g.text(`Nghiệm chính xác toàn cục = ${vn(exactY, 4)}`, plotR.box.x + plotR.box.w - 6, plotR.py(exactY) - 11, { size: 10.5, color: C.amber, align: 'right', weight: 650 });

    const shown = trace.slice(0, state.blockStep).map(s => [s.block, s.outputEst] as const);
    if (shown.length >= 2) plotR.line(shown, C.lime, { width: 2.8, glow: 10 });
    shown.forEach(([bx, oy], i) => {
      g.circle(plotR.px(bx), plotR.py(oy), i === shown.length - 1 ? 6.5 : 4, C.lime, { glow: i === shown.length - 1 ? 14 : 4 });
    });
    const last = trace[curIdx]!;
    g.tag(`O⁽${last.block}⁾ = ${vn(last.outputEst, 4)}`, plotR.px(last.block), Math.min(plotR.box.y + plotR.box.h - 16, plotR.py(last.outputEst) + 22), C.lime);
  },
  metrics: () => {
    const cur = onlineSoftmaxTrace(state.peakLogit)[state.blockStep - 1]!;
    return [
      { label: 'Max trượt m', value: vn(cur.runningMax, 2), tone: 'cyan' },
      { label: 'Hệ số α', value: vn(cur.alphaRescale, 3), tone: 'amber' },
      { label: 'Sai số |O−O*|', value: vn(Math.abs(cur.outputEst - cur.exactOutput), 4), tone: 'lime' },
    ];
  },
};

const chapter4: Scene = {
  title: 'FP8 Incoherent Processing (Hadamard) & Hiệu năng H100 (740 → 1.200 TFLOP/s)',
  duration: 10,
  idle: false,
  beats: () => {
    const q = simulateFp8Incoherent(state.hadamard, state.blockQuant);
    return [
      { at: 0, text: 'FP8 nhân đôi tốc độ tính toán trên H100 (~1,2 PFLOP/s), nhưng các kênh outlier lớn gấp >10× ở LLM làm dải động E4M3 bị tràn, nghiền nát các thành phần nhỏ về 0.' },
      { at: 3.4, text: `Biến đổi trực giao Hadamard ngẫu nhiên (Q·H, K·H) dàn phẳng năng lượng outlier đồng đều trên mọi chiều mà không làm thay đổi tích vô hướng (QH)(KH)ᵀ = QKᵀ! Đỉnh cực đại hạ xuống ${vn(q.maxAbs, 2)}.` },
      { at: 6.8, text: `Kết hợp Block Quantization + Hadamard giảm sai số lượng tử hóa FP8 ${vn(q.errorReductionX, 2)}× (bài báo ghi nhận 2,6× thấp hơn baseline FP8) trong khi giữ thông lượng ~1.200 TFLOP/s.` },
    ];
  },
  formula: () => {
    const q = simulateFp8Incoherent(state.hadamard, state.blockQuant);
    return `(Q·D·H)(K·D·H)ᵀ = Q·Kᵀ  |  Đỉnh |x|_max = ${vn(q.maxAbs, 2)}  |  FP8 RMSE = ${vn(q.rmse, 4)} (↓ ${vn(q.errorReductionX, 2)}× so với FP8 thường)`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const q = simulateFp8Incoherent(state.hadamard, state.blockQuant);
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.18, 1], narrow);

    // Left: 32-channel activation profile before/after Hadamard rotation
    g.panel(left.x, left.y, left.w, left.h, state.hadamard ? 'Biên độ 32 kênh sau xoay Hadamard (dàn phẳng outlier)' : 'Biên độ 32 kênh thô (outlier chọc thủng dải động FP8)', state.hadamard ? C.lime : C.red);
    const plot = new Plot(g, left, [-0.5, 31.5], [-13, 13], { l: 42, r: 14, t: 46, b: 36 });
    plot.axes({
      xTicks: [0, 7, 15, 23, 31],
      yTicks: [-12, -6, 0, 6, 12],
      fx: v => `d${v}`,
      fy: v => vn(v, 0),
      xLabel: 'Chiều của head (d = 32 minh họa)',
    });
    const yZero = plot.py(0);
    g.line([[plot.box.x, yZero], [plot.box.x + plot.box.w, yZero]], alpha(C.white, 0.3), { width: 1 });

    // Quantization dynamic-range envelope +/- maxAbs
    g.line([[plot.box.x, plot.py(q.maxAbs)], [plot.box.x + plot.box.w, plot.py(q.maxAbs)]], alpha(C.amber, 0.55), { width: 1.2, dash: [4, 3] });
    g.line([[plot.box.x, plot.py(-q.maxAbs)], [plot.box.x + plot.box.w, plot.py(-q.maxAbs)]], alpha(C.amber, 0.55), { width: 1.2, dash: [4, 3] });

    const rev = fast(t, 0.85);
    const barW = Math.max(4, (plot.box.w / 32) * 0.68);
    q.procVec.forEach((val, i) => {
      const cx = plot.px(i);
      const yv = plot.py(val * rev);
      const isOutlier = Math.abs(val) > 4.5;
      const col = isOutlier ? C.red : state.hadamard ? C.lime : C.cyan;
      g.ctx.fillStyle = alpha(col, isOutlier ? 0.92 : 0.72);
      g.ctx.fillRect(cx - barW / 2, Math.min(yZero, yv), barW, Math.max(1.5, Math.abs(yv - yZero)));
    });
    g.text(`Ngưỡng scale FP8: ±${vn(q.maxAbs, 2)}`, plot.box.x + 8, plot.py(q.maxAbs) - 10, { size: 10.5, color: C.amber, weight: 650 });

    // Right: H100 SXM5 Forward Throughput (TFLOP/s) benchmark from arXiv:2407.08608
    barChart(
      f,
      right,
      'Thông lượng Forward trên NVIDIA H100 SXM5 (TFLOP/s)',
      ['PyTorch SDPA', 'FA-2 BF16', 'FA-3 BF16', 'FA-3 FP8'],
      [H100_SPECS.standardAttnTflops, H100_SPECS.fa2Bf16Tflops, H100_SPECS.fa3Bf16Tflops, H100_SPECS.fa3Fp8Tflops],
      {
        max: 1380,
        highlight: 3,
        reveal: fast(t, 0.9),
        format: v => `${vn(v, 0)} T`,
        colors: [C.muted, C.cyan, C.amber, C.lime],
        accent: C.amber,
      },
    );
  },
  metrics: () => {
    const q = simulateFp8Incoherent(state.hadamard, state.blockQuant);
    return [
      { label: 'Đỉnh |x|_max', value: vn(q.maxAbs, 2), tone: state.hadamard ? 'lime' : 'red' },
      { label: 'Giảm sai số FP8', value: `${vn(q.errorReductionX, 2)}×`, tone: 'cyan' },
      { label: 'H100 FA-3 FP8', value: '1.200 TFLOP/s', tone: 'amber' },
    ];
  },
};

export const initFlashAttentionLab = () => glassLab('flash-attention', [chapter1, chapter2, chapter3, chapter4], lab => {
  lab.range('seqlen', v => `${v / 1024}K tokens`, v => { state.seqLen = v; });
  lab.range('bsize', v => `B = ${v}`, v => { state.blockSize = v; });
  lab.on('[data-pipe]', 'click', el => {
    state.pipeMode = el.dataset.pipe as 'fa2' | 'fa3';
    lab.root.querySelectorAll<HTMLElement>('[data-pipe]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    lab.replay();
  });
  lab.range('stages', v => `${v} stages`, v => { state.stages = v; });
  lab.range('bstep', v => `Khối ${v} / 6`, v => { state.blockStep = v; });
  lab.range('peak', v => vn(v, 1), v => { state.peakLogit = v; });
  lab.on('[data-hadamard]', 'click', el => {
    state.hadamard = el.dataset.hadamard === 'on';
    lab.root.querySelectorAll<HTMLElement>('[data-hadamard]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    lab.invalidate();
  });
  lab.on('[data-bquant]', 'click', el => {
    state.blockQuant = el.dataset.bquant === 'on';
    lab.root.querySelectorAll<HTMLElement>('[data-bquant]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    lab.invalidate();
  });
});
