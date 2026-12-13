import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, clamp, ramp, seg, split, vn, type Point } from '../../_shared/glass-lab/gfx';
import {
  DIT_PATCH_SPECS,
  TRANSPORT_PAIRS,
  fidAtNfe,
  getDitSpec,
  logitNormalPdf,
  marginalDensity,
  meanEndpointError,
  simulateTrajectory,
  velocityField,
} from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.68 + 0.32 * seg(t, a, b);
const fast = (t: number, d = 0.8) => 0.85 + 0.15 * seg(t, 0, d);

const state = {
  nfe: 12,
  timeT: 0.45,
  patchSize: 2 as 2 | 4 | 8,
  adalnInit: 'zero' as 'zero' | 'trained',
  timeSampling: 'logit-normal' as 'uniform' | 'logit-normal',
};

const chapter1: Scene = {
  title: 'Quỹ đạo cong DDPM SDE vs Đường thẳng Rectified Flow ODE trong không gian 2D',
  duration: 11,
  idle: false,
  beats: () => {
    const errDdpm = meanEndpointError(state.nfe, 'ddpm');
    const errFlow = meanEndpointError(state.nfe, 'flow');
    return [
      {
        at: 0,
        text: 'Diffusion truyền thống (DDPM) biến đổi nhiễu thành dữ liệu bằng phương trình vi phân ngẫu nhiên (SDE) với quỹ đạo uốn cong và rung lắc liên tục — đòi hỏi 50–1.000 bước nhỏ để sai số rời rạc hóa không phá hỏng ảnh.',
      },
      {
        at: 3.8,
        text: `Flow Matching & Rectified Flow (Lipman et al., arXiv:2210.02747; Liu et al., arXiv:2209.03003) nối thẳng nhiễu x₀ tới dữ liệu x₁ theo nội suy tuyến tính x_t = (1 − t)x₀ + t·x₁ với vận tốc mục tiêu không đổi u_t = x₁ − x₀.`,
      },
      {
        at: 7.4,
        text: `Tại NFE = ${state.nfe} bước Euler: sai số đích của DDPM cong là ${vn(errDdpm, 2)} (văng khỏi hai cụm đích khi NFE thấp), trong khi Rectified Flow thẳng chỉ còn ${vn(errFlow, 2)} — đi gọn gàng trong 8–12 bước!`,
      },
    ];
  },
  formula: () =>
    `Rectified Flow: x_t = (1 − t)x₀ + t·x₁  ·  dx/dt = v_θ(x_t, t) ≈ x₁ − x₀  |  NFE = ${state.nfe} bước  |  Sai số L2: DDPM ${vn(meanEndpointError(state.nfe, 'ddpm'), 2)} vs Flow ${vn(meanEndpointError(state.nfe, 'flow'), 2)}`,
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, [1, 1], narrow);
    const prog = fast(t, 1.4);

    const drawTransportPanel = (rect: typeof left, kind: 'ddpm' | 'flow') => {
      const isFlow = kind === 'flow';
      const err = meanEndpointError(state.nfe, kind);
      g.panel(
        rect.x,
        rect.y,
        rect.w,
        rect.h,
        isFlow
          ? `Rectified Flow ODE thẳng (${state.nfe} bước Euler · lỗi ${vn(err, 2)})`
          : `DDPM SDE quỹ đạo cong (${state.nfe} bước · lỗi ${vn(err, 2)})`,
        isFlow ? C.lime : C.amber,
      );

      const plot = new Plot(g, rect, [-3.2, 3.2], [-2.2, 2.2], { l: 26, r: 16, t: 42, b: 30 });

      // Background Source Gaussian region (left) & Bimodal Target regions (right)
      const [sx, sy] = plot.p([-2.15, 0]);
      const rxS = Math.abs(plot.px(-1.25) - sx);
      const ryS = Math.abs(plot.py(1.1) - sy);
      g.ctx.save();
      g.ctx.fillStyle = alpha(C.cyan, 0.08);
      g.ctx.strokeStyle = alpha(C.cyan, 0.35);
      g.ctx.setLineDash([4, 4]);
      g.ctx.beginPath();
      g.ctx.ellipse(sx, sy, rxS, ryS, 0, 0, Math.PI * 2);
      g.ctx.fill();
      g.ctx.stroke();

      for (const my of [1.35, -1.35]) {
        const [tx, ty] = plot.p([2.15, my]);
        const rxT = Math.abs(plot.px(2.75) - tx);
        const ryT = Math.abs(plot.py(my + 0.58) - ty);
        g.ctx.fillStyle = alpha(isFlow ? C.lime : C.magenta, 0.11);
        g.ctx.strokeStyle = alpha(isFlow ? C.lime : C.magenta, 0.45);
        g.ctx.beginPath();
        g.ctx.ellipse(tx, ty, rxT, ryT, 0, 0, Math.PI * 2);
        g.ctx.fill();
        g.ctx.stroke();
      }
      g.ctx.restore();

      g.text('Nhiễu p₀ = N(0,I)', sx, plot.box.y + 12, { size: 9.8, color: C.cyan, align: 'center', weight: 650 });
      g.text('Dữ liệu p₁ (2 mode)', plot.px(2.15), plot.box.y + 12, { size: 9.8, color: isFlow ? C.lime : C.magenta, align: 'center', weight: 650 });

      const strokeCol = isFlow ? C.lime : C.amber;
      const showCount = Math.max(2, Math.round((state.nfe + 1) * prog));

      plot.clip(() => {
        for (const pair of TRANSPORT_PAIRS) {
          const full = simulateTrajectory(pair, state.nfe, kind);
          const partial = full.slice(0, showCount);
          plot.line(partial, alpha(strokeCol, 0.78), { width: isFlow ? 2.0 : 1.8, glow: isFlow ? 6 : 3 });

          // Discretized Euler step dots (clearly showing large jumps when NFE is small)
          const stepStride = state.nfe > 22 ? 3 : state.nfe > 14 ? 2 : 1;
          for (let i = 1; i < partial.length - 1; i += stepStride) {
            const [px, py] = plot.p(partial[i]!);
            g.circle(px, py, 2.0, strokeCol, { alpha: 0.72 });
          }

          // Start noise dot & target truth dot
          const [x0p, y0p] = plot.p(pair.x0);
          g.circle(x0p, y0p, 3.2, C.cyan);
          const [x1p, y1p] = plot.p(pair.x1);
          g.circle(x1p, y1p, 2.8, null, { stroke: alpha(C.white, 0.45), width: 1 });

          // Moving particle head
          const head = partial.at(-1)!;
          const [hx, hy] = plot.p(head);
          g.circle(hx, hy, 4.2, isFlow ? C.lime : C.magenta, { glow: 10, stroke: C.white, width: 1 });
        }
      });

      g.text(
        isFlow ? 'Đường thẳng → bước Euler lớn vẫn trúng tâm mode' : 'Đường cong → NFE thấp gây trượt sai số tích lũy',
        rect.x + rect.w / 2,
        rect.y + rect.h - 14,
        { size: 9.8, color: isFlow ? C.lime : C.amber, align: 'center', weight: 650 },
      );
    };

    drawTransportPanel(left, 'ddpm');
    drawTransportPanel(right, 'flow');
  },
  metrics: () => [
    { label: 'Số bước NFE', value: `${state.nfe} bước`, tone: 'cyan' },
    { label: 'Lỗi đích DDPM', value: vn(meanEndpointError(state.nfe, 'ddpm'), 2), tone: state.nfe < 20 ? 'red' : 'amber' },
    { label: 'Lỗi đích Flow', value: vn(meanEndpointError(state.nfe, 'flow'), 2), tone: 'lime' },
  ],
};

const chapter2: Scene = {
  title: 'Trường vận tốc v_θ(x_t, t) & Sự tách nhánh mật độ xác suất p_t(x)',
  duration: 11,
  idle: false,
  beats: () => [
    {
      at: 0,
      text: 'Thay vì dự đoán nhiễu ε như DDPM, mạng Flow Matching học trực tiếp trường vector vận tốc v_θ(x_t, t) sao cho lời giải ODE dx/dt = v_θ(x_t, t) đẩy đám mây mật độ p₀(x) chuyển mượt sang phân phối dữ liệu p₁(x).',
    },
    {
      at: 3.8,
      text: `Kéo thanh thời gian t ∈ [0, 1] (hiện tại t = ${vn(state.timeT, 2)}): mũi tên bên trái biểu diễn trường vận tốc giải tích v(x, t) tại mọi tọa độ, dẫn dòng các hạt màu sáng trôi dọc quỹ đạo xác suất.`,
    },
    {
      at: 7.4,
      text: 'Bên phải là lát cắt mật độ p_t(x, y) ứng với cùng thời điểm t: từ một khối Gaussian đơn cực ở t = 0, dòng chảy tách mượt thành hai đỉnh dữ liệu sắc nét ở t = 1 — hoàn toàn không cần mô phỏng ODE trong lúc huấn luyện (simulation-free)!',
    },
  ],
  formula: () =>
    `L_CFM(θ) = E_{t, x₀, x₁} [ ‖ v_θ((1−t)x₀ + t·x₁, t) − (x₁ − x₀) ‖² ]  |  Thời điểm đang xem: t = ${vn(state.timeT, 2)}`,
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.18, 1], narrow);
    const rev = fast(t, 0.9);
    const tau = state.timeT;

    // Left: 2D Vector Field Grid v(x, t) + Live Transported Particles at time t
    g.panel(left.x, left.y, left.w, left.h, `Trường vector vận tốc v_θ(x, t) tại t = ${vn(tau, 2)}`, C.cyan);
    const p1 = new Plot(g, left, [-3.1, 3.1], [-2.2, 2.2], { l: 38, r: 14, t: 42, b: 32 });
    p1.axes({
      xTicks: [-2, 0, 2],
      yTicks: [-1.5, 0, 1.5],
      fx: v => vn(v, 0),
      fy: v => vn(v, 1),
      xLabel: 'Trục không gian x₁',
    });

    const cols = 11;
    const rows = 8;
    p1.clip(() => {
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const x = -2.75 + (i / (cols - 1)) * 5.5;
          const y = -1.85 + (j / (rows - 1)) * 3.7;
          const [vx, vy] = velocityField(x, y, tau);
          const mag = Math.hypot(vx, vy);
          const scale = Math.min(0.42, 0.14 + mag * 0.045) * rev;
          const ux = (vx / Math.max(1e-5, mag)) * scale;
          const uy = (vy / Math.max(1e-5, mag)) * scale;
          const [x1p, y1p] = p1.p([x - ux * 0.45, y - uy * 0.45]);
          const [x2p, y2p] = p1.p([x + ux * 0.55, y + uy * 0.55]);
          const dens = clamp(marginalDensity(x, y, tau) * 3.8, 0.18, 1);
          const col = dens > 0.55 ? C.lime : C.cyan;
          g.arrow(x1p, y1p, x2p, y2p, alpha(col, 0.32 + 0.62 * dens), { width: 1.35, head: 5.5 });
        }
      }

      // Overlay live particles interpolated at time tau along linear OT trajectories
      for (const pair of TRANSPORT_PAIRS) {
        const px = (1 - tau) * pair.x0[0] + tau * pair.x1[0];
        const py = (1 - tau) * pair.x0[1] + tau * pair.x1[1];
        const [sx, sy] = p1.p(pair.x0);
        const [cx, cy] = p1.p([px, py]);
        g.line([[sx, sy], [cx, cy]], alpha(C.amber, 0.42), { width: 1.2, dash: [3, 3] });
        g.circle(cx, cy, 4.8, C.amber, { glow: 12, stroke: C.white, width: 1.2 });
      }
    });

    // Right: Marginal Probability Density Heatmap p_t(x, y) at time t
    g.panel(right.x, right.y, right.w, right.h, `Bản đồ mật độ xác suất p_t(x) tại t = ${vn(tau, 2)}`, C.violet);
    const p2 = new Plot(g, right, [-3.1, 3.1], [-2.2, 2.2], { l: 38, r: 14, t: 42, b: 32 });
    const peakEst = Math.max(0.4, marginalDensity(-2.1 * (1 - tau) + 2.1 * tau, 1.35 * tau, tau) * 1.12);
    p2.heat(
      (x, y) => clamp(marginalDensity(x, y, tau) / peakEst),
      v => {
        const m = ramp(v).match(/\d+/g)!.map(Number);
        return [m[0]! * 0.72, m[1]! * 0.72, m[2]! * 0.76, 238];
      },
      70,
    );
    p2.contours(
      (x, y) => clamp(marginalDensity(x, y, tau) / peakEst),
      [0.18, 0.42, 0.70],
      (_, idx) => alpha(C.white, 0.35 + idx * 0.18),
      { width: 1.1 },
      56,
    );
    p2.axes({
      xTicks: [-2, 0, 2],
      yTicks: [-1.5, 0, 1.5],
      fx: v => vn(v, 0),
      fy: v => vn(v, 1),
      xLabel: tau < 0.25 ? 'Gần nhiễu p₀' : tau > 0.75 ? 'Hội tụ 2 mode dữ liệu p₁' : 'Đang tách nhánh mật độ',
    });
    g.tag(`t = ${vn(tau, 2)}`, p2.box.x + p2.box.w - 40, p2.box.y + 18, C.amber);
  },
  metrics: () => [
    { label: 'Thời gian t', value: vn(state.timeT, 2), tone: 'amber' },
    { label: 'Trạng thái phân phối', value: state.timeT < 0.25 ? 'Nhiễu Gaussian p₀' : state.timeT > 0.75 ? 'Dữ liệu 2 mode p₁' : 'Đang vận chuyển OT', tone: 'lime' },
    { label: 'Chế độ huấn luyện', value: 'Simulation-Free MSE', tone: 'cyan' },
  ],
};

const chapter3: Scene = {
  title: 'Kiến trúc DiT: Patchify + Khối adaLN-Zero thay thế hoàn toàn U-Net Conv',
  duration: 11,
  idle: false,
  beats: () => {
    const spec = getDitSpec(state.patchSize);
    return [
      {
        at: 0,
        text: 'Peebles & Xie (DiT, arXiv:2212.09748) chứng minh thiên kiến quy nạp tích chập của U-Net không còn thiết yếu cho diffusion: thay bằng Vision Transformer trên lưới latent đã chia mảnh (Patchify) mở khóa quy luật mở rộng Gflops cực mượt.',
      },
      {
        at: 3.8,
        text: `Với latent 32×32×4 (ảnh 256×256 qua VAE): chọn cỡ mảnh p = ${spec.patchSize} tạo ra N = ${spec.tokens} token (${vn(spec.gflops, 1)} Gflops/pass). DiT-XL/2 (p = 2) đạt SOTA FID 2,27 trên ImageNet 256×256 (3,04 trên 512×512).`,
      },
      {
        at: 7.4,
        text:
          state.adalnInit === 'zero'
            ? 'Bí quyết hội tụ sâu nằm ở adaLN-Zero: MLP từ (t + c) hồi quy 6 vector (γ₁, β₁, α₁, γ₂, β₂, α₂), trong đó hai cổng α₁, α₂ khởi tạo bằng 0 → tại Bước 0 toàn khối DiT là hàm đồng nhất f(x) = x!'
            : 'Sau khi huấn luyện, cổng α₁, α₂ mở dần để điều biến chính xác cường độ Self-Attention và MLP theo từng mức nhiễu t và điều kiện văn bản/nhãn c — nền tảng trực tiếp cho MM-DiT trong SD3 và Flux.',
      },
    ];
  },
  formula: () => {
    const sp = getDitSpec(state.patchSize);
    return `Latent 32×32 → Patch p=${sp.patchSize} → N=${sp.tokens} tokens · ${vn(sp.gflops, 1)} Gflops · FID=${vn(sp.fid256, 2)}  |  adaLN-Zero: x' = x + α·Sublayer((1+γ)·LN(x)+β)`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const spec = getDitSpec(state.patchSize);
    const isZero = state.adalnInit === 'zero';
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.02, 1.28], narrow);
    const rev = fast(t, 0.9);

    // Left: Latent Grid Patchify Visual + Scaling Comparison
    g.panel(left.x, left.y, left.w, left.h, `Patchify Latent 32×32 → ${spec.tokens} Tokens (${spec.name})`, C.cyan);
    const gridCells = spec.patchSize === 2 ? 8 : spec.patchSize === 4 ? 6 : 4;
    const gridSize = Math.min(left.w * 0.46, left.h - 150, 146);
    const gx = left.x + 22;
    const gy = left.y + 48;
    const cell = gridSize / gridCells;

    for (let r = 0; r < gridCells; r++) {
      for (let c = 0; c < gridCells; c++) {
        const v = 0.25 + 0.55 * Math.sin(r * 0.7 + c * 0.5) * 0.5 + 0.25;
        g.ctx.fillStyle = alpha(C.cyan, clamp(v * 0.55 * rev, 0.12, 0.55));
        g.ctx.strokeStyle = alpha(C.cyan, 0.72);
        g.ctx.lineWidth = 0.8;
        g.ctx.fillRect(gx + c * cell, gy + r * cell, cell - 1, cell - 1);
        g.ctx.strokeRect(gx + c * cell, gy + r * cell, cell - 1, cell - 1);
      }
    }
    g.text(`p = ${spec.patchSize}×${spec.patchSize}`, gx + gridSize / 2, gy + gridSize + 14, { size: 10, color: C.cyan, align: 'center', mono: true, weight: 700 });

    // Arrow to flattened token strip
    const ax1 = gx + gridSize + 10;
    const ax2 = ax1 + 26;
    const ay = gy + gridSize / 2;
    g.arrow(ax1, ay, ax2, ay, C.amber, { width: 2, head: 7 });

    // Token Sequence box on right half of left panel
    const tx = ax2 + 10;
    const tw = Math.max(70, left.x + left.w - tx - 18);
    g.ctx.fillStyle = alpha(C.amber, 0.12);
    g.ctx.strokeStyle = alpha(C.amber, 0.72);
    g.ctx.lineWidth = 1.1;
    g.ctx.beginPath();
    g.ctx.roundRect(tx, gy + 8, tw, gridSize - 16, 8);
    g.ctx.fill();
    g.ctx.stroke();
    g.text(`N = ${spec.tokens}`, tx + tw / 2, gy + gridSize * 0.34, { size: 14, color: C.amber, align: 'center', mono: true, weight: 700 });
    g.text('patch tokens', tx + tw / 2, gy + gridSize * 0.54, { size: 10, color: C.ink, align: 'center' });
    g.text('+ 2D Sin-Cos Pos', tx + tw / 2, gy + gridSize * 0.72, { size: 9.2, color: C.muted, align: 'center', mono: true });

    // Scaling comparison table inside bottom of left panel
    const listY = gy + gridSize + 36;
    const rowH = Math.min(26, (left.y + left.h - listY - 10) / 3);
    DIT_PATCH_SPECS.forEach((d, i) => {
      const ry = listY + i * rowH;
      const active = d.patchSize === spec.patchSize;
      if (active) {
        g.ctx.fillStyle = alpha(C.lime, 0.16);
        g.ctx.strokeStyle = alpha(C.lime, 0.75);
        g.ctx.beginPath();
        g.ctx.roundRect(left.x + 14, ry - 9, left.w - 28, rowH - 3, 6);
        g.ctx.fill();
        g.ctx.stroke();
      }
      g.text(d.name, left.x + 22, ry + 3, { size: 10.2, color: active ? C.lime : C.muted, weight: active ? 700 : 500 });
      g.text(`${vn(d.gflops, 1)} Gflops`, left.x + left.w * 0.58, ry + 3, { size: 10, color: active ? C.ink : C.muted, align: 'center', mono: true });
      g.text(`FID ${vn(d.fid256, 2)}`, left.x + left.w - 22, ry + 3, { size: 10.2, color: active ? C.amber : C.muted, align: 'right', mono: true, weight: active ? 700 : 500 });
    });

    // Right: adaLN-Zero DiT Block Architectural Schematic
    g.panel(
      right.x,
      right.y,
      right.w,
      right.h,
      isZero ? 'Khối DiT với adaLN-Zero (Bước 0: α₁ = α₂ = 0 → f(x) = x)' : 'Khối DiT với adaLN-Zero (Đã học: điều biến đầy đủ γ, β, α)',
      isZero ? C.amber : C.lime,
    );

    const padX = 16;
    const condW = Math.min(134, right.w * 0.34);
    const condX = right.x + padX;
    const mainX = condX + condW + 24;
    const mainW = right.x + right.w - mainX - 28;
    const topY = right.y + 44;
    const availH = right.h - 62;

    // Conditioning branch (left inside right panel): t + c -> MLP -> (gamma1, beta1, alpha1, gamma2, beta2, alpha2)
    const condH = Math.min(120, availH * 0.56);
    const condY = topY + (availH - condH) / 2;
    g.ctx.fillStyle = alpha(C.violet, 0.16);
    g.ctx.strokeStyle = alpha(C.violet, 0.85);
    g.ctx.lineWidth = 1.3;
    g.ctx.beginPath();
    g.ctx.roundRect(condX, condY, condW, condH, 9);
    g.ctx.fill();
    g.ctx.stroke();
    g.text('Điều kiện (t + c)', condX + condW / 2, condY + 20, { size: 10.5, color: C.violet, align: 'center', weight: 700 });
    g.text('SiLU → Linear MLP', condX + condW / 2, condY + 42, { size: 9.8, color: C.ink, align: 'center', mono: true });
    g.text('Hồi quy 6 vector:', condX + condW / 2, condY + 66, { size: 9.4, color: C.muted, align: 'center' });
    g.text('(γ₁, β₁, α₁)', condX + condW / 2, condY + 84, { size: 10, color: C.cyan, align: 'center', mono: true, weight: 700 });
    g.text('(γ₂, β₂, α₂)', condX + condW / 2, condY + 102, { size: 10, color: C.lime, align: 'center', mono: true, weight: 700 });

    // Main vertical stack inside right panel (5 compact architectural blocks)
    const stack = [
      { label: 'LN + Scale/Shift (γ₁, β₁)', col: C.cyan, gate: false },
      { label: 'Multi-Head Self-Attention', col: C.cyan, gate: false },
      { label: isZero ? 'Gate × α₁ (= 0 · Identity!)' : 'Gate × α₁ (Active)', col: isZero ? C.amber : C.lime, gate: true },
      { label: 'LN + Scale/Shift (γ₂, β₂) → MLP', col: C.violet, gate: false },
      { label: isZero ? 'Gate × α₂ (= 0 · Identity!)' : 'Gate × α₂ (Active)', col: isZero ? C.amber : C.lime, gate: true },
    ];
    const gap = 8;
    const bh = Math.max(26, (availH - gap * (stack.length - 1)) / stack.length);

    // Residual bypass rail on the far right of main stack
    const railX = mainX + mainW + 14;
    g.line([[railX, topY + 6], [railX, topY + availH - 6]], isZero ? C.amber : alpha(C.white, 0.42), {
      width: isZero ? 2.4 : 1.4,
      glow: isZero ? 10 : 0,
    });
    g.text('+x', railX, topY - 4, { size: 9.2, color: isZero ? C.amber : C.muted, align: 'center', mono: true, weight: 700 });

    stack.forEach((b, i) => {
      const by = topY + i * (bh + gap);
      const a = vis(t, i * 0.5, 1.2 + i * 0.5);
      g.ctx.fillStyle = alpha(b.col, (b.gate ? 0.24 : 0.14) * a);
      g.ctx.strokeStyle = alpha(b.col, (b.gate ? 0.95 : 0.68) * a);
      g.ctx.lineWidth = b.gate ? 1.5 : 1.1;
      g.ctx.beginPath();
      g.ctx.roundRect(mainX, by, mainW, bh, 7);
      g.ctx.fill();
      g.ctx.stroke();

      g.text(b.label, mainX + mainW / 2, by + bh / 2, {
        size: 10.2,
        color: b.gate && isZero ? C.amber : C.ink,
        align: 'center',
        weight: b.gate ? 700 : 600,
        alpha: a,
      });

      // Arrows from conditioning block to modulate & gate layers
      if (i === 0 || i === 2 || i === 3 || i === 4) {
        g.arrow(condX + condW, condY + condH * ((i + 0.8) / 5.8), mainX - 2, by + bh / 2, alpha(b.col, 0.72), { width: 1.2, head: 5 });
      }
      // Connect gate outputs into residual rail
      if (b.gate) {
        g.line([[mainX + mainW, by + bh / 2], [railX, by + bh / 2]], isZero ? C.amber : C.lime, { width: 1.4 });
        g.circle(railX, by + bh / 2, 4, isZero ? C.amber : C.lime, { glow: 8 });
      }
    });
  },
  metrics: () => {
    const sp = getDitSpec(state.patchSize);
    return [
      { label: 'Cấu hình DiT', value: sp.name, tone: 'cyan' },
      { label: 'Tokens / Gflops', value: `${sp.tokens} tok · ${vn(sp.gflops, 1)} GF`, tone: 'amber' },
      { label: 'ImageNet 256 FID', value: vn(sp.fid256, 2), tone: 'lime' },
    ];
  },
};

const chapter4: Scene = {
  title: 'FID theo số bước NFE (DDPM vs DDIM vs Rectified Flow) & Lấy mẫu thời gian SD3',
  duration: 11,
  idle: false,
  beats: () => {
    const fDdpm = fidAtNfe('ddpm', state.nfe);
    const fDdim = fidAtNfe('ddim', state.nfe);
    const fRf = fidAtNfe('rf', state.nfe);
    return [
      {
        at: 0,
        text: 'Điểm ăn tiền lớn nhất của Rectified Flow trong sản xuất (Stable Diffusion 3, Flux) là độ dốc FID cực phẳng khi giảm số bước lấy mẫu NFE: thay vì 50 bước như DDPM, ảnh đã sắc nét ngay ở 8–20 bước.',
      },
      {
        at: 3.8,
        text: `Tại NFE = ${state.nfe} bước: DDPM vọt lên FID ~${vn(fDdpm, 1)} (nhiễu nặng), DDIM ở mức ~${vn(fDdim, 1)}, còn Rectified Flow duy trì FID thấp ~${vn(fRf, 1)} — giảm 3×–5× chi phí GPU inference trên mỗi ảnh.`,
      },
      {
        at: 7.4,
        text:
          state.timeSampling === 'logit-normal'
            ? 'Esser et al. (SD3, arXiv:2403.03206) còn phát hiện lấy mẫu thời gian Logit-Normal (m=0, s=1) dồn ngân sách huấn luyện vào vùng giữa t ≈ 0,5 — nơi bài toán dự đoán vận tốc khó và quyết định bố cục/chữ viết nhất.'
            : 'Lấy mẫu đều Uniform U[0, 1] tốn tới một nửa compute vào hai biên dễ (t ≈ 0 thuần nhiễu hoặc t ≈ 1 gần như xong ảnh) — SD3 chứng minh Logit-Normal thắng rõ rệt cả về FID lẫn khả năng viết chữ (typography).',
      },
    ];
  },
  formula: () =>
    `NFE = ${state.nfe}  |  FID ước lượng: Rectified Flow ${vn(fidAtNfe('rf', state.nfe), 1)} vs DDIM ${vn(fidAtNfe('ddim', state.nfe), 1)} vs DDPM ${vn(fidAtNfe('ddpm', state.nfe), 1)}  |  SD3 Sampling: ${state.timeSampling === 'logit-normal' ? 'Logit-Normal (m=0, s=1)' : 'Uniform U[0, 1]'}`,
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.22, 1], narrow);
    const prog = fast(t, 1.0);

    // Left: FID vs NFE Steps comparison curve
    g.panel(left.x, left.y, left.w, left.h, 'FID (càng thấp càng tốt) theo số bước suy luận NFE (4 → 50)', C.lime);
    const plot = new Plot(g, left, [4, 50], [0, 56], { l: 44, r: 16, t: 44, b: 38 });
    plot.axes({
      xTicks: [4, 10, 20, 30, 40, 50],
      yTicks: [0, 10, 20, 30, 40, 50],
      fx: v => `${v}`,
      fy: v => `${v}`,
      xLabel: 'Số bước đánh giá mạng NFE (Number of Function Evaluations)',
    });

    const nPts = Math.max(2, Math.round(47 * prog));
    const curveOf = (m: 'ddpm' | 'ddim' | 'rf'): Point[] =>
      Array.from({ length: nPts }, (_, i) => {
        const x = 4 + i;
        return [x, fidAtNfe(m, x)] as const;
      });

    plot.clip(() => {
      plot.line(curveOf('ddpm'), C.red, { width: 2.2, dash: [5, 4] });
      plot.line(curveOf('ddim'), C.amber, { width: 2.5, glow: 5 });
      plot.line(curveOf('rf'), C.lime, { width: 3.1, glow: 10 });
    });

    // Live cursor at selected NFE
    const px = plot.px(state.nfe);
    g.line([[px, plot.box.y], [px, plot.box.y + plot.box.h]], alpha(C.white, 0.35), { width: 1.2, dash: [3, 3] });
    const yDdpm = fidAtNfe('ddpm', state.nfe);
    const yDdim = fidAtNfe('ddim', state.nfe);
    const yRf = fidAtNfe('rf', state.nfe);
    if (yDdpm <= 56) g.circle(px, plot.py(yDdpm), 4.5, C.red, { glow: 8 });
    if (yDdim <= 56) g.circle(px, plot.py(yDdim), 4.8, C.amber, { glow: 10 });
    g.circle(px, plot.py(yRf), 6, C.lime, { glow: 14, stroke: C.white, width: 1.4 });

    // Legend top-right
    const rx = plot.box.x + plot.box.w - 8;
    g.text('- - DDPM (SDE cong)', rx, plot.box.y + 12, { size: 10, color: C.red, align: 'right', weight: 650 });
    g.text('── DDIM (ODE cong)', rx, plot.box.y + 27, { size: 10, color: C.amber, align: 'right', weight: 650 });
    g.text('── Rectified Flow (SD3 / Flux)', rx, plot.box.y + 42, { size: 10.5, color: C.lime, align: 'right', weight: 700 });

    // Right: SD3 Logit-Normal vs Uniform Timestep Sampling Density pi(t)
    g.panel(right.x, right.y, right.w, right.h, 'Trọng số thời gian huấn luyện p(t): Uniform vs Logit-Normal (SD3)', C.cyan);
    const p2 = new Plot(g, right, [0, 1], [0, 2.0], { l: 42, r: 16, t: 44, b: 38 });
    p2.axes({
      xTicks: [0, 0.25, 0.5, 0.75, 1],
      yTicks: [0, 0.5, 1.0, 1.5, 2.0],
      fx: v => vn(v, 2),
      fy: v => vn(v, 1),
      xLabel: 'Thời điểm t ∈ (0, 1)  [0: nhiễu · 1: ảnh sạch]',
    });

    const isLN = state.timeSampling === 'logit-normal';
    const samples = 64;
    const lnPts: Point[] = Array.from({ length: samples + 1 }, (_, i) => {
      const u = 0.01 + (i / samples) * 0.98;
      return [u, logitNormalPdf(u, 0, 1)] as const;
    });

    // Shaded active density area
    p2.clip(() => {
      if (isLN) {
        const poly: Point[] = [[p2.px(0.01), p2.py(0)], ...lnPts.map(pt => p2.p(pt)), [p2.px(0.99), p2.py(0)]];
        g.polygon(poly, alpha(C.cyan, 0.20));
      } else {
        g.ctx.fillStyle = alpha(C.amber, 0.16);
        g.ctx.fillRect(p2.px(0), p2.py(1.0), p2.px(1) - p2.px(0), p2.py(0) - p2.py(1.0));
      }
      p2.line([[0, 1.0], [1, 1.0]], isLN ? alpha(C.amber, 0.55) : C.amber, { width: isLN ? 1.6 : 2.8, dash: isLN ? [4, 4] : undefined, glow: isLN ? 0 : 8 });
      p2.line(lnPts, isLN ? C.cyan : alpha(C.cyan, 0.45), { width: isLN ? 3.0 : 1.6, glow: isLN ? 10 : 0 });
    });

    g.text('Vùng khó nhất (bố cục + chữ)', p2.px(0.5), p2.py(1.78), { size: 9.8, color: isLN ? C.cyan : C.muted, align: 'center', weight: 700 });
    g.text('── Logit-Normal (SD3)', p2.box.x + 8, p2.box.y + 14, { size: 10, color: C.cyan, weight: 700 });
    g.text(isLN ? '- - Uniform U[0,1]' : '── Uniform U[0,1]', p2.box.x + 8, p2.box.y + 28, { size: 10, color: C.amber, weight: 650 });
  },
  metrics: () => [
    { label: 'Rectified Flow FID', value: vn(fidAtNfe('rf', state.nfe), 1), tone: 'lime' },
    { label: 'DDIM / DDPM FID', value: `${vn(fidAtNfe('ddim', state.nfe), 1)} / ${vn(fidAtNfe('ddpm', state.nfe), 1)}`, tone: 'amber' },
    { label: 'Lấy mẫu t', value: state.timeSampling === 'logit-normal' ? 'Logit-Normal (SD3)' : 'Uniform U[0,1]', tone: 'cyan' },
  ],
};

export const initFlowMatchingLab = () =>
  glassLab('flow-matching', [chapter1, chapter2, chapter3, chapter4], lab => {
    lab.range('nfe', v => `${v} bước`, v => {
      state.nfe = v;
    });
    lab.range('timet', v => `t = ${vn(v, 2)}`, v => {
      state.timeT = v;
    });
    lab.on('[data-patch]', 'click', el => {
      state.patchSize = Number(el.dataset.patch) as 2 | 4 | 8;
      lab.root.querySelectorAll<HTMLElement>('[data-patch]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      lab.invalidate();
    });
    lab.on('[data-adaln]', 'click', el => {
      state.adalnInit = el.dataset.adaln as 'zero' | 'trained';
      lab.root.querySelectorAll<HTMLElement>('[data-adaln]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      lab.invalidate();
    });
    lab.on('[data-tsamp]', 'click', el => {
      state.timeSampling = el.dataset.tsamp as 'uniform' | 'logit-normal';
      lab.root.querySelectorAll<HTMLElement>('[data-tsamp]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      lab.invalidate();
    });
  });
