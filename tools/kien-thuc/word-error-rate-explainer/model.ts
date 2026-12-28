// Bảng quy hoạch động cho hai việc cùng một khuôn: đếm chữ sai (khoảng cách sửa) và so độ cao giọng (DTW).
export type Op = 'ok' | 'sub' | 'del' | 'ins';
export interface Move { readonly i: number; readonly j: number; readonly op: Op }
export interface Grid { readonly cost: number[][]; /** Các ô trên đường rẻ nhất, từ đầu tới cuối. */ readonly path: Move[] }

export const words = (text: string) => text.normalize('NFC').toLowerCase().replace(/[.,!?;:“”"…]/g, ' ').split(/\s+/).filter(Boolean);

/** cost[i][j]: số lỗi ít nhất khi so i chữ đầu của kịch bản với j chữ đầu của bản chép. */
export function editGrid(r: readonly string[], h: readonly string[]): Grid {
  const cost = Array.from({ length: r.length + 1 }, (_, i) => Array.from({ length: h.length + 1 }, (_, j) => (i === 0 ? j : i)));
  for (let i = 1; i <= r.length; i++) for (let j = 1; j <= h.length; j++) cost[i][j] = Math.min(cost[i - 1][j - 1] + (r[i - 1] === h[j - 1] ? 0 : 1), cost[i - 1][j] + 1, cost[i][j - 1] + 1);
  const path: Move[] = [];
  for (let i = r.length, j = h.length; i || j;) {
    const same = i > 0 && j > 0 && r[i - 1] === h[j - 1];
    if (i && j && cost[i][j] === cost[i - 1][j - 1] + (same ? 0 : 1)) { path.unshift({ i, j, op: same ? 'ok' : 'sub' }); i--; j--; }
    else if (i && cost[i][j] === cost[i - 1][j] + 1) { path.unshift({ i, j, op: 'del' }); i--; }
    else { path.unshift({ i, j, op: 'ins' }); j--; }
  }
  return { cost, path };
}
export const count = (path: readonly Move[], op: Op) => path.filter((m) => m.op === op).length;
export const errors = (path: readonly Move[]) => path.filter((m) => m.op !== 'ok').length;

/** DTW trên hai dãy độ cao: kéo giãn thời gian sao cho tổng chênh lệch nhỏ nhất. */
export function dtwGrid(r: readonly number[], q: readonly number[]): Grid {
  const cost = r.map(() => q.map(() => 0));
  const from = (i: number, j: number) => ([[i - 1, j - 1], [i - 1, j], [i, j - 1]] as const).filter(([a, b]) => a >= 0 && b >= 0);
  for (let i = 0; i < r.length; i++) for (let j = 0; j < q.length; j++) cost[i][j] = Math.abs(r[i] - q[j]) + (i || j ? Math.min(...from(i, j).map(([a, b]) => cost[a][b])) : 0);
  const path: Move[] = [];
  for (let i = r.length - 1, j = q.length - 1; ;) {
    path.unshift({ i, j, op: 'ok' });
    if (!i && !j) break;
    [i, j] = from(i, j).reduce((best, next) => (cost[next[0]][next[1]] < cost[best[0]][best[1]] ? next : best));
  }
  return { cost, path };
}

/** Thanh hỏi và ngã ở Sài Gòn (cùng một dáng), đọc chậm hơn một nhịp, và thanh ngã ở Hà Nội. Thang 1 (thấp) tới 5 (cao). */
export const PITCH = { saigon: [2, 1, 4], slow: [2, 1, 1, 4], hanoi: [3, 5] } as const;

/** arXiv:2612.01343, Bảng 3: sai chữ (CER) và phần câu bộ phân loại thứ nhất nghe ra giọng Ai Cập. */
export const VOICES = [
  { name: 'Chatterbox V3', cer: 0.035, native: 0.21 },
  { name: 'VoxCPM2', cer: 0.065, native: 0.82 },
] as const;
