// Mô hình lặp ít bit. Số của bài báo: "LoopBit: Low-Bit Looped LLMs Whose Loops Learn to Refine", arXiv:2612.15928.
// Số đo của trang: data/loopbit-bench.json (scripts/llm-bake/loopbit_quant_bench.py, Qwen2.5-0.5B, GPU NVIDIA L4).
import bench from './data/loopbit-bench.json';

// ---------- Ví dụ tính tay: bảng 3 × 3 viết bằng ba dấu ----------
export type Table = number[][];
export const BOOK: Table = [[1.4, -0.6, 0], [1.2, -0.2, -1], [0, 1, 1.1]];
export const QUESTION = [2, 1, 1];
const ALL = [0, 1, 2];
/** Mỗi ô chỉ được là −1, 0 hoặc 1: lấy dấu gần nhất. */
export const ternary = (W: Table): Table => W.map((row) => row.map((x) => Math.max(-1, Math.min(1, Math.sign(x) * Math.round(Math.abs(x))))));
export const minus = (A: Table, B: Table): Table => A.map((row, i) => row.map((x, j) => x - B[i][j]));
export interface Note { column: number[]; row: number[] }
/** Giấy nhớ hạng 1: dải đứng × dải nằm, mỗi tờ vá phần sai lớn nhất còn lại (SVD bằng lặp luỹ thừa). */
export function notes(error: Table, count: number): Note[] {
  const rest = error.map((row) => [...row]), out: Note[] = [];
  for (let k = 0; k < count; k++) {
    let v = [...rest.reduce((best, row) => (Math.hypot(...row) > Math.hypot(...best) + 1e-12 ? row : best))], u = [0, 0, 0];
    if (Math.hypot(...v) < 1e-9) { out.push({ column: [0, 0, 0], row: [0, 0, 0] }); continue; }
    for (let t = 0; t < 200; t++) {
      u = rest.map((row) => row.reduce((sum, x, j) => sum + x * v[j], 0)); const a = Math.hypot(...u) || 1; u = u.map((x) => x / a);
      v = ALL.map((j) => rest.reduce((sum, row, i) => sum + row[j] * u[i], 0));
    }
    const top = v.reduce((best, x) => (Math.abs(x) > Math.abs(best) + 1e-9 ? x : best), 0);
    const note = { column: u.map((x) => x * top), row: v.map((x) => x / top) };
    out.push(note);
    for (const i of ALL) for (const j of ALL) rest[i][j] -= note.column[i] * note.row[j];
  }
  return out;
}
/** Quyển sổ sau khi dán `count` tờ giấy nhớ. */
export function patched(W: Table, count: number): Table {
  const core = ternary(W), stuck = notes(minus(W, core), count);
  return core.map((row, i) => row.map((x, j) => stuck.reduce((sum, note) => sum + note.column[i] * note.row[j], x)));
}
export const times = (W: Table, x: readonly number[]) => W.map((row) => row.reduce((sum, w, j) => sum + w * x[j], 0));
/** Cộng độ lớn của mọi chỗ sai. */
export const wrong = (A: Table, B: Table) => minus(A, B).flat().reduce((sum, x) => sum + Math.abs(x), 0);

// ---------- Số trong bài báo (Qwen3.5-4B) ----------
/** Bảng 2, chế độ suy nghĩ: sáu bài thi cốt lõi, AIME 2025/26, nhóm tác vụ công cụ và suy luận. */
export const STAGES = [
  { name: 'bản gốc', long: 'Bản gốc 16 bit', gb: 8.41, core: 90.5, aime: 77.1, agentic: 64.9, passes: 32 },
  { name: 'ba dấu', long: 'Ba dấu, đọc một lượt', gb: 1.30, core: 77.9, aime: 22.7, agentic: 42.8, passes: 32 },
  { name: 'đọc ba lượt', long: 'LoopBit, đọc ba lượt', gb: 1.42, core: 80.0, aime: 27.1, agentic: 43.7, passes: 72 },
  { name: 'thêm luyện thi', long: 'LoopBit + RL + LoopCD', gb: 1.42, core: 82.1, aime: 33.5, agentic: 50.7, passes: 72 },
] as const;
/** 12 tầng chạy một lần, 20 tầng giữa chạy R lần. */
export const layerPasses = (rounds: number) => 12 + 20 * rounds;
/** Mục Giới hạn: thời gian viết mỗi chữ so với đọc một lượt. */
export const SLOWER = { 1: 1, 2: 1.7, 3: 2.3 } as const;
/** Sai số trung bình của trọng số (đã làm trắng) trước và sau ba bộ giấy nhớ hạng 16. */
export const WHITENED = { before: 0.297, after: 0.263 };
/** Nội suy hình học giữa hai số trên: sai số còn lại sau từng bộ giấy nhớ. */
export const residualErrorTrace = (loops: number, rank: number) => Array.from({ length: loops + 1 }, (_, i) => WHITENED.before * (WHITENED.after / WHITENED.before) ** ((i / 3) * (rank / 16)));
/** Phần tham số thêm vào cho một bảng vuông, tính theo phần trăm. */
export const adapterOverheadPct = (loops: number, rank: number, hidden = 2560) => (loops * 2 * rank) / hidden * 100;

// ---------- Số đo của trang, và TranscribePsy2 ----------
export const SITE = bench;
/** Kích thước tệp GGUF (MiB) và phần lỗi tăng thêm (điểm WER tiếng Anh), theo trang của TranscribePsy2. */
export const SPEECH = [
  { bits: '8 bit', big: [715, 0.03], small: [291, 0.02] },
  { bits: '5 bit', big: [492, 0.06], small: [211, 0.06] },
  { bits: '4 bit', big: [411, 0.17], small: [180, 0.21] },
] as const;
