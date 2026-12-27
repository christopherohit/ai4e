// Mô hình số cho bài graphrag-knowledge-graph-retrieval.
// Mười hai người trong họ và mười bảy sợi chỉ là ví dụ tự đặt; điểm chia nhóm (modularity) và số bước lần theo chỉ được tính thật.
// Số token và tỉ lệ thắng: Bảng 2 và Hình 2 của bài GraphRAG (arXiv:2404.16130v2). Chi phí LazyGraphRAG: blog Microsoft Research, 25/11/2024.

export interface Person { readonly name: string; readonly job: string; readonly x: number; readonly y: number; readonly small: number; readonly story: string }
export const PEOPLE: readonly Person[] = [
  { name: 'Cô Tư', job: 'bán cá', x: 0.06, y: 0.2, small: 0, story: 'Cá ế ba ngày liền.' },
  { name: 'Chị Mai', job: 'nấu chè', x: 0.3, y: 0.1, small: 0, story: 'Nồi chè bán không hết.' },
  { name: 'Dì Sáu', job: 'bán rau', x: 0.18, y: 0.38, small: 0, story: 'Mưa hoài, chợ vắng tanh.' },
  { name: 'Chú Ba', job: 'trồng xoài', x: 0.39, y: 0.64, small: 1, story: 'Mưa ngập vườn, xoài rụng.' },
  { name: 'Dì Năm', job: 'trồng hoa', x: 0.09, y: 0.68, small: 1, story: 'Luống cúc úng hết rễ.' },
  { name: 'Anh Tý', job: 'hái quả', x: 0.24, y: 0.92, small: 1, story: 'Cây trơn, không trèo được.' },
  { name: 'Bác Hai', job: 'lái xe tải', x: 0.61, y: 0.64, small: 2, story: 'Mưa lở đường, xe đi vòng.' },
  { name: 'Anh Long', job: 'sửa xe', x: 0.76, y: 0.92, small: 2, story: 'Xe chết máy chờ đầy sân.' },
  { name: 'Chị Hoa', job: 'soát vé', x: 0.93, y: 0.66, small: 2, story: 'Xe khách bỏ hai chuyến.' },
  { name: 'Cô Út', job: 'cô giáo', x: 0.84, y: 0.38, small: 3, story: 'Mưa to, trường nghỉ hai tuần.' },
  { name: 'Bé Su', job: 'lớp ba', x: 0.94, y: 0.12, small: 3, story: 'Con học ở nhà, nhớ bạn.' },
  { name: 'Anh Bin', job: 'lớp chín', x: 0.7, y: 0.12, small: 3, story: 'Lớp em dời ngày thi.' },
];
/** Bốn nhóm ba người khép kín, hai sợi nối mỗi cặp nhóm gần nhau, một sợi nối hai nửa họ. */
export const EDGES: readonly (readonly [number, number])[] = [
  [0, 1], [1, 2], [0, 2], [3, 4], [4, 5], [3, 5], [6, 7], [7, 8], [6, 8], [9, 10], [10, 11], [9, 11],
  [2, 4], [1, 3], [8, 9], [7, 11], [3, 6],
];
export const PARTITIONS = {
  one: PEOPLE.map(() => 0),
  two: PEOPLE.map(person => (person.small < 2 ? 0 : 1)),
  four: PEOPLE.map(person => person.small),
} as const;
export type PartitionId = keyof typeof PARTITIONS;

export interface Cut { readonly insideEdges: number; readonly inside: number; readonly expected: number; readonly q: number }
/** Q = (tỉ lệ sợi nằm trong nhóm) − (tỉ lệ ấy nếu giữ số sợi của mỗi người mà nối bừa). */
export function modularity(groups: readonly number[], edges = EDGES): Cut {
  const m = edges.length, degree = new Map<number, number>();
  let insideEdges = 0;
  for (const [a, b] of edges) {
    if (groups[a] === groups[b]) insideEdges++;
    for (const end of [a, b]) degree.set(groups[end]!, (degree.get(groups[end]!) ?? 0) + 1);
  }
  const expected = [...degree.values()].reduce((sum, d) => sum + (d / (2 * m)) ** 2, 0);
  return { insideEdges, inside: insideEdges / m, expected, q: insideEdges / m - expected };
}

export const GRANDMA = PEOPLE.length;
/** Số bước từ một người tới mọi người khác. Có bà nội thì bà nối với cả mười hai người. */
export function distances(seed: number, grandma: boolean): number[] {
  const count = PEOPLE.length + (grandma ? 1 : 0), next: number[][] = Array.from({ length: count }, () => []);
  for (const [a, b] of EDGES) { next[a]!.push(b); next[b]!.push(a); }
  if (grandma) for (let i = 0; i < PEOPLE.length; i++) { next[i]!.push(GRANDMA); next[GRANDMA]!.push(i); }
  const dist = Array(count).fill(Infinity) as number[], queue = [seed];
  dist[seed] = 0;
  for (const node of queue) for (const other of next[node]!) if (dist[other] === Infinity) { dist[other] = dist[node]! + 1; queue.push(other); }
  return dist;
}
export const readWithin = (seed: number, hops: number, grandma: boolean) => distances(seed, grandma).filter(d => d <= hops).length;

export type QuestionId = 'wide' | 'narrow';
export interface Question { readonly text: string; readonly nearest: readonly number[]; readonly plain: string; readonly plainOk: boolean; readonly scores: readonly [number, number, number, number]; readonly merged: string }
export const SUMMARIES = ['Mưa nên chợ vắng, hàng ế', 'Mưa ngập vườn, mất quả mất hoa', 'Mưa lở đường, xe bỏ chuyến', 'Mưa to, trường nghỉ hai tuần'] as const;
export const GROUP_NAMES = ['Nhóm chợ', 'Nhóm vườn', 'Nhóm xe', 'Nhóm trường'] as const;
export const QUESTIONS: Record<QuestionId, Question> = {
  wide: { text: '“Năm nay cả họ khổ nhất vì chuyện gì?”', nearest: [0, 1, 2], plain: 'Vì chợ ế', plainOk: false, scores: [80, 90, 85, 70], merged: 'Vì mưa: vườn ngập, đường lở, chợ vắng, trường nghỉ' },
  narrow: { text: '“Trường nghỉ bao lâu?”', nearest: [9, 10, 11], plain: 'Hai tuần', plainOk: true, scores: [0, 0, 0, 95], merged: 'Hai tuần' },
};

export interface Level { readonly key: string; readonly name: string; readonly units: number; readonly tokens: number; readonly wins: number }
export interface Corpus { readonly name: string; readonly size: string; readonly levels: readonly Level[] }
const corpus = (name: string, size: string, rows: [number, number, number][]): Corpus => ({
  name, size,
  levels: rows.map(([units, tokens, wins], i) => ({ key: ['C0', 'C1', 'C2', 'C3', 'TS'][i]!, name: ['Nhóm lớn nhất (C0)', 'Nhóm lớn (C1)', 'Nhóm vừa (C2)', 'Nhóm nhỏ nhất (C3)', 'Đọc hết chữ gốc'][i]!, units, tokens, wins })),
});
/** Số tờ, số token phải đọc cho một câu hỏi, và số lần (trên 100) được chấm đầy đủ hơn tìm kiếm vector. */
export const CORPORA: readonly Corpus[] = [
  corpus('Podcast', 'khoảng 1 triệu token', [[34, 26657, 72], [367, 225756, 75], [969, 565720, 78], [1310, 746100, 79], [1669, 1014611, 83]]),
  corpus('Tin tức', 'khoảng 1,7 triệu token', [[55, 39770, 72], [555, 352641, 75], [1797, 980898, 79], [2142, 1140266, 79], [3197, 1707694, 80]]),
];
