// Atlas data model: the manifest written by scripts/medlab-atlas/build.mjs and the pure helpers the viewer and the unit
// tests share (vertex decoding, the female proportion warp, explode offsets, search).

export type SystemId = 'skeletal' | 'muscular' | 'cardiac' | 'arterial' | 'venous' | 'nervous' | 'sensory' | 'respiratory' | 'digestive' | 'urinary' | 'reproductive' | 'endocrine' | 'lymphatic' | 'connective';
export type RegionId = 'head' | 'thorax' | 'abdomen' | 'arm' | 'leg';
export type Sex = 'male' | 'female';
export type Vec3 = [number, number, number];

export interface Manifest {
  version: number;
  systems: SystemId[];
  regions: RegionId[];
  quantization: { min: Vec3; max: Vec3 };
  files: { file: string; bytes: number }[];
  columns: string[];
  parts: (string | number)[][];
  organs: Record<string, { concepts: string[]; parts: number[] }>;
  triangles: number;
}

export interface Part {
  index: number;
  id: string;
  name: string;
  fma: string;
  system: SystemId;
  region: RegionId;
  /** 0 = both atlases, 1 = male only, 2 = female only */
  sex: 0 | 1 | 2;
  file: number;
  vertexOffset: number;
  vertexCount: number;
  indexOffset: number;
  indexCount: number;
  center: Vec3;
  half: Vec3;
  source: 'BodyParts3D' | 'HRA';
}

export function parseParts(manifest: Manifest): Part[] {
  return manifest.parts.map((row, index) => {
    const [id, name, fma, system, region, sex, file, vertexOffset, vertexCount, indexOffset, indexCount, cx, cy, cz, hx, hy, hz] = row as [string, string, string, ...number[]];
    return {
      index, id, name, fma,
      system: manifest.systems[system], region: manifest.regions[region], sex: sex as 0 | 1 | 2,
      file, vertexOffset, vertexCount, indexOffset, indexCount,
      center: [cx, cy, cz], half: [hx, hy, hz],
      source: id.startsWith('FJ') ? 'BodyParts3D' : 'HRA',
    };
  });
}

export const inAtlas = (part: Part, sex: Sex) => part.sex === 0 || (sex === 'male' ? part.sex === 1 : part.sex === 2);

/** Positions are int16 over the manifest box; this mirrors the vertex shader. */
export function dequantize(q: number, axis: number, manifest: Pick<Manifest, 'quantization'>) {
  const { min, max } = manifest.quantization;
  return min[axis] + (q + 32768) / 65535 * (max[axis] - min[axis]);
}

/** Octahedral normal decoding (two int8 values), as in the vertex shader. */
export function decodeOct(ox: number, oy: number): Vec3 {
  let x = Math.max(-1, ox / 127), y = Math.max(-1, oy / 127);
  const z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) { const px = x; x = (1 - Math.abs(y)) * Math.sign(px || 1); y = (1 - Math.abs(px)) * Math.sign(y || 1); }
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

// ---- female proportions -------------------------------------------------------------------------------------------
// The female atlas reuses the male reference skeleton and organs with a smooth proportion warp: 93% stature, narrower
// shoulders and chest, wider pelvis. These are teaching approximations of typical adult differences, not measurements
// of one body, and the article says so. The vertex shader implements the same function (keep both in sync).
export const STATURE = 1.714;
export const FEMALE_SCALE = 0.93;
export const FEMALE_DEPTH = 0.96;
/** Lateral (x) scale as a function of height / stature. */
export const FEMALE_WIDTH: [number, number][] = [[0, 1], [0.28, 1], [0.42, 1.04], [0.52, 1.075], [0.6, 0.98], [0.66, 0.94], [0.74, 0.93], [0.82, 0.88], [0.88, 0.93], [1, 0.95]];

export function widthAt(yN: number) {
  const k = FEMALE_WIDTH;
  if (yN <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (yN <= k[i][0]) {
    const t = (yN - k[i - 1][0]) / (k[i][0] - k[i - 1][0]), s = t * t * (3 - 2 * t);
    return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * s;
  }
  return k[k.length - 1][1];
}

export function warp(p: Vec3, amount: number): Vec3 {
  const sx = widthAt(p[1] / STATURE);
  const female: Vec3 = [p[0] * sx * FEMALE_SCALE, p[1] * FEMALE_SCALE, p[2] * FEMALE_DEPTH * FEMALE_SCALE];
  return [p[0] + (female[0] - p[0]) * amount, p[1] + (female[1] - p[1]) * amount, p[2] + (female[2] - p[2]) * amount];
}

// ---- exploded view ------------------------------------------------------------------------------------------------
/** Group centre of every part: its organ when it belongs to one, otherwise its system within its region. */
export function groupCenters(parts: Part[], organs: Record<string, { parts: number[] }>) {
  const groupOf = new Map<number, string>();
  for (const [key, organ] of Object.entries(organs)) for (const i of organ.parts) if (!groupOf.has(i)) groupOf.set(i, `organ:${key}`);
  const sums = new Map<string, { s: Vec3; n: number }>();
  const keys = parts.map(p => groupOf.get(p.index) ?? `${p.system}:${p.region}`);
  parts.forEach((p, i) => {
    const entry = sums.get(keys[i]) ?? { s: [0, 0, 0], n: 0 };
    for (let a = 0; a < 3; a++) entry.s[a] += p.center[a];
    entry.n++;
    sums.set(keys[i], entry);
  });
  return keys.map(k => { const { s, n } = sums.get(k)!; return [s[0] / n, s[1] / n, s[2] / n] as Vec3; });
}

/** System-level anatomical layer vector (m at amount = 1) so overlapping torso systems peel into clear depth/lateral bands. */
const SYSTEM_LAYER: Record<SystemId, Vec3> = {
  skeletal: [0.0, 0.04, 0.16],
  muscular: [0.18, 0.02, 0.12],
  connective: [-0.16, 0.0, -0.14],
  cardiac: [0.18, 0.14, 0.44],
  respiratory: [0.0, 0.08, -0.06],
  digestive: [-0.1, -0.12, 0.2],
  urinary: [0.12, -0.08, -0.22],
  arterial: [-0.22, 0.04, 0.14],
  venous: [0.22, 0.04, -0.12],
  nervous: [0.0, 0.12, -0.3],
  lymphatic: [-0.24, 0.06, -0.04],
  endocrine: [0.06, 0.08, 0.1],
  sensory: [0.0, 0.16, 0.22],
  reproductive: [0.0, -0.2, 0.24],
};

/** Offset for an explode amount in [0, 1]: parts spread from their group centre, paired/midline structures fan laterally, and systems peel into separate layers. */
export function explodeOffset(part: Part, group: Vec3, amount: number): Vec3 {
  if (amount <= 0) return [0, 0, 0];
  const local: Vec3 = [
    (part.center[0] - group[0]) * 2.1,
    (part.center[1] - group[1]) * 1.25,
    (part.center[2] - group[2]) * 2.1,
  ];
  // Use part X when symmetric groups (lungs, ribs, kidneys, skull) collapse group[0] near zero.
  const px = Math.abs(part.center[0]) > 0.008 ? part.center[0] : group[0];
  const pz = Math.abs(part.center[2]) > 0.008 ? part.center[2] : group[2];
  const radX = px === 0 ? 0 : Math.sign(px) * (0.18 + Math.min(Math.abs(px), 0.32) * 1.15);
  // Posterior skeleton (spine/pelvis) pulls backward while anterior ribs open forward-outward like doors.
  const layer = SYSTEM_LAYER[part.system] ?? [0, 0, 0];
  const sysZ = part.system === 'skeletal' && pz < -0.005 ? -0.3 : layer[2];
  const body: Vec3 = [
    group[0] * 0.95 + radX + layer[0],
    (part.center[1] - 1.02) * 0.24 + layer[1] * 0.65,
    group[2] * 1.55 + pz * 0.8 + sysZ,
  ];
  return [
    (local[0] + body[0]) * amount,
    (local[1] + body[1]) * amount,
    (local[2] + body[2]) * amount,
  ];
}

/**
 * Museum knolling / shelf-packed flat-lay layout at explode = 100%:
 * sorts every active structure descending by vertical height (tall femurs/tibias on the top shelf,
 * organs/ribs in upper rows, vertebrae and small structures neatly ordered down to the bottom row)
 * and packs them left-to-right onto the front Z = 0 plane with strictly zero 2D bounding-box overlap.
 */
export function knollingOffsets(
  parts: readonly Part[],
  activeIndices: readonly number[],
  femaleBlend = 0,
  targetAspect = 1.72,
): Map<number, Vec3> {
  const out = new Map<number, Vec3>();
  if (!activeIndices.length) return out;
  const scale = femaleBlend > 0.5 ? FEMALE_SCALE : 1;

  const items = activeIndices.map(idx => {
    const p = parts[idx];
    const c = warp(p.center, femaleBlend);
    const w = Math.max(0.014, p.half[0] * 2 * scale);
    const h = Math.max(0.014, p.half[1] * 2 * scale);
    return { idx, p, c, w, h };
  });

  // Tallest structures on top row, then widest, then deterministic name order.
  items.sort((a, b) => (b.h - a.h) || (b.w - a.w) || a.p.name.localeCompare(b.p.name));

  const heights = items.map(it => it.h).sort((a, b) => a - b);
  const medianH = heights[Math.floor(heights.length * 0.5)] ?? 0.04;
  const padX = Math.max(0.012, Math.min(0.032, medianH * 0.42));
  const padY = Math.max(0.014, Math.min(0.038, medianH * 0.48));

  let totalArea = 0;
  let maxW = 0;
  for (const it of items) {
    totalArea += (it.w + padX) * (it.h + padY);
    if (it.w > maxW) maxW = it.w;
  }
  const targetWidth = Math.max(maxW * 1.45, Math.sqrt(totalArea * Math.max(1.1, targetAspect) * 1.14));

  const rows: { items: typeof items; width: number; height: number }[] = [];
  let rowItems: typeof items = [];
  let rowW = 0;
  let rowH = 0;
  for (const it of items) {
    const nextW = rowItems.length ? rowW + padX + it.w : it.w;
    if (rowItems.length && nextW > targetWidth) {
      rows.push({ items: rowItems, width: rowW, height: rowH });
      rowItems = [it];
      rowW = it.w;
      rowH = it.h;
    } else {
      rowItems.push(it);
      rowW = nextW;
      rowH = Math.max(rowH, it.h);
    }
  }
  if (rowItems.length) rows.push({ items: rowItems, width: rowW, height: rowH });

  const wallW = Math.max(...rows.map(r => r.width));
  const wallH = rows.reduce((s, r) => s + r.height, 0) + padY * Math.max(0, rows.length - 1);
  const startX = -wallW / 2;
  let cursorY = 0.92 + wallH / 2;

  for (const row of rows) {
    const rowCenterY = cursorY - row.height / 2;
    let cursorX = startX;
    for (const it of row.items) {
      const tx = cursorX + it.w / 2;
      const ty = rowCenterY;
      out.set(it.idx, [tx - it.c[0], ty - it.c[1], -it.c[2]]);
      cursorX += it.w + padX;
    }
    cursorY -= row.height + padY;
  }
  return out;
}

/** Smoothly interpolate a part from its anatomical position (amount = 0) into its knolling wall slot (amount = 1). */
export function knollingStepOffset(part: Part, targetOffset: Vec3, amount: number): Vec3 {
  if (amount <= 0) return [0, 0, 0];
  const t = Math.max(0, Math.min(1, amount));
  // Smooth ease with a slight mid-flight Z arc so structures glide around each other before landing flat on Z = 0.
  const s = t * t * (3 - 2 * t);
  const arcZ = Math.sin(Math.PI * t) * 0.14 * (part.center[2] >= 0 ? 1 : -1);
  return [targetOffset[0] * s, targetOffset[1] * s, targetOffset[2] * s + arcZ];
}

// ---- search -------------------------------------------------------------------------------------------------------
export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();

/** Rank `items` by how well `query` matches their fields: prefix of a word > substring. */
export function rank<T>(items: T[], query: string, fields: (item: T) => string[], limit = 30): T[] {
  const q = fold(query);
  if (!q) return [];
  const scored: [number, T][] = [];
  for (const item of items) {
    let best = 0;
    for (const field of fields(item)) {
      const f = fold(field);
      if (f === q) best = Math.max(best, 4);
      else if (f.startsWith(q)) best = Math.max(best, 3);
      else if (f.includes(` ${q}`)) best = Math.max(best, 2);
      else if (f.includes(q)) best = Math.max(best, 1);
    }
    if (best) scored.push([best, item]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map(([, item]) => item);
}

/** Left/right markers as in the source names: "Left femur" → "Left femur (L)". */
export function sideOf(name: string): 'L' | 'R' | '' {
  if (/\bleft\b|_L$/i.test(name)) return 'L';
  if (/\bright\b|_R$/i.test(name)) return 'R';
  return '';
}
