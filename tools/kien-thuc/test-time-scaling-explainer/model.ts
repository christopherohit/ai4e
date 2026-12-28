// Làm nhiều lần rồi chọn, soi từng bước, so với cả nhóm, nghĩ bao lâu.
// Ba phần đầu tính đúng từ số tự đặt. Số đo chép từ bài báo thì ghi rõ bảng nào ngay cạnh.

export type LevelId = 'easy' | 'medium' | 'hard';
/** Mỗi lần làm, bạn đúng mấy phần. Số tự đặt cho dễ đếm trên 100 bài nháp. */
export const LEVELS: Readonly<Record<LevelId, { label: string; p: number }>> = {
  easy: { label: 'Bài dễ', p: 0.8 },
  medium: { label: 'Bài vừa sức', p: 0.2 },
  hard: { label: 'Bài quá sức', p: 0.01 },
};

/** Trong n lần làm có ít nhất một bài đúng. */
export const atLeastOne = (p: number, n: number) => 1 - (1 - p) ** n;

/** Trong số bài được người chấm gật, mấy phần là đúng thật. Người chấm nhầm e: lắc oan bài đúng, gật bừa bài sai. */
export const ceiling = (p: number, e: number) => (p * (1 - e)) / (p * (1 - e) + (1 - p) * e);

/** Làm n bài, nhặt bừa một bài được gật; không bài nào được gật thì nhặt bừa trong cả n bài. Xác suất nhặt đúng, tính đúng. */
export function picked(p: number, n: number, e: number) {
  const nod = p * (1 - e) + (1 - p) * e, none = (1 - nod) ** n;
  return (1 - none) * ceiling(p, e) + (none * p * e) / (1 - nod);
}

/** 100 bài nháp chia theo đúng sai và gật lắc. */
export const drafts = (p: number, e: number) => ({ right: 100 * p, wrong: 100 * (1 - p), rightNod: 100 * p * (1 - e), wrongNod: 100 * (1 - p) * e });

export type GradeId = 'answer' | 'steps' | 'cut';
export interface Solution { readonly steps: readonly [first: string, second: string]; readonly scores: readonly [number, number]; readonly answer: string; readonly right: boolean }
/** Đề: có 20 nghìn, mua 3 quyển vở, mỗi quyển 4 nghìn, còn mấy nghìn? Điểm từng bước là số tự đặt. */
export const SOLUTIONS: readonly Solution[] = [
  { steps: ['3 + 4 = 12', '20 − 12 = 8'], scores: [0.05, 0.95], answer: '8', right: true },
  { steps: ['3 + 4 = 12', '20 + 12 = 32'], scores: [0.05, 0.05], answer: '32', right: false },
  { steps: ['3 × 4 = 12', '20 − 12 = 8'], scores: [0.95, 0.95], answer: '8', right: true },
  { steps: ['3 × 4 = 12', '20 − 12 = 18'], scores: [0.95, 0.05], answer: '18', right: false },
  { steps: ['20 − 4 = 16', '16 − 8 = 8'], scores: [0.9, 0.9], answer: '8', right: true },
  { steps: ['20 − 4 = 16', '16 − 4 = 12'], scores: [0.9, 0.1], answer: '12', right: false },
];
export const CUT = 0.5;
export const wholeScore = (s: Solution) => s.scores[0] * s.scores[1];
/** Mỗi bước đầu dùng chung cho hai lời giải. Trả về số bước phải viết khi cắt ngay chỗ điểm dưới 0,5, và khi không cắt. */
export function written(cut: boolean) {
  const firsts = SOLUTIONS.filter((_, i) => i % 2 === 0).length;
  const seconds = SOLUTIONS.filter(s => !cut || s.scores[0] >= CUT), answers = seconds.filter(s => !cut || s.scores[1] >= CUT);
  return firsts + seconds.length + answers.length;
}
/** Lightman và cộng sự, arXiv:2305.20050, Hình 3: chọn một trong 1.860 lời giải cho mỗi bài, 500 bài MATH. */
export const MATH_PICK = [
  { label: 'Bỏ phiếu số đông', value: 69.6 },
  { label: 'Chỉ chấm đáp số', value: 72.4 },
  { label: 'Chấm từng bước', value: 78.2 },
] as const;

/** Một nhóm `size` lời giải cho cùng một đề, `right` bài đúng (1 điểm), còn lại sai (0 điểm). */
export function group(size: number, right: number) {
  const k = Math.min(size, Math.max(0, right)), mean = k / size, std = Math.sqrt(mean * (1 - mean));
  const gain = (r: number) => (std === 0 ? 0 : (r - mean) / std);
  return { size, right: k, mean, std, up: gain(1), down: gain(0), gains: Array.from({ length: size }, (_, i) => gain(i < k ? 1 : 0)) };
}

/** Bộ nhớ cho mô hình 7 tỷ tham số, tính bằng GB. Đang học: 16 byte mỗi tham số (ZeRO, arXiv:1910.02054, mục 3.1). Chỉ đọc: 2 byte. */
export const PARAMS_B = 7;
const LEARN = PARAMS_B * 16, FROZEN = PARAMS_B * 2;
export const MEMORY = [
  { name: 'PPO', learner: LEARN, critic: LEARN, reference: FROZEN, judge: FROZEN },
  { name: 'GRPO', learner: LEARN, critic: 0, reference: FROZEN, judge: FROZEN },
  { name: 'GRPO, có sẵn đáp án', learner: LEARN, critic: 0, reference: FROZEN, judge: 0 },
].map(row => ({ ...row, total: row.learner + row.critic + row.reference + row.judge }));

/** s1-32B trên AIME 2024 (30 bài), arXiv:2501.19393, Bảng 12: dặn trước số token được nghĩ, hết là bắt trả lời. */
export const BUDGET = [
  { cap: 1024, used: 1024, right: 1 },
  { cap: 2048, used: 2048, right: 9 },
  { cap: 4096, used: 4031, right: 10 },
  { cap: 8192, used: 5664, right: 10 },
  { cap: 16384, used: 6330, right: 12 },
] as const;
export const AIME_SIZE = 30;
/** Cùng bài báo, Bảng 4: s1-32B tự dừng, rồi bị chèn chữ “Wait” hai lần để nghĩ tiếp. */
export const WAIT_TWICE = [
  { label: 'Thi toán AIME', size: 30, before: 50.0, after: 53.3 },
  { label: 'Hỏi khoa học GPQA', size: 198, before: 57.6, after: 59.6 },
  { label: 'Toán MATH', size: 500, before: 93.0, after: 93.0 },
] as const;
