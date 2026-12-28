// Tám câu hỏi gửi tới một thư viện nhỏ. Mỗi câu, máy xếp hạng mang ra một trang đứng đầu kèm điểm gốc.
// ok = trang ấy có thật sự trả lời được câu hỏi hay không. Mọi số ở đây là ví dụ tự đặt.
export interface Ask { q: string; page: string; raw: number; ok: boolean }
export const ASKS: Ask[] = [
  { q: 'Cá voi thở bằng gì?', page: 'Cá voi thở bằng phổi', raw: 4.7, ok: true },
  { q: 'Vì sao lá cây màu xanh?', page: 'Chất diệp lục trong lá', raw: 3.2, ok: true },
  { q: 'Năm nay ai vô địch cờ vua?', page: 'Vô địch cờ vua năm ngoái', raw: 2.3, ok: false },
  { q: 'Con dơi ngủ thế nào?', page: 'Dơi treo ngược mình khi ngủ', raw: 1.7, ok: true },
  { q: 'Cơm trưa Sao Hoả mấy đồng?', page: 'Cơm trưa ở trường: 25 nghìn', raw: 0.8, ok: false },
  { q: 'Vì sao ngôi sao nhấp nháy?', page: 'Không khí làm ánh sao rung', raw: 0.3, ok: true },
  { q: 'Cá heo học lớp mấy?', page: 'Cá heo sống theo đàn', raw: -0.6, ok: false },
  { q: 'Xe máy hỏng thì sửa sao?', page: 'Cách bơm lốp xe đạp', raw: -1.5, ok: false },
];

/** Hai câu hỏi ở bước 1: một câu có trang trả lời được, một câu thì kho chẳng có gì. */
export const THREE = {
  have: { q: 'Vì sao lá cây màu xanh?', pages: ['Chất diệp lục trong lá', 'Lá vàng mùa thu', 'Cách trồng rau'], raw: [3.2, -0.4, -2] },
  none: { q: 'Hôm nay xổ số ra số mấy?', pages: ['Đọc số có ba chữ số', 'Lịch nghỉ lễ', 'Vé vào sở thú'], raw: [-4.1, -4.5, -4.8] },
} as const;

export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
/** Điểm gốc chia cho nhiệt độ T rồi đổi ra phần trăm. T không đổi thứ tự, chỉ đổi độ tự tin. */
export const chance = (raw: number, T: number) => sigmoid(raw / T);

export interface Tally { right: number[]; wrong: number[]; held: number[]; missed: number[] }
/** Xếp tám câu vào bốn ô theo một vạch. Mỗi ô giữ số thứ tự các câu. */
export function tally(line: number, T: number): Tally {
  const out: Tally = { right: [], wrong: [], held: [], missed: [] };
  ASKS.forEach((a, i) => { const go = chance(a.raw, T) >= line; out[go ? (a.ok ? 'right' : 'wrong') : a.ok ? 'missed' : 'held'].push(i); });
  return out;
}
/** Trả lời sai mất `dear` sao, từ chối oan mất 1 sao. */
export const bill = (t: Tally, dear: number) => t.wrong.length * dear + t.missed.length;
/** Vạch tốt nhất khi điểm nói thật: hai lựa chọn tốn như nhau tại (1 − p)·dear = p·1. */
export const bestLine = (dear: number) => dear / (dear + 1);

/** 400 câu hỏi cũ đã biết đáp án. Điểm gốc nói quá đúng 1,6 lần; đúng hay sai rải đều theo dãy tỉ lệ vàng, không bốc thăm. */
export const PAST = Array.from({ length: 400 }, (_, i) => { const z = -3 + (7 * i) / 399; return { raw: 1.6 * z, ok: (i * 0.6180339887) % 1 < sigmoid(z) }; });
export const nll = (T: number) => PAST.reduce((sum, a) => { const p = chance(a.raw, T); return sum - Math.log(a.ok ? p : 1 - p); }, 0) / PAST.length;
export const TEMPS = Array.from({ length: 21 }, (_, i) => 1 + i / 10);
export const fitted = () => TEMPS.reduce((best, T) => (nll(T) < nll(best) ? T : best));
export interface Bin { said: number; real: number; n: number }
export function bins(T: number, count = 5): Bin[] {
  const box = Array.from({ length: count }, () => ({ said: 0, real: 0, n: 0 }));
  for (const a of PAST) { const p = chance(a.raw, T), b = box[Math.min(count - 1, Math.floor(p * count))]; b.said += p; b.real += a.ok ? 1 : 0; b.n++; }
  return box.filter((b) => b.n).map((b) => ({ said: b.said / b.n, real: b.real / b.n, n: b.n }));
}
/** Lệch trung bình giữa điều máy nói và điều xảy ra. */
export const ece = (T: number, count = 5) => bins(T, count).reduce((sum, b) => sum + (b.n / PAST.length) * Math.abs(b.said - b.real), 0);

/** Trả lời k câu chắc nhất thì sai mấy phần. */
export const risk = (order: readonly boolean[] = ASKS.map((a) => a.ok)) => order.map((_, k) => order.slice(0, k + 1).filter((ok) => !ok).length / (k + 1));
