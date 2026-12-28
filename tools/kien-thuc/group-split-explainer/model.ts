import { rng } from '../../_shared/o-ly/kit';
/** Mỗi xe có một chỗ đứng riêng trên mặt phẳng; ảnh cùng xe nằm sát nhau. Nhãn "có xước" theo xe, chỉ liên quan một phần tới vị trí. */
export interface Photo { car: number; x: number; y: number; scratched: boolean }
export const CARS = 15;
const SEED = 53;
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
const makeCar = (r: () => number) => { const x = 0.8 + 8.4 * r(), y = 0.8 + 6.4 * r(); return { x, y, scratched: r() < 1 / (1 + Math.exp(-(x - 5))) }; };
export function photos(perCar: number): Photo[] {
  const r = rng(SEED), cars = Array.from({ length: CARS }, () => makeCar(r));
  return cars.flatMap((car, id) => { const own = rng(500 + id); return Array.from({ length: perCar }, () => ({ car: id, x: car.x + 0.32 * gauss(own), y: car.y + 0.32 * gauss(own), scratched: car.scratched })); });
}
const fresh = (() => { const r = rng(4242); return Array.from({ length: 600 }, (_, id) => { const car = makeCar(r); return { car: 100 + id, x: car.x + 0.32 * gauss(r), y: car.y + 0.32 * gauss(r), scratched: car.scratched }; }); })();
const shuffle = (list: number[], r: () => number) => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };
/** true = ảnh nằm trong tập kiểm tra. Cả hai cách đều giữ lại 20%. */
export function split(all: Photo[], perCar: number, byCar: boolean, seed: number): boolean[] {
  const r = rng(seed * 7919 + 13);
  if (byCar) { const held = new Set(shuffle(Array.from({ length: CARS }, (_, i) => i), r).slice(0, CARS / 5)); return all.map((p) => held.has(p.car)); }
  const held = new Set(shuffle(all.map((_, i) => i), r).slice(0, Math.round(CARS * perCar / 5)));
  return all.map((_, i) => held.has(i));
}
export function nearest(p: Photo, all: Photo[], held: boolean[]): number {
  let best = -1, d = Infinity;
  all.forEach((q, i) => { if (held[i]) return; const e = (p.x - q.x) ** 2 + (p.y - q.y) ** 2; if (e < d) { d = e; best = i; } });
  return best;
}
export function score(all: Photo[], held: boolean[]) {
  const right = (list: Photo[]) => { const ok = list.filter((p) => all[nearest(p, all, held)].scratched === p.scratched).length; return list.length ? ok / list.length : 0; };
  const cars = new Map<number, [number, number]>();
  all.forEach((p, i) => { const row = cars.get(p.car) ?? [0, 0]; row[held[i] ? 1 : 0]++; cars.set(p.car, row); });
  return { exam: right(all.filter((_, i) => held[i])), real: right(fresh), leaked: [...cars.values()].filter(([a, b]) => a && b).length };
}
/** Xác suất một xe có mặt ở cả hai bên khi từng ảnh được bốc thăm độc lập với tỉ lệ học p. */
export const leakChance = (perCar: number, p = 0.8) => 1 - p ** perCar - (1 - p) ** perCar;
