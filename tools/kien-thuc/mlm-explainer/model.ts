import { PROVERBS } from '../../../blog/src/lib/ngram';
const lines = PROVERBS.map((line) => ['^', ...line.split(' '), '$']);
export interface Count { word: string; count: number; p: number }
/** Đếm chữ nằm giữa hai chữ cho trước; null nghĩa là không được nhìn phía đó. */
export function between(left: string | null, right: string | null): Count[] {
  const table = new Map<string, number>();
  for (const line of lines) for (let i = 1; i + 1 < line.length; i++) if ((left === null || line[i - 1] === left) && (right === null || line[i + 1] === right)) table.set(line[i], (table.get(line[i]) ?? 0) + 1);
  const total = [...table.values()].reduce((a, b) => a + b, 0);
  return [...table].map(([word, count]) => ({ word, count, p: count / total })).sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, 'vi'));
}
