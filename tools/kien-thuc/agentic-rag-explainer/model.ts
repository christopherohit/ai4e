// Mô hình số cho bài agentic-rag-adaptive-retrieval.
// Quy tắc rẽ ba nhánh: CRAG (arXiv:2401.15884). Công thức chấm câu trả lời: Self-RAG (arXiv:2310.11511), mục 3.3.
// Điểm và thời gian đo thật: Bảng 1 của Adaptive-RAG (arXiv:2403.14403). Câu chuyện công viên nước là ví dụ tự đặt.

export type PaperId = 'known' | 'old' | 'story' | 'price';
export type Action = 'skip' | 'drop' | 'mix' | 'trust';

export interface Paper { readonly name: string; readonly chip: string; readonly score: number; /** Người đọc luôn sẽ đáp thế này. */ readonly naive: string; readonly naiveOk: boolean }

export const PAPERS: Record<PaperId, Paper> = {
  known: { name: 'Câu đã biết chắc', chip: 'Câu đã biết chắc', score: 0, naive: 'Có, nhớ mang đồ bơi', naiveOk: true },
  old: { name: 'Tờ rơi năm 2020', chip: 'Tờ rơi năm 2020', score: -0.8, naive: '50 nghìn', naiveOk: false },
  story: { name: 'Bài kể chuyện đi bơi', chip: 'Bài kể chuyện đi bơi', score: 0.1, naive: 'Hơn trăm nghìn', naiveOk: false },
  price: { name: 'Bảng giá năm nay', chip: 'Bảng giá năm nay', score: 0.8, naive: '120 nghìn', naiveOk: true },
};

/** Ba nhánh của CRAG: trên ngưỡng tin thì dùng, dưới ngưỡng bỏ thì vứt, ở giữa thì trộn hai nguồn. */
export function decide(paper: PaperId, trustFrom: number, dropBelow: number): Action {
  if (paper === 'known') return 'skip';
  const { score } = PAPERS[paper];
  return score >= trustFrom ? 'trust' : score < dropBelow ? 'drop' : 'mix';
}

export interface Outcome { readonly text: string; readonly ok: boolean; readonly searches: number }
export function carefulAnswer(paper: PaperId, action: Action): Outcome {
  if (action === 'skip') return { text: 'Có, nhớ mang đồ bơi', ok: true, searches: 0 };
  const searches = action === 'trust' ? 1 : 2;
  // Giữ lại một tờ đã cũ rồi trộn với nguồn mới thì hai giá đá nhau.
  if (paper === 'old' && action === 'mix') return { text: '50 hay 120 nghìn?', ok: false, searches };
  if (paper === 'story' && action === 'trust') return { text: 'Hơn trăm nghìn', ok: false, searches };
  return { text: '120 nghìn', ok: true, searches };
}

export interface Draft { readonly id: 'A' | 'B'; readonly text: string; readonly fluency: number; readonly support: number }
export const DRAFTS: readonly Draft[] = [
  { id: 'A', text: '“Vé 120 nghìn, mua là được tặng kem!”', fluency: 0.9, support: 0.1 },
  { id: 'B', text: '“Vé 120 nghìn, theo bảng giá năm nay.”', fluency: 0.7, support: 0.9 },
];
/** Hai mục còn lại hai câu bằng nhau: liên quan 0,8 (nặng 1) và có ích 0,6 (nặng 0,5), đúng trọng số mặc định của Self-RAG. */
export const SHARED = 0.8 * 1 + 0.6 * 0.5;
export const draftScore = (draft: Draft, weight: number) => draft.fluency + SHARED + weight * draft.support;
/** Trọng số mà ở đó hai câu bằng điểm. */
export const TIE = (DRAFTS[0]!.fluency - DRAFTS[1]!.fluency) / (DRAFTS[1]!.support - DRAFTS[0]!.support);

/** Vòng nào cũng đọc lại mọi tờ đã nhặt: 1 + 2 + … + h lượt đọc. */
export const readsAfter = (rounds: number) => rounds * (rounds + 1) / 2;

export interface Strategy { readonly key: 'none' | 'one' | 'adaptive' | 'multi' | 'oracle'; readonly name: string; readonly f1: number; readonly time: number }
export interface Reader { readonly id: string; readonly name: string; readonly rows: readonly Strategy[] }
const reader = (id: string, name: string, none: [number, number], one: [number, number], adaptive: [number, number], multi: [number, number], oracle: [number, number]): Reader => ({
  id, name, rows: [
    { key: 'none', name: 'Không tra', f1: none[0], time: none[1] },
    { key: 'one', name: 'Tra một lần', f1: one[0], time: one[1] },
    { key: 'adaptive', name: 'Có quầy phân loại', f1: adaptive[0], time: adaptive[1] },
    { key: 'multi', name: 'Luôn tra nhiều bước', f1: multi[0], time: multi[1] },
    { key: 'oracle', name: 'Phân loại hoàn hảo', f1: oracle[0], time: oracle[1] },
  ],
});
/** Adaptive-RAG, Bảng 1: F1 trung bình trên sáu bộ câu hỏi, thời gian tính theo số lần của cách tra một lần. */
export const READERS: readonly Reader[] = [
  reader('xl', 'FLAN-T5-XL', [21.12, 0.11], [44.31, 1], [46.94, 3.6], [48.85, 8.81], [56.28, 2.11]),
  reader('xxl', 'FLAN-T5-XXL', [25.14, 0.08], [47.63, 1], [48.62, 2], [50.09, 3.8], [58.6, 1.1]),
  reader('gpt', 'GPT-3.5', [48.56, 0.71], [46.99, 1], [50.91, 1.46], [50.87, 3.33], [62.8, 1.03]),
];

export interface Lanes { readonly easyDeep: number; readonly hardFast: number; readonly fast: number; readonly deep: number; readonly cost: number; readonly allDeep: number }
/** 100 câu hỏi, câu làn nhanh tốn 1 đồng, câu làn kỹ tốn `ratio` đồng, quầy phân loại đúng `accuracy` phần. */
export function lanes(easy: number, ratio: number, accuracy: number): Lanes {
  const hard = 100 - easy, easyDeep = Math.round(easy * (1 - accuracy)), hardFast = Math.round(hard * (1 - accuracy));
  const fast = easy - easyDeep + hardFast, deep = 100 - fast;
  return { easyDeep, hardFast, fast, deep, cost: fast + deep * ratio, allDeep: 100 * ratio };
}
