/** Bài RAPID: điểm thầy cho năm bức ảnh (tự đặt), cuốn sổ r dòng của trò, và lịch học của bài báo. */
export const PHOTOS = ['sẻ', 'vẹt', 'cò', 'máy bay', 'bông hoa'];
export const TRAITS = ['có mỏ', 'lông rực', 'động cơ', 'cánh hoa'];
export const BIRDS = 3;
export const TEACHER = [[4, -2, 0, 0], [4, 2, 0, 0], [5, 0, 0, 0], [0, 0, 6, 0], [0, 0, 0, 7]];

const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const size = (a: readonly number[]) => Math.sqrt(dot(a, a));
/** Hai hàng số cùng hướng tới đâu; trang trắng thì coi như 0. */
export const alike = (a: readonly number[], b: readonly number[]) => (size(a) < 1e-6 || size(b) < 1e-6 ? 0 : dot(a, b) / size(a) / size(b));

/** Các hướng riêng của ma trận đối xứng (phép quay Jacobi), hướng mạnh nhất đứng đầu. */
function directions(A: number[][]) {
  const n = A.length, a = A.map((row) => [...row]), v = A.map((_, i) => A.map((__, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 40; sweep++) for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
    if (Math.abs(a[p][q]) < 1e-12) continue;
    const angle = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p]), c = Math.cos(angle), s = Math.sin(angle);
    for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
    for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
    for (let k = 0; k < n; k++) { const x = v[k][p], y = v[k][q]; v[k][p] = c * x - s * y; v[k][q] = s * x + c * y; }
  }
  return a.map((_, j) => {
    const way = v.map((row) => row[j]), lead = way.reduce((m, x) => (Math.abs(x) > Math.abs(m) + 1e-9 ? x : m), 0);
    return { power: a[j][j], way: way.map((x) => { const y = x * (Math.sign(lead) || 1); return Math.abs(y) < 1e-9 ? 0 : y; }) };
  }).sort((x, y) => y.power - x.power);
}

/** Cuốn sổ r dòng tốt nhất cho những ảnh được học: giữ r hướng mạnh nhất, bỏ phần còn lại. */
export function notebook(notes: number[][], onlyBirds: boolean, lines: number) {
  const rows = onlyBirds ? notes.slice(0, BIRDS) : notes;
  const found = directions(TRAITS.map((_, a) => TRAITS.map((__, b) => rows.reduce((sum, row) => sum + row[a] * row[b], 0))));
  const legend = found.slice(0, lines).map(({ power, way }) => (power > 1e-6 ? way : way.map(() => 0)));
  const pages = notes.map((row) => legend.map((way) => dot(row, way)));
  const read = pages.map((page) => TRAITS.map((_, c) => page.reduce((sum, x, k) => sum + x * legend[k][c], 0)));
  /** Những ảnh khác mà trong sổ trông y hệt ảnh i, dù thầy phân biệt được. */
  const twins = (i: number) => read.flatMap((row, j) => (j !== i && j < BIRDS && alike(row, read[i]) > 0.9999 && alike(notes[i], notes[j]) < 0.9999 ? [j] : []));
  return { legend, pages, read, twins, like: read.map((row, i) => alike(row, notes[i])) };
}

/** Lịch học của bài báo: cỡ ảnh theo phần trăm tiến trình, che nửa số mảnh tới 87%. */
export const STAGES = [{ side: 84, share: 0.233 }, { side: 112, share: 0.233 }, { side: 140, share: 0.058 }, { side: 168, share: 0.174 }, { side: 224, share: 0.302 }];
export const OPEN = 0.87;
export interface Tricks { grow: boolean; hide: boolean }
export function lesson(p: number, { grow, hide }: Tricks) {
  let end = 0, side = 224;
  if (grow) for (const stage of STAGES) { end += stage.share; if (p < end - 1e-9) { side = stage.side; break; } }
  const patches = (side / 14) ** 2;
  return { side, patches, seen: hide && p < OPEN - 1e-9 ? patches / 2 : patches };
}
/** Các đoạn có số mảnh không đổi: [từ, tới, số mảnh phải đọc]. */
export function spans(how: Tricks): [number, number, number][] {
  const cuts = [...new Set([0, 0.233, 0.466, 0.524, 0.698, OPEN, 1])];
  return cuts.slice(1).map((end, i) => [cuts[i], end, lesson((cuts[i] + end) / 2, how).seen]);
}
/** Số mảnh trung bình phải đọc cho một ảnh, tính trên cả buổi học. */
export const workload = (how: Tricks) => spans(how).reduce((sum, [a, b, n]) => sum + (b - a) * n, 0);
/** Trọng số của ba lớp được chép: giữ nguyên tới 23,3%, rồi dồn dần về lớp cuối ở 69,8%. */
export function focus(p: number): [number, number, number] {
  const slide = Math.min(1, Math.max(0, (p - 0.233) / (0.698 - 0.233)));
  return [0.25 * (1 - slide), 0.25 * (1 - slide), 0.5 + 0.5 * slide];
}
