/** Phần tính của hình: phiếu đố vui, điểm đội khi lỗi giống nhau, tờ công thức bánh, và số đo thật trong bài báo. */
export type Person = 'an' | 'binh' | 'chi' | 'dung' | 'ha';
export const QUESTIONS = 10;
/** Số tự đặt. An, Bình và Chi học chung một quyển vở chép nhầm câu 4 và câu 8. */
export const PEOPLE: Record<Person, { name: string; wrong: number[] }> = {
  an: { name: 'An', wrong: [4, 8] },
  binh: { name: 'Bình', wrong: [4, 8] },
  chi: { name: 'Chi', wrong: [4, 8] },
  dung: { name: 'Dũng', wrong: [1, 5, 6] },
  ha: { name: 'Hà', wrong: [2, 6, 10] },
};
export const right = (who: Person, question: number) => !PEOPLE[who].wrong.includes(question);
export const points = (who: Person) => QUESTIONS - PEOPLE[who].wrong.length;
/** Số phiếu đúng ở từng câu. Đội trả lời đúng khi có ít nhất hai phiếu đúng. */
export const tally = (team: Person[]) => Array.from({ length: QUESTIONS }, (_, i) => team.filter((who) => right(who, i + 1)).length);
export const teamPoints = (team: Person[]) => tally(team).filter((votes) => votes >= 2).length;

/** Xác suất số đông đúng khi ba người nghĩ độc lập. */
export const majority = (a: number, b: number, c: number) => a * b * c + a * b * (1 - c) + a * (1 - b) * c + (1 - a) * b * c;
/** Với xác suất rho cả ba đi chung một lối nghĩ, phần còn lại mỗi người tự nghĩ. Khi đó rho cũng là hệ số tương quan lỗi. */
export const shared = (p: number, rho: number) => rho * p + (1 - rho) * majority(p, p, p);
/** Đội An, Dũng, Hà nếu lỗi độc lập với nhau. */
export const MIXED = majority(0.8, 0.7, 0.7);
/** Mức giống nhau mà từ đó đội trộn thắng ba bạn 8 điểm. */
export const CROSS = (majority(0.8, 0.8, 0.8) - MIXED) / (majority(0.8, 0.8, 0.8) - 0.8);

/** Số tự đặt: công thức ai cũng đọc được, và điều chỉ An biết. Mỗi con số không được vượt quá trần của An. */
export const RULES = [
  { name: 'độ nóng của lò', short: 'Lò (độ)', recipe: 200, limit: 180, why: 'lò của trường chỉ chịu được 180 độ' },
  { name: 'số bánh một khay', short: 'Bánh / khay', recipe: 24, limit: 12, why: 'khay chỉ vừa 12 cái' },
  { name: 'số gam lạc', short: 'Lạc (gam)', recipe: 50, limit: 0, why: 'cô giám khảo dị ứng với lạc' },
  { name: 'số gam đường', short: 'Đường (gam)', recipe: 60, limit: 80, why: 'giám khảo chê bánh nào quá 80 gam đường' },
];
export const baked = (i: number, known: boolean) => (known ? Math.min(RULES[i].recipe, RULES[i].limit) : RULES[i].recipe);
export const passes = (i: number, known: boolean) => baked(i, known) <= RULES[i].limit;

/**
 * Số đo thật: Kaissis và Hölzl, "Mighty Models, Terrible Teammates", arXiv 2612.01514v1, nhiệm vụ Config Repair.
 * told: Bảng 1, số luật riêng kể ra trung bình ở vòng 1, trong 7 luật.
 * done: Bảng B2, tỉ lệ máy của hãng khác làm xong sau khi máy này (người nói trước) bị rút khỏi ván; n là số lượt thử.
 */
export const MEASURED = [
  { name: 'Gemini 4 Neon', told: 6.82, done: 0.976, n: 168 },
  { name: 'Meta Muse Wonder', told: 6.75, done: 0.984, n: 128 },
  { name: 'GPT-6 Astra', told: 6.66, done: 0.988, n: 80 },
  { name: 'Qwen4 Max', told: 5.34, done: 0.938, n: 128 },
  { name: 'Claude Opus 5.5', told: 5.12, done: 0.976, n: 168 },
  { name: 'GPT-6.2 Astra', told: 2.82, done: 0.65, n: 140 },
  { name: 'Kimi K3.1 Pro', told: 1.64, done: 0.612, n: 224 },
];
