import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Status entry written by scripts/build-viz.mjs into public/viz/manifest.json. */
export interface VizManifestEntry {
  ok: boolean;
  builtAt?: string;
  error?: string;
}

export type VizManifest = Record<string, VizManifestEntry>;

/** Public URL of a built viz. */
export function vizHref(slug: string): string {
  return `/viz/${slug}/`;
}

function readManifest(publicDir: string): VizManifest | undefined {
  const file = join(publicDir, 'viz', 'manifest.json');
  if (!existsSync(file)) return undefined;
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as VizManifest;
  } catch {
    return undefined;
  }
}

/**
 * A viz is available when `public/viz/<slug>/index.html` exists at build time
 * and the manifest (if present) does not mark it as failed.
 * Only call from server-side code (component frontmatter, endpoints).
 */
export function isVizAvailable(slug: string, publicDir = join(process.cwd(), 'public')): boolean {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return false;
  if (!existsSync(join(publicDir, 'viz', slug, 'index.html'))) return false;
  const entry = readManifest(publicDir)?.[slug];
  return entry ? entry.ok !== false : true;
}

/** Public demos of the external tools, linked when our own build of a tool is missing. */
const ORIGINAL_DEMOS: Record<string, string> = {
  'cnn-explainer': 'https://poloclub.github.io/cnn-explainer/',
  'transformer-explainer': 'https://poloclub.github.io/transformer-explainer/',
  'diffusion-explainer': 'https://poloclub.github.io/diffusion-explainer/',
  ganlab: 'https://poloclub.github.io/ganlab/',
  dodrio: 'https://poloclub.github.io/dodrio/',
  fairvis: 'https://poloclub.github.io/FairVis/',
  viscuit: 'https://poloclub.github.io/VisCUIT/',
  energyvis: 'https://poloclub.github.io/EnergyVis/',
};
export const originalDemo = (slug: string): string | undefined => (Object.hasOwn(ORIGINAL_DEMOS, slug) ? ORIGINAL_DEMOS[slug] : undefined);
