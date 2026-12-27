// Một máy đếm chữ tí hon chấm hai câu chỉ khác nhau một chữ. Sổ đếm là số tự đặt; mọi phép tính là thật.
export const START = '(đầu câu)', OTHER = 'khác';
export interface Setup { /** Sổ ghi câu nói sai "đọc con sách" mấy lần. */ wrong: number; /** Đã đọc sổ, hay chưa học gì. */ taught: boolean; /** Chữ "quyển" bị cắt làm hai mảnh. */ cut: boolean }

/** Câu đúng và câu sai, đã cắt thành mảnh. */
export const pieces = (s: Setup): [string[], string[]] => [s.cut ? ['em', 'đọc', 'quy', 'ển', 'sách'] : ['em', 'đọc', 'quyển', 'sách'], ['em', 'đọc', 'con', 'sách']];
export const nexts = (s: Setup) => (s.cut ? ['em', 'đọc', 'quy', 'ển', 'con', 'sách', OTHER] : ['em', 'đọc', 'quyển', 'con', 'sách', OTHER]);
export const befores = (s: Setup) => (s.cut ? [START, 'em', 'đọc', 'quy', 'ển', 'con'] : [START, 'em', 'đọc', 'quyển', 'con']);

/** Sau chữ `before`, sổ ghi chữ `next` mấy lần. */
export function count(s: Setup, before: string, next: string): number {
  if (!s.taught) return 0;
  const n = s.wrong;
  const rows: Record<string, Record<string, number>> = {
    [START]: { em: 10, [OTHER]: 10 }, em: { 'đọc': 5, [OTHER]: 5 }, 'đọc': { [s.cut ? 'quy' : 'quyển']: 6, con: 1 + n, [OTHER]: 2 },
    'quyển': { 'sách': 8, [OTHER]: 2 }, quy: { 'ển': 10 }, 'ển': { 'sách': 8, [OTHER]: 2 }, con: { 'sách': n, [OTHER]: 19 },
  };
  return rows[before]?.[next] ?? 0;
}
export const total = (s: Setup, before: string) => nexts(s).reduce((sum, next) => sum + count(s, before, next), 0);
/** Máy chưa học gì thì biết 10 mảnh, đoán đều 1 phần 10. */
export const KNOWN = 10;
export const chance = (s: Setup, before: string, next: string) => (s.taught ? count(s, before, next) / total(s, before) : 1 / KNOWN);
export const steps = (s: Setup, words: string[]) => words.map((word, i) => ({ before: i ? words[i - 1] : START, word, p: chance(s, i ? words[i - 1] : START, word) }));
/** Tổng ln p, và trung bình trên mỗi mảnh. */
export const score = (s: Setup, words: string[]) => { const sum = steps(s, words).reduce((t, x) => t + Math.log(x.p), 0); return { sum, mean: sum / words.length }; };

/** Norbaev và Matniyozov, arXiv 2612.01807, Bảng 3 và phần quy tắc độ dài: % số cặp chọn đúng trên 2.400 cặp. NaN: không đo. */
export const REAL = [
  { latin: 37.8, cyrillic: 40.9, reform: NaN },
  { latin: 96.7, cyrillic: 91.7, reform: NaN },
  { latin: 49.5, cyrillic: 97.3, reform: NaN },
  { latin: 98.7, cyrillic: 76.8, reform: 87.3 },
  { latin: 91.2, cyrillic: 95.6, reform: 77.3 },
  { latin: 97.3, cyrillic: 98.1, reform: 90.5 },
];
