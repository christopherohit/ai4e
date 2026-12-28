/** BPE: đếm cặp mảnh đứng cạnh nhau, gộp cặp nhiều nhất, lặp lại. */
export const CORPUS: [string, number][] = [['nhanh', 5], ['nhà', 3], ['anh', 4], ['xanh', 3], ['bà', 2], ['cà', 2]];
export type Merge = [string, string];
export const apply = (pieces: string[], [a, b]: Merge) => {
  const out: string[] = [];
  for (let i = 0; i < pieces.length; i++) if (pieces[i] === a && pieces[i + 1] === b) { out.push(a + b); i++; } else out.push(pieces[i]);
  return out;
};
export const encode = (word: string, merges: Merge[]) => merges.reduce(apply, [...word.normalize('NFC')]);
export function pairs(merges: Merge[]): { pair: Merge; count: number }[] {
  const table = new Map<string, { pair: Merge; count: number }>();
  for (const [word, times] of CORPUS) {
    const pieces = encode(word, merges);
    for (let i = 0; i + 1 < pieces.length; i++) {
      const key = pieces[i] + '\u0000' + pieces[i + 1], row = table.get(key) ?? { pair: [pieces[i], pieces[i + 1]] as Merge, count: 0 };
      row.count += times; table.set(key, row);
    }
  }
  return [...table.values()].sort((x, y) => y.count - x.count);
}
export const vocabulary = (merges: Merge[]) => [...new Set(CORPUS.flatMap(([word]) => [...word]))].concat(merges.map(([a, b]) => a + b));
export const tokenCount = (merges: Merge[]) => CORPUS.reduce((sum, [word, times]) => sum + encode(word, merges).length * times, 0);
