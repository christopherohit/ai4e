// Hai máy, mỗi máy giữ một hàng hai con số cho mỗi chữ. Coi hai con số ấy là chỗ dán thẻ trên giấy ô ly:
// (ngang, dọc), tính từ giữa tờ giấy. Số tự đặt cho dễ nhẩm; mọi phép tính bên dưới là phép tính thật.
export type Pt = readonly [number, number];

/** Ba thẻ đầu dùng để so và để dò góc quay. Thẻ thứ tư để dành, chỉ lấy ra lúc thử cây cầu. */
export const WORDS = ['mèo', 'chó', 'cá', 'vịt'];
/** Ba thẻ đầu cộng lại bằng 0 ở cả hai cột, tức là đã trừ trung bình sẵn. */
export const AN: Pt[] = [[-1, -1], [2, -1], [-1, 2], [1, 1]];
/** Bình nghĩ khác: chó với cá mới là đôi gần nhau, vì đều biết bơi. */
export const OTHER: Pt[] = [[-2, 0], [1, -1], [1, 1], [2, 0]];

/** Quay tờ giấy theo chiều kim đồng hồ. Quay đúng 90° thì (x, y) thành (y, −x): đổi chỗ, rồi đổi dấu số sau. */
export const turn = ([x, y]: Pt, degree: number): Pt => {
  const a = degree * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [clean(x * c + y * s), clean(-x * s + y * c)];
};
const clean = (v: number) => (Math.abs(v) < 1e-12 ? 0 : v);

export const distance = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const cosine = (a: Pt, b: Pt) => clean((a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b)));
/** Bảng K = XXᵀ: mỗi ô là tích vô hướng của hai chữ trong cùng một máy. */
export const gram = (x: Pt[]) => x.map((a) => x.map((b) => clean(a[0] * b[0] + a[1] * b[1])));
const inner = (p: number[][], q: number[][]) => p.reduce((sum, row, i) => sum + row.reduce((t, v, j) => t + v * q[i][j], 0), 0);
/** Linear CKA của hai tập điểm đã trừ trung bình. */
export const cka = (x: Pt[], y: Pt[]) => { const k = gram(x), l = gram(y), top = inner(k, l), a = Math.sqrt(inner(k, k)), b = Math.sqrt(inner(l, l)); return { top, a, b, value: top / (a * b) }; };

/** Procrustes cho hai chiều, chỉ cho phép quay: góc làm tổng bình phương độ lệch nhỏ nhất. */
export const bridge = (x: Pt[], y: Pt[]) => {
  const along = x.reduce((sum, a, i) => sum + a[0] * y[i][0] + a[1] * y[i][1], 0);
  const across = x.reduce((sum, a, i) => sum + a[1] * y[i][0] - a[0] * y[i][1], 0);
  return Math.atan2(across, along) * 180 / Math.PI;
};

/** Ghim một điểm lên tờ giấy rồi hỏi: thẻ nào gần nhất? Hoà thì cho là đọc đúng. */
export const nearest = (p: Pt, cards: Pt[], truth: number) => {
  const d = cards.map((card) => distance(p, card)), best = Math.min(...d);
  return d[truth] <= best + 1e-9 ? truth : d.indexOf(best);
};

/** Bagheri, arXiv 2612.00530, mục 5.1: 50 máy mỗi nhóm. Phần đáp án được cứu lại khi đổ số của máy khác vào. */
export const ARMS = [
  { raw: 0.760, control: 0.076, gain: 0.684 },
  { raw: 0.255, control: 0.252, gain: 0.003 },
  { raw: 0.734, control: 0.090, gain: 0.644 },
  { raw: 0.246, control: 0.251, gain: -0.005 },
  { raw: 0.752, control: 0.080, gain: 0.673 },
];
