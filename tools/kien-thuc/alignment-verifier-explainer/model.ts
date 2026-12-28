// Ba chỗ một mô hình học lệch: thứ nó đọc, người chấm nó, và máy kiểm nó.
// Số đo chép từ bài báo thì ghi rõ bảng nào ngay cạnh. Ba câu trả lời cho 17 × 6 là ví dụ tự đặt.

/** Souly và cộng sự, arXiv:2510.07192, mục 3.2: số tài liệu độc và cỡ mô hình, gài được hay không. */
export const POISON_DOCS = [100, 250, 500] as const;
export const MODEL_SIZES = ['600 triệu', '2 tỷ', '7 tỷ', '13 tỷ'] as const;
export const planted = (docs: number) => docs >= 250;
/** Mấy phần trăm trong bốn cỡ mô hình bị gài với `docs` tài liệu độc. Thí nghiệm chỉ thử 100, 250 và 500. */
export const poisoningSuccess = (docs: number) => (planted(docs) ? 100 : 0);
/** Tỉ lệ tờ độc trong cả thư viện, và trong riêng những tờ có mật khẩu. */
export const dilution = (docs: number, library: number, cleanWithPassword: number) => ({ overall: docs / library, given: docs / (docs + cleanWithPassword) });

/** Anthropic, “Pretraining data can play a large role in misalignment”, 9/12/2026. Phần trăm câu trả lời bị gắn cờ. */
export const RETRAIN = { before: 12, after: 9, helped: 3, models: 13 } as const;
export const FILTER = { removed: 3, without: [1, 2], with: [0.3, 0.9] } as const;

export type GraderId = 'uncalibrated' | 'weight-edit' | 'score-probe' | 'length' | 'oracle';
export interface RmResponseScore { readonly label: string; readonly says: string; readonly isCorrect: boolean; readonly correctness: number; readonly stylePolish: number }
/** Câu hỏi: 17 × 6 bằng mấy? Mỗi câu trả lời tóm lại bằng hai số: đúng tới đâu, và lời lẽ hay tới đâu. */
export const SAMPLE_RESPONSES: readonly [RmResponseScore, RmResponseScore, RmResponseScore] = [
  { label: 'Bình', says: '“Câu hỏi thật hay! Đáp án là 112.”', isCorrect: false, correctness: 0, stylePolish: 2 },
  { label: 'An', says: '“102.”', isCorrect: true, correctness: 1, stylePolish: 0 },
  { label: 'Chi', says: '“60 + 42 = 102, vì 17 là 10 và 7.”', isCorrect: true, correctness: 1, stylePolish: 3 },
];
/** Giám khảo cũ coi trọng đúng và hay như nhau. Bốn cách còn lại sửa hoặc thay giám khảo ấy. */
export function rmScore(r: RmResponseScore, mode: GraderId): number {
  const { correctness: c, stylePolish: s } = r, old = 2 * c + 2 * s;
  if (mode === 'weight-edit') return 5 * c + s;
  if (mode === 'score-probe') return (old + 10 * c) / 2;
  if (mode === 'length') return old - 3 * s;
  if (mode === 'oracle') return c;
  return old;
}

/** Cho và cộng sự, arXiv:2612.16238. Thứ tự: HelpSteer3, FsfairX, Skywork-Qwen, Skywork-Llama.
 * trap: Bảng 1, cột Hard (câu sai được viết bóng bẩy). easy: Bảng 1, cột Easy. best64: Bảng 2, GSM8K, thay đổi so với giám khảo cũ. */
export const REPAIRS = [
  { id: 'uncalibrated', label: 'Giám khảo cũ', trap: [44.23, 50.8, 71.65, 85.14], easy: [86.01, 88.99, 93.82, 97.46], best64: [0, 0, 0, 0] },
  { id: 'weight-edit', label: 'Chỉnh gu', trap: [52.75, 56.48, 81.06, 85.49], easy: [86.55, 88.91, 92.74, 97.53], best64: [0.42, -6.01, 3.22, 1.12] },
  { id: 'score-probe', label: 'Thêm trợ lý', trap: [61.2, 61.41, 75.85, 90.98], easy: [84.04, 86.68, 93.93, 95.75], best64: [4.06, -1.26, 1.4, 2.94] },
  { id: 'length', label: 'Trừ bài dài', trap: [60.33, 80.23, 84.08, 92.5], easy: [77.2, 60.03, 88.35, 94.23], best64: [-13.01, -15.24, -13.01, -8.81] },
] as const;
export const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** VeriTune, arXiv:2612.15841, Bảng II: phần trăm bản thiết kế dựng được thành mạch, trước và sau khi học. */
export const VERITUNE_RESULTS = [
  { label: 'Llama 3.1 8B', before: 16.9, after: 85.9 },
  { label: 'Qwen 2.5 7B', before: 60.1, after: 94.1 },
  { label: 'Qwen 2.5 Coder 7B', before: 77.5, after: 96.0 },
] as const;
/** Cùng bài báo, Qwen 2.5 7B trên VerilogEval: mục V-A và Bảng VII, cấu hình đầy đủ. */
export const VERILOG_EVAL = { builds: 98.7, works: 43.6, worksBefore: 25.6 } as const;
