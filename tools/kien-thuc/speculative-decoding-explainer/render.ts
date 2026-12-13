import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, clamp, ramp, seg, split, vn, type Point } from '../../_shared/glass-lab/gfx';
import {
  buildDraftTree,
  buildTreeAttentionMask,
  computeRejectionAudit,
  expectedTokensPerCycle,
  optimalLookahead,
  speculativeSpeedup,
  type ContextRegime,
  type RejectionPreset,
  type TreeMode,
} from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.68 + 0.32 * seg(t, a, b);
const fast = (t: number, d = 0.8) => 0.85 + 0.15 * seg(t, 0, d);

const state = {
  lookaheadK: 5,
  alphaRate: 0.78,
  costRatioC: 0.06,
  presetId: 'moderate' as RejectionPreset['id'],
  treeMode: 'dynamic' as TreeMode,
  regime: 'code' as ContextRegime,
};

const SAMPLE_TOKENS = ['def', 'solve', '(x):', 'return', 'x', '*', 'x', '+', '1'];

const chapter1: Scene = {
  title: 'Dòng thời gian Draft-Then-Verify: 1 Token/Pass vs K Draft + 1 Verify Song song',
  duration: 11,
  idle: false,
  beats: () => {
    const tau = expectedTokensPerCycle(state.alphaRate, state.lookaheadK);
    const sp = speculativeSpeedup(state.alphaRate, state.lookaheadK, state.costRatioC);
    return [
      {
        at: 0,
        text: 'Decode autoregressive thông thường bị nghẽn băng thông HBM: mỗi token buộc GPU đọc lại hàng chục GB trọng số chỉ để nhân 1 vector — bỏ phí >95% sức tính toán của Tensor Cores.',
      },
      {
        at: 3.8,
        text: `Speculative Decoding (Leviathan et al., arXiv:2211.17192) cho mô hình Draft siêu nhẹ đoán trước K = ${state.lookaheadK} token, rồi gửi cả khối qua mô hình Target xác minh song song chỉ trong ĐÚNG 1 lượt forward pass (cùng chi phí đọc HBM!).`,
      },
      {
        at: 7.4,
        text: `Với tỷ lệ chấp nhận α = ${vn(state.alphaRate, 2)} và chi phí draft c = ${vn(state.costRatioC * 100, 0)}%, mỗi chu kỳ sinh trung bình τ = ${vn(tau, 2)} token (gồm token thưởng miễn phí) → tăng tốc thực tế ${vn(sp, 2)}× mà phân phối đầu ra GIỐNG HỆT 100%.`,
      },
    ];
  },
  formula: () =>
    `K = ${state.lookaheadK} · α = ${vn(state.alphaRate, 2)} · c = ${vn(state.costRatioC, 2)}  |  E[#tokens] = (1 − α^(K+1))/(1 − α) = ${vn(expectedTokensPerCycle(state.alphaRate, state.lookaheadK), 2)}  |  Speedup = ${vn(speculativeSpeedup(state.alphaRate, state.lookaheadK, state.costRatioC), 2)}×`,
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.45, 1], narrow);
    const tau = expectedTokensPerCycle(state.alphaRate, state.lookaheadK);
    const sp = speculativeSpeedup(state.alphaRate, state.lookaheadK, state.costRatioC);
    const prog = fast(t, 1.2);

    // Deterministic accepted count closest to expected draft acceptances (tau - 1)
    const draftAccepted = Math.min(state.lookaheadK, Math.max(0, Math.round(tau - 1)));
    const emittedCount = draftAccepted + 1; // +1 bonus or corrected token from target pass

    // Left: Wall-Clock Timeline Comparison (Autoregressive vs Speculative)
    g.panel(left.x, left.y, left.w, left.h, `So sánh thời gian thực để sinh ${emittedCount} token (1 đơn vị = 1 Target Forward Pass)`, C.cyan);
    const padX = 18;
    const laneW = left.w - padX * 2;
    const totalUnits = Math.max(emittedCount, state.lookaheadK * state.costRatioC + 1.4, 4.5);
    const pxPerUnit = laneW / totalUnits;

    // Lane 1: Vanilla Autoregressive (emittedCount sequential heavy Target passes)
    const y1 = left.y + 62;
    g.text(`1. Autoregressive chuẩn (${emittedCount} lần đọc trọn vẹn trọng số Target LLM từ HBM)`, left.x + padX, y1 - 14, {
      size: 10.8,
      color: C.amber,
      weight: 700,
    });
    const blockH = 44;
    for (let i = 0; i < emittedCount; i++) {
      const a = vis(t, i * 0.55, 0.9 + i * 0.55);
      const bx = left.x + padX + i * pxPerUnit;
      const bw = Math.max(14, pxPerUnit - 5);
      g.ctx.fillStyle = alpha(C.amber, 0.22 * a);
      g.ctx.strokeStyle = alpha(C.amber, 0.85 * a);
      g.ctx.lineWidth = 1.2;
      g.ctx.beginPath();
      g.ctx.roundRect(bx, y1, bw, blockH, 7);
      g.ctx.fill();
      g.ctx.stroke();
      g.text(`T${i + 1}`, bx + bw / 2, y1 + 15, { size: 10, color: C.amber, align: 'center', mono: true, weight: 700, alpha: a });
      g.text(SAMPLE_TOKENS[i % SAMPLE_TOKENS.length]!, bx + bw / 2, y1 + 31, { size: 9.8, color: C.ink, align: 'center', mono: true, alpha: a });
    }
    g.text(`Tổng thời gian: ${emittedCount},0 × T_target`, left.x + padX + emittedCount * pxPerUnit, y1 + blockH + 13, {
      size: 10,
      color: C.amber,
      align: 'right',
      mono: true,
    });

    // Lane 2: Speculative Decoding (K small Draft steps + 1 parallel Target Verify pass)
    const y2 = y1 + blockH + 54;
    const specTime = state.lookaheadK * state.costRatioC + 1.0;
    g.text(`2. Speculative Decoding (K = ${state.lookaheadK} bước Draft siêu nhẹ + 1 lượt Target Verify song song)`, left.x + padX, y2 - 14, {
      size: 10.8,
      color: C.lime,
      weight: 700,
    });

    // Draw K draft blocks
    const draftStepW = Math.max(8, pxPerUnit * state.costRatioC);
    const totalDraftVisualW = Math.min(laneW * 0.42, Math.max(state.lookaheadK * 12, state.lookaheadK * draftStepW));
    const singleDraftW = totalDraftVisualW / state.lookaheadK;
    for (let k = 0; k < state.lookaheadK; k++) {
      const a = vis(t, 0.3 + k * 0.3, 1.0 + k * 0.3);
      const dx = left.x + padX + k * singleDraftW;
      g.ctx.fillStyle = alpha(C.cyan, 0.24 * a);
      g.ctx.strokeStyle = alpha(C.cyan, 0.85 * a);
      g.ctx.lineWidth = 1;
      g.ctx.beginPath();
      g.ctx.roundRect(dx, y2 + 4, Math.max(6, singleDraftW - 2), blockH - 8, 5);
      g.ctx.fill();
      g.ctx.stroke();
      if (singleDraftW >= 18) {
        g.text(`d${k + 1}`, dx + (singleDraftW - 2) / 2, y2 + blockH / 2, { size: 9, color: C.cyan, align: 'center', mono: true, weight: 700, alpha: a });
      }
    }

    // 1 Parallel Target Verify pass immediately after Draft blocks
    const vx = left.x + padX + totalDraftVisualW + 6;
    const vw = Math.max(76, pxPerUnit);
    const aVer = vis(t, 2.2, 3.6);
    g.ctx.save();
    g.ctx.fillStyle = alpha(C.lime, 0.24 * aVer);
    g.ctx.strokeStyle = alpha(C.lime, 0.92 * aVer);
    g.ctx.shadowColor = C.lime;
    g.ctx.shadowBlur = 10;
    g.ctx.lineWidth = 1.6;
    g.ctx.beginPath();
    g.ctx.roundRect(vx, y2, vw, blockH, 8);
    g.ctx.fill();
    g.ctx.stroke();
    g.ctx.restore();
    g.text('TARGET VERIFY', vx + vw / 2, y2 + 15, { size: 9.8, color: C.lime, align: 'center', mono: true, weight: 700, alpha: aVer });
    g.text(`song song ${state.lookaheadK + 1} vị trí`, vx + vw / 2, y2 + 31, { size: 9.5, color: C.ink, align: 'center', alpha: aVer });

    // Token verification outcome pills underneath Lane 2
    const pillY = y2 + blockH + 26;
    const nPills = state.lookaheadK + 1;
    const pillGap = 6;
    const pillW = Math.min(72, (laneW - pillGap * (nPills - 1)) / nPills);
    for (let i = 0; i < nPills; i++) {
      const px = left.x + padX + i * (pillW + pillGap);
      let status: 'accept' | 'reject' | 'bonus' | 'drop';
      if (i < draftAccepted) status = 'accept';
      else if (i === draftAccepted) status = draftAccepted === state.lookaheadK ? 'bonus' : 'reject';
      else status = 'drop';

      const col = status === 'accept' ? C.lime : status === 'bonus' ? C.cyan : status === 'reject' ? C.magenta : C.muted;
      const tag = status === 'accept' ? '✓ Giữ' : status === 'bonus' ? '+ Thưởng' : status === 'reject' ? '↻ Sửa' : '✕ Bỏ';
      const a = vis(t, 3.0 + i * 0.35, 4.2 + i * 0.35);

      g.ctx.fillStyle = alpha(col, status === 'drop' ? 0.08 : 0.20 * a);
      g.ctx.strokeStyle = alpha(col, status === 'drop' ? 0.3 : 0.85 * a);
      g.ctx.lineWidth = 1.1;
      g.ctx.beginPath();
      g.ctx.roundRect(px, pillY, pillW, 38, 7);
      g.ctx.fill();
      g.ctx.stroke();

      g.text(SAMPLE_TOKENS[i % SAMPLE_TOKENS.length]!, px + pillW / 2, pillY + 13, {
        size: 9.5,
        color: status === 'drop' ? C.muted : C.ink,
        align: 'center',
        mono: true,
        weight: 650,
        alpha: a,
      });
      g.text(tag, px + pillW / 2, pillY + 28, { size: 8.8, color: col, align: 'center', weight: 700, alpha: a });
    }

    // Time saved annotation at bottom of left panel
    g.text(
      `Thời gian Speculative: ${vn(specTime, 2)} × T_target  →  Sinh ${emittedCount} token (kỳ vọng τ = ${vn(tau, 2)})`,
      left.x + padX,
      left.y + left.h - 18,
      { size: 10.2, color: C.lime, mono: true, weight: 650 },
    );

    // Right: Analytical Breakdown & Memory-Bound Roofline Note
    g.panel(right.x, right.y, right.w, right.h, 'Cân bằng toán học & Nút thắt HBM', C.lime);
    const cards = [
      {
        title: 'Số token kỳ vọng / 1 chu kỳ (τ)',
        val: `${vn(tau, 2)} tokens  (tối đa ${state.lookaheadK + 1})`,
        sub: `Công thức hình học: (1 − ${vn(state.alphaRate, 2)}^${state.lookaheadK + 1}) / (1 − ${vn(state.alphaRate, 2)})`,
        col: C.cyan,
      },
      {
        title: 'Hệ số tăng tốc thực (Wall-Time Speedup)',
        val: `${vn(sp, 2)}× so với Autoregressive`,
        sub: `Mẫu số chi phí chu kỳ: ${state.lookaheadK} × ${vn(state.costRatioC, 2)} + 1 = ${vn(specTime, 2)} T_target`,
        col: sp >= 1.0 ? C.lime : C.red,
      },
      {
        title: 'Vì sao Verify song song gần như miễn phí?',
        val: 'Batch-1 Decode chỉ dùng < 1% Tensor Cores',
        sub: 'Đọc trọng số 1 lần cho K+1 token tăng cường độ số học lên (K+1)×',
        col: C.violet,
      },
    ];
    const pad = 14;
    const ch = Math.max(54, (right.h - 78) / 3);
    cards.forEach((c, i) => {
      const cy = right.y + 44 + i * (ch + 8);
      const a = clamp(prog * vis(t, 0.8 + i * 1.1, 2.2 + i * 1.1), 0.65, 1);
      g.ctx.fillStyle = alpha(c.col, 0.13 * a);
      g.ctx.strokeStyle = alpha(c.col, 0.68 * a);
      g.ctx.lineWidth = 1.1;
      g.ctx.beginPath();
      g.ctx.roundRect(right.x + pad, cy, right.w - pad * 2, ch, 9);
      g.ctx.fill();
      g.ctx.stroke();
      g.text(c.title, right.x + pad + 10, cy + ch * 0.24, { size: 10.2, color: c.col, weight: 700, alpha: a });
      g.text(c.val, right.x + pad + 10, cy + ch * 0.54, { size: 11.4, color: C.ink, weight: 700, alpha: a });
      g.text(c.sub, right.x + pad + 10, cy + ch * 0.80, { size: 9.4, color: C.muted, alpha: a });
    });
  },
  metrics: () => [
    { label: 'Kỳ vọng τ / chu kỳ', value: `${vn(expectedTokensPerCycle(state.alphaRate, state.lookaheadK), 2)} tok`, tone: 'cyan' },
    { label: 'Tăng tốc thực', value: `${vn(speculativeSpeedup(state.alphaRate, state.lookaheadK, state.costRatioC), 2)}×`, tone: speculativeSpeedup(state.alphaRate, state.lookaheadK, state.costRatioC) >= 1 ? 'lime' : 'red' },
    { label: 'Lookahead / α', value: `K=${state.lookaheadK} · α=${vn(state.alphaRate, 2)}`, tone: 'amber' },
  ],
};

const chapter2: Scene = {
  title: 'Chứng minh Lossless Rejection Sampling: p(x) vs q(x) & Phân phối phần dư',
  duration: 11,
  idle: false,
  beats: () => {
    const audit = computeRejectionAudit(state.presetId);
    return [
      {
        at: 0,
        text: 'Lo ngại lớn nhất khi dùng mô hình Draft nhỏ đoán trước là: liệu chất lượng câu trả lời có bị "lây" sai số từ mô hình nhỏ không? Câu trả lời toán học của Leviathan et al. là KHÔNG — sai lệch phân phối bằng ĐÚNG 0.',
      },
      {
        at: 3.8,
        text: `Khi Draft chọn token x với xác suất q(x), Target chấp nhận nó với xác suất min(1, p(x)/q(x)). Khối lượng xác suất được chấp nhận trực tiếp là β = Σ min(p(x), q(x)) = ${vn(audit.beta, 2)}.`,
      },
      {
        at: 7.4,
        text: `Nếu token bị từ chối (xác suất 1 − β = ${vn(1 - audit.beta, 2)}), ta lấy mẫu lại từ phân phối phần dư chuẩn hóa norm(max(0, p(x) − q(x))). Cộng hai nhánh lại: min(p, q) + (p − q)₊ = p(x) CHÍNH XÁC tuyệt đối!`,
      },
    ];
  },
  formula: () => {
    const a = computeRejectionAudit(state.presetId);
    return `P_out(x) = q(x)·min(1, p(x)/q(x)) + (1 − β)·norm(max(0, p(x) − q(x))) ≡ p(x)  |  β = ${vn(a.beta, 2)}  |  Sai số TV = ${vn(a.maxError, 4)}`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const audit = computeRejectionAudit(state.presetId);
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.28, 1], narrow);
    const rev = fast(t, 0.9);

    // Left: Target p(x) vs Draft q(x) + Overlap min(p, q)
    g.panel(left.x, left.y, left.w, left.h, 'So sánh phân phối Target p(x) vs Draft q(x) & Xác suất giữ min(1, p/q)', C.cyan);
    const plot = new Plot(g, left, [-0.5, audit.rows.length - 0.5], [0, 0.56], { l: 42, r: 14, t: 46, b: 44 });
    plot.axes({
      yTicks: [0, 0.15, 0.30, 0.45],
      fy: v => vn(v, 2),
    });

    const slot = plot.box.w / audit.rows.length;
    const bw = Math.min(22, slot * 0.34);

    audit.rows.forEach((row, i) => {
      const cx = plot.px(i);
      const pyP = plot.py(row.p * rev);
      const pyQ = plot.py(row.q * rev);
      const base = plot.py(0);

      // Target p(x) bar (left of pair)
      g.ctx.fillStyle = alpha(C.cyan, 0.78);
      g.ctx.beginPath();
      g.ctx.roundRect(cx - bw - 1.5, pyP, bw, Math.max(2, base - pyP), 3);
      g.ctx.fill();

      // Draft q(x) bar (right of pair)
      g.ctx.fillStyle = alpha(C.amber, 0.78);
      g.ctx.beginPath();
      g.ctx.roundRect(cx + 1.5, pyQ, bw, Math.max(2, base - pyQ), 3);
      g.ctx.fill();

      // Highlight excess p - q (magenta cap on p) or excess q - p (red outline on q)
      if (row.p > row.q) {
        const pyMin = plot.py(row.q * rev);
        g.ctx.fillStyle = alpha(C.magenta, 0.85);
        g.ctx.fillRect(cx - bw - 1.5, pyP, bw, Math.max(1.5, pyMin - pyP));
      }

      // Acceptance ratio tag above pair
      const topY = Math.min(pyP, pyQ) - 10;
      const colAcc = row.acceptProb >= 0.99 ? C.lime : C.amber;
      g.text(`${Math.round(row.acceptProb * 100)}%`, cx, topY, { size: 9.5, color: colAcc, align: 'center', mono: true, weight: 700 });

      // Token label
      g.text(row.token, cx, base + 14, { size: 10.2, color: C.ink, align: 'center', mono: true, weight: 650 });
      g.text(row.p >= row.q ? 'p≥q' : 'q>p', cx, base + 28, { size: 8.6, color: row.p >= row.q ? C.lime : C.red, align: 'center', mono: true });
    });

    // Legend
    g.text('■ Target p(x)', plot.box.x + 8, plot.box.y + 10, { size: 10, color: C.cyan, weight: 700 });
    g.text('■ Draft q(x)', plot.box.x + 92, plot.box.y + 10, { size: 10, color: C.amber, weight: 700 });
    g.text('■ Phần dư (p−q)₊', plot.box.x + 170, plot.box.y + 10, { size: 10, color: C.magenta, weight: 700 });

    // Right: Residual Resampling Distribution norm(max(0, p - q)) & Exact Identity Verification
    g.panel(right.x, right.y, right.w, right.h, `Phân phối phần dư norm((p−q)₊) & Kiểm chứng P_out ≡ p`, C.magenta);
    const pad = 16;
    const rowH = Math.min(34, (right.h - 118) / audit.rows.length);
    const barMaxW = right.w - pad * 2 - 120;

    g.text('Token', right.x + pad, right.y + 44, { size: 9.5, color: C.muted, weight: 700 });
    g.text('Phần dư p′(x)', right.x + pad + 56, right.y + 44, { size: 9.5, color: C.magenta, weight: 700 });
    g.text('P_out = p', right.x + right.w - pad, right.y + 44, { size: 9.5, color: C.lime, align: 'right', weight: 700 });

    audit.rows.forEach((row, i) => {
      const ry = right.y + 58 + i * rowH;
      const a = vis(t, 0.8 + i * 0.45, 1.8 + i * 0.45);
      g.text(row.token, right.x + pad, ry + 10, { size: 10.2, color: C.ink, mono: true, weight: 650, alpha: a });

      // Residual probability bar
      const bx = right.x + pad + 56;
      g.ctx.fillStyle = 'rgba(140,165,215,0.12)';
      g.ctx.beginPath();
      g.ctx.roundRect(bx, ry + 4, barMaxW, 11, 5);
      g.ctx.fill();
      if (row.residualProb > 0.001) {
        g.ctx.fillStyle = alpha(C.magenta, 0.85 * a);
        g.ctx.beginPath();
        g.ctx.roundRect(bx, ry + 4, Math.max(4, barMaxW * row.residualProb * rev), 11, 5);
        g.ctx.fill();
      }
      g.text(`${vn(row.residualProb * 100, 0)}%`, bx + barMaxW + 8, ry + 10, {
        size: 9.2,
        color: row.residualProb > 0.001 ? C.magenta : C.muted,
        mono: true,
        alpha: a,
      });

      g.text(`${vn(row.finalProb, 2)}✓`, right.x + right.w - pad, ry + 10, {
        size: 10,
        color: C.lime,
        align: 'right',
        mono: true,
        weight: 700,
        alpha: a,
      });
    });

    // Bottom mathematical proof box
    const boxY = right.y + right.h - 54;
    g.ctx.fillStyle = alpha(C.lime, 0.13);
    g.ctx.strokeStyle = alpha(C.lime, 0.65);
    g.ctx.lineWidth = 1.1;
    g.ctx.beginPath();
    g.ctx.roundRect(right.x + pad, boxY, right.w - pad * 2, 40, 8);
    g.ctx.fill();
    g.ctx.stroke();
    g.text(`Khối chấp nhận β = ${vn(audit.beta, 2)}  ·  Bù phần dư (1−β) = ${vn(1 - audit.beta, 2)}`, right.x + right.w / 2, boxY + 13, {
      size: 10.2,
      color: C.ink,
      align: 'center',
      mono: true,
      weight: 650,
    });
    g.text('Định lý: ∀x, P_spec(x) = min(p,q) + max(0,p−q) ≡ p(x) (Lossless 100%)', right.x + right.w / 2, boxY + 29, {
      size: 9.6,
      color: C.lime,
      align: 'center',
      weight: 700,
    });
  },
  metrics: () => {
    const a = computeRejectionAudit(state.presetId);
    return [
      { label: 'Tỷ lệ chấp nhận β', value: `${vn(a.beta * 100, 1)}%`, tone: 'cyan' },
      { label: 'Bù phần dư (1−β)', value: `${vn((1 - a.beta) * 100, 1)}%`, tone: 'magenta' },
      { label: 'Sai lệch TV(P,p)', value: '0,0000 (Lossless)', tone: 'lime' },
    ];
  },
};

const chapter3: Scene = {
  title: 'EAGLE-2 Dynamic Draft Tree & Ma trận Tree-Masked Attention 1-Pass',
  duration: 11,
  idle: false,
  beats: () => {
    const tree = buildDraftTree(state.treeMode, state.regime);
    return [
      {
        at: 0,
        text: 'Medusa (arXiv:2401.10774) bỏ mô hình Draft ngoài bằng nhiều head dự đoán song song, còn EAGLE-1 (arXiv:2401.15077) tự hồi quy ngay trên đặc trưng lớp áp chót (second-to-top-layer feature) giúp đoán chuẩn hơn nhiều.',
      },
      {
        at: 3.8,
        text:
          state.treeMode === 'dynamic'
            ? `EAGLE-2 (arXiv:2406.16858) nhận ra độ tin cậy của Draft đã hiệu chỉnh tốt theo ngữ cảnh: thay vì cây cố định, nó tự mở sâu nhánh chắc chắn (${state.regime === 'code' ? 'tới 5 bước trên code!' : 'hoặc trải rộng top-k khi entropy cao'}) và xếp hạng lại toàn cây.`
            : 'Cây tĩnh (Static Tree của Medusa / EAGLE-1) luôn cấp phát cấu trúc đối xứng cố định — lãng phí hàng loạt nút xác minh cho các nhánh có xác suất chỉ 0,01–0,05 và bị khóa trần độ sâu.',
      },
      {
        at: 7.4,
        text: `Bên phải là bí quyết hệ thống: ma trận Tree-Masked Attention cho phép mọi nút chỉ nhìn thấy tổ tiên của mình — nhờ đó Target LLM xác minh toàn bộ ${tree.nodes.length} nút nhánh khác nhau trong ĐÚNG 1 forward pass!`,
      },
    ];
  },
  formula: () => {
    const tr = buildDraftTree(state.treeMode, state.regime);
    return `${state.treeMode === 'dynamic' ? 'EAGLE-2 Dynamic Tree' : 'Static Tree (Medusa/EAGLE-1)'} · ${state.regime === 'code' ? 'Code (Low Entropy)' : 'Creative (High Entropy)'}  |  τ ≈ ${vn(tr.expectedAcceptLen, 1)} tok/pass  |  ${tr.speedupRef}`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const tree = buildDraftTree(state.treeMode, state.regime);
    const mask = buildTreeAttentionMask(tree.nodes);
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.28, 1], narrow);

    // Left: Draft Tree Diagram
    g.panel(
      left.x,
      left.y,
      left.w,
      left.h,
      state.treeMode === 'dynamic' ? 'EAGLE-2 Dynamic Draft Tree (xếp hạng theo độ tin cậy)' : 'Static Draft Tree (cấu trúc cố định không theo ngữ cảnh)',
      state.treeMode === 'dynamic' ? C.lime : C.amber,
    );

    const maxDepth = Math.max(...tree.nodes.map(n => n.depth), 2);
    const padX = 28;
    const topY = left.y + 52;
    const usableW = left.w - padX * 2;
    const usableH = left.h - 92;
    const stepY = usableH / maxDepth;

    const pos = (id: number): Point => {
      const nd = tree.nodes.find(x => x.id === id)!;
      return [left.x + padX + nd.xFrac * usableW, topY + nd.depth * stepY];
    };

    // Draw edges
    for (const nd of tree.nodes) {
      if (nd.parent === null) continue;
      const [x1, y1] = pos(nd.parent);
      const [x2, y2] = pos(nd.id);
      const a = vis(t, nd.depth * 0.85, nd.depth * 0.85 + 1.1);
      const col = nd.accepted ? C.lime : nd.cumConf < 0.08 ? C.red : C.cyan;
      g.line([[x1, y1 + 11], [x2, y2 - 11]], alpha(col, (nd.accepted ? 0.92 : 0.48) * a), {
        width: nd.accepted ? 2.5 : 1.3,
        dash: nd.cumConf < 0.08 ? [3, 3] : undefined,
        glow: nd.accepted ? 8 : 0,
      });
    }

    // Draw nodes
    for (const nd of tree.nodes) {
      const [nx, ny] = pos(nd.id);
      const a = vis(t, nd.depth * 0.85, nd.depth * 0.85 + 1.1);
      const lowConf = nd.cumConf < 0.08;
      const col = nd.accepted ? C.lime : lowConf ? C.red : C.cyan;
      const bw = Math.max(44, g.measure(nd.token, 10, 700) + 18);
      const bh = 24;

      g.ctx.save();
      g.ctx.fillStyle = alpha(col, nd.accepted ? 0.24 * a : 0.12 * a);
      g.ctx.strokeStyle = alpha(col, nd.accepted ? 0.95 * a : 0.65 * a);
      g.ctx.lineWidth = nd.accepted ? 1.7 : 1.1;
      if (nd.accepted) {
        g.ctx.shadowColor = col;
        g.ctx.shadowBlur = 10;
      }
      g.ctx.beginPath();
      g.ctx.roundRect(nx - bw / 2, ny - bh / 2, bw, bh, 7);
      g.ctx.fill();
      g.ctx.stroke();
      g.ctx.restore();

      g.text(`${nd.id}:${nd.token}`, nx, ny - 2, { size: 9.6, color: C.white, align: 'center', mono: true, weight: 700, alpha: a });
      g.text(`p=${vn(nd.cumConf, 2)}`, nx, ny + 18, { size: 8.6, color: col, align: 'center', mono: true, alpha: a });
    }

    g.text(
      `Độ dài chấp nhận TB: τ ≈ ${vn(tree.expectedAcceptLen, 1)} token  ·  ${tree.speedupRef}`,
      left.x + left.w / 2,
      left.y + left.h - 16,
      { size: 10.2, color: state.treeMode === 'dynamic' ? C.lime : C.amber, align: 'center', weight: 650 },
    );

    // Right: N×N Tree-Masked Causal Attention Matrix (1 Parallel Target Forward Pass)
    g.panel(right.x, right.y, right.w, right.h, `Ma trận Tree-Masked Attention (${tree.nodes.length}×${tree.nodes.length} nút · 1 Forward Pass)`, C.violet);
    const n = tree.nodes.length;
    const gridArea = Math.min(right.w - 64, right.h - 108);
    const cell = gridArea / n;
    const gx0 = right.x + (right.w - gridArea) / 2 + 12;
    const gy0 = right.y + 52;
    const rev = fast(t, 1.0);

    for (let i = 0; i < n; i++) {
      // Row & Col index labels
      g.text(`${i}`, gx0 - 10, gy0 + i * cell + cell / 2, { size: 9.2, color: tree.nodes[i]!.accepted ? C.lime : C.muted, align: 'right', mono: true, weight: 650 });
      g.text(`${i}`, gx0 + i * cell + cell / 2, gy0 - 9, { size: 9.2, color: tree.nodes[i]!.accepted ? C.lime : C.muted, align: 'center', mono: true, weight: 650 });

      for (let j = 0; j < n; j++) {
        const allow = mask[i]![j]!;
        const onWin = tree.nodes[i]!.accepted && tree.nodes[j]!.accepted;
        const cx = gx0 + j * cell + 1;
        const cy = gy0 + i * cell + 1;
        const cs = Math.max(4, cell - 2.2);

        g.ctx.fillStyle = allow
          ? alpha(onWin ? C.lime : C.violet, (onWin ? 0.82 : 0.56) * rev)
          : 'rgba(130,150,200,0.08)';
        g.ctx.fillRect(cx, cy, cs, cs);
        if (allow) {
          g.ctx.strokeStyle = alpha(onWin ? C.lime : C.violet, 0.9);
          g.ctx.lineWidth = 0.8;
          g.ctx.strokeRect(cx, cy, cs, cs);
        }
      }
    }

    g.text('■ Nhìn thấy tổ tiên (1)   ■ Chặn nhánh anh em (−∞)', right.x + right.w / 2, gy0 + gridArea + 18, {
      size: 9.8,
      color: C.ink,
      align: 'center',
    });
    g.text('Flatten 9 nút thành 1 chuỗi 1D + mask cây → 1 lượt Target duy nhất!', right.x + right.w / 2, right.y + right.h - 16, {
      size: 9.8,
      color: C.cyan,
      align: 'center',
      weight: 650,
    });
  },
  metrics: () => {
    const tr = buildDraftTree(state.treeMode, state.regime);
    return [
      { label: 'Chiến lược cây', value: state.treeMode === 'dynamic' ? 'EAGLE-2 Dynamic' : 'Static Tree', tone: state.treeMode === 'dynamic' ? 'lime' : 'amber' },
      { label: 'Accept Length τ', value: `~${vn(tr.expectedAcceptLen, 1)} tok/pass`, tone: 'cyan' },
      { label: 'Nút lãng phí', value: `${tr.wastedNodes} / 9 nút`, tone: tr.wastedNodes <= 1 ? 'lime' : 'red' },
    ];
  },
};

const chapter4: Scene = {
  title: 'Bề mặt Tăng tốc thực theo (α, c) & Lookahead tối ưu K*',
  duration: 11,
  idle: false,
  beats: () => {
    const sp = speculativeSpeedup(state.alphaRate, state.lookaheadK, state.costRatioC);
    const opt = optimalLookahead(state.alphaRate, state.costRatioC);
    return [
      {
        at: 0,
        text: 'Speculative Decoding không phải lúc nào cũng nhanh hơn! Nếu mô hình Draft quá nặng (c cao) hoặc đoán lệch miền (α thấp), thời gian chạy K lượt Draft sẽ nuốt sạch phần lợi ích — đưa hệ thống xuống dưới đường hòa vốn 1,0×.',
      },
      {
        at: 3.8,
        text: `Trên bản đồ nhiệt (α, c) bên trái tại K = ${state.lookaheadK}: điểm làm việc hiện tại (α = ${vn(state.alphaRate, 2)}, c = ${vn(state.costRatioC, 2)}) đạt tốc độ ${vn(sp, 2)}×. Đường nét đứt đỏ là ranh giới hòa vốn 1,0×.`,
      },
      {
        at: 7.4,
        text: `Nhìn đồ thị phải: tăng K quá lớn làm tăng chi phí nối tiếp K·c trong khi xác suất cả K token đều đúng (α^K) giảm theo hàm mũ — điểm đỉnh tối ưu ở cấu hình này là K* = ${opt.bestK} (${vn(opt.bestSpeedup, 2)}×).`,
      },
    ];
  },
  formula: () => {
    const sp = speculativeSpeedup(state.alphaRate, state.lookaheadK, state.costRatioC);
    const opt = optimalLookahead(state.alphaRate, state.costRatioC);
    return `Speedup(α=${vn(state.alphaRate, 2)}, c=${vn(state.costRatioC, 2)}, K=${state.lookaheadK}) = ${vn(sp, 2)}×  |  Đỉnh tối ưu: K* = ${opt.bestK} (${vn(opt.bestSpeedup, 2)}×)`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.22, 1], narrow);
    const prog = fast(t, 1.0);

    // Left: 2D Heatfield + Iso-Speedup Contours over (alpha, c)
    g.panel(left.x, left.y, left.w, left.h, `Bề mặt Speedup(α, c) tại Lookahead K = ${state.lookaheadK}`, C.amber);
    const plot = new Plot(g, left, [0.35, 0.96], [0.02, 0.25], { l: 48, r: 16, t: 44, b: 38 });

    const speedFn = (aVal: number, cVal: number) => speculativeSpeedup(aVal, state.lookaheadK, cVal);
    plot.heat(
      (aVal, cVal) => clamp((speedFn(aVal, cVal) - 0.6) / 3.8),
      v => {
        const m = ramp(v).match(/\d+/g)!.map(Number);
        return [m[0]! * 0.68, m[1]! * 0.68, m[2]! * 0.72, 235];
      },
      74,
    );

    // Iso-speedup contours
    plot.contours(
      speedFn,
      [1.0, 1.5, 2.0, 2.5, 3.0, 4.0],
      lvl => (Math.abs(lvl - 1.0) < 0.01 ? C.red : alpha(C.white, 0.72)),
      { width: 1.4 },
      64,
    );

    plot.axes({
      xTicks: [0.4, 0.55, 0.7, 0.85, 0.95],
      yTicks: [0.05, 0.1, 0.15, 0.2, 0.25],
      fx: v => vn(v, 2),
      fy: v => `${Math.round(v * 100)}%`,
      xLabel: 'Tỷ lệ chấp nhận α',
      yLabel: 'c = T_draft / T_target',
    });

    // Crosshair at active (alphaRate, costRatioC)
    const cx = plot.px(state.alphaRate);
    const cy = plot.py(state.costRatioC);
    const curSp = speculativeSpeedup(state.alphaRate, state.lookaheadK, state.costRatioC);
    g.line([[cx, plot.box.y], [cx, plot.box.y + plot.box.h]], alpha(C.white, 0.35), { width: 1, dash: [3, 3] });
    g.line([[plot.box.x, cy], [plot.box.x + plot.box.w, cy]], alpha(C.white, 0.35), { width: 1, dash: [3, 3] });
    g.circle(cx, cy, 7, curSp >= 1.0 ? C.lime : C.red, { glow: 16, stroke: C.white, width: 1.8 });
    g.tag(`${vn(curSp, 2)}×`, clamp(cx, plot.box.x + 36, plot.box.x + plot.box.w - 36), Math.max(plot.box.y + 18, cy - 18), curSp >= 1.0 ? C.lime : C.red);
    g.text('Đường đỏ = hòa vốn 1,0×', plot.box.x + 8, plot.box.y + plot.box.h - 10, { size: 9.8, color: C.red, weight: 700 });

    // Right: Speedup vs Lookahead K curve showing optimal K*
    g.panel(right.x, right.y, right.w, right.h, `Tìm Lookahead tối ưu K* (α = ${vn(state.alphaRate, 2)}, c = ${vn(state.costRatioC * 100, 0)}%)`, C.cyan);
    const opt = optimalLookahead(state.alphaRate, state.costRatioC);
    const maxY = Math.max(2.5, Math.ceil(opt.bestSpeedup * 1.25 * 2) / 2);
    const p2 = new Plot(g, right, [1, 12], [0.5, maxY], { l: 44, r: 16, t: 44, b: 38 });
    p2.axes({
      xTicks: [1, 2, 4, 6, 8, 10, 12],
      yTicks: [1.0, Number((maxY * 0.5).toFixed(1)), Number((maxY * 0.85).toFixed(1))],
      fx: v => `K=${v}`,
      fy: v => `${vn(v, 1)}×`,
      xLabel: 'Số bước đoán trước K (γ)',
    });

    // Break-even 1.0x reference line
    p2.line([[1, 1.0], [12, 1.0]], alpha(C.red, 0.7), { width: 1.3, dash: [4, 4] });
    g.text('Hòa vốn 1,0×', p2.px(11.8), p2.py(1.0) - 9, { size: 9.5, color: C.red, align: 'right', weight: 650 });

    const nPts = Math.max(2, Math.round(12 * prog));
    const pts: Point[] = Array.from({ length: nPts }, (_, i) => [i + 1, speculativeSpeedup(state.alphaRate, i + 1, state.costRatioC)] as const);
    p2.clip(() => {
      p2.line(pts, C.cyan, { width: 2.8, glow: 9 });
      pts.forEach(([kVal, spVal]) => {
        const isCur = kVal === state.lookaheadK;
        const isBest = kVal === opt.bestK;
        g.circle(p2.px(kVal), p2.py(spVal), isCur ? 6 : isBest ? 5 : 3, isBest ? C.lime : isCur ? C.amber : C.cyan, {
          glow: isCur || isBest ? 12 : 0,
          stroke: isCur ? C.white : undefined,
          width: 1.5,
        });
      });
    });

    g.tag(`K* = ${opt.bestK} (${vn(opt.bestSpeedup, 2)}×)`, clamp(p2.px(opt.bestK), p2.box.x + 56, p2.box.x + p2.box.w - 56), Math.max(p2.box.y + 18, p2.py(opt.bestSpeedup) - 18), C.lime);
  },
  metrics: () => {
    const sp = speculativeSpeedup(state.alphaRate, state.lookaheadK, state.costRatioC);
    const opt = optimalLookahead(state.alphaRate, state.costRatioC);
    return [
      { label: 'Speedup hiện tại', value: `${vn(sp, 2)}×`, tone: sp >= 1.0 ? 'lime' : 'red' },
      { label: 'Lookahead tối ưu K*', value: `K* = ${opt.bestK} (${vn(opt.bestSpeedup, 2)}×)`, tone: 'cyan' },
      { label: 'Tỷ lệ chi phí c', value: `${vn(state.costRatioC * 100, 0)}% Target`, tone: 'amber' },
    ];
  },
};

export const initSpeculativeDecodingLab = () =>
  glassLab('speculative-decoding', [chapter1, chapter2, chapter3, chapter4], lab => {
    lab.range('lookahead', v => `K = ${v}`, v => {
      state.lookaheadK = v;
    });
    lab.range('alpha', v => `α = ${vn(v, 2)}`, v => {
      state.alphaRate = v;
    });
    lab.range('costc', v => `c = ${Math.round(v * 100)}%`, v => {
      state.costRatioC = v;
    });
    lab.on('[data-preset]', 'click', el => {
      state.presetId = el.dataset.preset as RejectionPreset['id'];
      lab.root.querySelectorAll<HTMLElement>('[data-preset]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      lab.invalidate();
    });
    lab.on('[data-treemode]', 'click', el => {
      state.treeMode = el.dataset.treemode as TreeMode;
      lab.root.querySelectorAll<HTMLElement>('[data-treemode]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      lab.invalidate();
    });
    lab.on('[data-regime]', 'click', el => {
      state.regime = el.dataset.regime as ContextRegime;
      lab.root.querySelectorAll<HTMLElement>('[data-regime]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      lab.invalidate();
    });
  });
