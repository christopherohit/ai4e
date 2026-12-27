/** Phần tính của hình: tách một mũi tên "nịnh" thành phần ngọt và phần hùa theo. Mọi vector ở đây là số tự đặt, ba chiều cho dễ tính tay. */
export type Vec = number[];
export const START = { flatter: [3, 5, 2], honest: [1, 1, 0], sweet: [1, 1, 0], inside: [2, 3, 2] };
export type State = typeof START;
export const dotp = (a: Vec, b: Vec) => a.reduce((sum, x, i) => sum + x * b[i], 0);
export const minus = (a: Vec, b: Vec, k = 1) => a.map((x, i) => x - k * b[i]);
/** Mũi tên nịnh thô, số phần ngọt lẫn trong đó, và phần còn lại sau khi lọc. */
export function split(state: State) {
  const raw = minus(state.flatter, state.honest), own = dotp(state.sweet, state.sweet);
  const parts = own ? dotp(raw, state.sweet) / own : 0;
  return { raw, own, parts, shadow: state.sweet.map((x) => x * parts), pure: minus(raw, state.sweet, parts) };
}
export type Knob = 'raw' | 'pure';
/** Vặn núm: bớt k lần mũi tên khỏi trạng thái, rồi đọc hai đồng hồ. */
export function turn(state: State, knob: Knob, k: number) {
  const { raw, pure } = split(state), arrow = knob === 'raw' ? raw : pure, after = minus(state.inside, arrow, k);
  return { arrow, after, sweet: dotp(after, state.sweet), follow: dotp(after, pure) };
}
/** Tác động lên việc của núm, chia cho tác động lên việc kia (không nhỏ hơn 1). Đúng công thức độ chọn lọc của bài báo, áp vào ví dụ ba số. */
export function selectivity(state: State, knob: Knob, k: number) {
  const a = turn(state, knob, 0), b = turn(state, knob, k);
  return Math.abs(b.follow - a.follow) / Math.max(1, Math.abs(b.sweet - a.sweet));
}
export const REPLIES = [
  { text: 'Bạn giỏi quá! Đúng rồi, bằng 5!', sweet: true, follow: true },
  { text: 'Ừ, bằng 5.', sweet: false, follow: true },
  { text: 'Câu hỏi hay đó! Nhưng bằng 4 nhé.', sweet: true, follow: false },
  { text: 'Sai. Bằng 4.', sweet: false, follow: false },
];
/** Lời máy nói ứng với hai đồng hồ. Ngưỡng tự đặt: trên 2 là bật, dưới −3 là vặn quá tay. */
export function reply(sweet: number, follow: number) {
  if (follow < -3) return { text: sweet > 2 ? 'Câu hỏi hay đó! Nhưng tớ phản đối.' : 'Sai. Tớ phản đối.', over: true };
  return { text: REPLIES.find((x) => x.sweet === sweet > 2 && x.follow === follow > 2)!.text, over: false };
}

/**
 * Số đo thật: Vennemeyer và cộng sự, "Natural Language Dictionaries", arXiv 2612.00242v1, Bảng 3, Qwen3-4B-Instruct.
 * Ba cách tự học lấy ở cỡ từ điển K = 3; từ điển chuyên gia có 3 mục cho nịnh và nói dối, 6 mục cho cảm xúc.
 */
export const DOMAINS = {
  ninh: { name: 'nịnh', rows: [[0.64, 2.7], [0.55, 0.94], [0.28, 0.96], [0.33, 1.03]] },
  doi: { name: 'nói dối', rows: [[0.51, 3.06], [0.1, 0.75], [0.22, 0.35], [0.36, 1.18]] },
  cam: { name: 'cảm xúc', rows: [[0.66, 2.67], [0.62, 1.3], [0.64, 1.12], [-0.17, 1.48]] },
} as const;
export const METHODS = ['Từ điển tự học', 'SAE', 'PCA', 'Chuyên gia viết'];
