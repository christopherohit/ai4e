// Đánh giá kernel GPU do AI viết. Bài báo: "Beyond Speedups: Capability, Correctness, and Coverage in Agentic Kernel
// Generation", arXiv:2612.15895. Số lấy từ bài báo nằm trong PAPER; mọi hồ sơ trong CANDIDATES và quán nước cam là tự đặt.

// ---------- Ví dụ tính tay: quán nước cam ----------
/** Đơn 40 cốc. Kho chuyển đủ cam cho 20 cốc mỗi phút, máy ép ép được 10 cốc mỗi phút. */
export const ORDER = { cups: 40, carry: 20, press: 10 };
export const WORKERS = [{ name: 'bạn Na', minutes: 10 }, { name: 'bạn Tí', minutes: 5 }];
/** Hai việc làm song song, nên cái trần là việc lâu hơn. */
export const ceilingMinutes = ({ cups, carry, press } = ORDER) => Math.max(cups / carry, cups / press);
/** HardTanh: lớn hơn 1 thì cắt còn 1, nhỏ hơn −1 thì đưa về −1, còn lại giữ nguyên. */
export const hardTanh = (x: number) => Math.max(-1, Math.min(1, x));
export const EXAMS = { hep: [0.1, 0.3, 0.5, 0.7, 0.9], rong: [-3, -0.5, 0.3, 0.9, 2.5] };

// ---------- Bốn hồ sơ tự đặt ----------
export interface KernelCandidate { readonly id: string; readonly name: string; readonly plain: string; readonly maxAbsErrEdge: number; /** Phần trăm của trần phần cứng ở từng cỡ dữ liệu. */ readonly shapeSol: readonly number[] }
export const SHAPES = ['B1·S128', 'B1·S4K', 'B8·S512', 'B16·S2K', 'B32·S1K', 'B64·S512'] as const;
export const CANDIDATES: readonly KernelCandidate[] = [
  { id: 'baseline', name: 'bản gốc', plain: 'thợ cũ', maxAbsErrEdge: 0.0001, shapeSol: [18, 28, 22, 31, 25, 20] },
  { id: 'overfit', name: 'chỉnh cho một cỡ', plain: 'luyện một cỡ', maxAbsErrEdge: 0.0004, shapeSol: [16, 19, 24, 82, 21, 18] },
  { id: 'drifted', name: 'cộng dồn bf16', plain: 'làm ẩu', maxAbsErrEdge: 0.085, shapeSol: [74, 86, 82, 89, 85, 84] },
  { id: 'autokforge', name: 'chỉnh đủ cỡ', plain: 'luyện đủ cỡ', maxAbsErrEdge: 0.0006, shapeSol: [72, 83, 79, 86, 85, 84] },
];
export const minCoverageSol = (c: KernelCandidate) => Math.min(...c.shapeSol);
export const maxCoverageSol = (c: KernelCandidate) => Math.max(...c.shapeSol);
/** Trung bình nhân, cách Auto-KForge gộp thời gian của các cỡ. */
export const geoMeanSol = (c: KernelCandidate) => Math.exp(c.shapeSol.reduce((sum, x) => sum + Math.log(x), 0) / c.shapeSol.length);
export const passesProductionGate = (c: KernelCandidate, tol: number, minSol = 65) => c.maxAbsErrEdge <= tol && minCoverageSol(c) >= minSol;

// ---------- Trần phần cứng ----------
/** NVIDIA H100 SXM5: HBM3 3,35 TB/s, 989 TFLOP/s ở số 16 bit. */
export const H100_ROOFLINE = { peakBandwidthTBps: 3.35, peakComputeTflops: 989, ridgePoint: Number((989 / 3.35).toFixed(1)) } as const;
/** Trần (TFLOP/s) khi mỗi byte đọc về được dùng cho `intensity` phép tính. */
export const rooflineCeilingTflops = (intensity: number) => Number(Math.min(H100_ROOFLINE.peakComputeTflops, H100_ROOFLINE.peakBandwidthTBps * intensity).toFixed(2));

// ---------- Số trong bài báo ----------
export const PAPER = {
  conv3d: { speedup: 4.6, ceiling: 4 },
  gemm: { speedup: 2.2, ceiling: 70 },
  /** Sáu bài KernelBench mức 2, trung bình nhân: so với bản fp32 và so với bản bf16. */
  baseline: { fp32: 10.3, bf16: 2.24 },
  hardTanh: 71_000,
  /** PagedAttention của gpt-oss-120b trên AMD MI350X, token mỗi giây lúc đọc đề. */
  paged: { before: 20_000, after: 27_000 },
} as const;
