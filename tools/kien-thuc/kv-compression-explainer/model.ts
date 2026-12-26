// Nén KV cache xuyên lớp. Số của bài báo: "Healing Unlocks Deep Cross-Layer KV Cache Compression", arXiv:2612.15818
// (phương pháp tên PiedPiperKV). Số đo của trang: data/kv-compression.json, sinh bởi scripts/llm-bake/kv_healing_bench.py.
import measured from './data/kv-compression.json';

// ---------- Ví dụ tính tay: bốn bạn ghi sổ cùng một chuyến đi ----------
const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, x, i) => sum + x * b[i], 0);
export const FRIENDS = ['An', 'Bình', 'Chi', 'Dũng'];
export const UNITS = ['phút', 'cột đèn', 'trăm mét', 'ngụm nước'];
/** Thẻ đổi: mỗi km là bao nhiêu phút, cột đèn, trăm mét, ngụm nước. */
export const CARD = [15, 25, 10, 2];
export const KM = [3, 2, 4];
/** Sổ của bốn bạn. Chặng 3 trời nắng, Dũng uống thêm `extra` ngụm. */
export const notebooks = (extra = 0) => KM.map((km, i) => CARD.map((c, j) => km * c + (i === 2 && j === 3 ? extra : 0)));
/** Bộ mã hoá: chiếu bốn số lên hướng của thẻ đổi, rồi viết tròn (như lượng tử hoá bản nén). */
export const squeeze = (row: readonly number[]) => Math.round(dot(row, CARD) / dot(CARD, CARD));
/** Số thứ hai trên thẻ chung: chuyện riêng của Dũng. */
export const aside = (row: readonly number[]) => row[3] - squeeze(row) * CARD[3];
/** Bộ giải mã: dựng lại sổ của cả bốn bạn từ một hoặc hai số. */
export const rebuild = (row: readonly number[], keep: 1 | 2) => CARD.map((c, j) => squeeze(row) * c + (keep === 2 && j === 3 ? aside(row) : 0));
/** Phải cất mấy số cho một chuyến đi `legs` chặng: cả bốn quyển, và thẻ chung cộng thẻ đổi. */
export const toStore = (legs: number, keep: 1 | 2) => ({ all: legs * CARD.length, shared: legs * keep, card: keep * CARD.length });

// ---------- Bộ nhớ ----------
/** Llama-3.1-8B, số 16 bit: 2 (K và V) × 32 lớp × 8 đầu KV × 128 chiều × 2 byte = 131.072 byte mỗi token. */
export const LLAMA_8B_KV_BYTES_PER_TOKEN = 2 * 32 * 8 * 128 * 2;
export const WEIGHTS_GB = 16;
export const GPU_GB = 80;
/** 4 token đầu và 64 token mới nhất luôn giữ nguyên, không nén. */
export const EXACT_WINDOW = 68;

export function kvMemoryGb(tokens: number, ratio: number, bytesPerToken = LLAMA_8B_KV_BYTES_PER_TOKEN): number {
  return (tokens * bytesPerToken) / ratio / 1e9;
}
/** Bề rộng gọn đi mấy lần: `blockLayers` lớp, mỗi lớp 2.048 số (K và V), dồn vào `latentDim` số. */
export function blockCompressionRatio(blockLayers: number, latentDim: number, kvDimPerLayer = 2 * 8 * 128): number {
  return (blockLayers * kvDimPerLayer) / Math.max(1, latentDim);
}
/** Ba cấu hình trong bài báo. r là số con số mỗi lớp cho K (và chừng ấy cho V); mỗi số viết bằng `bits` bit. */
export const CONFIGS = [
  { name: 'PiedPiperKV-32', r: 64, bits: 8, onLongBench: 27 },
  { name: 'PiedPiperKV-64', r: 64, bits: 4, onLongBench: 47 },
  { name: 'PiedPiperKV-128', r: 32, bits: 4, onLongBench: 74 },
] as const;
/** Mức nén danh nghĩa: gọn bề rộng nhân gọn số bit. */
export const nominalRatio = ({ r, bits }: { r: number; bits: number }) => blockCompressionRatio(16, 2 * 16 * r) * (16 / bits);
/** Mức nén thật khi văn bản dài `tokens` token: 68 token giữ nguyên kéo tỉ số xuống. */
export const effectiveRatio = (tokens: number, nominal: number) => tokens / ((tokens - EXACT_WINDOW) / nominal + EXACT_WINDOW);

// ---------- Số đo của trang ----------
export const SITE = measured;
/** Độ giống nhau trung bình (trị tuyệt đối của cosin) giữa key của hai lớp khác nhau. */
export const crossLayerSimilarity = (() => { const off = SITE.simMatrixSample.flatMap((row, i) => row.filter((_, j) => j !== i).map(Math.abs)); return off.reduce((a, b) => a + b, 0) / off.length; })();

// ---------- Số trong bài báo ----------
/** Bảng 1: phần trăm điểm LongBench còn giữ được. Cột đầu là BellowsKV (số công bố, 19–20×), ba cột sau là PiedPiperKV. */
export const LONGBENCH = [
  { model: 'Llama 3.1 8B', kept: [97.6, 98.7, 98.9, 98.2] },
  { model: 'Mistral 7B', kept: [97.9, 98.6, 98.3, 94.5] },
  { model: 'Qwen2.5 7B', kept: [96.8, 95.7, 93.6, 90.3] },
] as const;
/** Bảng 4: PiedPiperKV-32 trên Llama-3.1-8B, thời gian mỗi token và đỉnh bộ nhớ lúc đọc đề. */
export const SPEED = [
  { tokens: 4_096, ms: [17, 33], gb: [1.6, 0.5] },
  { tokens: 32_768, ms: [21, 33], gb: [8.6, 4.3] },
  { tokens: 126_976, ms: [21, 44], gb: [24, 9.3] },
  { tokens: 262_144, ms: [34, 76], gb: [52, 19] },
  { tokens: 524_288, ms: [60, 140], gb: [131, 38] },
] as const;
/** Bảng 11, BrowseComp-Plus: đổi bao nhiêu điểm khi nén, ở PiedPiperKV-32 và PiedPiperKV-64. */
export const SEARCH = [
  { model: 'Llama 3.1 8B', change: [-5.6, -7.1] },
  { model: 'Mistral 7B', change: [-7.2, -7.1] },
  { model: 'Qwen3 8B', change: [-2.7, -2.7] },
  { model: 'Qwen3 32B', change: [-7.5, -8.2] },
] as const;
const median = (xs: number[]) => xs.sort((a, b) => a - b)[xs.length >> 1];
/** Viết mỗi chữ chậm đi mấy lần khi đã nén: trung vị của Bảng 4. Bài báo chỉ đo ở một mức nén nên không phụ thuộc tỉ số. */
export const estimatedSlowdown = (ratio: number) => (ratio <= 1 ? 1 : median(SPEED.map(({ ms }) => ms[1] / ms[0])));
