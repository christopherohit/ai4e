import { say, vn, type Text } from '../o-ly/kit';
import { drawChart, fillTable, type Series } from './charts';
import { summarize, type TraceSample } from './trained';
import type { RayWalk, WalkLevel, WalkSample } from './ray-walk';

// Shared pieces of the radiance labs: asset lookup, the view contract each tool implements, and the ray inspector.
export type Mode = 'nerf' | 'gaussian-splatting' | 'synctalk' | 'instag';
/** One entry per step: the step's name, title and text in the three reading modes, plus how much of the ray walk it reveals. */
export interface Explanation { name: Text; title: Text; text: Text; formula: string; level: WalkLevel }
export type Explanations = Explanation[];
const assets = import.meta.glob('./data/trained/**/*.{json,webp,bin,f16,f32,spz}', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
export const asset = (path: string) => { const url = assets['./data/trained/' + path]; if (!url) throw new Error('Thiếu dữ liệu: ' + path); return url; };
export const pad = (value: number, size: number) => String(value).padStart(size, '0');

export interface Root { element: HTMLElement; mode: Mode; signal: AbortSignal }
export interface Clip { fps: number; sourceStart: number; mouth: number[]; eye: number[]; brow: number[]; rms: number[] }

export interface ViewContext { walk?: RayWalk; $: <T extends Element = HTMLElement>(selector: string) => T | null; canvas: HTMLCanvasElement; fetchJson: <T>(path: string) => Promise<T>; fetchBytes: (path: string) => Promise<ArrayBuffer>; onProgress: (fraction: number) => void }
export interface LabState { stage: number; selected: [number, number]; layer: string }
export interface LabView {
  render(state: LabState): Promise<void>;
  inspect(state: LabState): Promise<void>;
  overlay?(context: CanvasRenderingContext2D, width: number, height: number, state: LabState): void;
  onInput(name: string, value: number): void;
  onStage?(stage: number): void;
  onView?(index: number): void;
  drag?(dx: number, dy: number): void;
  zoom?(factor: number): void;
  resetCamera(): void;
  /** Có đang mổ xẻ một điểm ảnh không: quyết định vẽ dấu ngắm. */
  picking?(): boolean;
  frame?: number;
  setFrame?(frame: number): void;
  dispose(): void;
}

// ---------- shared inspector rendering ----------
export interface RayOptions { densityLabel: string; caption: string; selection: string; level: WalkLevel; extraRows?: [string, string][] }
/** Shows one ray everywhere it appears: the walk, and (when the lab keeps them) the line chart, the readout and the table. */
export function rayInspector(root: Root, walk: RayWalk, samples: WalkSample[], options: RayOptions, details = true) {
  const $ = <T extends Element = HTMLElement>(selector: string) => root.element.querySelector<T>(selector);
  walk.show(samples, options.level);
  $('[data-walk-selection]')!.textContent = options.selection;
  if (!details) return;
  const peakDensity = Math.max(1e-6, ...samples.map(sample => sample.density));
  const peakWeight = Math.max(1e-6, ...samples.map(sample => sample.weight));
  const series: Series[] = [
    { key: 'density', label: options.densityLabel, values: samples.map(sample => sample.density / peakDensity) },
    { key: 'weight', label: 'trọng số w', values: samples.map(sample => sample.weight / peakWeight) },
    { key: 'T', label: 'còn lại T', values: samples.map(sample => sample.transmittance), step: true },
  ];
  drawChart($<SVGSVGElement>('[data-chart]')!, { series, xLabels: ['gần máy ảnh', 'xa'], caption: options.caption });
  $('[data-caption]')!.textContent = options.caption;
  const summary = summarize(samples);
  fillReadout($('[data-readout]')!, [
    ['Màu điểm ảnh', summary.color.map(value => vn(value, 3)).join(' ; ')],
    ['Số chỗ dừng', String(samples.length)],
    ['Σ w', vn(summary.weightSum, 3)],
    ['T cuối', vn(summary.finalTransmittance, 3)],
    ...(options.extraRows ?? []),
  ]);
  fillTable($<HTMLTableElement>('[data-table]')!, ['#', 'khoảng cách', options.densityLabel, 'α', 'T', 'w'], samples.map((sample, index) => [String(index + 1), sample.depth, sample.density, sample.alpha, sample.transmittance, sample.weight]));
}

export function fillReadout(host: HTMLElement, rows: [string, string][]) {
  host.replaceChildren(...rows.map(([label, value]) => {
    const wrap = document.createElement('div'); const term = document.createElement('dt'); term.textContent = label; const detail = document.createElement('dd'); detail.textContent = value;
    wrap.append(term, detail); return wrap;
  }));
}
export { say };

export function traceSamples(samples: TraceSample[]) { return samples.map(sample => ({ depth: sample.t, density: sample.sigma, alpha: sample.alpha, transmittance: sample.transmittance, weight: sample.weight, color: sample.color })); }

export async function loadImage(url: string) { const image = new Image(); image.decoding = 'async'; image.src = url; await image.decode(); return image; }
export function drawImageCover(canvas: HTMLCanvasElement, image: CanvasImageSource & { width: number; height: number }, pixelated = false) {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.round(canvas.clientWidth * ratio); const height = Math.round(canvas.clientHeight * ratio);
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const context = canvas.getContext('2d')!; context.imageSmoothingEnabled = !pixelated; context.imageSmoothingQuality = 'high';
  context.fillStyle = '#14122B'; context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
}

