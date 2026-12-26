/**
 * Three ways to read the same article. All three live in one MDX file:
 *   <Beginner>…</Beginner>  <Engineer>…</Engineer>  <Expert>…</Expert>
 * The reader's choice is stored in localStorage and applied to <html data-mode>,
 * so every article (and every visualization) opens in the mode picked last time.
 */
import { readingTime } from './reading-time';

export const MODE_IDS = ['beginner', 'engineer', 'expert'] as const;
export type ModeId = (typeof MODE_IDS)[number];

export interface ModeMeta {
  id: ModeId;
  /** JSX tag used in MDX. */
  tag: 'Beginner' | 'Engineer' | 'Expert';
  label: string;
  hint: string;
  /** Value of ?doc= in shareable links. */
  param: string;
}

export const MODES: ModeMeta[] = [
  { id: 'beginner', tag: 'Beginner', label: 'Dễ hiểu', hint: 'Kể như cho học sinh tiểu học, vẫn đủ kiến thức', param: 'de-hieu' },
  { id: 'engineer', tag: 'Engineer', label: 'Kỹ thuật', hint: 'Công thức, kích thước, code và kiến thức liên quan', param: 'ky-thuat' },
  { id: 'expert', tag: 'Expert', label: 'Chuyên gia', hint: 'Phản biện: ưu, nhược, chỗ cần tối ưu', param: 'chuyen-gia' },
];

export const MODE_STORAGE_KEY = 'ai4e-mode';

/** Raw MDX of one mode, or '' when the article does not have it yet. */
export function modeSource(body: string, tag: ModeMeta['tag']): string {
  const out: string[] = [];
  const block = new RegExp(`^<${tag}>[ \\t]*$([\\s\\S]*?)^</${tag}>[ \\t]*$`, 'gm');
  for (const match of body.matchAll(block)) out.push(match[1]);
  return out.join('\n').trim();
}

export interface ModeInfo extends ModeMeta {
  minutes: number;
}

/** Modes present in an article, in reading order, with their reading time. */
export function articleModes(body = ''): ModeInfo[] {
  return MODES.flatMap((mode) => {
    const source = modeSource(body, mode.tag);
    return source ? [{ ...mode, minutes: readingTime(source) }] : [];
  });
}
