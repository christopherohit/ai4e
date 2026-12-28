// Bốn luật trên dãy 0 và 1, mỗi luật là một máy trạng thái. Hà chạy máy ấy; Minh chỉ thuộc lòng các dãy ngắn.
export type Rule = 'any' | 'last' | 'lamp' | 'box';
interface Machine { next: (state: number, bit: number) => number; yes: (state: number) => boolean }
export const RULES: Record<Rule, Machine> = {
  any: { next: (s, b) => (b ? 1 : s), yes: (s) => s === 1 },                                  // đã có số 1 nào chưa: một đi không về
  last: { next: (_, b) => b, yes: (s) => s === 1 },                                           // số cuối có là 1 không: quay lại được, không cần đếm
  lamp: { next: (s, b) => s ^ b, yes: (s) => s === 1 },                                       // số lượng số 1 là lẻ: phải đếm vòng
  box: { next: (s, b) => (s < 0 ? -1 : b ? s + 1 : s - 1), yes: (s) => s === 0 },             // 1 mở, 0 đóng: −1 là đóng cái chưa mở
};
/** Trạng thái sau mỗi số, bắt đầu từ 0. */
export const walk = (rule: Rule, bits: number[]) => { let s = 0; return bits.map((b) => (s = RULES[rule].next(s, b))); };
export const truth = (rule: Rule, bits: number[]) => RULES[rule].yes(walk(rule, bits).at(-1) ?? 0);
/** Minh: dãy có trong sổ thì trả lời đúng, dài hơn thì lấy đoạn cuối dài nhất mình thuộc. */
export const byHeart = (rule: Rule, bits: number[], known: number) => truth(rule, bits.slice(-known));
/** Số dòng trong sổ của Minh: mọi dãy dài từ 1 tới known. */
export const lines = (known: number) => 2 ** (known + 1) - 2;
/** Số trạng thái Hà phải phân biệt khi dãy dài n. Với hộp: 0 tới n hộp đang mở, và "hỏng". */
export const memory = (rule: Rule, n: number) => (rule === 'box' ? n + 2 : 2);
export const all = (n: number) => Array.from({ length: 2 ** n }, (_, x) => Array.from({ length: n }, (_, i) => (x >> (n - 1 - i)) & 1));
export const exam = (rule: Rule, n: number, known: number) => { const list = all(n); return { total: list.length, right: list.filter((b) => byHeart(rule, b, known) === truth(rule, b)).length, yes: list.filter((b) => byHeart(rule, b, known)).length }; };
/** Lật riêng số ở vị trí i thì đáp án có đổi không? */
export const flips = (rule: Rule, bits: number[], i: number) => truth(rule, bits.map((b, j) => (j === i ? 1 - b : b))) !== truth(rule, bits);
/** Độ nhạy trung bình trên mọi dãy dài n. */
export const sensitivity = (rule: Rule, n: number) => { const list = all(n); return list.reduce((t, b) => t + b.filter((_, i) => flips(rule, b, i)).length, 0) / (list.length * n); };

/** SoL, arXiv 2612.00199, Bảng 1. Hàng: Transformer SinPE, Transformer NoPE, RNN, LSTM, 3-gram. Cột: R-trivial, star-free, chính quy, phi ngữ cảnh. */
export const LEARNED = [[12, 11, 0, 8], [15, 10, 0, 13], [20, 24, 7, 15], [29, 27, 24, 19], [0, 6, 0, 0]];
export const MEAN = [[0.999, 0.917, 0.774, 0.999], [0.999, 0.939, 0.783, 0.999], [0.999, 0.999, 0.867, 0.999], [1, 1, 0.991, 0.999], [0.828, 0.929, 0.791, 0.851]];
