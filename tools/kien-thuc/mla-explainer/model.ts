// Multi-Head Latent Attention: ví dụ tính tay ba trang giấy, và sổ kho của DeepSeek-V3 (arXiv:2412.19437).
import { dot, matmul, softmax, transpose } from '../../_shared/o-ly/kit';

/** Ba tờ tóm tắt chung, mỗi tờ hai số. Đây là thứ duy nhất phải lưu. */
export const NOTES = [[2, 0], [0, 1], [1, 1]];
/** Mỗi bạn (head) có cặp kính riêng W^UK và câu hỏi riêng q. */
export const HEADS = {
  an: { name: 'An', W: [[1, 3], [2, 1]], q: [1, 2] },
  binh: { name: 'Bình', W: [[0, 2], [1, 1]], q: [2, 1] },
};
export type Head = keyof typeof HEADS;

/** Cách dài: dịch cả kho (k = W·c) rồi mới hỏi. */
export const unpack = (head: Head, q = HEADS[head].q, notes = NOTES) => { const keys = matmul(notes, transpose(HEADS[head].W)); return { keys, scores: keys.map((k) => dot(k, q)) }; };
/** Cách ngắn: dịch câu hỏi (q̃ = Wᵀq) rồi hỏi thẳng vào bản nén. */
export const absorb = (head: Head, q = HEADS[head].q, notes = NOTES) => { const asked = matmul([q], HEADS[head].W)[0]; return { asked, scores: notes.map((c) => dot(c, asked)) }; };

/** Tấm vé số trang: kim quay 30° mỗi trang, dài 2. Chữ đang hỏi đứng ngay sau trang cuối. */
export const ticket = (page: number) => { const a = (page * Math.PI) / 6; return [2 * Math.cos(a), 2 * Math.sin(a)]; };
export const withPlace = (head: Head, q = HEADS[head].q) => {
  const now = ticket(NOTES.length + 1), content = absorb(head, q).scores, place = NOTES.map((_, i) => dot(ticket(i + 1), now));
  const total = content.map((x, i) => (x + place[i]) / Math.sqrt(2 + 2));
  return { content, place, total, weights: softmax(total) };
};

/** Số phép nhân cho một lần hỏi khi kho có `pages` trang: dịch cả kho, và chỉ dịch câu hỏi. */
export const work = (pages: number, d = 2, latent = 2) => ({ unpack: pages * d * latent + pages * d, absorb: d * latent + pages * latent });

export const V3 = { layers: 61, heads: 128, dim: 128, latent: 512, ticket: 64 };
/** Số phải lưu cho mỗi chữ ở mỗi lớp. */
export const stored = { mha: 2 * V3.heads * V3.dim, gqa: 2 * 8 * V3.dim, mla: V3.latent + V3.ticket };
/** GB cho cả 61 lớp, mỗi số 2 byte. */
export const gigabytes = (numbers: number, users: number, tokens: number) => (numbers * 2 * V3.layers * users * tokens) / 1e9;
