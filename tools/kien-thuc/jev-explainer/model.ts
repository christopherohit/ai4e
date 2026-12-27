// Số đo cho hình “chấm phiếu” kiểu Jev: scripts/llm-bake/jev.py, Qwen2.5-1.5B-Instruct, bfloat16, GPU NVIDIA L4.
// Jev thật là mô hình đóng của TypeSafe AI; ở đây chỉ dựng lại ý tưởng bằng một mô hình mở.
import data from './data/jev.json';

export interface Candidate { value: string; tokens: string[]; logprob: number; p: number }
export interface Field { candidates: Candidate[]; suffix: string; suffixTokens: string[]; top: { token: string; id: number; p: number; logit: number }[]; firstTokenLogits: { value: string; token: string; id: number; logit: number }[]; vocabLogitStats: { max: number; mean: number; std: number }; hidden: number[]; answer: string }
export interface Doc {
  title: string; text: string;
  autoregressive: { tokens: string[]; text: string; forwardPasses: number; seconds: number; ttft: number; perToken: number; parsed: Record<string, unknown> | null; valid: boolean };
  parallel: { promptTokens: number; prefillSeconds: number; scoreSeconds: number; rows: number; seconds: number; forwardPasses: number; fields: Record<string, Field> };
}
export const JEV = data as unknown as { model: string; device: string; layers: number; hidden: number; vocab: number; kvHeads: number; heads: number; headDim: number; schema: Record<string, string[]>; schemaText: string; rules: string; docs: Doc[] };
export const FIELDS = Object.keys(JEV.schema);
export const FIELD_LABEL: Record<string, string> = { risk_level: 'Nguy hiểm cỡ nào (risk_level)', requires_review: 'Cần người xem lại (requires_review)', action_tier: 'Xử lý mức nào (action_tier)' };

/** KV cache bytes for n prompt tokens: K and V × layers × KV heads × head dim × bytes per value. */
export const kvBytes = (tokens: number, bytesPerValue = 2) => 2 * JEV.layers * JEV.kvHeads * JEV.headDim * tokens * bytesPerValue;
export const parallelJson = (d: Doc) => `{"risk_level": "${d.parallel.fields.risk_level.answer}", "requires_review": ${d.parallel.fields.requires_review.answer}, "action_tier": "${d.parallel.fields.action_tier.answer}"}`;
/** Why the autoregressive output failed to parse (the model copied the bare enum style of the schema). */
export function invalidReason(d: Doc) {
  if (d.autoregressive.valid) return '';
  const m = d.autoregressive.text.match(/"risk_level":\s*([A-Z_]+)/);
  return m ? `chữ ${m[1]} thiếu dấu ngoặc kép` : 'không đọc được JSON';
}

/** Token nào mang câu trả lời, token nào chỉ là khung (ngoặc, tên trường, dấu câu). */
export function answerTokens(d: Doc): boolean[] {
  let inside = false;
  return d.autoregressive.tokens.map((token) => {
    if (token.includes('":')) { inside = true; return false; }
    if (/^[\s{}":,]*$/.test(token)) { if (/[,}]/.test(token)) inside = false; return false; }
    return inside;
  });
}

// ---------- Ví dụ tính tay ----------
/** Bốn chữ đầu có trên phiếu, hai chữ sau thì không. */
export const LETTERS = ['cao', 'vừa', 'thấp', 'không', 'Xin chào', 'con mèo'];
export const SCORES = [0, 1, 3, 2, 4, -1];
export function sheetScore(scores: readonly number[], only: boolean) {
  const grown = scores.map((x, i) => (!only || i < 4 ? Math.exp(x) : 0)), sum = grown.reduce((a, b) => a + b, 0);
  return { grown, part: grown.map((x) => x / sum) };
}
/** Khả năng của mảnh “mức”, rồi của con số đứng sau. */
export const PIECES = [[0.9, 0.6], [0.9, 0.1], [0.9, 0.3]];
/** Hàng: máy in, đèn, quạt hỏng. Cột: gọi thợ máy in, thợ điện. */
export const MUTUAL = [[0.4, 0], [0, 0.3], [0, 0.3]];
/** Chấm hai câu riêng rẽ, hoặc điền câu 1 rồi mới chấm câu 2. */
export function share(chain: boolean) {
  const best = (xs: readonly number[]) => xs.indexOf(Math.max(...xs));
  const first = MUTUAL.map((row) => row[0] + row[1]), a = best(first);
  const second = [0, 1].map((j) => (chain ? MUTUAL[a][j] / first[a] : MUTUAL.reduce((sum, row) => sum + row[j], 0))), b = best(second);
  return { first, second, a, b, together: MUTUAL[a][b] };
}
