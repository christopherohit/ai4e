/**
 * Normalize Vietnamese (or any) text for search:
 * NFD → strip combining marks → đ/Đ → d/D → lowercase.
 * "Mạng nơ-ron Đối nghịch" → "mang no-ron doi nghich"
 */
export function normalizeVi(input: string): string {
  if (!input) return '';
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/**
 * Lowercase text with accents kept, and one way of placing the tone mark: “hóa” and “hoá”, “thủy” and “thuỷ” become the same.
 */
export function foldTone(input: string): string {
  return input
    .normalize('NFD')
    .replace(/(o)([\u0300\u0301\u0303\u0309\u0323])([ae])/gi, '$1$3$2')
    .replace(/(u)([\u0300\u0301\u0303\u0309\u0323])(y)/gi, '$1$3$2')
    .normalize('NFC')
    .toLowerCase();
}

/** Split normalized text into search terms (letters/digits), dropping empties. */
export function tokenizeVi(input: string): string[] {
  return normalizeVi(input)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}
