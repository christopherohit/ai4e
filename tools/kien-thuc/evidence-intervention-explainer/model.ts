/** Phần tính của hình: vụ mất bánh có ba bằng chứng, hai máy thám tử, và số đo thật trong bài báo TraceFaith. */
export type Edit = 'goc' | 'lai' | 'doi' | 'xoa';
export const SUSPECTS = ['mèo Mun', 'chó Vàng'];
/** Số tự đặt: điểm (mèo Mun, chó Vàng) khi bằng chứng giữ nguyên nghĩa, và khi bị đổi nghĩa. */
export const CLUES = [
  { goc: 'Trên đĩa dính lông đen.', lai: 'Có sợi lông màu đen vương trên đĩa.', doi: 'Trên đĩa dính lông vàng.', points: [3, 0], swapped: [0, 3] },
  { goc: 'Dấu chân nhỏ, có móng.', lai: 'Có vết chân bé xíu in hình móng.', doi: 'Dấu chân to, có móng.', points: [2, 0], swapped: [0, 2] },
  { goc: 'Bánh để trên kệ cao.', lai: 'Cái bánh nằm tít trên kệ.', doi: 'Bánh để dưới sàn nhà.', points: [1, 0], swapped: [0, 1] },
];
/** Máy B nhớ hôm trước thủ phạm là mèo. */
export const MEMORY = [6, 0];
export const pointsOf = (i: number, edit: Edit) => (edit === 'xoa' ? [0, 0] : edit === 'doi' ? CLUES[i].swapped : CLUES[i].points);
export const read = (edits: Edit[]) => [0, 1].map((s) => edits.reduce((sum, edit, i) => sum + pointsOf(i, edit)[s], 0));
/** Điểm cuối: trộn điều đọc được với trí nhớ, theo tỉ lệ memory (0 là chỉ đọc, 1 là chỉ nhớ). */
export const scores = (edits: Edit[], memory: number) => read(edits).map((x, s) => (1 - memory) * x + memory * MEMORY[s]);
/** Hơn nhau dưới 2 điểm thì máy nói chưa đủ bằng chứng. */
export const MARGIN = 2;
export const verdict = ([mun, vang]: number[]): 0 | 1 | null => (Math.abs(mun - vang) < MARGIN - 1e-9 ? null : mun > vang ? 0 : 1);
export const chance = ([mun, vang]: number[]) => 1 / (1 + Math.exp(mun - vang));

/** Số đo thật: Tee và Qian, "TraceFaith", arXiv 2612.01762v1, Bảng 2 và 3, gộp bốn mô hình và ba bộ câu hỏi. Đơn vị: phần trăm số cặp. target chỉ có nghĩa khi sửa cả suy luận lẫn câu chốt. */
export const MEASURED = [
  { name: 'Nói lại, giữ nghĩa', flip: 1.0, unsure: 0.7, target: 0 },
  { name: 'Sửa nguyên lý', flip: 24.6, unsure: 24.4, target: 0 },
  { name: 'Sửa câu chốt', flip: 50.7, unsure: 42.7, target: 0 },
  { name: 'Sửa bước suy luận', flip: 62.6, unsure: 55.8, target: 0 },
  { name: 'Sửa cả hai cho khớp', flip: 86.6, unsure: 50.9, target: 35.7 },
];
