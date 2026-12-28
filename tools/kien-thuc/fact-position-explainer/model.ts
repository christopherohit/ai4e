// Bốn câu giới thiệu cô Lan. Mỗi ngày đọc một lượt; câu nào đứng ngay trước thì móc sang câu đứng ngay sau.
// Quy tắc dính móc là tự đặt. Số đo thật chép từ arXiv:2612.00901, ghi rõ bảng.
export const SENTENCES = ['Cô Lan là bác sĩ thú y.', 'Cô sinh ở Huế.', 'Cô nuôi ba con mèo.', 'Cô thích leo núi.'];
export type Way = 'fixed' | 'once' | 'daily' | 'hide';

/** Bốn cách xếp mà trong đó câu nào cũng đứng đầu đúng một lần, và cặp câu nào cũng đứng cạnh nhau đúng một lần. */
const ROUND = [[1, 2, 4, 3], [2, 3, 1, 4], [3, 4, 2, 1], [4, 1, 3, 2]];
export const order = (way: Way, day: number) => (way === 'fixed' ? [1, 2, 3, 4] : way === 'once' ? [3, 1, 4, 2] : ROUND[day % 4]);
/** Ngày nào che món nào: 0 là tên cô Lan, 1 tới 4 là bốn câu. */
export const covered = (day: number) => [0, 4, 3, 2, 1][day % 5];

/** Những ngày tạo ra móc từ món `from` (0 là tên) sang món `to`. */
export function hookDays(way: Way, days: number, from: number, to: number): number[] {
  return Array.from({ length: days }, (_, d) => d).filter((d) => {
    if (from === to) return false;
    if (way === 'hide') return covered(d) === to;
    const line = [0, ...order(way, d)], at = line.indexOf(to);
    return to > 0 && line[at - 1] === from;
  });
}
export const hooks = (way: Way, days: number) => Array.from({ length: 5 }, (_, i) => Array.from({ length: 5 }, (_, j) => hookDays(way, days, i, j).length));
/** Mỗi lần đọc, cái móc dính với cơ hội một nửa. Đọc n lần thì cơ hội có ít nhất một lần dính. */
export const stick = (n: number) => 1 - 0.5 ** n;
/** Tổng số móc dẫn tới câu j, từ mọi phía. */
export const total = (table: number[][], j: number) => table.reduce((sum, row) => sum + row[j], 0);

/** Bảng 1: hỏi xuôi trên bộ Wiki, đáp án nằm ở câu đầu hoặc ở các câu sau. */
export const BY_PLACE = [['Qwen3 4B', 97.0, 53.0], ['Llama 3.2 3B', 90.9, 66.3], ['Qwen2.5 7B', 100, 69.9], ['Llama 3.1 8B', 97.0, 77.1]] as const;
/** Hình 4: xáo thứ tự câu đúng một lần. */
export const MOVED = { up: [27, 58], down: [95, 60] } as const;
/** Bảng 2: hỏi xuôi trên Wiki, theo thứ tự mô hình ở trên. */
export const TAUGHT = { plain: [35.3, 19.8, 55.2, 50.0], demask: [65.5, 73.3, 78.4, 82.8], anywhere: [74.1, 87.9, 91.4, 94.8] } as const;
export const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
