// Bác giao báo có một luật cũ chạy trên bản đồ cũ: điểm = 1·x + 1·y, dương thì giao sáng, âm thì giao chiều.
// Bản đồ mới vẽ đúng 40 ngôi nhà ấy, nhưng bị xoay rồi co giãn chiều ngang. Không ai hỏi lại nhà nào muốn nhận báo lúc nào.
export type Pt = readonly [number, number];
export interface House { name: string; at: Pt }

const NAMED: House[] = [{ name: 'An', at: [2, 3] }, { name: 'Bình', at: [-2, 3] }, { name: 'Chi', at: [0, -3] }, { name: '', at: [-1, 1.5] }];
/** 16 nhà rải theo góc vàng, bỏ những nhà nằm sát ranh giới; mỗi nhà có một nhà đối xứng để tâm bản đồ nằm đúng ở 0. */
const spread = (): Pt[] => {
  const out: Pt[] = [];
  for (let j = 0; out.length < 16; j++) {
    const angle = j * 2.39996 + 0.4, r = 1.1 + 2.7 * Math.sqrt(((j * 0.618) % 1)), x = Math.round(r * Math.cos(angle) * 10) / 10, y = Math.round(r * Math.sin(angle) * 10) / 10;
    if (Math.abs(x + y) >= 0.6) out.push([x, y]);
  }
  return out;
};
const half: House[] = [...NAMED, ...spread().map((at) => ({ name: '', at }))];
export const HOUSES: House[] = [...half, ...half.map(({ at }) => ({ name: '', at: [-at[0] || 0, -at[1] || 0] as Pt }))];

export const RULE: Pt = [1, 1];
export const dot = (a: Pt, b: Pt) => a[0] * b[0] + a[1] * b[1];
export const oldScore = (h: House) => dot(RULE, h.at);
/** Bản đồ mới: xoay ngược chiều kim đồng hồ `turn` độ, rồi nhân chiều ngang với `wide`. */
export function redraw(p: Pt, turn: number, wide: number): Pt {
  const a = (turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), tidy = (v: number) => Math.round(v * 1e9) / 1e9 || 0;
  return [tidy(wide * (c * p[0] - s * p[1])), tidy(s * p[0] + c * p[1])];
}
/** Mốc: những nhà nhận ra được trên cả hai bản đồ. `street`: chỉ bốn nhà nằm thẳng hàng trên con đường của Bình. */
export const LANDMARKS = { all: HOUSES, street: HOUSES.filter(({ at }) => Math.abs(3 * at[0] + 2 * at[1]) < 1e-9) };
export type Marks = keyof typeof LANDMARKS;
export type Fix = 'plug' | 'turn' | 'refit';

/** Xoay (hoặc lật) bản đồ mới cho khớp bản đồ cũ nhất: Procrustes trực giao, viết thẳng cho hai chiều. Trả về luật tương đương trên bản đồ mới. */
export function turnRule(fresh: Pt[], old: Pt[]): Pt {
  let a = 0, b = 0, c = 0, d = 0; // M = Zmớiᵀ Zcũ
  fresh.forEach((z, i) => { a += z[0] * old[i][0]; b += z[0] * old[i][1]; c += z[1] * old[i][0]; d += z[1] * old[i][1]; });
  const spin = Math.hypot(a + d, b - c), flip = Math.hypot(a - d, b + c);
  const R = spin >= flip - 1e-9 ? [(a + d) / spin, (b - c) / spin, (c - b) / spin, (a + d) / spin] : [(a - d) / flip, (b + c) / flip, (b + c) / flip, (d - a) / flip];
  return [R[0] * RULE[0] + R[1] * RULE[1], R[2] * RULE[0] + R[3] * RULE[1]];
}
/** Viết lại luật: tìm hai trọng số tái tạo điểm cũ sát nhất (hồi quy ridge với mức phạt rất nhỏ). */
export function refitRule(fresh: Pt[], scores: number[], penalty = 1e-6): Pt {
  let xx = penalty, xy = 0, yy = penalty, xs = 0, ys = 0;
  fresh.forEach((z, i) => { xx += z[0] * z[0]; xy += z[0] * z[1]; yy += z[1] * z[1]; xs += z[0] * scores[i]; ys += z[1] * scores[i]; });
  const det = xx * yy - xy * xy;
  return [(yy * xs - xy * ys) / det, (xx * ys - xy * xs) / det];
}
export function rule(fix: Fix, turn: number, wide: number, marks: Marks): Pt {
  if (fix === 'plug') return RULE;
  const list = LANDMARKS[marks], fresh = list.map((h) => redraw(h.at, turn, wide));
  return fix === 'turn' ? turnRule(fresh, list.map((h) => h.at)) : refitRule(fresh, list.map(oldScore));
}
/** Bao nhiêu nhà vẫn nhận báo đúng buổi như trước. */
export const kept = (g: Pt, turn: number, wide: number) => HOUSES.filter((h) => dot(g, redraw(h.at, turn, wide)) > 1e-9 === oldScore(h) > 0).length;
