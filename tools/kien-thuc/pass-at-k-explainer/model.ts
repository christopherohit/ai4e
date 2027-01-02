// Bạn Nhanh làm năm bài, mỗi bài năm lần. 1 là đúng, 0 là sai. Bạn Giỏi cũng vậy nhưng mỗi lần thử đắt gấp ba. Ví dụ tự đặt.
export const TASKS = ['Gấp thuyền', 'Gấp ếch', 'Gấp hạc', 'Gấp rồng', 'Gấp lâu đài'] as const;
export const FAST = [
  [1, 1, 1, 1, 1],
  [1, 0, 1, 0, 1],
  [0, 0, 1, 0, 0],
  [0, 1, 0, 0, 0],
  [0, 0, 0, 0, 0],
];
export const STRONG_PASS1 = 0.52, FAST_PRICE = 1, STRONG_PRICE = 3;

export const choose = (n: number, k: number): number => {
  if (k < 0 || k > n) return 0;
  let out = 1;
  for (let i = 1; i <= k; i += 1) out = (out * (n - k + i)) / i;
  return Math.round(out);
};
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
export const count = (row: readonly number[]) => row.reduce((a, b) => a + b, 0);

/** Bốc k lần thử trong n lần: có ít nhất một lần đúng. */
export const passAt = (n: number, c: number, k: number) => 1 - choose(n - c, k) / choose(n, k);
/** Bốc k lần thử trong n lần: lần nào cũng đúng. */
export const passHat = (n: number, c: number, k: number) => choose(c, k) / choose(n, k);
export const meanAt = (grid: readonly (readonly number[])[], k: number) => mean(grid.map((row) => passAt(row.length, count(row), k)));
export const meanHat = (grid: readonly (readonly number[])[], k: number) => mean(grid.map((row) => passHat(row.length, count(row), k)));
/** Tính nhẩm từ điểm trung bình, coi như mọi bài khó bằng nhau. */
export const naive = (p: number, k: number) => 1 - (1 - p) ** k;
/** Người chọn bài: 0 là bốc bừa một lần thử, 1 là luôn chọn trúng nếu có lần đúng. */
export const withJudge = (one: number, many: number, skill: number) => one + skill * (many - one);
/** Người chọn bài phải giỏi cỡ nào thì k lần thử rẻ mới bằng một lần thử đắt. */
export const breakEven = (one: number, many: number, rival: number) => (rival - one) / (many - one);
