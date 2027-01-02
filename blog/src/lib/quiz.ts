/**
 * Phiếu kiểm tra cuối bài. Mỗi bài có một tệp src/content/quizzes/<slug>.json, gồm ba bộ câu hỏi cho ba cách đọc.
 * Người viết luôn ghi đáp án đúng vào `right`; thứ tự A, B, C trên trang do `arrange` xếp, nên không đoán được theo vị trí.
 */
import type { ModeId } from './modes';

export const QUIZ_SIZE = 15;

export interface QuizItem {
  q: string;
  right: string;
  why: string;
  wrong: [label: string, why: string][];
  /** Tựa đề của phần nên đọc lại, chép nguyên văn từ bài. */
  see: string;
}
export type QuizSet = Record<ModeId, QuizItem[]>;
export interface QuizChoice { label: string; why: string; correct: boolean }

/** FNV-1a: cùng một câu hỏi luôn ra cùng một số, nên trang dựng lại không đổi thứ tự. */
export function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) value = Math.imul(value ^ text.charCodeAt(index), 0x01000193) >>> 0;
  return value;
}

/** Đáp án đúng lần lượt rơi vào các vị trí khác nhau: câu sau lệch câu trước, không có chuỗi A, A, A. */
export function arrange(item: QuizItem, index: number, seed: number): QuizChoice[] {
  const wrong = item.wrong.map(([label, why]) => ({ label, why, correct: false }));
  if (hash(item.q) % 2) wrong.reverse();
  const size = wrong.length + 1;
  const block = Math.floor(index / size), step = (hash(`${seed}:${block}`) % (size - 1)) + 1;
  const spot = ((gcd(step, size) === 1 ? step : 1) * (index % size) + hash(`${block}:${seed}`)) % size;
  return [...wrong.slice(0, spot), { label: item.right, why: item.why, correct: true }, ...wrong.slice(spot)];
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** Đổi khi câu hỏi đổi, để bài làm cũ không bị ghép vào câu hỏi mới. */
export const quizVersion = (items: QuizItem[]) => hash(items.map((item) => item.q + item.right).join('|')).toString(36);

const ESCAPE: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
/** Chữ thường, `mã` và *nhấn*. Không nhận HTML. */
export const quizText = (text: string) => text
  .replace(/[&<>"]/g, (char) => ESCAPE[char]!)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*([^*\s](?:[^*]*[^*\s])?)\*/g, '<em>$1</em>');
