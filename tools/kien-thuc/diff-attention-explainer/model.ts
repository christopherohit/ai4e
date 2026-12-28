// Chia chú ý hai lần rồi lấy hiệu: Differential Transformer (Ye và cộng sự, arXiv:2410.05258).
// Hai phần đầu là ví dụ tự đặt, tính đúng công thức A₁ − λ·A₂. Mọi số ở PAPER chép từ các bảng của bài báo.

export const RECEIVERS = ['Thùng', 'Hoa', 'Nam', 'Vy'] as const;
/** Lần 2: không hỏi gì, chia theo thói quen. */
export const HABIT: readonly number[] = [60, 15, 10, 15];
/** Lần 1: 80 viên theo thói quen, 20 viên theo câu hỏi (18 về Nam, 2 về thùng). */
export const ASKED: readonly number[] = [50, 12, 26, 12];
export const ANSWER = 2;

/** Không ai giữ cục tẩy thì câu hỏi không kéo được viên bi nào: lần 1 giống hệt lần 2. */
export const firstRound = (someoneHasIt: boolean) => (someoneHasIt ? ASKED : HABIT);
export const subtract = (first: readonly number[], second: readonly number[], lambda: number) =>
  first.map((x, i) => Math.round((x - lambda * second[i]!) * 1e6) / 1e6);
/** Phần của một người trong số bi còn lại. Bi nợ (số âm) cũng tính vào mẫu số, nên trừ lố thì phần này tụt xuống. */
export function shareOf(values: readonly number[], index: number) {
  const total = values.reduce((sum, x) => sum + Math.abs(x), 0);
  return total ? Math.abs(values[index]!) / total : 0;
}

/** Mốc khởi tạo của λ ở lớp l, đếm từ 1. Bài báo, công thức 2. */
export const lambdaInit = (layer: number) => 0.8 - 0.6 * Math.exp(-0.3 * (layer - 1));
export const LAYERS = 28;

export const SENTENCE = ['đầu câu', 'Nam', 'cầm', 'cục', 'tẩy', 'xanh', 'của', 'An'] as const;
/** Mỗi chữ hỏi được bao nhiêu phần nhờ câu hỏi, và phần đó về đâu. */
const LINKS: readonly { pull: number; to: Readonly<Record<number, number>> }[] = [
  { pull: 0, to: {} }, { pull: 0, to: {} }, { pull: 0.24, to: { 1: 1 } }, { pull: 0.2, to: { 2: 1 } },
  { pull: 0.26, to: { 3: 1 } }, { pull: 0.24, to: { 4: 1 } }, { pull: 0.22, to: { 4: 1 } }, { pull: 0.24, to: { 4: 0.8, 6: 0.2 } },
];
/** Thói quen của chữ i: chừng 60% đổ vào chữ đầu, còn lại rải cho các chữ khác, chữ gần được nhỉnh hơn. */
function habitRow(i: number, sink: number) {
  if (i === 0) return SENTENCE.map((_, j) => (j === 0 ? 1 : 0));
  const near = SENTENCE.map((_, j) => (j > 0 && j <= i ? 1 / (1 + 0.35 * (i - j)) : 0)), total = near.reduce((a, b) => a + b, 0);
  return near.map((x, j) => (j === 0 ? sink : (1 - sink) * x / total));
}
export interface Maps { readonly first: number[][]; readonly second: number[][]; readonly diff: number[][] }
export function sentenceMaps(lambda: number): Maps {
  const first = SENTENCE.map((_, i) => habitRow(i, 0.6).map((h, j) => (1 - LINKS[i]!.pull) * h + LINKS[i]!.pull * (LINKS[i]!.to[j] ?? 0)));
  const second = SENTENCE.map((_, i) => habitRow(i, 0.57));
  return { first, second, diff: first.map((row, i) => row.map((x, j) => x - lambda * second[i]![j]!)) };
}
export const isLink = (i: number, j: number) => LINKS[i]!.to[j] !== undefined;

export const PAPER = {
  /** Bảng 3: phần chú ý đặt vào câu trả lời và vào chữ không liên quan, theo chỗ giấu câu trả lời trong văn bản. */
  depths: [0, 25, 50, 75, 100],
  standard: { answer: [0.03, 0.03, 0.03, 0.07, 0.09], noise: [0.51, 0.54, 0.52, 0.49, 0.49] },
  differential: { answer: [0.27, 0.30, 0.31, 0.32, 0.40], noise: [0.01, 0.02, 0.02, 0.02, 0.01] },
  /** Bảng 2: giấu N câu, hỏi R câu, văn bản 4K token, mô hình 3B. */
  needles: [
    { hidden: 1, asked: 1, standard: 1.00, differential: 1.00 },
    { hidden: 2, asked: 2, standard: 0.85, differential: 0.92 },
    { hidden: 4, asked: 2, standard: 0.62, differential: 0.84 },
    { hidden: 6, asked: 2, standard: 0.55, differential: 0.85 },
  ],
  /** Bảng 5: độ lớn của điểm chú ý trước softmax. */
  logits: { standard: { top: 318.0, median: 5.4 }, differential: { top: 38.8, median: 3.3 } },
  hidden: { standard: { top: 3608.6, median: 0.6 }, differential: { top: 1688.2, median: 1.2 } },
  /** Bảng 6: loss trên tập kiểm định của mô hình 1,4B khi bỏ hoặc đổi một bộ phận. */
  ablation: [
    ['Máy thường (16 head)', 3.087],
    ['Chia hai lần rồi trừ, đủ bộ phận', 3.062],
    ['Bỏ chuẩn hoá từng head', 3.122],
    ['λ khởi tạo bằng 0,8 ở mọi lớp', 3.065],
    ['λ khởi tạo bằng 0,5 ở mọi lớp', 3.066],
  ] as readonly (readonly [string, number])[],
} as const;

/** Cân đối xứng b bit: có 2^(b−1) − 1 vạch mỗi bên, vạch cuối vừa đúng vật nặng nhất. */
export function weigh(values: readonly number[], bits: number) {
  const marks = 2 ** (bits - 1) - 1, step = Math.max(...values.map(Math.abs)) / marks;
  return { marks, step, read: values.map((x) => Math.round(x / step) * step) };
}
export const WITH_SINK: readonly number[] = [70, 2, 4, 6];
export const WITHOUT_SINK: readonly number[] = [7, 2, 4, 6];
