// Ba tin về hệ thống AI tháng 12/2026: mô hình nhiều chuyên gia trên TPU, sổ dữ liệu mở, và hình với tiếng viết bằng mã.

// ---------- Công huấn luyện: 6 phép tính cho mỗi tham số được gọi, mỗi token ----------
export interface Kitchen { all: number; called: number; bowls: number }
export const TOY: [Kitchen, Kitchen] = [{ all: 40, called: 40, bowls: 10 }, { all: 100, called: 6, bowls: 10 }];
/** Olmo 3 32B: 5,5 nghìn tỉ token. Mô hình mới: 72,6 tỉ tham số, 4,1 tỉ được gọi, 14 nghìn tỉ token. Đơn vị: tỉ, tỉ, nghìn tỉ. */
export const REAL: [Kitchen, Kitchen] = [{ all: 32, called: 32, bowls: 5.5 }, { all: 72.6, called: 4.1, bowls: 14 }];
export const work = (k: Kitchen) => 6 * k.called * k.bowls;
export const saved = ([old, next]: [Kitchen, Kitchen]) => 1 - work(next) / work(old);

/** Tám tầng đọc câu dài L: nhìn kỹ tốn L² mỗi tầng, đọc lướt tốn 2L. */
export const glances = (L: number) => ({ full: 8 * L * L, hybrid: 7 * 2 * L + L * L });

/** Ai2 và Google Cloud, 3.072 TPU v4: 422 giờ đi đâu, và chip chạy được bao nhiêu phần sức. */
export const HOURS = { train: 406.5, check: 7, restart: 8.4 } as const;
export const MFU = { before: 0.12, after: 0.3 } as const;
/** Nemotron 3 Ultra: khoảng 20 nghìn tỉ token, trong đó Nemotron-CC là 9,1. */
export const LEDGER = { total: 20, web: 9.1 } as const;

// ---------- Âm thanh viết bằng hệ số cosine (MDCT), theo cách mã hoá của Qwen-SVG ----------
export const N = 512, RATE = 16_000, LEVELS = [0, 3, 5, 7, 9];
export const BINS = [8, 12, 16, 21, 25, 33, 42, 50];
export const pitch = (k: number) => (k + 0.5) * RATE / (2 * N);
/** Số nguyên q từ −9 tới 9 thành biên độ: bình phương để nghe đều tai hơn. */
export const loud = (q: number, gainDb = 0) => Math.sign(q) * 10 ** (gainDb / 20) * (Math.abs(q) / 9) ** 2;
/** Một mẫu của phép biến đổi ngược, khung 2M mẫu. */
export const imdct = (coef: readonly number[], n: number, M = coef.length) => 2 / M * coef.reduce((sum, X, k) => sum + X * Math.cos(Math.PI / M * (n + 0.5 + M / 2) * (k + 0.5)), 0);
/** Dựng tiếng: từng khung biến đổi ngược, nhân cửa sổ hình sin, rồi cộng gối đầu nhau. */
export function render(levels: readonly number[], frames = 38): Float32Array {
  const out = new Float32Array((frames + 1) * N), used = BINS.map((k, i) => ({ k, a: loud(LEVELS[levels[i]]) })).filter(({ a }) => a), top = used.reduce((s, { a }) => s + Math.abs(a), 0) || 1;
  for (let m = 0; m < frames; m++) for (let r = 0; r < 2 * N; r++) {
    const window = Math.sin(Math.PI / (2 * N) * (r + 0.5));
    let x = 0;
    // Dấu đổi theo khung (+ + − −) để nốt giữ nguyên nhịp khi các khung nối nhau.
    for (const { k, a } of used) x += a * (Math.cos(Math.PI * (k + 0.5) * m) + Math.sin(Math.PI * (k + 0.5) * m)) * Math.cos(Math.PI / N * (r + 0.5 + N / 2) * (k + 0.5));
    out[m * N + r] += window * window * x / top * 0.6;
  }
  return out;
}
