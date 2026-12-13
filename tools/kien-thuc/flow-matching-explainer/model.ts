// Analytical simulation model for Diffusion Transformers (Peebles & Xie, arXiv:2212.09748),
// Flow Matching (Lipman et al., arXiv:2210.02747), Rectified Flow (Liu et al., arXiv:2209.03003),
// and Stable Diffusion 3 Logit-Normal Rectified Flow (Esser et al., arXiv:2403.03206).

import type { Point } from '../../_shared/glass-lab/gfx';

export interface TransportPair {
  readonly id: number;
  readonly x0: Point; // Source noise point in N((-2.2, 0), sigma^2 I)
  readonly x1: Point; // Target data point in bimodal mixture near (+2.2, +-1.35)
  readonly phase: number;
  readonly curveSign: number;
}

/** Deterministic paired samples from left Gaussian cloud to right bimodal distribution. */
export const TRANSPORT_PAIRS: readonly TransportPair[] = [
  { id: 0, x0: [-2.45, 0.85], x1: [2.10, 1.55], phase: 0.4, curveSign: 1.0 },
  { id: 1, x0: [-2.05, 0.58], x1: [2.35, 1.25], phase: 1.3, curveSign: -0.9 },
  { id: 2, x0: [-2.60, 0.30], x1: [1.95, 1.08], phase: 2.1, curveSign: 1.1 },
  { id: 3, x0: [-1.85, 0.14], x1: [2.25, 1.42], phase: 2.8, curveSign: -1.1 },
  { id: 4, x0: [-2.30, -0.15], x1: [2.22, -1.15], phase: 0.9, curveSign: 1.1 },
  { id: 5, x0: [-1.92, -0.45], x1: [1.95, -1.48], phase: 1.9, curveSign: -1.0 },
  { id: 6, x0: [-2.52, -0.68], x1: [2.38, -1.32], phase: 3.1, curveSign: 0.9 },
  { id: 7, x0: [-2.12, -0.92], x1: [2.05, -1.62], phase: 0.2, curveSign: -0.8 },
];

/**
 * Generates an NFE-step trajectory for a given noise-to-data pair:
 * - 'ddpm': curved stochastic score trajectory with curvature-induced Euler-Maruyama discretization error at low NFE.
 * - 'flow': straight Rectified Flow ODE path x_t = (1 - t) x0 + t x1 with near-zero curvature & negligible error even at 8 steps.
 */
export function simulateTrajectory(pair: TransportPair, nfe: number, kind: 'ddpm' | 'flow'): Point[] {
  const steps = Math.max(4, Math.min(50, Math.round(nfe)));
  const [x0, y0] = pair.x0;
  const [x1, y1] = pair.x1;
  const pts: Point[] = [];

  // Discretization error decays ~ 1 / steps for curved DDPM SDE, tiny for straight Rectified Flow
  const errScale = kind === 'ddpm' ? 4.8 / steps : 0.28 / steps;

  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    if (kind === 'flow') {
      // Nearly straight path with minimal residual curvature (reflowed velocity)
      const wobble = Math.sin(Math.PI * s) * 0.08 * pair.curveSign;
      const driftX = s * errScale * Math.cos(pair.phase) * 0.45;
      const driftY = s * errScale * Math.sin(pair.phase) * 0.45;
      pts.push([x0 + (x1 - x0) * s + driftX, y0 + (y1 - y0) * s + wobble + driftY]);
    } else {
      // Curved variance-preserving DDPM trajectory with non-linear schedule bend + stochastic jitter
      const easeS = 1 - Math.cos((Math.PI * s) / 2);
      const bendY = Math.sin(Math.PI * s) * (0.92 * pair.curveSign) + Math.sin(2 * Math.PI * s + pair.phase) * 0.34;
      const bendX = Math.sin(Math.PI * s) * (-0.42 * pair.curveSign);
      // Local Euler truncation error accumulates when step size dt = 1/NFE is large
      const jitter = i === 0 ? 0 : Math.sin(i * 2.7 + pair.phase) * 0.14 * Math.min(1, 14 / steps);
      const endErrX = s * errScale * Math.cos(pair.phase + 0.6) * 0.72;
      const endErrY = s * errScale * Math.sin(pair.phase + 0.6) * 0.85;
      pts.push([
        x0 + (x1 - x0) * (0.55 * s + 0.45 * easeS) + bendX + endErrX,
        y0 + (y1 - y0) * s + bendY + jitter + endErrY,
      ]);
    }
  }
  return pts;
}

/** Mean endpoint L2 transport error across all 8 trajectories at a given NFE step count. */
export function meanEndpointError(nfe: number, kind: 'ddpm' | 'flow'): number {
  let total = 0;
  for (const p of TRANSPORT_PAIRS) {
    const traj = simulateTrajectory(p, nfe, kind);
    const end = traj.at(-1)!;
    total += Math.hypot(end[0] - p.x1[0], end[1] - p.x1[1]);
  }
  return Number((total / TRANSPORT_PAIRS.length).toFixed(3));
}

// Analytical Gaussian-to-Bimodal-Mixture Optimal Transport Flow parameters:
// Source p0 = N((-2.1, 0), 0.55^2 I)
// Target p1 = 0.5 N((+2.1, +1.35), 0.36^2 I) + 0.5 N((+2.1, -1.35), 0.36^2 I)
const MU0: Point = [-2.1, 0.0];
const SIG0 = 0.55;
const MODES: readonly Point[] = [
  [2.1, 1.35],
  [2.1, -1.35],
];
const SIG1 = 0.36;

/** Exact marginal probability density p_t(x, y) under linear Gaussian-mixture conditional OT path. */
export function marginalDensity(x: number, y: number, t: number): number {
  const s = Math.max(0.001, Math.min(0.999, t));
  const varT = (1 - s) * (1 - s) * SIG0 * SIG0 + s * s * SIG1 * SIG1;
  const inv2Var = 1 / (2 * varT);
  const norm = 1 / (2 * Math.PI * varT);
  let dens = 0;
  for (const [m1x, m1y] of MODES) {
    const mx = (1 - s) * MU0[0] + s * m1x;
    const my = (1 - s) * MU0[1] + s * m1y;
    const d2 = (x - mx) ** 2 + (y - my) ** 2;
    dens += 0.5 * norm * Math.exp(-d2 * inv2Var);
  }
  return dens;
}

/**
 * Closed-form marginal velocity field v_t(x, y) = E[x1 - x0 | x_t = (x, y)]
 * for the linear Gaussian-mixture probability path. Smoothly transports p0 → p1.
 */
export function velocityField(x: number, y: number, t: number): Point {
  const s = Math.max(0.01, Math.min(0.99, t));
  const sig0Sq = SIG0 * SIG0;
  const sig1Sq = SIG1 * SIG1;
  const varT = (1 - s) * (1 - s) * sig0Sq + s * s * sig1Sq;
  const dVarDt = 2 * s * sig1Sq - 2 * (1 - s) * sig0Sq;

  let wSum = 0;
  let vx = 0;
  let vy = 0;

  for (const [m1x, m1y] of MODES) {
    const mx = (1 - s) * MU0[0] + s * m1x;
    const my = (1 - s) * MU0[1] + s * m1y;
    const d2 = (x - mx) ** 2 + (y - my) ** 2;
    const w = Math.exp(-d2 / (2 * varT)) + 1e-12;
    // Conditional Gaussian flow velocity for component k:
    // u_t(x | k) = (mu_k' ) + (dVar/dt / (2 * varT)) * (x - mu_k(t))
    const ux = (m1x - MU0[0]) + (dVarDt / (2 * varT)) * (x - mx);
    const uy = (m1y - MU0[1]) + (dVarDt / (2 * varT)) * (y - my);
    vx += w * ux;
    vy += w * uy;
    wSum += w;
  }

  return [vx / wSum, vy / wSum];
}

export interface DitPatchSpec {
  readonly patchSize: 2 | 4 | 8;
  readonly name: string;
  readonly tokens: number; // Latent 32x32 -> (32 / p)^2
  readonly gflops: number; // DiT-XL Gflops on 256x256 (Peebles & Xie, 2022)
  readonly fid256: number; // ImageNet 256x256 FID-50K (cfg=1.5 reference)
  readonly note: string;
}

export const DIT_PATCH_SPECS: readonly DitPatchSpec[] = [
  {
    patchSize: 2,
    name: 'DiT-XL/2 (p = 2)',
    tokens: 256,
    gflops: 118.6,
    fid256: 2.27,
    note: 'SOTA ImageNet 256×256 (FID 2,27) · ImageNet 512×512 (FID 3,04)',
  },
  {
    patchSize: 4,
    name: 'DiT-XL/4 (p = 4)',
    tokens: 64,
    gflops: 29.1,
    fid256: 6.83,
    note: 'Giảm 4× số token & Gflops, đánh đổi chi tiết tần số cao',
  },
  {
    patchSize: 8,
    name: 'DiT-XL/8 (p = 8)',
    tokens: 16,
    gflops: 7.3,
    fid256: 19.47,
    note: 'Siêu nhanh nhưng nén quá thô, thiếu độ phân giải không gian',
  },
];

export function getDitSpec(patchSize: number): DitPatchSpec {
  return DIT_PATCH_SPECS.find(d => d.patchSize === patchSize) ?? DIT_PATCH_SPECS[0]!;
}

/**
 * Calibrated FID-50K proxy vs NFE Steps (4..50) contrasting:
 * - DDPM (stochastic curved SDE, breaks down below ~25 steps)
 * - DDIM (deterministic ODE on curved VP schedule, degrades below ~12 steps)
 * - Rectified Flow (straightened OT velocity field, crisp even at 8–12 steps)
 */
export function fidAtNfe(method: 'ddpm' | 'ddim' | 'rf', nfe: number): number {
  const n = Math.max(4, Math.min(50, nfe));
  if (method === 'ddpm') {
    const v = 3.1 + 92 * Math.exp(-0.115 * n) + 180 / (n * n);
    return Number(Math.min(68, v).toFixed(1));
  }
  if (method === 'ddim') {
    const v = 2.6 + 34 * Math.exp(-0.175 * n) + 55 / (n * n);
    return Number(Math.min(48, v).toFixed(1));
  }
  // Rectified Flow (SD3 / Flux)
  const v = 2.15 + 11.5 * Math.exp(-0.34 * n) + 14 / (n * n);
  return Number(Math.min(28, v).toFixed(1));
}

/** SD3 Logit-Normal timestep density pi_ln(t; m=0, s=1) on t in (0, 1) (Esser et al., arXiv:2403.03206). */
export function logitNormalPdf(t: number, m = 0, s = 1): number {
  const u = Math.max(0.005, Math.min(0.995, t));
  const logit = Math.log(u / (1 - u));
  const coef = 1 / (s * Math.sqrt(2 * Math.PI) * u * (1 - u));
  return coef * Math.exp(-((logit - m) ** 2) / (2 * s * s));
}
